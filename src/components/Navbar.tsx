import React, { useState } from 'react';
import {
  User,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  ArrowRight,
} from 'lucide-react';
import LanguageSwitcher from './LanguageSwitcher';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: any) => void;
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  user: any;
  logout: () => void;
  role: 'customer' | 'partner' | 'provider';
  setRole: (role: 'customer' | 'partner' | 'provider') => void;
  onLoginClick: () => void;
  onOpenSubscription?: () => void;
  onOpenCustomerShare?: () => void;
  isCustomerOnly?: boolean;
  onSimulateSMS?: () => void;
  smsCount?: number;
  onOpenSplash?: () => void;
  onNavigateSection?: (sectionId: string, targetTab?: string, targetRole?: 'customer' | 'partner' | 'provider') => void;
}

const NAV_LINKS = [
  { id: 'platform', label: 'AI Platform', sectionId: 'platform' },
  { id: 'solutions', label: 'Solutions', sectionId: 'workspace' },
  { id: 'products', label: 'Products', sectionId: 'capabilities' },
  { id: 'resources', label: 'Resources', sectionId: 'ecosystem' },
  { id: 'enterprise', label: 'Enterprise', sectionId: 'cta' },
];

const Navbar: React.FC<NavbarProps> = ({
  theme,
  setTheme,
  user,
  logout,
  onLoginClick,
  onNavigateSection,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLinkClick = (sectionId: string) => {
    setMobileMenuOpen(false);
    if (onNavigateSection) {
      onNavigateSection(sectionId);
      return;
    }
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleGetStarted = () => {
    setMobileMenuOpen(false);
    if (onNavigateSection) {
      onNavigateSection('workspace', 'assistant', 'customer');
      return;
    }
    const el = document.getElementById('workspace');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <header className="w-full border-b border-border/90 sticky top-0 z-40 glass-navbar">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-6">
        {/* Left: TERA SERVICEs AI Logo */}
        <a
          href="#hero-top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 group focus-visible:outline-2 focus-visible:outline-accent rounded-lg"
        >
          <span className="text-base sm:text-lg font-extrabold tracking-tight text-ink">
            TERA SERVICEs AI
          </span>
        </a>

        {/* Center: Clean Typography Navigation */}
        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-muted"
        >
          {NAV_LINKS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleLinkClick(item.sectionId)}
              className="relative py-2 hover:text-ink transition-colors whitespace-nowrap shrink-0 cursor-pointer after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-0 after:h-[2px] after:bg-[#DB2777] dark:after:bg-gradient-to-r dark:after:from-[#FF2E93] dark:after:to-[#22D3EE] after:transition-all hover:after:w-full"
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Right: Utilities, Log in & Soft Rose Get Started CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden sm:block">
            <LanguageSwitcher />
          </div>

          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="p-2 rounded-full border border-border bg-[#FFF8F9]/90 dark:bg-white/5 hover:bg-[#F7DCE3]/70 dark:hover:bg-white/10 text-ink transition-colors cursor-pointer shrink-0"
            title={theme === 'dark' ? 'Switch to Soft Nude Pink light mode' : 'Switch to Neon Night mode'}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={15} className="text-amber-400" /> : <Moon size={15} />}
          </button>

          {user ? (
            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (onNavigateSection) {
                    onNavigateSection('workspace', 'profile');
                  }
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-full hover:bg-white/90 dark:hover:bg-white/10 border border-transparent hover:border-border transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title={user.displayName || user.email}
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover border border-border"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-full bg-[#FCE7F3] dark:bg-[#F472B6]/20 text-[#DB2777] dark:text-[#F472B6] flex items-center justify-center">
                    <User size={13} />
                  </span>
                )}
                <span className="hidden xl:inline text-xs font-semibold text-ink max-w-[110px] truncate">
                  {user.displayName || user.email}
                </span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await logout();
                  } catch (error) {
                    console.error('Logout failed', error);
                  }
                }}
                className="p-2 text-muted hover:text-rose-600 rounded-full border border-border bg-white/90 dark:bg-white/5 transition-colors cursor-pointer shrink-0"
                title="Log out"
                aria-label="Log out"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onLoginClick}
              className="hidden sm:inline-flex items-center px-3.5 py-2 text-sm font-semibold text-ink hover:text-[#DB2777] dark:hover:text-[#F472B6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Log in
            </button>
          )}

          <button
            type="button"
            onClick={handleGetStarted}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#E11D74] via-[#FF2E93] to-[#9333EA] hover:opacity-95 text-white text-xs sm:text-sm font-semibold shadow-sm shadow-pink-500/20 dark:shadow-[0_0_20px_rgba(255,46,147,0.4)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Get Started</span>
            <ArrowRight size={14} />
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-2 rounded-full border border-border bg-[#FFF8F9]/90 dark:bg-white/5 text-ink cursor-pointer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-border bg-[#FBECEF]/95 dark:bg-surface/95 backdrop-blur-xl px-4 py-4 space-y-2">
          {NAV_LINKS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleLinkClick(item.sectionId)}
              className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-ink hover:bg-[#F7DCE3]/70 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 border-t border-border flex items-center justify-between gap-3">
            <LanguageSwitcher />
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigateSection?.('workspace', 'profile');
                }}
                className="text-xs font-semibold text-accent px-3 py-2 rounded-full border border-border bg-[#FDF2F8] dark:bg-white/5"
              >
                Account Profile
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onLoginClick();
                }}
                className="text-xs font-semibold text-ink px-3 py-2 rounded-full border border-border bg-white dark:bg-white/5"
              >
                Log in
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
