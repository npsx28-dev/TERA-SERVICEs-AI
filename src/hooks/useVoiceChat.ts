import { useRef, useState, useEffect } from 'react';

export const useVoiceChat = () => {
    const [isActive, setIsActive] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const ws = useRef<WebSocket | null>(null);
    const inputAudioCtx = useRef<AudioContext | null>(null);
    const outputAudioCtx = useRef<AudioContext | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const nextStartTime = useRef<number>(0);

    const pcmToBase64 = (pcmData: Float32Array) => {
        const int16Array = new Int16Array(pcmData.length);
        for (let i = 0; i < pcmData.length; i++) {
            // Convert to 16-bit signed PCM, capping values
            int16Array[i] = Math.max(-1, Math.min(1, pcmData[i])) * 32767;
        }
        const uint8 = new Uint8Array(int16Array.buffer);
        let binary = '';
        const len = uint8.byteLength;
        for (let i = 0; i < len; i++) {
            binary += String.fromCharCode(uint8[i]);
        }
        return btoa(binary);
    };

    const playAudioChunk = async (ctx: AudioContext, base64Audio: string) => {
        try {
            if (ctx.state === 'suspended') {
                await ctx.resume();
            }

            const binary = atob(base64Audio);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
                bytes[i] = binary.charCodeAt(i);
            }

            // Convert raw 16-bit PCM (little-endian) to Float32 range [-1.0, 1.0]
            const numSamples = bytes.length / 2;
            const float32Data = new Float32Array(numSamples);
            const dataView = new DataView(bytes.buffer);

            for (let i = 0; i < numSamples; i++) {
                const sample = dataView.getInt16(i * 2, true);
                float32Data[i] = sample / 32768.0;
            }

            // Create AudioBuffer at 24000Hz (standard Gemini Live output rate)
            const audioBuffer = ctx.createBuffer(1, numSamples, 24000);
            audioBuffer.getChannelData(0).set(float32Data);

            // Precise Audio Synchronization to prevent gaps/overlapping jitter
            let startTime = nextStartTime.current;
            if (startTime < ctx.currentTime) {
                startTime = ctx.currentTime;
            }

            const source = ctx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(ctx.destination);
            source.start(startTime);

            nextStartTime.current = startTime + audioBuffer.duration;
        } catch (e) {
            console.error("Error playing real-time audio chunk:", e);
        }
    };

    const startRecording = async () => {
        setError(null);
        try {
            nextStartTime.current = 0;
            const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
            const wsUrl = `${protocol}//${location.host}/live`;
            ws.current = new WebSocket(wsUrl);

            inputAudioCtx.current = new AudioContext({ sampleRate: 16000 });
            outputAudioCtx.current = new AudioContext({ sampleRate: 24000 });

            // Ensure AudioContexts are active/resumed immediately
            if (inputAudioCtx.current.state === 'suspended') {
                await inputAudioCtx.current.resume();
            }
            if (outputAudioCtx.current.state === 'suspended') {
                await outputAudioCtx.current.resume();
            }

            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamRef.current = stream;
            
            const source = inputAudioCtx.current.createMediaStreamSource(stream);
            const processor = inputAudioCtx.current.createScriptProcessor(4096, 1, 1);
            source.connect(processor);
            processor.connect(inputAudioCtx.current.destination);

            processor.onaudioprocess = (e) => {
                const base64 = pcmToBase64(e.inputBuffer.getChannelData(0));
                if (ws.current?.readyState === WebSocket.OPEN) {
                    ws.current.send(JSON.stringify({ audio: base64 }));
                }
            };

            ws.current.onmessage = (event) => {
                try {
                    const msg = JSON.parse(event.data);
                    if (msg.audio && outputAudioCtx.current) {
                        playAudioChunk(outputAudioCtx.current, msg.audio);
                    }
                } catch (err) {
                    console.error("Error processing websocket message:", err);
                }
            };

            setIsActive(true);
        } catch (err: any) {
            console.error("Failed to start voice chat recording:", err);
            setError(
                "Microphone access failed. If you are using the in-app preview iframe, please open the app in a new tab using the URL above to allow microphone access!"
            );
            stopRecording();
        }
    };

    const stopRecording = () => {
        if (ws.current) {
            ws.current.close();
            ws.current = null;
        }
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
        if (inputAudioCtx.current) {
            inputAudioCtx.current.close();
            inputAudioCtx.current = null;
        }
        if (outputAudioCtx.current) {
            outputAudioCtx.current.close();
            outputAudioCtx.current = null;
        }
        setIsActive(false);
    };

    const toggleVoiceChat = () => {
        if (isActive) {
            stopRecording();
        } else {
            startRecording();
        }
    };

    useEffect(() => {
        return () => stopRecording();
    }, []);

    return { isActive, toggleVoiceChat, error, setError };
};
