import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';

export const VoiceChat: React.FC = () => {
    const [isActive, setIsActive] = useState(false);
    const ws = useRef<WebSocket | null>(null);
    const inputAudioCtx = useRef<AudioContext | null>(null);
    const outputAudioCtx = useRef<AudioContext | null>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const pcmToBase64 = (pcmData: Float32Array) => {
        const int16Array = new Int16Array(pcmData.length);
        for (let i = 0; i < pcmData.length; i++) {
            int16Array[i] = Math.max(-1, Math.min(1, pcmData[i])) * 32767;
        }
        return btoa(String.fromCharCode(...new Uint8Array(int16Array.buffer)));
    };

    const pcmToWav = (pcmData: ArrayBuffer) => {
        const wav = new DataView(new ArrayBuffer(44 + pcmData.byteLength));
        
        // RIFF header
        wav.setUint32(0, 0x52494646, false); // "RIFF"
        wav.setUint32(4, 36 + pcmData.byteLength, true); // Size
        wav.setUint32(8, 0x57415645, false); // "WAVE"
        
        // fmt chunk
        wav.setUint32(12, 0x666d7420, false); // "fmt "
        wav.setUint32(16, 16, true); // Chunk size
        wav.setUint16(20, 1, true); // Audio format (PCM)
        wav.setUint16(22, 1, true); // Channels
        wav.setUint32(24, 16000, true); // Sample rate
        wav.setUint32(28, 32000, true); // Byte rate
        wav.setUint16(32, 2, true); // Block align
        wav.setUint16(34, 16, true); // Bits per sample
        
        // data chunk
        wav.setUint32(36, 0x64617461, false); // "data"
        wav.setUint32(40, pcmData.byteLength, true);
        
        new Uint8Array(wav.buffer, 44).set(new Uint8Array(pcmData));
        return wav.buffer;
    };

    const playAudioChunk = async (ctx: AudioContext, base64Audio: string) => {
        const binary = atob(base64Audio);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        
        const wavBuffer = pcmToWav(bytes.buffer);
        const audioBuffer = await ctx.decodeAudioData(wavBuffer);
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(ctx.destination);
        source.start();
    };

    const startRecording = async () => {
        const wsUrl = `ws://${location.host}/live`; // Not sure if this path is right yet
        ws.current = new WebSocket(wsUrl);

        inputAudioCtx.current = new AudioContext({ sampleRate: 16000 });
        outputAudioCtx.current = new AudioContext({ sampleRate: 24000 });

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
            const msg = JSON.parse(event.data);
            if (msg.audio) {
                console.log("Received audio chunk, size:", msg.audio.length);
                playAudioChunk(outputAudioCtx.current!, msg.audio);
            }
        };
        setIsActive(true);
    };

    const stopRecording = () => {
        ws.current?.close();
        streamRef.current?.getTracks().forEach(track => track.stop());
        inputAudioCtx.current?.close();
        outputAudioCtx.current?.close();
        setIsActive(false);
    };

    useEffect(() => {
        return () => stopRecording();
    }, []);

    return (
        <button onClick={isActive ? stopRecording : startRecording} className="p-4 bg-accent text-white rounded-full">
            {isActive ? <MicOff /> : <Mic />}
        </button>
    );
};
