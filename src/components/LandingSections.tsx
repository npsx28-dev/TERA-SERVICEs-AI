import React from 'react';
import {
  ArrowRight,
  Building,
  CalendarSync,
  CloudSunRain,
  Compass,
  CreditCard,
  Globe2,
  Layers,
  MessageSquare,
  ShieldCheck,
  UserCheck,
  Wrench,
} from 'lucide-react';

interface LandingSectionsProps {
  onOpenWorkspaceTab: (tab: string, role?: 'customer' | 'partner' | 'provider') => void;
  onExploreWorkspace: () => void;
}

export const PlatformOverviewSection: React.FC<LandingSectionsProps> = ({
  onOpenWorkspaceTab,
}) => {
  const pillars = [
    {
      index: '01',
      title: 'Customer Concierge & Stays',
      roleLabel: 'Customer Mode',
      description:
        'Interact via voice or text with TERA AI, review destination weather before confirming trips, browse villas and lifestyle services, and inspect properties on the 3D interactive map.',
      cta: 'Open Customer Marketplace',
      tab: 'marketplace',
      role: 'customer' as const,
      accentLine: 'from-[#DB2777] to-[#F472B6]',
      icon: MessageSquare,
    },
    {
      index: '02',
      title: 'Partner OTA & Calendar Hub',
      roleLabel: 'Partner Mode',
      description:
        'Synchronize Agoda, Booking.com, and Your.Rentals iCal feeds into one conflict-checked calendar, register listings, and configure multi-party owner/co-host/agent splits.',
      cta: 'Open Partner Hub',
      tab: 'partner',
      role: 'partner' as const,
      accentLine: 'from-[#F472B6] to-[#C084FC]',
      icon: Building,
    },
    {
      index: '03',
      title: 'Field Provider & Rider Dispatch',
      roleLabel: 'Provider & Driver Mode',
      description:
        'Coordinate food delivery riders, Grab/LINE MAN dispatch bridges, shuttle transfers, housekeeping, and property maintenance directly from live orders in real time.',
      cta: 'Open Provider & Driver Board',
      tab: 'provider',
      role: 'provider' as const,
      accentLine: 'from-[#C084FC] to-[#38BDF8]',
      icon: Wrench,
    },
  ];

  return (
    <section id="platform" className="scroll-mt-20 w-full py-16 lg:py-20 border-b border-border/80 bg-[#FBECEF] dark:bg-[#0C0822]">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-10">
        <div className="max-w-3xl space-y-3">
          <div className="text-xs font-semibold text-[#E11D74] dark:text-[#22D3EE]">
            Platform Overview
          </div>
          <h2
            className="text-2xl sm:text-4xl font-extrabold tracking-tight text-ink"
            style={{ textWrap: 'balance' } as React.CSSProperties}
          >
            Bringing AI intelligence, workflows, and{' '}
            <span className="bg-gradient-to-r from-[#E11D74] via-[#A855F7] to-[#0891B2] dark:from-[#FF2E93] dark:via-[#C084FC] dark:to-[#22D3EE] bg-clip-text text-transparent">
              hospitality operations
            </span>{' '}
            together.
          </h2>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            TERA SERVICEs AI unifies guest concierge conversations, live weather advisories, multi-channel
            OTA calendars, and field service execution inside one connected workspace.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {pillars.map((item) => (
            <div
              key={item.index}
              className="rounded-3xl p-6 glass-card border border-[#ECC8D4] dark:border-border shadow-sm dark:shadow-[0_12px_36px_rgba(4,2,18,0.5)] flex flex-col justify-between gap-6 transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#FF2E93]/50"
            >
              <div className="space-y-4">
                <div className={`h-1 w-14 rounded-full bg-gradient-to-r ${item.accentLine} dark:from-[#FF2E93] dark:to-[#22D3EE]`} />
                <div className="flex items-center justify-between text-xs text-muted font-medium">
                  <span>{item.index}. {item.roleLabel}</span>
                  <item.icon size={16} className="text-[#E11D74] dark:text-[#22D3EE]" />
                </div>
                <h3 className="text-lg font-bold text-ink tracking-tight">{item.title}</h3>
                <p className="text-sm text-muted leading-relaxed">{item.description}</p>
              </div>

              <button
                type="button"
                onClick={() => onOpenWorkspaceTab(item.tab, item.role)}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#E11D74] dark:text-[#FF7AC6] hover:opacity-80 transition-opacity cursor-pointer w-fit"
              >
                <span>{item.cta}</span>
                <ArrowRight size={15} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export const CoreCapabilitiesSection: React.FC<LandingSectionsProps> = ({
  onOpenWorkspaceTab,
}) => {
  return (
    <section id="capabilities" className="scroll-mt-20 w-full py-16 lg:py-20 border-b border-border/80 bg-gradient-to-b from-[#F9E3E8] via-[#FBECEF] to-[#F9E3E8] dark:from-[#0C0822] dark:via-[#140D35] dark:to-[#0C0822]">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-3">
            <div className="text-xs font-semibold text-[#E11D74] dark:text-[#FF2E93]">
              Core Capabilities
            </div>
            <h2
              className="text-2xl sm:text-4xl font-extrabold tracking-tight text-ink"
              style={{ textWrap: 'balance' } as React.CSSProperties}
            >
              Designed for real operational clarity across every stage.
            </h2>
          </div>
          <p className="text-sm text-muted max-w-md">
            Every card below launches a live tool built directly into the TERA SERVICEs AI workspace.
          </p>
        </div>

        {/* Asymmetric Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Marquee Card 1 (2 cols) */}
          <div className="lg:col-span-2 glass-card border rounded-3xl p-7 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-muted font-medium">
                <span>01. Conversational AI & Real-Time Voice</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#0891B2] dark:text-[#22D3EE]">8 Supported Languages</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
                Multimodal Concierge with High-Thinking Search & Voice Chat
              </h3>
              <p className="text-sm text-muted leading-relaxed max-w-2xl">
                Switch effortlessly between text queries and live real-time WebSocket audio voice
                sessions. Ask TERA AI to recommend stays, prepare housekeeping or airport transfers,
                and summarize details in Thai, English, Japanese, Chinese, and more.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-border/70">
              <span className="text-xs text-muted font-medium">
                Text Assistant · Real-Time Voice · Refinement Controls
              </span>
              <button
                type="button"
                onClick={() => onOpenWorkspaceTab('assistant', 'customer')}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#E11D74] via-[#FF2E93] to-[#9333EA] hover:opacity-95 text-white text-xs font-semibold transition-opacity cursor-pointer whitespace-nowrap shrink-0 shadow-sm shadow-pink-500/20"
              >
                <span>Open AI Assistant</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>

          {/* Card 2 (1 col) */}
          <div className="glass-card border rounded-3xl p-7 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-muted font-medium">
                <span>02. Weather-First Booking Guard</span>
                <CloudSunRain size={17} className="text-[#0891B2] dark:text-[#22D3EE]" />
              </div>
              <h3 className="text-xl font-bold text-ink tracking-tight">
                Pre-Reservation Weather Advisory
              </h3>
              <p className="text-sm text-muted leading-relaxed">
                Live 3-day destination forecasts check rain, storms, and wind speeds before confirming
                trips or outdoor services, with clear precautions and warning acknowledgments.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenWorkspaceTab('locations', 'customer')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0891B2] dark:text-[#22D3EE] hover:opacity-80 cursor-pointer w-fit"
            >
              <span>Check Live Weather & Maps</span>
              <ArrowRight size={15} />
            </button>
          </div>

          {/* Card 3 (1 col) */}
          <div className="glass-card border rounded-3xl p-7 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-muted font-medium">
                <span>03. Verified Settlement & Check-In</span>
                <CreditCard size={17} className="text-[#E11D74] dark:text-[#FF2E93]" />
              </div>
              <h3 className="text-xl font-bold text-ink tracking-tight">
                Multi-Rail Payments & QR Boarding Pass
              </h3>
              <p className="text-sm text-muted leading-relaxed">
                Checkout via Stripe Card, Wise international transfer, Thai PromptPay QR, or Web3
                crypto wallets (USDT, BTC, ETH, SOL), paired with digital check-in passes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenWorkspaceTab('marketplace', 'customer')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#E11D74] dark:text-[#FF7AC6] hover:opacity-80 cursor-pointer w-fit"
            >
              <span>Browse Stays & Services</span>
              <ArrowRight size={15} />
            </button>
          </div>

          {/* Marquee Card 4 (2 cols) */}
          <div className="lg:col-span-2 glass-card border rounded-3xl p-7 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-muted font-medium">
                <span>04. Synchronized Operations & Compliance</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#9333EA] dark:text-[#C084FC]">OTA + iCal + Thai ID KYC</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
                Unified Calendar Conflict Detection & Partner Channel Control
              </h3>
              <p className="text-sm text-muted leading-relaxed max-w-2xl">
                Connect Agoda, Booking.com, and Your.Rentals calendars with automatic overlap
                detection, interactive D3 booking trend analytics, partner ownership guards, and
                built-in Thai ID verification for hosts and guests.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-border/70">
              <span className="text-xs text-muted font-medium">
                OTA Sync · D3 Analytics · Thai ID KYC · Provider Jobs
              </span>
              <button
                type="button"
                onClick={() => onOpenWorkspaceTab('calendar', 'partner')}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#FFF8F9] dark:bg-[#1D154B] hover:bg-[#F7DCE3]/80 dark:hover:bg-[#251B5E] border border-[#ECC8D4] dark:border-[#22D3EE]/40 text-ink text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Open Calendar & OTA</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const ConnectedEcosystemSection: React.FC<LandingSectionsProps> = ({
  onOpenWorkspaceTab,
}) => {
  const integrations = [
    {
      name: 'TERA AI & Live Voice',
      detail: 'Text concierge, search grounding, and real-time voice audio sessions.',
      tab: 'assistant',
      role: 'customer' as const,
      icon: MessageSquare,
      iconTone: 'bg-[#F9DFE6] dark:bg-[#FF2E93]/20 text-[#E11D74] dark:text-[#FF2E93]',
    },
    {
      name: 'Open-Meteo Weather Guard',
      detail: 'Live 3-day destination forecasts and pre-booking trip precautions.',
      tab: 'locations',
      role: 'customer' as const,
      icon: CloudSunRain,
      iconTone: 'bg-cyan-100/80 dark:bg-[#22D3EE]/18 text-[#0891B2] dark:text-[#22D3EE]',
    },
    {
      name: 'Google Maps 3D Explorer',
      detail: 'Interactive property inspection across Phuket, Bangkok, Samui, and Chiang Mai.',
      tab: 'locations',
      role: 'customer' as const,
      icon: Compass,
      iconTone: 'bg-purple-100/80 dark:bg-[#C084FC]/20 text-[#9333EA] dark:text-[#C084FC]',
    },
    {
      name: 'Agoda, Booking.com, Your.Rentals & Grab',
      detail: 'Partner OTA property sync plus GrabFood, LINE MAN & TERA Rider delivery connectors.',
      tab: 'partner',
      role: 'partner' as const,
      icon: CalendarSync,
      iconTone: 'bg-[#F9DFE6] dark:bg-[#FF2E93]/20 text-[#E11D74] dark:text-[#FF7AC6]',
    },
    {
      name: 'Stripe, Wise, PromptPay & Crypto',
      detail: 'Global and local payment options with QR generation and FX rate lookup.',
      tab: 'marketplace',
      role: 'customer' as const,
      icon: Globe2,
      iconTone: 'bg-rose-100/80 dark:bg-[#EC4899]/20 text-[#E11D74] dark:text-[#F472B6]',
    },
    {
      name: 'Firebase & Thai ID Verification',
      detail: 'Real-time reservation storage, profile management, and KYC status workflow.',
      tab: 'profile',
      role: 'customer' as const,
      icon: UserCheck,
      iconTone: 'bg-cyan-100/80 dark:bg-[#22D3EE]/18 text-[#0891B2] dark:text-[#22D3EE]',
    },
  ];

  return (
    <section id="ecosystem" className="scroll-mt-20 w-full py-16 lg:py-20 border-b border-border/80 bg-[#FBECEF] dark:bg-[#0C0822]">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-10">
        <div className="max-w-2xl space-y-3">
          <div className="text-xs font-semibold text-[#E11D74] dark:text-[#22D3EE]">
            Connected Ecosystem
          </div>
          <h2
            className="text-2xl sm:text-4xl font-extrabold tracking-tight text-ink"
            style={{ textWrap: 'balance' } as React.CSSProperties}
          >
            Verified integrations powering one cohesive workspace.
          </h2>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            Every integration listed here is actively wired into TERA SERVICEs AI across backend APIs
            and live frontend workflows.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {integrations.map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={() => onOpenWorkspaceTab(item.tab, item.role)}
              className="rounded-2xl p-5 glass-card border border-[#ECC8D4] dark:border-border text-left flex items-start gap-4 hover:border-[#E11D74]/55 dark:hover:border-[#22D3EE]/60 transition-all hover:-translate-y-0.5 cursor-pointer shadow-xs"
            >
              <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.iconTone}`}>
                <item.icon size={19} />
              </span>
              <span className="space-y-1 min-w-0">
                <span className="block text-sm font-bold text-ink">{item.name}</span>
                <span className="block text-xs text-muted leading-relaxed">{item.detail}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};

export const FinalCtaSection: React.FC<LandingSectionsProps> = ({
  onExploreWorkspace,
  onOpenWorkspaceTab,
}) => {
  return (
    <section id="cta" className="scroll-mt-20 w-full py-16 lg:py-24 bg-gradient-to-b from-[#F9E3E8] to-[#FBECEF] dark:from-[#0C0822] dark:to-[#0C0822]">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="relative overflow-hidden rounded-[36px] border border-[#ECC8D4] dark:border-[#C084FC]/35 bg-gradient-to-br from-[#FFF8F9] via-[#F9E2E8] to-[#F3E8FF] dark:from-[#160E3A] dark:via-[#1B1045] dark:to-[#120A30] p-8 sm:p-12 lg:p-16 shadow-sm dark:shadow-[0_24px_72px_rgba(255,46,147,0.18),0_0_48px_rgba(34,211,238,0.12)]">
          {/* Geometric Neon Wireframe Accents (Visible on both Soft Nude Pink & Dark Mode) */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 h-full w-1/2 opacity-45 dark:opacity-60"
            viewBox="0 0 520 360"
            fill="none"
          >
            <polygon points="340,25 495,95 365,210" stroke="#FF2E93" strokeWidth="2.2" strokeOpacity="0.7" />
            <polygon points="270,195 430,245 310,340" stroke="#06B6D4" strokeWidth="2" strokeOpacity="0.65" />
            <line x1="210" y1="340" x2="510" y2="90" stroke="#06B6D4" strokeWidth="1.5" strokeOpacity="0.45" />
            <circle cx="445" cy="275" r="22" fill="#FF2E93" fillOpacity="0.22" />
            <circle cx="290" cy="70" r="14" fill="#06B6D4" fillOpacity="0.24" />
          </svg>

          <div className="relative z-10 max-w-3xl space-y-6">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#E11D74] dark:text-[#22D3EE]">
              <ShieldCheck size={15} />
              <span>TERA SERVICEs AI · Ready Now</span>
            </div>

            <h2
              className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-ink leading-[1.12]"
              style={{ textWrap: 'balance' } as React.CSSProperties}
            >
              Start Exploring{' '}
              <span className="bg-gradient-to-r from-[#E11D74] via-[#A855F7] to-[#0891B2] dark:from-[#FF2E93] dark:via-[#C084FC] dark:to-[#22D3EE] bg-clip-text text-transparent">
                TERA SERVICEs AI
              </span>
            </h2>

            <p className="text-sm sm:text-base text-muted leading-relaxed max-w-2xl">
              TERA SERVICEs AI is an intelligent digital workspace designed to bring technology,
              hospitality information, and productivity together — start chatting with TERA AI or
              switch into Partner and Provider workflows right above.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={onExploreWorkspace}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gradient-to-r from-[#E11D74] via-[#FF2E93] to-[#9333EA] hover:opacity-95 text-white text-sm font-semibold shadow-lg shadow-pink-500/25 dark:shadow-[0_0_26px_rgba(255,46,147,0.45)] transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Explore TERA</span>
                <ArrowRight size={16} />
              </button>

              <button
                type="button"
                onClick={() => onOpenWorkspaceTab('partner', 'partner')}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#FFF8F9]/95 dark:bg-[#151038]/85 hover:bg-[#FFF8F9] dark:hover:bg-[#1D154B] border border-[#ECC8D4] dark:border-[#22D3EE]/45 text-ink text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Layers size={15} className="text-[#0891B2] dark:text-[#22D3EE]" />
                <span>Open Partner & Enterprise Portal</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
