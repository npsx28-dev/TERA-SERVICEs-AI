import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MessageSquare, Smartphone, X, CornerDownLeft, Volume2, VolumeX, Inbox, ChevronRight, BellOff } from 'lucide-react';
import { SMSNotification } from '../types';

interface IncomingSmsNotificationProps {
  notifications: SMSNotification[];
  onDismiss: (id: string) => void;
  onReply?: (notification: SMSNotification) => void;
  onClearAll?: () => void;
  enabled?: boolean;
}

export const IncomingSmsNotification: React.FC<IncomingSmsNotificationProps> = ({
  notifications,
  onDismiss,
  onReply,
  onClearAll,
  enabled = true
}) => {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isInboxOpen, setIsInboxOpen] = useState(false);
  const [quickReplyText, setQuickReplyText] = useState('');
  const [activeReplyId, setActiveReplyId] = useState<string | null>(null);

  // Play sound and set auto-dismiss timer for latest SMS
  const latestNotification = notifications[0];

  useEffect(() => {
    if (!latestNotification || !enabled) return;

    if (!latestNotification.read && soundEnabled) {
      try {
        const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContext) {
          const ctx = new AudioContext();
          const now = ctx.currentTime;

          // Gentle soft double tone
          const osc1 = ctx.createOscillator();
          const gain1 = ctx.createGain();
          osc1.type = 'sine';
          osc1.frequency.setValueAtTime(587.33, now); // D5
          gain1.gain.setValueAtTime(0.08, now);
          gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
          osc1.connect(gain1);
          gain1.connect(ctx.destination);
          osc1.start(now);
          osc1.stop(now + 0.18);

          const osc2 = ctx.createOscillator();
          const gain2 = ctx.createGain();
          osc2.type = 'sine';
          osc2.frequency.setValueAtTime(880, now + 0.1); // A5
          gain2.gain.setValueAtTime(0.1, now + 0.1);
          gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
          osc2.connect(gain2);
          gain2.connect(ctx.destination);
          osc2.start(now + 0.1);
          osc2.stop(now + 0.32);
        }
      } catch (err) {
        console.warn('Audio play prevented or unsupported', err);
      }
    }

    // Auto-dismiss popup after 8 seconds so it doesn't block the screen
    const timer = setTimeout(() => {
      onDismiss(latestNotification.id);
    }, 8000);

    return () => clearTimeout(timer);
  }, [latestNotification?.id, soundEnabled, enabled, onDismiss]);

  if (!enabled || notifications.length === 0) return null;

  const currentSMS = latestNotification;

  const handleQuickSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickReplyText.trim() || !currentSMS) return;
    if (onReply) {
      onReply({
        ...currentSMS,
        message: `Reply sent: "${quickReplyText}" to ${currentSMS.sender}`
      });
    }
    setQuickReplyText('');
    setActiveReplyId(null);
  };

  return (
    <>
      {/* Bottom-Right Floating Toast Notification (Doesn't block top navbar or main UI) */}
      <div className="fixed bottom-5 right-4 sm:right-6 z-50 pointer-events-none flex flex-col items-end max-w-sm w-full">
        <AnimatePresence>
          {currentSMS && (
            <motion.div
              key={currentSMS.id}
              initial={{ y: 50, opacity: 0, scale: 0.9 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 40, opacity: 0, scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 400, damping: 25 }}
              className="pointer-events-auto w-full bg-slate-900/95 dark:bg-slate-950/98 backdrop-blur-xl border border-slate-700/80 rounded-2xl shadow-[0_12px_36px_rgba(0,0,0,0.35)] text-white overflow-hidden p-3.5 relative"
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800 text-[11px] font-medium text-slate-400">
                <div className="flex items-center gap-1.5">
                  <div className="w-4 h-4 rounded-full bg-pink-500/20 border border-pink-500/40 flex items-center justify-center text-pink-400">
                    <MessageSquare size={10} />
                  </div>
                  <span className="font-bold tracking-wider text-pink-400 uppercase text-[9px]">SMS Alert</span>
                  <span className="text-slate-600">•</span>
                  <span className="text-slate-300 font-mono text-[10px]">{currentSMS.phoneNumber || '+66 81 430 0030'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-slate-400">{currentSMS.timestamp || 'Just now'}</span>
                  <button
                    onClick={() => setSoundEnabled(!soundEnabled)}
                    className="p-1 hover:text-white transition-colors"
                    title={soundEnabled ? 'Mute Chime' : 'Unmute Chime'}
                  >
                    {soundEnabled ? <Volume2 size={12} className="text-pink-400" /> : <VolumeX size={12} className="text-slate-500" />}
                  </button>
                  <button
                    onClick={() => onDismiss(currentSMS.id)}
                    className="p-1 hover:text-white transition-colors text-slate-400 hover:text-slate-200"
                    title="Dismiss"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>

              {/* Sender & Content */}
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-pink-500 to-rose-500 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-sm mt-0.5">
                  {currentSMS.sender.charAt(0).toUpperCase() || '💬'}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <h4 className="text-xs font-bold text-white tracking-tight truncate">
                      {currentSMS.sender}
                    </h4>
                    <span className="shrink-0 px-1.5 py-0.2 rounded-full text-[8px] font-black uppercase tracking-wider bg-pink-500/20 text-pink-300 border border-pink-500/30">
                      New
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-200 mt-1 leading-snug line-clamp-2">
                    {currentSMS.message}
                  </p>

                  {/* Inline Reply or Actions */}
                  {activeReplyId === currentSMS.id ? (
                    <form onSubmit={handleQuickSend} className="mt-2 flex items-center gap-1.5">
                      <input
                        type="text"
                        value={quickReplyText}
                        onChange={(e) => setQuickReplyText(e.target.value)}
                        placeholder="พิมพ์ตอบกลับ SMS..."
                        className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-pink-500 transition-all"
                        autoFocus
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1 bg-pink-500 hover:bg-pink-600 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1 shadow-sm"
                      >
                        <CornerDownLeft size={11} />
                        <span>ส่ง</span>
                      </button>
                    </form>
                  ) : (
                    <div className="mt-2 flex items-center gap-1.5">
                      <button
                        onClick={() => setActiveReplyId(currentSMS.id)}
                        className="px-2 py-1 bg-pink-500/20 hover:bg-pink-500/30 border border-pink-500/40 text-pink-300 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1"
                      >
                        <CornerDownLeft size={10} />
                        <span>ตอบกลับ</span>
                      </button>

                      {onReply && (
                        <button
                          onClick={() => onReply(currentSMS)}
                          className="px-2 py-1 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1"
                        >
                          <span>เปิด AI Concierge</span>
                          <ChevronRight size={10} />
                        </button>
                      )}

                      {notifications.length > 1 && (
                        <button
                          onClick={() => setIsInboxOpen(true)}
                          className="ml-auto text-[10px] font-medium text-slate-400 hover:text-white transition-colors flex items-center gap-1"
                        >
                          <Inbox size={10} />
                          <span>+{notifications.length - 1}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* SMS Inbox Modal */}
      <AnimatePresence>
        {isInboxOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg bg-surface border border-border rounded-3xl p-5 sm:p-6 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            >
              <div className="flex items-center justify-between pb-4 border-b border-border">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-pink-500/10 border border-pink-500/30 flex items-center justify-center text-pink-500">
                    <Smartphone size={16} />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm sm:text-base text-ink">ข้อความ SMS ทั้งหมด</h3>
                    <p className="text-xs text-muted">ประวัติการแจ้งเตือน SMS เข้าเบอร์โทรศัพท์</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {onClearAll && notifications.length > 0 && (
                    <button
                      onClick={onClearAll}
                      className="text-xs font-bold text-muted hover:text-rose-500 transition-colors px-2.5 py-1 rounded-lg border border-border"
                    >
                      ล้างทั้งหมด
                    </button>
                  )}
                  <button
                    onClick={() => setIsInboxOpen(false)}
                    className="p-1.5 rounded-full hover:bg-bg text-muted transition-colors"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto py-3 space-y-2.5">
                {notifications.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl bg-bg border border-border flex items-start gap-3 hover:border-pink-500/40 transition-all"
                  >
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-pink-500 to-rose-400 text-white flex items-center justify-center font-black text-xs shrink-0 mt-0.5">
                      {item.sender.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-ink">{item.sender}</span>
                        <span className="text-[10px] font-mono text-muted">{item.phoneNumber || '+66 81 430 0030'}</span>
                      </div>
                      <p className="text-xs text-ink/80 mt-1 leading-relaxed">{item.message}</p>
                      <span className="text-[9px] text-muted block mt-1">{item.timestamp}</span>
                    </div>
                    <button
                      onClick={() => onDismiss(item.id)}
                      className="text-muted hover:text-rose-500 transition-colors p-1"
                      title="ลบข้อความ"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default IncomingSmsNotification;
