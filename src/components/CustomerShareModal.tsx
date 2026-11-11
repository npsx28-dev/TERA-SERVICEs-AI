import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Share2, Copy, Check, QrCode, Smartphone, ExternalLink, ShieldCheck, Lock, Sparkles, CheckCircle2 } from 'lucide-react';

interface CustomerShareModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CustomerShareModal: React.FC<CustomerShareModalProps> = ({ isOpen, onClose }) => {
  const [copied, setCopied] = useState(false);
  const [lockRoleSwitch, setLockRoleSwitch] = useState(true);

  if (!isOpen) return null;

  // Determine direct Web App URL using the active location origin (avoids 403 errors from unreleased URLs)
  const getCleanOrigin = () => {
    return window.location.origin;
  };

  const cleanOrigin = getCleanOrigin();
  const customerLink = `${cleanOrigin}/?role=customer${lockRoleSwitch ? '&guest=true&locked=true' : ''}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(customerLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-surface border border-border w-full max-w-lg rounded-[32px] overflow-hidden flex flex-col shadow-2xl"
        >
          {/* Header */}
          <div className="p-6 border-b border-border flex justify-between items-center bg-gradient-to-r from-bg via-surface to-bg">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-accent/10 border border-accent/20 text-accent flex items-center justify-center shadow-sm">
                <Share2 size={20} />
              </div>
              <div>
                <h2 className="text-lg font-black text-ink">แชร์ลิงก์สำหรับลูกค้า (Customer Direct Portal)</h2>
                <p className="text-[11px] text-muted font-bold">
                  เปิดตรงเข้าสู่ Web App โดยไม่ผ่าน AI Studio
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-9 h-9 rounded-xl hover:bg-bg border border-border flex items-center justify-center transition-colors text-muted hover:text-ink"
            >
              <X size={18} />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-5 overflow-y-auto max-h-[80vh]">
            {/* Feature Highlights Banner */}
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs space-y-2">
              <div className="flex items-center gap-2 font-black text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 size={16} />
                <span>ประโยชน์ของลิงก์ลูกค้าตรง (Direct Guest Access):</span>
              </div>
              <ul className="text-[11px] text-muted space-y-1 font-medium leading-relaxed">
                <li>• <b>ไม่มีประวัติการพัฒนา/แชท:</b> ผู้รับจะเห็นเฉพาะหน้าเว็บแอป TERA Concierge เท่านั้น</li>
                <li>• <b>ล็อกโหมดลูกค้า (Customer Only):</b> ซ่อนเมนู Partner / Provider / Admin เพื่อความปลอดภัย</li>
                <li>• <b>รองรับมือถือและ iPhone:</b> สามารถใช้งาน TERA Voice & Booking ได้ทันที</li>
              </ul>
            </div>

            {/* Lock Mode Toggle */}
            <div className="p-4 rounded-2xl bg-bg border border-border flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Lock size={18} className="text-accent" />
                <div>
                  <p className="text-xs font-black text-ink">ล็อกเฉพาะโหมดลูกค้า (Customer Lock)</p>
                  <p className="text-[11px] text-muted">ซ่อนปุ่มสลับเป็น Partner/Provider สำหรับผู้รับลิงก์</p>
                </div>
              </div>

              <input
                type="checkbox"
                checked={lockRoleSwitch}
                onChange={(e) => setLockRoleSwitch(e.target.checked)}
                className="w-5 h-5 accent-accent cursor-pointer"
              />
            </div>

            {/* Generated Customer Link Box */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-muted uppercase tracking-wider">
                ลิงก์สำหรับส่งให้ลูกค้า:
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={customerLink}
                  className="w-full bg-bg border border-border px-3.5 py-3 rounded-xl text-xs font-mono text-ink focus:outline-none"
                />
                <button
                  onClick={handleCopyLink}
                  className="px-4 py-3 bg-accent text-white font-bold text-xs rounded-xl shadow-md hover:opacity-90 transition-all flex items-center gap-1.5 shrink-0"
                >
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  <span>{copied ? 'คัดลอกแล้ว' : 'คัดลอก'}</span>
                </button>
              </div>

              <div className="pt-1 flex justify-end">
                <a
                  href={customerLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-accent hover:underline flex items-center gap-1"
                >
                  <span>เปิดทดสอบในแท็บใหม่ (Direct Web App)</span>
                  <ExternalLink size={13} />
                </a>
              </div>
            </div>

            {/* QR Code Section */}
            <div className="p-5 bg-white rounded-2xl border border-slate-200 text-center space-y-2">
              <div className="flex items-center justify-center gap-2 text-xs font-bold text-slate-800">
                <QrCode size={16} className="text-slate-600" />
                <span>สแกน QR Code สำหรับลูกค้า (Direct Web App)</span>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl inline-block shadow-inner">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(customerLink)}`}
                  alt="Customer Access QR Code"
                  className="w-36 h-36 mx-auto"
                />
              </div>
              <p className="text-[10px] text-slate-500 font-medium">
                สแกนด้วยกล้อง iPhone / Android เพื่อเปิด Web App ของลูกค้าได้ทันที
              </p>
            </div>

            {/* iPhone / Mobile Guidance Note */}
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs space-y-2 text-amber-600 dark:text-amber-400">
              <div className="flex items-center gap-2 font-black">
                <Smartphone size={16} />
                <span>ข้อแนะนำสำหรับการเปิดบน iPhone / Mobile Browser:</span>
              </div>
              <ul className="list-disc list-inside text-[11px] space-y-1.5 leading-relaxed font-medium">
                <li>
                  <b>กรณีเปิดผ่าน LINE หรือ Facebook Messenger:</b> แนะนำให้เลือกเมนู <b>"Open in Safari"</b> หรือ <b>"เปิดในเบราว์เซอร์หลัก"</b> เพื่อให้ระบบเสียง AI และสแกน QR ทำงานได้อย่างสมบูรณ์
                </li>
                <li>
                  <b>ความปลอดภัย:</b> ลิงก์นี้จะแสดงเฉพาะบริการ TERA Concierge โดยไม่มีเมนูการตั้งค่าระบบหรือประวัติของผู้พัฒนา
                </li>
              </ul>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="p-4 border-t border-border bg-bg flex items-center justify-between">
            <span className="text-[10px] text-muted font-bold flex items-center gap-1">
              <ShieldCheck size={12} className="text-emerald-500" /> TERA Access Security Active
            </span>
            <button
              onClick={onClose}
              className="px-5 py-2 bg-surface hover:bg-bg border border-border text-ink font-bold text-xs rounded-xl transition-all"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default CustomerShareModal;

