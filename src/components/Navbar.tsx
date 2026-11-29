import React from 'react';
import {
  MessageSquare,
  LayoutDashboard,
  ShoppingBag,
  Calendar,
  Globe,
  Users,
  Briefcase,
  Crown,
  Share2,
  Smartphone,
  User,
  Sun,
  Moon,
  LogOut,
} from 'lucide-react';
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
  onLoginClick,
  onOpenSubscription,
  onOpenCustomerShare,
  isCustomerOnly = false,
  onSimulateSMS,
  smsCount = 0,
  onOpenSplash,
}) => {
  const { t } = useTranslation();

  const getTabsForRole = () => {
    switch (role) {
      case 'partner':
        return [
          { id: 'partner', label: 'พาร์ทเนอร์', icon: Users },
          { id: 'calendar', label: 'ปฏิทิน & OTA', icon: Calendar },
          { id: 'dashboard', label: 'วิเคราะห์รายได้', icon: LayoutDashboard },
          { id: 'profile', label: 'โปรไฟล์', icon: User },
        ];
      case 'provider':
        return [
          { id: 'provider', label: 'กระดานรับงาน', icon: Briefcase },
          { id: 'dashboard', label: 'ภาพรวมระบบ', icon: LayoutDashboard },
          { id: 'profile', label: 'โปรไฟล์', icon: User },
        ];
      case 'customer':
      default:
        return [
          { id: 'assistant', label: 'AI ผู้ช่วย', icon: MessageSquare },
          { id: 'marketplace', label: 'บริการ & ที่พัก', icon: ShoppingBag },
          { id: 'locations', label: t('nav.locations') || 'แผนที่', icon: Globe },
          { id: 'dashboard', label: t('nav.dashboard') || 'การจองของฉัน', icon: LayoutDashboard },
          { id: 'profile', label: 'โปรไฟล์', icon: User },
        ];
    }
  };

  const tabs = getTabsForRole();

  return (
    <header className="w-full border-b sticky top-0 z-30 glass-navbar">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenSplash}
            className="w-9 h-9 rounded-xl overflow-hidden bg-pastel-pink/70 border border-border flex items-center justify-center p-0.5 hover:scale-105 transition-transform cursor-pointer shrink-0"
            title="ดูข้อมูลเปิดตัว TERA SERVICES AI"
          >
            <img
              src={teraLogo}
              alt="TERA SERVICES AI"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </button>
          <button
            type="button"
            onClick={() =>
              setActiveTab(role === 'partner' ? 'partner' : role === 'provider' ? 'provider' : 'assistant')
            }
            className="text-base sm:text-lg font-extrabold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer"
          >
            TERA SERVICES
          </button>
        </div>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-4 lg:gap-6 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative py-5 text-sm font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isActive ? 'text-accent' : 'text-muted hover:text-ink'
                }`}
              >
                <tab.icon size={15} />
                <span>{tab.label}</span>
                {isActive && (
                  <span className="absolute bottom-0 inset-x-0 h-0.5 bg-accent rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Utilities & Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          {!isCustomerOnly && onOpenCustomerShare && (
            <button
              type="button"
              onClick={onOpenCustomerShare}
              className="hidden xl:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-ink bg-white/55 dark:bg-white/5 hover:bg-white/80 dark:hover:bg-white/10 backdrop-blur-[12px] border border-border rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="แชร์ลิงก์หน้าลูกค้า"
            >
              <Share2 size={14} className="text-accent" />
              <span>แชร์ลิงก์ลูกค้า</span>
            </button>
          )}

          {onSimulateSMS && (
            <button
              type="button"
              onClick={onSimulateSMS}
              className="p-2 text-muted hover:text-ink bg-white/55 dark:bg-white/5 hover:bg-white/80 dark:hover:bg-white/10 backdrop-blur-[12px] border border-border rounded-lg transition-colors relative cursor-pointer shrink-0"
              title="แจ้งเตือน SMS จำลอง"
              aria-label="SMS Notifications"
            >
              <Smartphone size={15} />
              {smsCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-accent text-white font-bold text-[10px] tabular-nums flex items-center justify-center">
                  {smsCount}
                </span>
              )}
            </button>
          )}

          <div className="hidden sm:block">
            <LanguageSwitcher />
          </div>

          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="p-2 bg-white/55 dark:bg-white/5 hover:bg-white/80 dark:hover:bg-white/10 backdrop-blur-[12px] border border-border text-ink rounded-lg transition-colors cursor-pointer shrink-0"
            title={theme === 'dark' ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'}
            aria-label="Toggle color theme"
          >
            {theme === 'dark' ? <Sun size={15} className="text-amber-400" /> : <Moon size={15} />}
          </button>

          {user ? (
            <div className="flex items-center gap-2 pl-1">
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-white/50 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title={user.displayName || user.email}
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    className="w-7 h-7 rounded-full border border-border object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-accent/10 border border-accent/25 flex items-center justify-center text-accent">
                    <User size={14} />
                  </div>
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
                className="p-2 text-muted hover:text-rose-600 bg-white/55 dark:bg-white/5 hover:bg-rose-50 dark:hover:bg-rose-950/30 border border-border rounded-lg transition-colors cursor-pointer shrink-0"
                title="ออกจากระบบ"
                aria-label="Logout"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onLoginClick}
              className="px-3.5 py-2 bg-white/55 dark:bg-white/5 hover:bg-white/80 dark:hover:bg-white/10 border border-border text-ink text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              เข้าสู่ระบบ
            </button>
          )}

          {onOpenSubscription && (
            <button
              type="button"
              onClick={onOpenSubscription}
              className="px-3.5 py-2 bg-accent hover:opacity-90 text-white text-xs font-semibold rounded-lg transition-opacity flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Crown size={14} />
              <span className="hidden sm:inline">VIP Pass</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Secondary Tab Strip */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden border-t border-border/60 px-4 py-1.5 flex items-center gap-2 overflow-x-auto bg-white/40 dark:bg-black/20 backdrop-blur-[12px]"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-accent text-white'
                  : 'text-muted hover:text-ink hover:bg-bg'
              }`}
            >
              <tab.icon size={13} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
};

export default Navbar;
