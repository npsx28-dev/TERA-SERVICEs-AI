import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { motion } from 'motion/react';
import {
  ArrowRight,
  AudioWaveform,
  CalendarCheck2,
  CloudSun,
  Compass,
  Globe,
  Layers,
  MessageSquareText,
  Mic,
  MicOff,
  TrendingUp,
} from 'lucide-react';
import { WeatherAdvisory } from '../types';
import { PROPERTIES, SERVICES } from '../constants/properties';
import heroCharacterImg from '../assets/images/tera_suite_3d_character_transparent.png';

interface HeroSectionProps {
  isVoiceActive: boolean;
  isListening: boolean;
  voiceVolume?: number;
  languageLabel?: string;
  syncedEventsCount: number;
  reservationsCount: number;
  voiceError?: string | null;
  onDismissVoiceError?: () => void;
  onExploreTera: () => void;
  onDiscoverPlatform: () => void;
  onToggleVoiceChat: () => void;
  onToggleLang: (e: React.MouseEvent) => void;
  onOpenWorkspaceTab: (tab: string, role?: 'customer' | 'partner' | 'provider') => void;
}

const HeroSection: React.FC<HeroSectionProps> = ({
  isVoiceActive,
  isListening,
  voiceVolume = 0,
  languageLabel = 'TH',
  syncedEventsCount,
  reservationsCount,
  voiceError,
  onDismissVoiceError,
  onExploreTera,
  onDiscoverPlatform,
  onToggleVoiceChat,
  onToggleLang,
  onOpenWorkspaceTab,
}) => {
  const [weather, setWeather] = useState<WeatherAdvisory | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [showWaveView, setShowWaveView] = useState(false);
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0 });

  useEffect(() => {
    let active = true;
    axios
      .get<WeatherAdvisory>('/api/weather/advisory', { params: { city: 'Phuket' } })
      .then((res) => {
        if (
          active &&
          res.data &&
          typeof res.data === 'object' &&
          typeof res.data.temperatureC === 'number' &&
          typeof res.data.city === 'string'
        ) {
          setWeather(res.data);
        }
      })
      .catch(() => {
        // Non-blocking fallback
      });
    return () => {
      active = false;
    };
  }, []);

  const speaking = isVoiceActive || isListening;
  const voiceScale = speaking ? 1 + Math.min(0.05, (voiceVolume / 100) * 0.06) : 1;

  const handleCharacterMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rotateX: Number((-y * 10).toFixed(2)),
      rotateY: Number((x * 16).toFixed(2)),
    });
  };

  const handleCharacterMouseLeave = () => {
    setTilt({ rotateX: 0, rotateY: 0 });
  };

  return (
    <section
      id="hero-top"
      className="relative w-full overflow-hidden bg-gradient-to-b from-[#FBECEF] via-[#F9E2E8] to-[#FBECEF] dark:from-[#0C0822] dark:via-[#150E3C] dark:to-[#0C0822] border-b border-border/80"
    >
      {/* Soft Nude Pink / Midnight-Violet Backdrop + Neon Pink & Electric Cyan Geometric Accents */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 left-[8%] w-[460px] h-[460px] rounded-full bg-[#F7CDD9]/60 dark:bg-[#FF2E93]/18 blur-3xl" />
        <div className="absolute top-12 right-[6%] w-[460px] h-[460px] rounded-full bg-[#BAE6FD]/35 dark:bg-[#22D3EE]/14 blur-3xl" />
        <div className="absolute bottom-0 right-[25%] w-[380px] h-[380px] rounded-full bg-[#E9D5FF]/45 dark:bg-[#8B5CF6]/20 blur-3xl" />
        <div className="absolute -bottom-14 left-[28%] w-[380px] h-[380px] rounded-full bg-[#FBCFE8]/50 dark:bg-[#FF2E93]/14 blur-3xl" />

        {/* Subtle Neon Geometric Wireframe Triangles & Diagonal Light Beams (Visible in both Nude Pink & Dark Mode) */}
        <svg
          className="absolute inset-0 w-full h-full opacity-40 dark:opacity-55"
          viewBox="0 0 1440 760"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <linearGradient id="neonBeamPink" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FF2E93" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#C084FC" stopOpacity="0.15" />
            </linearGradient>
            <linearGradient id="neonBeamCyan" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.15" />
            </linearGradient>
            <filter id="neonBlur" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {/* Top-left neon pink triangle */}
          <polygon
            points="65,40 190,110 82,205"
            stroke="#FF2E93"
            strokeWidth="2"
            strokeOpacity="0.65"
            filter="url(#neonBlur)"
          />
          {/* Top-right electric cyan triangle */}
          <polygon
            points="1240,65 1385,120 1280,225"
            stroke="#06B6D4"
            strokeWidth="2"
            strokeOpacity="0.6"
            filter="url(#neonBlur)"
          />
          {/* Bottom-right inverted neon pink & cyan triangles */}
          <polygon
            points="1165,610 1335,535 1295,705"
            stroke="#06B6D4"
            strokeWidth="2"
            strokeOpacity="0.55"
            filter="url(#neonBlur)"
          />
          <polygon
            points="675,690 790,575 840,725"
            stroke="#FF2E93"
            strokeWidth="2"
            strokeOpacity="0.5"
            filter="url(#neonBlur)"
          />
          {/* Diagonal laser beams */}
          <line x1="-40" y1="540" x2="210" y2="330" stroke="url(#neonBeamCyan)" strokeWidth="2.5" filter="url(#neonBlur)" />
          <line x1="-20" y1="590" x2="175" y2="425" stroke="url(#neonBeamPink)" strokeWidth="2" filter="url(#neonBlur)" />
          <line x1="1260" y1="310" x2="1490" y2="110" stroke="url(#neonBeamPink)" strokeWidth="2.5" filter="url(#neonBlur)" />
          <line x1="1305" y1="355" x2="1505" y2="180" stroke="url(#neonBeamCyan)" strokeWidth="2" filter="url(#neonBlur)" />
          {/* Luminous spheres */}
          <circle cx="965" cy="95" r="24" fill="url(#neonBeamCyan)" fillOpacity="0.28" />
          <circle cx="620" cy="145" r="10" fill="#FF2E93" fillOpacity="0.4" />
          <circle cx="1365" cy="450" r="16" fill="#06B6D4" fillOpacity="0.3" />
        </svg>
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-center">
          {/* Left Column: Headline, Copy & CTAs */}
          <div className="lg:col-span-5 space-y-7 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-muted mx-auto lg:mx-0">
              <span className="text-[#E11D74] dark:text-[#FF2E93] font-bold">TERA SERVICEs AI</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#0891B2] dark:text-[#22D3EE]">Intelligent Digital Workspace</span>
            </div>

            <h1
              className="text-4xl sm:text-5xl lg:text-[3.85rem] font-extrabold tracking-tight text-ink leading-[1.08]"
              style={{ textWrap: 'balance' } as React.CSSProperties}
            >
              One Intelligent Workspace.{' '}
              <span className="bg-gradient-to-r from-[#E11D74] via-[#A855F7] to-[#0891B2] dark:from-[#FF2E93] dark:via-[#C084FC] dark:to-[#22D3EE] bg-clip-text text-transparent">
                Infinite Possibilities.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-muted leading-relaxed max-w-xl mx-auto lg:mx-0">
              Discover a smarter way to connect your workflows, manage stays and lifestyle services,
              and experience AI-powered productivity with TERA SERVICEs AI.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3.5 pt-1">
              <button
                type="button"
                onClick={onExploreTera}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gradient-to-r from-[#E11D74] via-[#FF2E93] to-[#9333EA] hover:opacity-95 text-white text-sm sm:text-base font-semibold shadow-lg shadow-pink-500/25 dark:shadow-[0_0_28px_rgba(255,46,147,0.45)] transition-all hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Explore TERA</span>
                <ArrowRight size={17} />
              </button>

              <button
                type="button"
                onClick={onDiscoverPlatform}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#FFF8F9]/90 dark:bg-[#151038]/80 hover:bg-[#FFF8F9] dark:hover:bg-[#1D154B] border border-[#ECC8D4] dark:border-[#22D3EE]/40 hover:border-[#0891B2]/55 dark:hover:border-[#22D3EE]/80 text-ink text-sm sm:text-base font-semibold transition-all hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Discover the Platform</span>
              </button>
            </div>

            {/* Verified Capability Summary Strip */}
            <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-x-3 gap-y-1.5 text-xs font-medium text-muted">
              <span>AI Concierge & Live Voice</span>
              <span aria-hidden="true">·</span>
              <span>Pre-Trip Weather Advisory</span>
              <span aria-hidden="true">·</span>
              <span>OTA & Calendar Sync</span>
              <span aria-hidden="true">·</span>
              <span>3D Property Maps</span>
            </div>
          </div>

          {/* Right Showcase: Strict Three-Column CSS Grid Layout (Left Cards | Center Robot | Right Cards) */}
          <div className="lg:col-span-7 relative flex flex-col items-center w-full">
            <div className="relative w-full">
              {/* Soft Ambient Radial Glow Behind Center Showcase */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-6 rounded-full blur-3xl transition-opacity duration-300 ${
                  speaking
                    ? 'bg-gradient-to-tr from-[#FF2E93]/40 via-[#C084FC]/30 to-[#22D3EE]/35 opacity-100'
                    : 'bg-gradient-to-tr from-[#FBCFE8]/70 via-[#E9D5FF]/50 to-[#BAE6FD]/45 dark:from-[#FF2E93]/28 dark:via-[#8B5CF6]/22 dark:to-[#22D3EE]/25 opacity-90'
                }`}
              />

              {/* Three-Column CSS Grid: Stacks vertically on mobile (center robot first), 3 balanced columns on md+ */}
              <div className="relative z-10 w-full grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(215px,265px)_minmax(0,1fr)] gap-5 lg:gap-4 xl:gap-6 items-center">
                {/* LEFT COLUMN: AI Workspace + Data Intelligence */}
                <div className="order-2 md:order-1 grid grid-cols-1 sm:grid-cols-2 md:flex md:flex-col gap-4 xl:gap-5 min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenWorkspaceTab('assistant', 'customer')}
                    className="glass-card border border-[#ECC8D4] dark:border-[#C084FC]/30 rounded-[22px] p-4 xl:p-5 w-full min-h-[110px] text-left flex items-center gap-3 shadow-[0_8px_24px_rgba(225,29,116,0.08)] hover:-translate-y-0.5 hover:border-[#E11D74]/55 dark:hover:border-[#FF2E93]/70 transition-all duration-200 cursor-pointer min-w-0"
                  >
                    <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FF2E93] to-[#9333EA] text-white flex items-center justify-center shrink-0 shadow-sm shadow-pink-500/20">
                      <MessageSquareText size={18} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-ink">AI Workspace</span>
                      <span className="block text-xs text-muted mt-0.5">
                        {speaking ? 'Voice session active' : 'Open Text & Chat AI'}
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenWorkspaceTab('marketplace', 'customer')}
                    className="glass-card border border-[#ECC8D4] dark:border-[#C084FC]/30 rounded-[22px] p-4 xl:p-5 w-full min-h-[110px] text-left flex flex-col justify-center gap-2 shadow-[0_8px_24px_rgba(225,29,116,0.08)] hover:-translate-y-0.5 hover:border-[#C084FC]/70 dark:hover:border-[#C084FC]/80 transition-all duration-200 cursor-pointer min-w-0"
                  >
                    <div className="flex items-center justify-between gap-2 w-full min-w-0">
                      <span className="text-sm font-bold text-ink flex items-center gap-1.5 min-w-0">
                        <TrendingUp size={14} className="text-[#E11D74] dark:text-[#FF2E93] shrink-0" />
                        <span className="truncate">Data Intelligence</span>
                      </span>
                      <span className="text-xs font-mono font-semibold text-ink tabular-nums shrink-0">
                        {PROPERTIES.length + SERVICES.length}
                      </span>
                    </div>
                    <svg viewBox="0 0 180 28" className="w-full h-6 overflow-visible" aria-hidden="true">
                      <defs>
                        <linearGradient id="teraHeroSpark" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#FF2E93" />
                          <stop offset="50%" stopColor="#C084FC" />
                          <stop offset="100%" stopColor="#22D3EE" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M 2 22 Q 32 18 52 13 T 102 11 T 144 6 T 178 3"
                        fill="none"
                        stroke="url(#teraHeroSpark)"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="text-xs text-muted">
                      Dynamic pricing & {reservationsCount} active
                    </span>
                  </button>
                </div>

                {/* CENTER COLUMN: Dedicated TERA AI 3D Character (No white box, no perpetual bobbing, natural 3D pointer tilt) */}
                <div
                  onMouseMove={handleCharacterMouseMove}
                  onMouseLeave={handleCharacterMouseLeave}
                  className="order-1 md:order-2 flex flex-col items-center justify-center min-w-0 py-2"
                >
                  <div className="w-full flex flex-col items-center">
                    <button
                      type="button"
                      onClick={onToggleVoiceChat}
                      onContextMenu={onToggleLang}
                      title={speaking ? 'แตะที่ตัวละครเพื่อหยุดคุยด้วยเสียง' : 'แตะที่ตัวละครเพื่อคุยด้วยเสียงกับ TERA AI (คลิกขวาเปลี่ยนภาษา)'}
                      aria-label={speaking ? 'หยุดการคุยด้วยเสียงกับ TERA AI' : 'เริ่มคุยด้วยเสียงกับ TERA AI'}
                      className="relative w-full flex items-center justify-center cursor-pointer group focus-visible:outline-2 focus-visible:outline-accent rounded-3xl"
                    >
                      {showWaveView ? (
                        <div className="w-52 h-52 sm:w-56 sm:h-56 my-10 rounded-full flex flex-col items-center justify-center gap-3 p-5 bg-gradient-to-br from-[#FF2E93] via-[#9333EA] to-[#06B6D4] text-white shadow-[0_20px_48px_rgba(225,29,116,0.28)] border border-white/30">
                          <motion.div
                            animate={speaking ? { scale: [1, 1.12, 1] } : { scale: 1 }}
                            transition={{ repeat: speaking ? Infinity : 0, duration: 0.8 }}
                            className="w-16 h-16 rounded-full bg-white/15 backdrop-blur-md border border-white/35 flex items-center justify-center"
                          >
                            <AudioWaveform size={32} />
                          </motion.div>
                          <div className="text-center space-y-1">
                            <div className="text-sm font-bold">
                              {speaking ? 'กำลังรับฟังเสียงของคุณ...' : 'TERA SERVICEs AI Live Voice'}
                            </div>
                            <div className="text-[11px] text-white/90">
                              แตะเพื่อ{speaking ? 'หยุดสนทนา' : 'เริ่มคุยด้วยเสียง'} · {languageLabel}
                            </div>
                          </div>
                        </div>
                      ) : !imgFailed ? (
                        <div
                          style={{
                            transform: `perspective(900px) rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg) scale(${voiceScale})`,
                            transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
                          }}
                          className="flex items-center justify-center will-change-transform"
                        >
                          <img
                            src={heroCharacterImg}
                            alt="TERA SERVICEs AI 3D Companion Character — คลิกเพื่อคุยด้วยเสียง"
                            referrerPolicy="no-referrer"
                            onError={() => setImgFailed(true)}
                            className={`h-[340px] sm:h-[380px] xl:h-[430px] w-auto object-contain select-none ${
                              speaking
                                ? 'drop-shadow-[0_22px_38px_rgba(225,29,116,0.34)] dark:drop-shadow-[0_22px_42px_rgba(34,211,238,0.38)]'
                                : 'drop-shadow-[0_20px_30px_rgba(43,25,33,0.16)] dark:drop-shadow-[0_22px_36px_rgba(192,132,252,0.26)]'
                            }`}
                          />
                        </div>
                      ) : (
                        <div className="w-52 h-64 rounded-3xl flex flex-col items-center justify-center gap-3 p-6 glass-card border">
                          <Compass size={48} className="text-[#E11D74] dark:text-[#22D3EE]" />
                          <span className="text-sm font-bold text-ink text-center">TERA SERVICEs AI Companion</span>
                        </div>
                      )}

                      {speaking && !showWaveView && (
                        <div className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#E11D74]/95 dark:bg-[#130D34]/95 dark:border dark:border-[#22D3EE]/50 text-white text-[11px] font-semibold backdrop-blur-md shadow-md whitespace-nowrap">
                          <AudioWaveform size={13} className="dark:text-[#22D3EE]" />
                          <span>กำลังรับฟัง...</span>
                          <span className="tabular-nums dark:text-[#FF7AC6]">{languageLabel}</span>
                        </div>
                      )}
                    </button>

                    {/* Soft Ambient Ground Shadow Oval Beneath Feet */}
                    {!showWaveView && (
                      <div
                        aria-hidden="true"
                        className="w-32 h-3.5 -mt-2 rounded-full bg-[#B56982]/22 dark:bg-[#22D3EE]/20 blur-md pointer-events-none"
                      />
                    )}
                  </div>

                  {/* Clean Voice & Language Control Bar Under Robot */}
                  <div className="mt-3 px-3.5 py-2 glass-card rounded-full border border-[#ECC8D4] dark:border-[#C084FC]/35 shadow-[0_8px_22px_rgba(225,29,116,0.1)] flex items-center justify-between gap-2.5 w-auto min-w-[275px] max-w-[320px]">
                    <button
                      type="button"
                      onClick={() => onOpenWorkspaceTab('assistant', 'customer')}
                      className="shrink-0 pl-1 text-left cursor-pointer hover:opacity-80 transition-opacity"
                    >
                      <div className="text-[11px] font-bold text-[#E11D74] dark:text-[#FF7AC6] whitespace-nowrap leading-tight">
                        TERA AI
                      </div>
                      <div className="text-[10px] text-muted whitespace-nowrap leading-tight">
                        {speaking ? 'แตะเพื่อหยุด' : 'ผู้ช่วยเสียง'}
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={onToggleLang}
                        className="px-2 py-1 rounded-full border border-border bg-[#FFF8F9] dark:bg-[#1D154B] text-[10px] font-bold text-ink hover:border-[#E11D74]/50 dark:hover:border-[#22D3EE]/60 transition-colors cursor-pointer flex items-center gap-1"
                        title="เปลี่ยนภาษาผู้ช่วย AI"
                        aria-label="เปลี่ยนภาษาผู้ช่วย AI"
                      >
                        <Globe size={11} className="text-[#0891B2] dark:text-[#22D3EE]" />
                        <span>{languageLabel}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowWaveView((v) => !v)}
                        className={`p-1.5 rounded-full border transition-colors cursor-pointer ${
                          showWaveView
                            ? 'bg-[#F9DFE6] dark:bg-[#22D3EE]/20 border-[#E11D74] dark:border-[#22D3EE] text-[#E11D74] dark:text-[#22D3EE]'
                            : 'border-border bg-[#FFF8F9] dark:bg-[#1D154B] text-muted hover:text-ink'
                        }`}
                        title={showWaveView ? 'แสดงตัวละคร 3 มิติ' : 'สลับเป็นหน้าจอคลื่นเสียง'}
                        aria-label="สลับมุมมองคลื่นเสียง"
                      >
                        <AudioWaveform size={12} />
                      </button>

                      <button
                        type="button"
                        onClick={onToggleVoiceChat}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          speaking
                            ? 'bg-[#0891B2] hover:bg-[#0E7490] dark:bg-[#22D3EE] dark:text-[#0C0822] text-white'
                            : 'bg-gradient-to-r from-[#E11D74] to-[#9333EA] hover:opacity-95 text-white'
                        }`}
                      >
                        {speaking ? <MicOff size={11} /> : <Mic size={11} />}
                        <span>{speaking ? 'หยุด' : 'คุยเสียง'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* RIGHT COLUMN: Smart Dashboard + Connected Services */}
                <div className="order-3 md:order-3 grid grid-cols-1 sm:grid-cols-2 md:flex md:flex-col gap-4 xl:gap-5 min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenWorkspaceTab('calendar', 'partner')}
                    className="glass-card border border-[#ECC8D4] dark:border-[#C084FC]/30 rounded-[22px] p-4 xl:p-5 w-full min-h-[110px] text-left flex flex-col justify-center gap-2.5 shadow-[0_8px_24px_rgba(8,145,178,0.08)] hover:-translate-y-0.5 hover:border-[#0891B2]/60 dark:hover:border-[#22D3EE]/70 transition-all duration-200 cursor-pointer min-w-0"
                  >
                    <div className="flex items-center justify-between gap-2 w-full min-w-0">
                      <span className="text-sm font-bold text-ink flex items-center gap-1.5 min-w-0">
                        <CalendarCheck2 size={14} className="text-[#0891B2] dark:text-[#22D3EE] shrink-0" />
                        <span className="truncate">Smart Dashboard</span>
                      </span>
                      <span className="text-xs font-mono font-semibold text-[#E11D74] dark:text-[#FF7AC6] tabular-nums shrink-0">
                        {syncedEventsCount} synced
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted w-full pt-2 border-t border-border/70 min-w-0">
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <CloudSun size={13} className="text-[#0891B2] dark:text-[#22D3EE] shrink-0" />
                        <span className="truncate">{weather ? `${weather.city} ${weather.temperatureC}°C` : 'Weather Guard'}</span>
                      </span>
                      <span className="font-semibold text-ink/85 tabular-nums shrink-0">
                        {weather ? `${weather.rainChancePct}%` : 'Active'}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenWorkspaceTab('partner', 'partner')}
                    className="glass-card border border-[#ECC8D4] dark:border-[#C084FC]/30 rounded-[22px] p-4 xl:p-5 w-full min-h-[110px] text-left flex items-center gap-3 shadow-[0_8px_24px_rgba(225,29,116,0.08)] hover:-translate-y-0.5 hover:border-[#0891B2]/55 dark:hover:border-[#22D3EE]/70 transition-all duration-200 cursor-pointer min-w-0"
                  >
                    <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FF2E93] via-[#8B5CF6] to-[#22D3EE] text-white flex items-center justify-center shrink-0 shadow-sm shadow-cyan-500/20">
                      <Layers size={18} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-ink">Connected Services</span>
                      <span className="block text-xs text-muted mt-0.5">
                        Agoda · Booking · 3D Map
                      </span>
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Voice Error Notice */}
            {voiceError && (
              <div className="w-full max-w-[540px] mt-4 glass-card border border-rose-300 dark:border-rose-800/60 bg-[#FFF8F9]/95 dark:bg-rose-950/35 px-4 py-2.5 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-rose-700 dark:text-rose-300">
                <span>{voiceError}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={window.location.href}
                    target="_blank"
                    rel="noreferrer"
                    className="bg-[#E11D74] dark:bg-[#FF2E93] hover:bg-[#BE185D] text-white font-semibold py-1 px-2.5 rounded-lg transition-colors whitespace-nowrap"
                  >
                    เปิดในแท็บใหม่
                  </a>
                  {onDismissVoiceError && (
                    <button
                      type="button"
                      onClick={onDismissVoiceError}
                      className="border border-rose-300 dark:border-rose-800 font-semibold py-1 px-2.5 rounded-lg hover:bg-[#F7DCE3]/60 dark:hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      ปิด
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
