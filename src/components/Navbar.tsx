import React from 'react';
import { MessageSquare, LayoutDashboard, ShoppingBag, Calendar, Globe, Users, Briefcase, Crown, Share2, Smartphone, Sparkles, User } from 'lucide-react';
import { loginWithGoogle } from '../firebase';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from './LanguageSwitcher';
import teraLogo from '../assets/images/tera_services_ai_logo.png';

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
}

const Navbar: React.FC<NavbarProps> = ({ 
  activeTab, 
  setActiveTab, 
  theme, 
  setTheme, 
  user, 
  logout,
  role,
  setRole,
  onLoginClick,
  onOpenSubscription,
  onOpenCustomerShare,
  isCustomerOnly = false,
  onSimulateSMS,
  smsCount = 0,
  onOpenSplash
}) => {
  const { t } = useTranslation();

  // Dynamically configure tabs based on current role
  const getTabsForRole = () => {
    switch (role) {
      case 'partner':
        return [
          { id: 'partner', label: 'Partner Portal', icon: Users },
          { id: 'dashboard', label: 'Partner Analytics', icon: LayoutDashboard },
          { id: 'profile', label: 'Profile', icon: User },
        ];
      case 'provider':
        return [
          { id: 'provider', label: 'Provider Portal', icon: Briefcase },
          { id: 'dashboard', label: 'System Analytics', icon: LayoutDashboard },
          { id: 'profile', label: 'Profile', icon: User },
        ];
      case 'customer':
      default:
        return [
          { id: 'assistant', label: 'Assistant', icon: MessageSquare },
          { id: 'marketplace', label: 'Marketplace', icon: ShoppingBag },
          { id: 'dashboard', label: t('nav.dashboard'), icon: LayoutDashboard },
          { id: 'calendar', label: t('nav.calendar'), icon: Calendar },
          { id: 'locations', label: t('nav.locations'), icon: Globe },
          { id: 'profile', label: 'Profile', icon: User },
        ];
    }
  };

  const tabs = getTabsForRole();

  return (
    <header className="w-full px-6 md:px-12 py-4 flex flex-col md:flex-row justify-between items-center gap-4 border-b border-border bg-surface z-20 shadow-sm">
      <div className="flex items-center justify-between w-full md:w-auto gap-6">
        <div className="flex items-center gap-3">
          <button 
            onClick={onOpenSplash}
            className="relative group p-0.5 rounded-2xl bg-gradient-to-tr from-pink-500 to-rose-400 shadow-sm hover:scale-105 transition-transform"
            title="ดูข้อมูลเปิดตัว TERA AI"
          >
            <div className="w-10 h-10 rounded-[14px] overflow-hidden bg-[#fae4e7] border border-pink-200/60 flex items-center justify-center p-0.5 shadow-inner">
              <img
                src={teraLogo}
                alt="TERA SERVICES AI Logo"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-pink-500 border-2 border-surface flex items-center justify-center">
              <Sparkles size={8} className="text-white" />
            </div>
          </button>

          <button 
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} 
            className="flex flex-col text-left hover:opacity-80 transition-opacity" 
            title="คลิกเพื่อสลับโหมดกลางวัน/กลางคืน (Day/Night Mode)"
          >
            <div className="flex items-center gap-1.5 font-black text-lg tracking-tight text-ink leading-tight">
              <span>TERA</span>
              <span className="text-xs px-1.5 py-0.5 rounded-md bg-pink-500/10 text-pink-500 border border-pink-500/20 font-bold uppercase tracking-wider">AI</span>
            </div>
            <div className="text-[10px] font-semibold text-muted tracking-wider uppercase">
              CONCIERGE & SERVICES
            </div>
          </button>
        </div>

        {/* Premium Role Switcher */}
        {!isCustomerOnly ? (
          <div className="bg-bg p-1 rounded-xl border border-border flex items-center text-[11px] font-extrabold gap-1">
            <button 
              onClick={() => {
                setRole('customer');
                setActiveTab('assistant');
              }}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                role === 'customer' 
                  ? 'bg-accent text-white shadow-sm' 
                  : 'text-muted hover:text-ink'
              }`}
            >
              ลูกค้า (Customer)
            </button>
            <button 
              onClick={() => {
                setRole('partner');
                setActiveTab('partner');
              }}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                role === 'partner' 
                  ? 'bg-accent text-white shadow-sm' 
                  : 'text-muted hover:text-ink'
              }`}
            >
              พาร์ทเนอร์ (Partner)
            </button>
            <button 
              onClick={() => {
                setRole('provider');
                setActiveTab('provider');
              }}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                role === 'provider' 
                  ? 'bg-accent text-white shadow-sm' 
                  : 'text-muted hover:text-ink'
              }`}
            >
              ผู้ให้บริการ (Provider)
            </button>
          </div>
        ) : (
          <div className="bg-accent/10 border border-accent/20 px-3 py-1 rounded-xl text-accent text-xs font-black flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
            <span>Customer Portal</span>
          </div>
        )}
      </div>

      <nav className="flex gap-6 text-sm font-bold text-muted overflow-x-auto w-full md:w-auto justify-center md:justify-start">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`hover:text-ink transition-colors flex items-center gap-1.5 whitespace-nowrap px-1 py-2 ${
              activeTab === tab.id ? 'text-accent border-b-2 border-accent' : ''
            }`}
          >
            <tab.icon size={15} /> {tab.label}
          </button>
        ))}
      </nav>

      <div className="flex items-center gap-2 sm:gap-3">
        {!isCustomerOnly && onOpenCustomerShare && (
          <button
            onClick={onOpenCustomerShare}
            className="px-3 py-1.5 bg-bg hover:bg-surface border border-border text-ink text-xs font-bold rounded-xl shadow-sm transition-all flex items-center gap-1.5"
            title="แชร์ลิงก์ให้ลูกค้า"
          >
            <Share2 size={14} className="text-accent" />
            <span className="hidden sm:inline">แชร์ให้ลูกค้า</span>
          </button>
        )}
        {onOpenSubscription && (
          <button
            onClick={onOpenSubscription}
            className="px-3 py-1.5 bg-gradient-to-r from-accent via-pink-500 to-rose-500 hover:opacity-90 text-white text-xs font-black rounded-xl shadow-sm transition-all flex items-center gap-1.5"
          >
            <Crown size={14} />
            <span className="hidden sm:inline">VIP Pass</span>
          </button>
        )}
        {onSimulateSMS && (
          <button
            onClick={onSimulateSMS}
            className="p-1.5 bg-pink-500/10 hover:bg-pink-500/20 border border-pink-500/30 text-pink-500 rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 text-xs font-bold relative"
            title="Simulate Phone Incoming Text Message (SMS)"
          >
            <Smartphone size={16} />
            {smsCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-pink-500 text-white font-black text-[9px] flex items-center justify-center animate-pulse">
                {smsCount}
              </span>
            )}
          </button>
        )}
        <LanguageSwitcher />
        <button
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="p-1.5 bg-bg hover:bg-surface border border-border text-ink rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5 text-xs font-bold"
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="shrink-0">
            <path d="M12 2V4M12 20V22M4.93 4.93L6.34 6.34M17.66 17.66L19.07 19.07M2 12H4M20 12H22M4.93 19.07L6.34 17.66M17.66 6.34L19.07 4.93" stroke="#FF5E8E" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="12" cy="12" r="5.5" stroke="#0A0A0A" strokeWidth="2" className="dark:stroke-white" fill="none" />
            <path d="M12 6.5A5.5 5.5 0 0 0 12 17.5V6.5Z" fill="#0A0A0A" className="dark:fill-slate-900" />
            <path d="M12 6.5A5.5 5.5 0 0 1 12 17.5V6.5Z" fill="#FF5E8E" />
          </svg>
        </button>
        {user ? (
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setActiveTab('profile')}
              className="text-right hidden sm:block hover:opacity-80 transition-opacity cursor-pointer text-left"
              title="View & Edit Profile"
            >
              <p className="text-xs font-bold text-ink">{user.displayName || user.email}</p>
              <span className="text-[9px] bg-accent/10 text-accent px-2 py-0.5 rounded-md font-extrabold uppercase tracking-wider block mt-0.5 text-center">
                {role}
              </span>
            </button>
            <button
              onClick={() => setActiveTab('profile')}
              className="cursor-pointer hover:ring-2 hover:ring-accent/50 rounded-full transition-all shrink-0"
              title="Go to User Profile"
            >
              {user.photoURL ? (
                <img 
                  src={user.photoURL} 
                  alt={user.displayName || 'User'} 
                  className="w-8 h-8 rounded-full border border-border object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-accent/10 border border-accent/20 flex items-center justify-center text-accent">
                  <User size={15} />
                </div>
              )}
            </button>
            <button 
              onClick={async () => {
                try {
                  await logout();
                } catch (error) {
                  console.error('Logout failed', error);
                }
              }}
              className="px-3 py-1.5 bg-surface border border-border text-ink hover:bg-rose-50 dark:hover:bg-rose-950/20 hover:text-rose-600 text-xs font-bold rounded-lg transition-colors"
            >
              Logout
            </button>
          </div>
        ) : (
          <button 
            onClick={onLoginClick}
            className="px-4 py-2 bg-accent text-white text-xs font-bold rounded-lg hover:opacity-90 transition-opacity"
          >
            Login
          </button>
        )}
      </div>
    </header>
  );
};

export default Navbar;
