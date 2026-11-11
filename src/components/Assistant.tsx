import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
interface AssistantProps {
  response: string;
  isListening: boolean;
  isProcessing: boolean;
  isHighThinking: boolean;
  setIsHighThinking: (val: boolean) => void;
  language: { code: string, label: string, name: string };
  startListening: () => void;
  toggleVoiceChat: () => void;
  isVoiceActive: boolean;
  toggleLang: (e: React.MouseEvent) => void;
  onRefine: (type: 'shorter' | 'details' | 'explain') => void;
  voiceError: string | null;
  setVoiceError: (val: string | null) => void;
}
const Waveform = ({ volume, isActive }: { volume: number, isActive: boolean }) => {
  const bars = [1, 2, 3, 4, 5];
  return (
    <div className="flex items-center gap-1 h-8">
      {bars.map((bar, i) => (
        <motion.div
          key={i}
          className="w-1 bg-accent rounded-full"
          animate={{
            height: isActive ? [10, 20 + Math.random() * 20 + (volume / 2), 10] : 10,
          }}
          transition={{
            repeat: Infinity,
            duration: 0.5,
            delay: i * 0.1,
            ease: "easeInOut"
          }}
        />
      ))}
    </div>
  );
};

const Assistant: React.FC<AssistantProps> = ({
  response,
  isListening,
  isProcessing,
  isHighThinking,
  setIsHighThinking,
  language,
  startListening,
  toggleVoiceChat,
  isVoiceActive,
  toggleLang,
  onRefine,
  voiceError,
  setVoiceError
}) => {
  const { t } = useTranslation();
  const [volume, setVolume] = useState(0);
  const [fftBins, setFftBins] = useState<number[]>(Array(12).fill(0));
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
          const bins = [];
          const step = Math.max(1, Math.floor(dataArray.length / 12));
          for (let i = 0; i < 12; i++) {
            const val = dataArray[i * step] || 0;
            bins.push(val);
            sum += val;
          }
          setFftBins(bins);
          const average = sum / dataArray.length;
          setVolume(average > 10 ? average : 0); // Noise Threshold
          animationId = requestAnimationFrame(update);
        };
        update();
      } catch (err) {
        console.error("Microphone access failed", err);
      }
    };
    startAudio();
    return () => {
      if (animationId) cancelAnimationFrame(animationId);
      if (audioContext) audioContext.close();
    };
  }, [isListening, isVoiceActive]);
   const scale = 1 + (volume / 30);
