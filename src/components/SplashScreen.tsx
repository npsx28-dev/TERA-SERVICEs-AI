import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, ArrowRight, ShieldCheck, Zap } from 'lucide-react';
import teraLogo from '../assets/images/tera_services_ai_logo.png';

interface SplashScreenProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ isOpen, onClose }) => {
  useEffect(() => {
    // Auto-close splash after 3.5 seconds if user doesn't click
    if (isOpen) {
      const timer = setTimeout(() => {
        onClose();
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.4 }}
        className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0C0822]/95 backdrop-blur-2xl p-4 overflow-hidden"
      >
        {/* Ambient Glows */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-[#FF2E93]/25 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-1/4 left-1/2 -translate-x-1/2 translate-y-1/2 w-80 h-80 bg-[#22D3EE]/20 rounded-full blur-3xl pointer-events-none" />

        <motion.div
          initial={{ scale: 0.88, y: 20, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.92, y: -20, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 350, damping: 25 }}
          className="relative max-w-sm w-full text-center flex flex-col items-center p-6 sm:p-8 rounded-[36px] bg-[#151038]/95 border border-[#C084FC]/30 shadow-[0_25px_60px_rgba(4,2,18,0.75),0_0_40px_rgba(255,46,147,0.2)]"
        >
          {/* Official Logo Badge */}
          <div className="relative mb-6">
            <div className="absolute inset-0 rounded-3xl bg-[#FF2E93]/35 blur-xl animate-pulse" />
            <div className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-3xl overflow-hidden border-2 border-[#22D3EE]/50 shadow-2xl p-2 bg-[#FCE7F3]">
              <img
                src={teraLogo}
                alt="TERA SERVICEs AI Official Logo"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain rounded-2xl"
              />
            </div>
            <div className="absolute -bottom-2 -right-2 bg-gradient-to-r from-[#FF2E93] to-[#22D3EE] text-white p-1.5 rounded-full shadow-lg border border-[#151038]">
              <Sparkles size={14} />
            </div>
          </div>

          {/* Brand Title */}
          <div className="space-y-1.5 mb-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#22D3EE]/15 border border-[#22D3EE]/30 text-[#22D3EE] text-[11px] font-extrabold uppercase tracking-widest">
              <Zap size={11} />
              <span>Official Launch Edition</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white mt-1">
              TERA SERVICEs AI
            </h1>
            <p className="text-xs sm:text-sm text-[#BEB4E8] font-medium max-w-xs">
              AI Concierge & Luxury Property Management Platform
            </p>
          </div>

          {/* Highlights */}
          <div className="w-full grid grid-cols-2 gap-2 my-4 text-left">
            <div className="p-2.5 rounded-2xl bg-[#1D154B]/80 border border-[#C084FC]/25 flex items-center gap-2">
              <ShieldCheck size={16} className="text-[#22D3EE] shrink-0" />
              <div className="text-[11px] font-bold text-[#F8F7FF] leading-tight">Thai ID Verified</div>
            </div>
            <div className="p-2.5 rounded-2xl bg-[#1D154B]/80 border border-[#C084FC]/25 flex items-center gap-2">
              <Sparkles size={16} className="text-[#FF2E93] shrink-0" />
              <div className="text-[11px] font-bold text-[#F8F7FF] leading-tight">Gemini AI Inside</div>
            </div>
          </div>

          {/* Launch Button */}
          <button
            onClick={onClose}
            className="w-full mt-2 py-3.5 px-6 rounded-2xl bg-gradient-to-r from-[#FF2E93] via-[#EC4899] to-[#8B5CF6] hover:opacity-95 text-white font-bold text-sm shadow-[0_10px_28px_rgba(255,46,147,0.4)] transition-all flex items-center justify-center gap-2 group cursor-pointer"
          >
            <span>เข้าสู่ระบบ TERA Concierge</span>
            <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
          </button>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
export default SplashScreen;
