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
        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/95 backdrop-blur-2xl p-4 overflow-hidden"
      >
        {/* Ambient Glows */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-pink-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-1/4 left-1/2 -translate-x-1/2 translate-y-1/2 w-80 h-80 bg-rose-500/15 rounded-full blur-3xl pointer-events-none" />

        <motion.div
          initial={{ scale: 0.88, y: 20, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.92, y: -20, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 350, damping: 25 }}
          className="relative max-w-sm w-full text-center flex flex-col items-center p-6 sm:p-8 rounded-[36px] bg-slate-900/90 border border-slate-800 shadow-[0_25px_60px_rgba(0,0,0,0.6)]"
        >
          {/* Official Logo Badge */}
          <div className="relative mb-6">
            <div className="absolute inset-0 rounded-3xl bg-pink-500/30 blur-xl animate-pulse" />
            <div className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-3xl overflow-hidden border-2 border-pink-400/50 shadow-2xl p-2 bg-[#fae4e7]">
              <img
                src={teraLogo}
                alt="TERA SERVICES AI Official Logo"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain rounded-2xl"
              />
            </div>
            <div className="absolute -bottom-2 -right-2 bg-gradient-to-r from-pink-500 to-rose-500 text-white p-1.5 rounded-full shadow-lg border border-slate-900">
              <Sparkles size={14} />
            </div>
          </div>

          {/* Brand Title */}
          <div className="space-y-1.5 mb-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pink-500/10 border border-pink-500/20 text-pink-400 text-[11px] font-extrabold uppercase tracking-widest">
              <Zap size={11} />
              <span>Official Launch Edition</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white mt-1">
              TERA SERVICES AI
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 font-medium max-w-xs">
              AI Concierge & Luxury Property Management Platform
            </p>
          </div>

          {/* Highlights */}
          <div className="w-full grid grid-cols-2 gap-2 my-4 text-left">
            <div className="p-2.5 rounded-2xl bg-slate-800/60 border border-slate-700/50 flex items-center gap-2">
              <ShieldCheck size={16} className="text-pink-400 shrink-0" />
              <div className="text-[11px] font-bold text-slate-200 leading-tight">Thai ID Verified</div>
            </div>
            <div className="p-2.5 rounded-2xl bg-slate-800/60 border border-slate-700/50 flex items-center gap-2">
              <Sparkles size={16} className="text-pink-400 shrink-0" />
              <div className="text-[11px] font-bold text-slate-200 leading-tight">Gemini AI Inside</div>
            </div>
          </div>

          {/* Launch Button */}
          <button
            onClick={onClose}
            className="w-full mt-2 py-3.5 px-6 rounded-2xl bg-gradient-to-r from-pink-500 via-rose-500 to-pink-600 hover:opacity-95 text-white font-bold text-sm shadow-[0_10px_25px_rgba(244,63,94,0.35)] transition-all flex items-center justify-center gap-2 group cursor-pointer"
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
