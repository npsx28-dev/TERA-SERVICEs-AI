
import React, { useState } from 'react';
import { NotificationPreferences } from '../types';
import { Smartphone, Calendar, Bell, PhoneCall, Check } from 'lucide-react';

interface NotificationPreferencesProps {
  preferences: NotificationPreferences;
  onToggle: (key: keyof NotificationPreferences) => void;
  onSimulateSMS?: () => void;
}

const preferenceMeta: Record<keyof NotificationPreferences, { label: string; desc: string; icon: React.ReactNode }> = {
  incomingTextSMS: {
    label: 'Phone Incoming Text SMS',
    desc: 'Receive instant smartphone SMS alerts for incoming concierge updates & bookings',
    icon: <Smartphone size={18} className="text-pink-500" />
  },
  bookingUpdates: {
    label: 'Booking Updates',
    desc: 'Instant alerts when reservations are placed, updated, or checked-in',
    icon: <Calendar size={18} className="text-accent" />
  },
  serviceReminders: {
    label: 'Service Reminders',
    desc: 'Timely reminders before scheduled housekeeping, transfers, or wellness services',
    icon: <Bell size={18} className="text-amber-500" />
  }
};

const NotificationPreferencesPanel: React.FC<NotificationPreferencesProps> = ({ preferences, onToggle, onSimulateSMS }) => {
  const [phoneNumber, setPhoneNumber] = useState(() => localStorage.getItem('tera_user_phone') || '+66 81 430 0030');
  const [savedPhone, setSavedPhone] = useState(false);

  const handleSavePhone = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('tera_user_phone', phoneNumber);
    setSavedPhone(true);
    setTimeout(() => setSavedPhone(false), 2500);
  };

  return (
    <div className="bg-surface border border-border rounded-[32px] p-6 sm:p-8 shadow-sm">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 mb-6 border-b border-border/60 pb-4">
        <div>
          <h3 className="font-bold text-lg text-ink">Notification Preferences</h3>
          <p className="text-xs text-muted mt-0.5">Configure how you receive push alerts and phone text notifications</p>
        </div>
        {onSimulateSMS && (
          <button
            onClick={onSimulateSMS}
            className="px-3.5 py-2 bg-gradient-to-r from-pink-500 to-rose-500 text-white font-bold text-xs rounded-xl shadow-sm hover:opacity-95 transition-all flex items-center gap-2 self-start sm:self-auto shrink-0"
          >
            <Smartphone size={14} />
            <span>Simulate SMS Alert</span>
          </button>
        )}
      </div>

      {/* User Phone Number Binding */}
      <form onSubmit={handleSavePhone} className="mb-5 p-4 rounded-2xl bg-bg/70 border border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-pink-500/10 text-pink-500 border border-pink-500/20">
            <PhoneCall size={16} />
          </div>
          <div>
            <div className="text-xs font-bold text-ink">เบอร์โทรศัพท์ผู้รับ SMS (Registered Mobile)</div>
            <div className="text-[11px] text-muted">เบอร์โทรสำหรับรับข้อความแจ้งเตือนและ SMS Alert</div>
          </div>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <input
            type="tel"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder="+66 81 430 0030"
            className="flex-1 sm:w-48 bg-surface border border-border rounded-xl px-3 py-1.5 text-xs text-ink font-mono focus:outline-none focus:border-accent"
          />
          <button
            type="submit"
            className="px-3 py-1.5 bg-ink text-surface hover:opacity-90 rounded-xl text-xs font-bold transition-all flex items-center gap-1 shrink-0 shadow-2xs"
          >
            {savedPhone ? <Check size={13} className="text-emerald-400" /> : null}
            <span>{savedPhone ? 'บันทึกแล้ว' : 'บันทึกเบอร์'}</span>
          </button>
        </div>
      </form>

      <div className="space-y-5">
        {(Object.keys(preferenceMeta) as Array<keyof NotificationPreferences>).map((key) => {
          const meta = preferenceMeta[key] || {
            label: key.replace(/([A-Z])/g, ' $1').trim(),
            desc: '',
            icon: <Bell size={18} />
          };
          const isEnabled = Boolean(preferences[key]);

          return (
            <div key={key} className="flex items-start justify-between gap-4 p-3.5 rounded-2xl bg-bg/50 border border-border/40 hover:border-border transition-all">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-surface border border-border shadow-2xs mt-0.5">
                  {meta.icon}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-ink">{meta.label}</h4>
                  {meta.desc && <p className="text-xs text-muted mt-0.5 leading-relaxed">{meta.desc}</p>}
                </div>
              </div>

              <button
                onClick={() => onToggle(key)}
                className={`w-12 h-6 rounded-full transition-colors shrink-0 mt-1 relative ${
                  isEnabled ? 'bg-accent' : 'bg-border'
                }`}
                aria-label={`Toggle ${meta.label}`}
              >
                <div
                  className={`w-4 h-4 rounded-full bg-white transition-transform shadow-xs absolute top-1 ${
                    isEnabled ? 'translate-x-7' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default NotificationPreferencesPanel;

