import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Mic, MicOff, AudioWaveform, Smile } from 'lucide-react';

interface AiVoiceWidgetProps {
  isListening: boolean;
  isVoiceActive: boolean;
  isAssistantActive: boolean;
  toggleVoiceChat: () => void;
  toggleLang: (e: React.MouseEvent) => void;
  onOpenAssistant: () => void;
}

const AiVoiceWidget: React.FC<AiVoiceWidgetProps> = ({
  isListening,
  isVoiceActive,
  isAssistantActive,
  toggleVoiceChat,
  toggleLang,
  onOpenAssistant,
}) => {
  const [volume, setVolume] = useState(0);
  const [avatarMode, setAvatarMode] = useState<'smiley' | 'wave'>('smiley');

  useEffect(() => {
    if (!isListening && !isVoiceActive) return;
    let audioContext: AudioContext;
    let analyser: AnalyserNode;
    let dataArray: Uint8Array;
    let source: MediaStreamAudioSourceNode;
    let animationId: number;
    const startAudio = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 64;
        source = audioContext.createMediaStreamSource(stream);
        source.connect(analyser);

        dataArray = new Uint8Array(analyser.frequencyBinCount);

        const update = () => {
          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i] || 0;
          }
          const average = sum / dataArray.length;
          setVolume(average > 10 ? average : 0);
          animationId = requestAnimationFrame(update);
        };
        update();
      } catch (err) {
        console.error('Microphone access failed', err);
      }
    };
    startAudio();
    return () => {
      if (animationId) cancelAnimationFrame(animationId);
      if (audioContext) audioContext.close();
    };
  }, [isListening, isVoiceActive]);

  const activeSpeaking = isVoiceActive || isListening;

  return (
    <div
      className={`px-3.5 py-2.5 rounded-xl border transition-all flex items-center justify-between gap-2.5 min-w-0 ${
        activeSpeaking || isAssistantActive
          ? 'glass-card border-accent'
          : 'bg-white/45 dark:bg-white/5 backdrop-blur-[12px] border-border/70 hover:border-border hover:bg-white/70 dark:hover:bg-white/10'
      }`}
    >
      {/* Left: Compact Animated AI Orb (click to talk, right-click to switch language) */}
      <button
        type="button"
        onClick={toggleVoiceChat}
        onContextMenu={toggleLang}
        title={activeSpeaking ? 'แตะเพื่อหยุดคุยด้วยเสียง' : 'แตะเพื่อคุยด้วยเสียงกับ TERA AI'}
        aria-label={activeSpeaking ? 'หยุดการคุยด้วยเสียง' : 'เริ่มคุยด้วยเสียงกับ TERA AI'}
        className="relative shrink-0 cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-accent rounded-full"
      >
        {avatarMode === 'smiley' ? (
          <motion.div
            animate={
              activeSpeaking
                ? { scale: [1, 1.08 + (volume / 100) * 0.15, 1] }
                : { scale: [1, 1.03, 1] }
            }
            transition={{ repeat: Infinity, duration: activeSpeaking ? 0.7 : 3, ease: 'easeInOut' }}
            className={`w-10 h-10 rounded-full bg-[radial-gradient(ellipse_at_30%_25%,_rgba(255,255,255,1)_0%,_rgba(239,246,255,0.98)_45%,_rgba(243,232,255,0.92)_100%)] border-2 flex flex-col items-center justify-center shadow-sm ${
              activeSpeaking ? 'border-rose-500 ring-2 ring-rose-500/25' : 'border-accent ring-2 ring-accent/15'
            }`}
          >
            <div className="flex items-center justify-center gap-1.5 mb-0.5">
              <span className="w-1 h-1.5 rounded-full bg-slate-800" />
              <span className="w-1 h-1.5 rounded-full bg-slate-800" />
            </div>
            <svg className="w-3.5 h-1.5 text-slate-800" viewBox="0 0 24 12" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
              <path d="M 4,3 Q 12,11 20,3" />
            </svg>
          </motion.div>
        ) : (
          <motion.div
            animate={activeSpeaking ? { scale: [1, 1.1 + (volume / 100) * 0.15, 1] } : { scale: [1, 1.03, 1] }}
            transition={{ repeat: Infinity, duration: activeSpeaking ? 0.7 : 3, ease: 'easeInOut' }}
            className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-600 via-indigo-500 to-pink-500 border-2 border-white/80 flex items-center justify-center shadow-sm text-white"
          >
            <AudioWaveform size={17} />
          </motion.div>
        )}
      </button>

      {/* Center: AI Mode Info (click to open AI Concierge view) */}
      <button
        type="button"
        onClick={onOpenAssistant}
        className="flex-1 min-w-0 text-left cursor-pointer"
      >
        <div className={`text-xs font-bold truncate ${activeSpeaking || isAssistantActive ? 'text-accent' : 'text-ink'}`}>
          TERA AI · ผู้ช่วยอัจฉริยะ
        </div>
        <div className="text-[11px] text-muted truncate">
          {activeSpeaking ? 'กำลังรับฟังเสียงของคุณ...' : 'คุยด้วยเสียง หรือพิมพ์ถาม AI'}
        </div>
      </button>

      {/* Right: Avatar/Wave style switch + Voice Talk button */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => setAvatarMode(avatarMode === 'smiley' ? 'wave' : 'smiley')}
          className="p-1.5 rounded-lg border border-border/70 bg-bg/70 text-muted hover:text-ink transition-colors cursor-pointer"
          title={avatarMode === 'smiley' ? 'สลับเป็นไอคอนคลื่นเสียง' : 'สลับเป็นอวตาร'}
          aria-label="สลับรูปแบบอวตาร"
        >
          {avatarMode === 'smiley' ? <AudioWaveform size={13} /> : <Smile size={13} />}
        </button>

        <button
          type="button"
          onClick={toggleVoiceChat}
          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            activeSpeaking
              ? 'bg-rose-600 hover:bg-rose-700 text-white'
              : 'bg-accent hover:opacity-90 text-white'
          }`}
        >
          {activeSpeaking ? <MicOff size={12} /> : <Mic size={12} />}
          <span>{activeSpeaking ? 'หยุด' : 'คุยเสียง'}</span>
        </button>
      </div>
    </div>
  );
};

export default AiVoiceWidget;