const eyeScaleY = 1 + (volume / 80);
return (
    <>
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center max-w-2xl mt-12"
      >
        <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold leading-[1.1] mb-4 tracking-[-0.03em]">
          Lifestyle Services <span className="text-accent">Simplified</span>
        </h1>
      </motion.div>
      <div className="relative w-full flex flex-col items-center gap-8">
        <AnimatePresence mode="wait">
          {voiceError && (
            <motion.div
              key="voice-error"
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="w-full max-w-2xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50 p-6 rounded-[24px] shadow-sm flex flex-col items-center text-center gap-4"
            >
              <div className="w-10 h-10 rounded-full bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center text-rose-600 dark:text-rose-400">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div>
                <div className="text-sm font-bold text-rose-800 dark:text-rose-300 uppercase tracking-widest mb-1">Microphone Connection Error</div>
                <p className="text-ink text-sm leading-relaxed font-medium">
                  {voiceError}
                </p>
              </div>
              <div className="flex gap-3 mt-2">
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noreferrer"
                  className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs py-2 px-5 rounded-full shadow transition-all duration-200"
                >
                  Open in New Tab ↗
                </a>
                <button
                  onClick={() => setVoiceError(null)}
                  className="bg-transparent hover:bg-rose-100 dark:hover:bg-rose-900/20 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/30 font-bold text-xs py-2 px-5 rounded-full transition-all duration-200"
                >
                  Dismiss
                </button>
              </div>
            </motion.div>
          )}

          {response && !isListening && !isVoiceActive && !voiceError && (
            <motion.div
              key="assistant-response"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-2xl bg-surface border border-border p-8 rounded-[24px] shadow-sm"
            >
              <div className="text-xs font-bold text-muted uppercase tracking-widest mb-4">AI Personal Assistant</div>
              <p className="text-ink text-lg leading-relaxed font-medium">
                {response}
              </p>
              <div className="flex gap-2 mt-6">
                <button onClick={() => onRefine('shorter')} className="text-[10px] font-bold uppercase tracking-widest text-muted bg-surface/50 px-3 py-1 rounded-full hover:bg-accent/10 hover:text-accent transition-colors">Make it shorter</button>
                <button onClick={() => onRefine('details')} className="text-[10px] font-bold uppercase tracking-widest text-muted bg-surface/50 px-3 py-1 rounded-full hover:bg-accent/10 hover:text-accent transition-colors">Provide more details</button>
                <button onClick={() => onRefine('explain')} className="text-[10px] font-bold uppercase tracking-widest text-muted bg-surface/50 px-3 py-1 rounded-full hover:bg-accent/10 hover:text-accent transition-colors">Explain further</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 3D Animated Interactive Floating AI Shield */}
        <div className="flex flex-col items-center gap-6">
          <motion.div
            onClick={toggleVoiceChat}
            onContextMenu={toggleLang}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = e.clientX - rect.left - rect.width / 2;
              const y = e.clientY - rect.top - rect.height / 2;
              e.currentTarget.style.transform = `perspective(1000px) rotateY(${x / 8}deg) rotateX(${-y / 8}deg)`;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = `perspective(1000px) rotateY(0deg) rotateX(0deg)`;
            }}
            style={{ transition: 'transform 0.2s ease-out', transformStyle: 'preserve-3d' }}
            className="relative group cursor-pointer select-none p-2"
          >
            {/* Main 3D Pure Sound Wave Audio Visualizer (No Image) */}
            <div 
              style={{ transform: 'translateZ(30px)', transformStyle: 'preserve-3d' }}
              className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center overflow-visible"
            >
              {/* Concentric Pulsing Sound Wave Aura Rings */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <motion.div 
                  animate={isVoiceActive || isListening ? {
                    scale: [0.85, 1.25, 0.85],
                    opacity: [0.4, 0.85, 0.4],
                    rotate: 360,
                  } : {
                    scale: [0.95, 1.05, 0.95],
                    opacity: [0.25, 0.45, 0.25],
                    rotate: 360,
                  }}
                  transition={{
                    scale: { duration: isVoiceActive ? 1.2 : 3, repeat: Infinity, ease: "easeInOut" },
                    opacity: { duration: isVoiceActive ? 1.2 : 3, repeat: Infinity, ease: "easeInOut" },
                    rotate: { duration: 25, repeat: Infinity, ease: "linear" }
                  }}
                  className="w-56 h-56 rounded-full border border-pink-300/40 shadow-[0_0_35px_rgba(244,114,182,0.3)] backdrop-blur-sm"
                />
                <motion.div 
                  animate={isVoiceActive || isListening ? {
                    scale: [1, 1.4, 1],
                    opacity: [0.2, 0.7, 0.2],
                    rotate: -360,
                  } : {
                    scale: [0.9, 1.1, 0.9],
                    opacity: [0.15, 0.3, 0.15],
                    rotate: -360,
                  }}
                  transition={{
                    scale: { duration: isVoiceActive ? 1.6 : 4, repeat: Infinity, ease: "easeInOut" },
                    opacity: { duration: isVoiceActive ? 1.6 : 4, repeat: Infinity, ease: "easeInOut" },
                    rotate: { duration: 35, repeat: Infinity, ease: "linear" }
                  }}
                  className="w-64 h-64 rounded-full border border-dashed border-rose-200/50 shadow-[0_0_50px_rgba(251,113,133,0.25)]"
                />
              </div>

              {/* 360-Degree Radial Sound Wave Equalizer Frequency Bars */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                {[...Array(28)].map((_, idx) => {
                  const angle = (idx / 28) * 360;
                  const rad = (angle * Math.PI) / 180;
                  const binVal = fftBins[idx % fftBins.length] || 0;
                  const intensity = (isVoiceActive || isListening) ? Math.max(12, (binVal / 255) * 45) : 8 + Math.sin(idx + Date.now() / 300) * 6;
                  
                  return (
                    <motion.div
                      key={idx}
                      style={{
                        position: 'absolute',
                        transformOrigin: 'bottom center',
                        transform: `rotate(${angle}deg) translateY(-60px)`,
                      }}
                      animate={{
                        height: [intensity, intensity * 1.3, intensity],
                        opacity: (isVoiceActive || isListening) ? [0.7, 1, 0.7] : [0.4, 0.7, 0.4],
                      }}
                      transition={{
                        duration: 0.15 + (idx % 4) * 0.05,
                        repeat: Infinity,
                        ease: "easeOut",
                      }}
                      className="w-1.5 rounded-full bg-gradient-to-t from-pink-400 via-rose-300 to-white shadow-[0_0_12px_rgba(244,114,182,0.8)]"
                    />
                  );
                })}
              </div>

              {/* FFT Frequency Wave Motion Orbiting Pastel Particles (Square 3D Cubes or Round Hearts/Pearls) */}
              <div className="absolute inset-0 pointer-events-none z-15 flex items-center justify-center">
                {[
                  { angle: -120, r: 105, size: 'w-4 h-4' },
                  { angle: -100, r: 120, size: 'w-5 h-5' },
                  { angle: -80, r: 125, size: 'w-6 h-6' },
                  { angle: -60, r: 130, size: 'w-5 h-5' },
                  { angle: -40, r: 120, size: 'w-4 h-4' },
                  { angle: -20, r: 105, size: 'w-3.5 h-3.5' },
                  { angle: 20, r: 105, size: 'w-3.5 h-3.5' },
                  { angle: 40, r: 120, size: 'w-4 h-4' },
                  { angle: 60, r: 130, size: 'w-5 h-5' },
                  { angle: 80, r: 125, size: 'w-6 h-6' },
                  { angle: 100, r: 120, size: 'w-5 h-5' },
                  { angle: 120, r: 105, size: 'w-4 h-4' },
                ].map((block, idx) => {
                  const rad = (block.angle * Math.PI) / 180;
                  const x = Math.sin(rad) * block.r;
                  const baseY = -Math.cos(rad) * block.r;
                  const binVal = fftBins[idx] || 0;
                  const fftDisplacementY = (isVoiceActive || isListening) ? -(binVal / 255) * 28 : 0;

                  return (
                    <motion.div
                      key={idx}
                      style={{
                        position: 'absolute',
                        left: `calc(50% + ${x}px)`,
                        top: `calc(50% + ${baseY}px)`,
                        transformStyle: 'preserve-3d',
                      }}
                      animate={{
                        y: [fftDisplacementY, fftDisplacementY - 6, fftDisplacementY],
                        rotateX: [0, 360],
                        rotateY: [0, 360],
                        scale: (isVoiceActive || isListening) ? [1, 1 + (binVal / 255) * 0.4, 1] : [1, 1.05, 1],
                      }}
                      transition={{
                        y: { duration: 0.15, ease: "easeOut" },
                        rotateX: { repeat: Infinity, duration: 6 + idx * 0.5, ease: "linear" },
                        rotateY: { repeat: Infinity, duration: 8 + idx * 0.5, ease: "linear" },
                        scale: { duration: 0.2 },
                      }}
                      className={`${block.size} rounded-sm bg-gradient-to-tr from-pink-200 via-rose-300 to-indigo-200 border border-white/60 shadow-[0_0_14px_rgba(255,192,203,0.8)] backdrop-blur-sm`}
                    />
                  );
                })}
              </div>

              {/* Central Visualizer Core based on avatarMode */}
              {avatarMode === 'smiley' ? (
                /* Minimalist 3D Animated Smiley Face Avatar */
                <motion.div 
                  animate={isVoiceActive || isListening ? {
                    scale: [1, 1.1 + (volume / 100) * 0.2, 1],
                    rotateZ: [-2, 2, -2],
                    boxShadow: [
                      '0 0 35px rgba(244,114,182,0.7), inset 0 0 25px rgba(255,255,255,0.9)',
                      '0 0 65px rgba(251,113,133,0.95), inset 0 0 40px rgba(255,255,255,1)',
                      '0 0 35px rgba(244,114,182,0.7), inset 0 0 25px rgba(255,255,255,0.9)'
                    ]
                  } : {
                    scale: [1, 1.05, 1],
                    rotateZ: [0, 0, 0],
                    boxShadow: [
                      '0 0 30px rgba(244,114,182,0.5), inset 0 0 20px rgba(255,255,255,0.8)',
                      '0 0 45px rgba(244,114,182,0.75), inset 0 0 30px rgba(255,255,255,0.9)',
                      '0 0 30px rgba(244,114,182,0.5), inset 0 0 20px rgba(255,255,255,0.8)'
                    ]
                  }}
                  transition={{ repeat: Infinity, duration: isVoiceActive ? 0.8 : 3, ease: "easeInOut" }}
                  className="relative z-20 w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-[radial-gradient(ellipse_at_30%_25%,_rgba(255,255,255,1)_0%,_rgba(248,245,252,0.98)_35%,_rgba(225,230,248,0.95)_70%,_rgba(255,215,230,0.9)_100%)] border-[4px] border-[#FF69B4] ring-2 ring-pink-300/60 flex flex-col items-center justify-center backdrop-blur-md cursor-pointer shadow-[0_0_25px_rgba(255,105,180,0.65)] overflow-hidden select-none"
                >
                  {/* Reflective Metallic Glass Sheen Highlights */}
                  <div className="absolute top-1 left-2 right-2 h-11 rounded-full bg-gradient-to-b from-white/95 via-white/50 to-transparent pointer-events-none z-10" />
                  <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/30 to-pink-200/40 pointer-events-none" />

                  {/* Blushing Pink Cheeks */}
                  <div className="absolute inset-x-4 top-[58%] flex justify-between pointer-events-none px-2 z-10">
                    <motion.div 
                      animate={{ scale: isVoiceActive ? [1, 1.3, 1] : [1, 1.1, 1], opacity: [0.6, 0.9, 0.6] }}
                      transition={{ repeat: Infinity, duration: 1.5 }}
                      className="w-5 h-3 rounded-full bg-rose-400/50 blur-[2px] shadow-[0_0_8px_rgba(251,113,133,0.8)]"
                    />
                    <motion.div 
                      animate={{ scale: isVoiceActive ? [1, 1.3, 1] : [1, 1.1, 1], opacity: [0.6, 0.9, 0.6] }}
                      transition={{ repeat: Infinity, duration: 1.5 }}
                      className="w-5 h-3 rounded-full bg-rose-400/50 blur-[2px] shadow-[0_0_8px_rgba(251,113,133,0.8)]"
                    />
                  </div>

                  {/* Minimalist Animated Eyes */}
                  <div className="flex items-center justify-center gap-7 z-20 mb-2">
                    {isVoiceActive || isListening ? (
                      <>
                        {/* Happy Arc Eyes ^ ^ when active */}
                        <motion.svg className="w-6 h-4 text-slate-800" viewBox="0 0 24 16" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round">
                          <path d="M 3,12 Q 12,2 21,12" />
                        </motion.svg>
                        <motion.svg className="w-6 h-4 text-slate-800" viewBox="0 0 24 16" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round">
                          <path d="M 3,12 Q 12,2 21,12" />
                        </motion.svg>
                      </>
                    ) : (
                      <>
                        {/* Minimalist Oval Eyes with Subtle Blink */}
                        <motion.div 
                          animate={{ scaleY: [1, 1, 0.1, 1, 1] }}
                          transition={{ repeat: Infinity, duration: 4, times: [0, 0.9, 0.93, 0.96, 1] }}
                          className="w-3.5 h-4.5 rounded-full bg-slate-800 shadow-sm"
                        />
                        <motion.div 
                          animate={{ scaleY: [1, 1, 0.1, 1, 1] }}
                          transition={{ repeat: Infinity, duration: 4, times: [0, 0.9, 0.93, 0.96, 1] }}
                          className="w-3.5 h-4.5 rounded-full bg-slate-800 shadow-sm"
                        />
                      </>
                    )}
                  </div>

                  {/* Minimalist Dynamic Talking Smile Mouth */}
                  <div className="z-20 flex items-center justify-center mt-1">
                    {isVoiceActive || isListening ? (
                      /* Animated Mouth opening to audio volume */
                      <motion.div 
                        animate={{ 
                          height: [10, Math.max(12, Math.min(26, 10 + (volume / 255) * 20)), 10],
                          width: [24, 28, 24],
                          borderRadius: ["12px", "16px", "12px"]
                        }}
                        transition={{ repeat: Infinity, duration: 0.25, ease: "easeInOut" }}
                        className="bg-slate-800 border-2 border-rose-300 flex items-center justify-center overflow-hidden shadow-inner"
                      >
                        <div className="w-3 h-2 rounded-full bg-rose-300 mt-2" />
                      </motion.div>
                    ) : (
                      /* Cute Minimalist Curved Smile Line */
                      <svg className="w-8 h-4 text-slate-800 filter drop-shadow-sm" viewBox="0 0 32 16" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round">
                        <path d="M 4,4 Q 16,16 28,4" />
                      </svg>
                    )}
                  </div>
                </motion.div>
              ) : (
                /* Sound Wave Audio Orb (Visualizer) */
                <motion.div 
                  animate={isVoiceActive || isListening ? {
                    scale: [1, 1.12 + (volume / 100) * 0.25, 1],
                    boxShadow: [
                      '0 0 30px rgba(244,114,182,0.6), inset 0 0 20px rgba(255,255,255,0.8)',
                      '0 0 60px rgba(251,113,133,0.9), inset 0 0 35px rgba(255,255,255,1)',
                      '0 0 30px rgba(244,114,182,0.6), inset 0 0 20px rgba(255,255,255,0.8)'
                    ]
                  } : {
                    scale: [1, 1.05, 1],
                    boxShadow: [
                      '0 0 25px rgba(244,114,182,0.4), inset 0 0 15px rgba(255,255,255,0.6)',
                      '0 0 35px rgba(244,114,182,0.6), inset 0 0 25px rgba(255,255,255,0.8)',
                      '0 0 25px rgba(244,114,182,0.4), inset 0 0 15px rgba(255,255,255,0.6)'
                    ]
                  }}
                  transition={{ repeat: Infinity, duration: isVoiceActive ? 0.8 : 3, ease: "easeInOut" }}
                  className="relative z-20 w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[radial-gradient(ellipse_at_30%_25%,_rgba(255,255,255,1)_0%,_rgba(248,245,252,0.98)_35%,_rgba(225,230,248,0.95)_70%,_rgba(255,215,230,0.9)_100%)] border-[4px] border-[#FF69B4] ring-2 ring-pink-300/60 flex items-center justify-center backdrop-blur-md cursor-pointer shadow-[0_0_25px_rgba(255,105,180,0.65)]"
                >
                  {/* Internal Fluid Audio Core Glow */}
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-r from-white via-pink-100 to-rose-300 flex items-center justify-center shadow-inner overflow-hidden">
                    <motion.div 
                      animate={{
                        scale: isVoiceActive ? [1, 1.3, 1] : [1, 1.1, 1],
                        opacity: [0.8, 1, 0.8],
                        rotate: [0, 180, 360],
                      }}
                      transition={{ repeat: Infinity, duration: isVoiceActive ? 1 : 4, ease: "easeInOut" }}
                      className="w-full h-full rounded-full bg-gradient-to-br from-pink-300/60 via-rose-400/80 to-purple-400/60 blur-sm"
                    />
                    {/* Central Mic / Audio Icon */}
                    <div className="absolute z-10 flex flex-col items-center justify-center text-white drop-shadow-md">
                      {isVoiceActive || isListening ? (
                        <motion.div
                          animate={{ scale: [1, 1.25, 1] }}
                          transition={{ repeat: Infinity, duration: 0.6 }}
                          className="w-4 h-4 rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,1)]"
                        />
                      ) : (
                        <svg className="w-8 h-8 text-white/90 filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.3)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                        </svg>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Luminous Horizontal Sound Wave Strands weaving across */}
              <div className="absolute inset-0 pointer-events-none z-25 flex items-center justify-center overflow-visible">
                <svg className="w-[130%] h-full overflow-visible" viewBox="0 0 300 150">
                  <defs>
                    <linearGradient id="waveGrad1" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#f472b6" stopOpacity="0" />
                      <stop offset="25%" stopColor="#f472b6" stopOpacity="0.9" />
                      <stop offset="50%" stopColor="#ffffff" stopOpacity="1" />
                      <stop offset="75%" stopColor="#fb7185" stopOpacity="0.9" />
                      <stop offset="100%" stopColor="#f472b6" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="waveGrad2" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#e879f9" stopOpacity="0" />
                      <stop offset="50%" stopColor="#ffffff" stopOpacity="1" />
                      <stop offset="100%" stopColor="#f472b6" stopOpacity="0" />
                    </linearGradient>
                    <filter id="glowWave">
                      <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                      <feMerge>
                        <feMergeNode in="coloredBlur"/>
                        <feMergeNode in="SourceGraphic"/>
                      </feMerge>
                    </filter>
                  </defs>

                  {/* Wave Strand 1 */}
                  <motion.path
                    d="M -30,75 Q 40,40 110,80 T 250,70 T 330,75"
                    fill="none"
                    stroke="url(#waveGrad1)"
                    strokeWidth="3.2"
                    filter="url(#glowWave)"
                    animate={isVoiceActive || isListening ? {
                      d: [
                        "M -30,75 Q 40,20 110,95 T 250,50 T 330,75",
                        "M -30,75 Q 40,105 110,35 T 250,100 T 330,75",
                        "M -30,75 Q 40,20 110,95 T 250,50 T 330,75"
                      ]
                    } : {
                      d: [
                        "M -30,75 Q 40,50 110,80 T 250,65 T 330,75",
                        "M -30,75 Q 40,75 110,60 T 250,85 T 330,75",
                        "M -30,75 Q 40,50 110,80 T 250,65 T 330,75"
                      ]
                    }}
                    transition={{ repeat: Infinity, duration: isVoiceActive ? 1.2 : 3.5, ease: "easeInOut" }}
                  />

                  {/* Wave Strand 2 */}
                  <motion.path
                    d="M -30,75 Q 50,100 130,65 T 260,85 T 330,75"
                    fill="none"
                    stroke="url(#waveGrad2)"
                    strokeWidth="2.5"
                    filter="url(#glowWave)"
                    animate={isVoiceActive || isListening ? {
                      d: [
                        "M -30,75 Q 50,115 130,40 T 260,105 T 330,75",
                        "M -30,75 Q 50,30 130,100 T 260,45 T 330,75",
                        "M -30,75 Q 50,115 130,40 T 260,105 T 330,75"
                      ]
                    } : {
                      d: [
                        "M -30,75 Q 50,85 130,65 T 260,82 T 330,75",
                        "M -30,75 Q 50,60 130,85 T 260,68 T 330,75",
                        "M -30,75 Q 50,85 130,65 T 260,82 T 330,75"
                      ]
                    }}
                    transition={{ repeat: Infinity, duration: isVoiceActive ? 1.5 : 4.5, ease: "easeInOut" }}
                  />
                </svg>

                {/* Floating Wave Particles */}
                {[...Array(12)].map((_, i) => (
                  <motion.div
                    key={i}
                    style={{
                      position: 'absolute',
                      top: `${38 + (i % 6) * 6}%`,
                    }}
                    initial={{ left: '-10%', opacity: 0, scale: 0.5 }}
                    animate={{
                      left: '110%',
                      opacity: [0, 0.95, 0.95, 0],
                      scale: [0.5, 1.4, 0.5],
                    }}
                    transition={{
                      repeat: Infinity,
                      duration: 2 + (i % 4) * 0.4,
                      delay: i * 0.18,
                      ease: "easeInOut",
                    }}
                    className="w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,1),0_0_20px_rgba(244,114,182,1)]"
                  />
                ))}
              </div>

              {/* Active Voice Expanding Sound Wave Ripples */}
              {(isVoiceActive || isListening) && (
                <>
                  <motion.div 
                    initial={{ scale: 0.8, opacity: 0.9 }}
                    animate={{ scale: 1.6, opacity: 0 }}
                    transition={{ repeat: Infinity, duration: 1.4, ease: "easeOut" }}
                    className="absolute inset-0 rounded-full border-2 border-pink-300/80 shadow-[0_0_20px_rgba(244,114,182,0.8)] pointer-events-none"
                  />
                  <motion.div 
                    initial={{ scale: 0.6, opacity: 1 }}
                    animate={{ scale: 2.0, opacity: 0 }}
                    transition={{ repeat: Infinity, duration: 1.8, ease: "easeOut", delay: 0.3 }}
                    className="absolute inset-0 rounded-full border border-rose-200/70 blur-[1px] pointer-events-none"
                  />
                </>
              )}
            </div>

            {/* Floating 3D Standalone Subtext "AI CONCIERGE" Below */}
            <div 
              style={{ transform: 'translateZ(40px)', transformStyle: 'preserve-3d' }} 
              className="absolute -bottom-6 left-0 right-0 flex justify-center items-center gap-2 z-20 pointer-events-none"
            >
              <motion.span
                animate={{
                  y: [0, 4, 0],
                  scale: [1, 1.04, 1],
                }}
                transition={{ repeat: Infinity, duration: 2.5, ease: "easeInOut" }}
                className="text-xs font-black tracking-[0.3em] uppercase bg-gradient-to-r from-pink-200 via-rose-300 to-pink-100 bg-clip-text text-transparent drop-shadow-md"
              >
                AI CONCIERGE
              </motion.span>
            </div>
          </motion.div>


          {/* Status and Toggle Controls */}
          <div className="flex flex-col items-center gap-4">
            <Waveform volume={volume} isActive={isVoiceActive} />
            <motion.div 
              animate={isVoiceActive ? { opacity: [0.5, 1, 0.5] } : { opacity: 1 }}
              className="flex items-center gap-3 bg-surface border border-border px-6 py-3 rounded-full shadow-sm"
            >
              <div className={`w-2 h-2 rounded-full ${isVoiceActive ? "bg-accent animate-pulse" : isProcessing ? "bg-amber-400" : "bg-success"}`} />
              <span className="text-xs font-bold text-ink uppercase tracking-widest">
                {isVoiceActive ? t('assistant.listening', { label: language.label }) : isProcessing ? t('assistant.processing') : t('assistant.ready')}
              </span>
            </motion.div>

            {/* High Thinking Toggle */}
            <div className="flex items-center gap-4 mt-2">
              <label className="flex items-center cursor-pointer gap-3 p-2 px-4 rounded-xl bg-surface/50 border border-border/50 hover:bg-surface transition-colors">
                <span className="text-[10px] font-bold uppercase tracking-widest text-muted">High Thinking</span>
                <div className="relative">
                  <input 
                    type="checkbox" 
                    className="sr-only" 
                    checked={isHighThinking}
                    onChange={(e) => setIsHighThinking(e.target.checked)}
                  />
                  <div className={`w-10 h-5 rounded-full transition-colors ${isHighThinking ? "bg-accent" : "bg-muted/30"}`} />
                  <motion.div 
                    animate={{ x: isHighThinking ? 20 : 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    className="absolute top-1 left-1 w-3 h-3 bg-white rounded-full shadow-sm"
                  />
                </div>
              </label>
              
              <button 
                onClick={toggleLang}
                className="text-[10px] font-bold uppercase tracking-widest text-accent p-2 px-4 rounded-xl bg-accent/5 border border-accent/20 hover:bg-accent/10 transition-colors"
              >
                Lang: {language.label} ({language.name})
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Assistant;
