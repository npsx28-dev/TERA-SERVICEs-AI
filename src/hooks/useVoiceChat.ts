import { useRef, useState, useEffect, useCallback } from 'react';

const downsampleTo16k = (input: Float32Array, inputSampleRate: number): Float32Array => {
  const targetRate = 16000;
  if (!inputSampleRate || inputSampleRate === targetRate) {
    return input;
  }
  const ratio = inputSampleRate / targetRate;
  const outputLength = Math.max(1, Math.round(input.length / ratio));
  const result = new Float32Array(outputLength);
  for (let i = 0; i < outputLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[Math.min(idx + 1, input.length - 1)] ?? s0;
    result[i] = s0 + (s1 - s0) * frac;
  }
  return result;
};

const pcmToBase64 = (pcmData: Float32Array): string => {
  const int16Array = new Int16Array(pcmData.length);
  for (let i = 0; i < pcmData.length; i++) {
    const clamped = Math.max(-1, Math.min(1, pcmData[i] ?? 0));
    int16Array[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const uint8 = new Uint8Array(int16Array.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < uint8.byteLength; i += chunkSize) {
    binary += String.fromCharCode(...uint8.subarray(i, i + chunkSize));
  }
  return btoa(binary);
};

interface UseVoiceChatOptions {
  weatherReportCount?: number;
  onWeatherReported?: (nextCount?: number) => void;
}

export const useVoiceChat = (options: UseVoiceChatOptions = {}) => {
  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);

  const weatherReportCountRef = useRef<number>(options.weatherReportCount ?? 0);
  const onWeatherReportedRef = useRef<UseVoiceChatOptions['onWeatherReported']>(options.onWeatherReported);

  useEffect(() => {
    weatherReportCountRef.current = options.weatherReportCount ?? 0;
  }, [options.weatherReportCount]);

  useEffect(() => {
    onWeatherReportedRef.current = options.onWeatherReported;
  }, [options.onWeatherReported]);

  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const silentGainRef = useRef<GainNode | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);
  const isActiveRef = useRef<boolean>(false);
  const lastLevelUpdateRef = useRef<number>(0);

  const clearPlaybackQueue = useCallback(() => {
    activeSourcesRef.current.forEach((source) => {
      try {
        source.stop();
        source.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    });
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
  }, []);

  const stopRecording = useCallback(() => {
    isActiveRef.current = false;
    clearPlaybackQueue();

    if (wsRef.current) {
      const socket = wsRef.current;
      wsRef.current = null;
      socket.onopen = null;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;
      try {
        socket.close(1000, 'Client ended session');
      } catch {
        // Ignore close errors
      }
    }

    if (processorRef.current) {
      try {
        processorRef.current.onaudioprocess = null;
        processorRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorRef.current = null;
    }

    if (silentGainRef.current) {
      try {
        silentGainRef.current.disconnect();
      } catch {
        // Ignore
      }
      silentGainRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }

    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }

    setAudioLevel(0);
    setIsActive(false);
  }, [clearPlaybackQueue]);

  const playAudioChunk = useCallback((ctx: AudioContext, base64Audio: string) => {
    try {
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      const binary = atob(base64Audio);
      const byteLength = binary.length;
      const bytes = new Uint8Array(byteLength);
      for (let i = 0; i < byteLength; i++) {
        bytes[i] = binary.charCodeAt(i);
      }

      // Raw 16-bit signed little-endian PCM @ 24kHz
      const numSamples = Math.floor(bytes.length / 2);
      if (numSamples <= 0) return;

      const float32Data = new Float32Array(numSamples);
      const dataView = new DataView(bytes.buffer, bytes.byteOffset, numSamples * 2);
      for (let i = 0; i < numSamples; i++) {
        float32Data[i] = dataView.getInt16(i * 2, true) / 32768.0;
      }

      const audioBuffer = ctx.createBuffer(1, numSamples, 24000);
      audioBuffer.getChannelData(0).set(float32Data);

      const now = ctx.currentTime;
      const startTime =
        nextStartTimeRef.current > now ? nextStartTimeRef.current : now + 0.02;

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);
      activeSourcesRef.current.add(source);
      source.onended = () => {
        activeSourcesRef.current.delete(source);
      };
      source.start(startTime);

      nextStartTimeRef.current = startTime + audioBuffer.duration;
    } catch (e) {
      console.error('Error playing real-time audio chunk:', e);
    }
  }, []);

  const startRecording = useCallback(async () => {
    setError(null);
    nextStartTimeRef.current = 0;

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

      // Create & unlock AudioContexts SYNCHRONOUSLY inside user gesture before awaits
      try {
        outputAudioCtxRef.current = new AudioCtx({ sampleRate: 24000 });
      } catch {
        outputAudioCtxRef.current = new AudioCtx();
      }
      try {
        inputAudioCtxRef.current = new AudioCtx({ sampleRate: 16000 });
      } catch {
        inputAudioCtxRef.current = new AudioCtx();
      }

      if (outputAudioCtxRef.current.state === 'suspended') {
        void outputAudioCtxRef.current.resume();
      }
      if (inputAudioCtxRef.current.state === 'suspended') {
        void inputAudioCtxRef.current.resume();
      }

      // Play silent 1-frame buffer to unlock output audio immediately on Safari/iOS/iframe
      try {
        const silentBuf = outputAudioCtxRef.current.createBuffer(1, 1, 24000);
        const silentSrc = outputAudioCtxRef.current.createBufferSource();
        silentSrc.buffer = silentBuf;
        silentSrc.connect(outputAudioCtxRef.current.destination);
        silentSrc.start(0);
      } catch {
        // Non-fatal
      }

      const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const configuredWsBase = (import.meta.env.VITE_WS_BASE_URL || '').trim().replace(/\/+$/, '');
      const wsBase = configuredWsBase
        ? configuredWsBase.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:')
        : `${protocol}//${location.host}`;
      const initialWeatherCount = Math.max(0, Math.min(2, Math.floor(weatherReportCountRef.current || 0)));
      const wsUrl = `${wsBase}/live?weatherCount=${initialWeatherCount}`;
      const socket = new WebSocket(wsUrl);
      wsRef.current = socket;
      isActiveRef.current = true;
      setIsActive(true);

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.status === 'connected') {
            // Trigger a brief warm voice greeting so user immediately hears live audio feedback (without repeating weather)
            if (socket.readyState === WebSocket.OPEN) {
              socket.send(
                JSON.stringify({
                  text: 'สวัสดีค่ะ ช่วยทักทายผู้ใช้สั้นๆ 1 ประโยคอย่างเป็นธรรมชาติว่า TERA AI พร้อมคุยด้วยเสียงแล้วค่ะ (ไม่ต้องรายงานสภาพอากาศ)',
                })
              );
            }
          } else if (msg.audio && outputAudioCtxRef.current) {
            playAudioChunk(outputAudioCtxRef.current, msg.audio);
          } else if (msg.interrupted) {
            clearPlaybackQueue();
          } else if (msg.weatherReported) {
            onWeatherReportedRef.current?.(
              typeof msg.weatherReportCount === 'number' ? msg.weatherReportCount : undefined
            );
          } else if (msg.error) {
            console.error('Live voice server error:', msg.error);
            setError(`ไม่สามารถเชื่อมต่อระบบเสียง AI ได้ชั่วคราว (${msg.error})`);
            stopRecording();
          }
        } catch (err) {
          console.error('Error processing websocket message:', err);
        }
      };

      socket.onerror = () => {
        if (isActiveRef.current) {
          setError('การเชื่อมต่อเสียงแบบเรียลไทม์ขัดข้อง กรุณาลองใหม่อีกครั้ง');
          stopRecording();
        }
      };

      socket.onclose = (event) => {
        if (isActiveRef.current && event.code !== 1000) {
          setError(
            event.reason
              ? `ระบบเสียงปิดการเชื่อมต่อ (${event.reason})`
              : 'ระบบเสียง AI หยุดการเชื่อมต่อ กรุณาลองกดเริ่มใหม่อีกครั้ง'
          );
          stopRecording();
        }
      };

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      if (!isActiveRef.current || !inputAudioCtxRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;

      if (inputAudioCtxRef.current.state === 'suspended') {
        await inputAudioCtxRef.current.resume();
      }
      if (outputAudioCtxRef.current && outputAudioCtxRef.current.state === 'suspended') {
        await outputAudioCtxRef.current.resume();
      }

      const source = inputAudioCtxRef.current.createMediaStreamSource(stream);
      const processor = inputAudioCtxRef.current.createScriptProcessor(4096, 1, 1);
      const silentGain = inputAudioCtxRef.current.createGain();
      silentGain.gain.value = 0;

      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(inputAudioCtxRef.current.destination);

      processorRef.current = processor;
      silentGainRef.current = silentGain;

      const actualSampleRate = inputAudioCtxRef.current.sampleRate;

      processor.onaudioprocess = (e) => {
        if (!isActiveRef.current) return;
        const rawFloat = e.inputBuffer.getChannelData(0);

        // Compute light RMS volume for UI animation without extra getUserMedia calls
        const now = performance.now();
        if (now - lastLevelUpdateRef.current > 80) {
          let sum = 0;
          for (let i = 0; i < rawFloat.length; i += 16) {
            sum += Math.abs(rawFloat[i] ?? 0);
          }
          const avg = (sum / (rawFloat.length / 16)) * 250;
          setAudioLevel(avg > 4 ? Math.min(100, avg) : 0);
          lastLevelUpdateRef.current = now;
        }

        const pcm16k = downsampleTo16k(rawFloat, actualSampleRate);
        const base64 = pcmToBase64(pcm16k);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ audio: base64 }));
        }
      };
    } catch (err) {
      console.error('Failed to start voice chat recording:', err);
      setError(
        'ไม่สามารถเข้าถึงไมโครโฟนได้ กรุณาอนุญาตการใช้ไมโครโฟนหรือเปิดในแท็บใหม่เพื่อใช้งานเสียงสนทนา'
      );
      stopRecording();
    }
  }, [clearPlaybackQueue, playAudioChunk, stopRecording]);

  const toggleVoiceChat = useCallback(() => {
    if (isActiveRef.current) {
      stopRecording();
    } else {
      void startRecording();
    }
  }, [startRecording, stopRecording]);

  useEffect(() => {
    return () => stopRecording();
  }, [stopRecording]);

  return { isActive, toggleVoiceChat, error, setError, audioLevel };
};
