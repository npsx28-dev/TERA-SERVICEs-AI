import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, DollarSign, User } from 'lucide-react';

interface Reservation {
  id: string;
  serviceName: string;
  guestEmail: string;
  guestName?: string;
  status: 'pending' | 'confirmed' | 'cancelled';
  startDate: string;
  endDate: string;
  amount?: number;
  commission?: number;
}

interface QuickViewSidebarProps {
  show: boolean;
  setShow: (show: boolean) => void;
  reservation: Reservation | null;
}

const QuickViewSidebar: React.FC<QuickViewSidebarProps> = ({ show, setShow, reservation }) => {
  if (!reservation) return null;

  return (
    <AnimatePresence>
      {show && (
        <>
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShow(false)}
            className="fixed inset-0 z-[90] bg-black/20 backdrop-blur-sm"
          />
          <motion.div 
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            className="fixed top-0 right-0 h-full w-full max-w-sm bg-surface z-[95] shadow-2xl border-l border-border p-8"
          >
            <button 
              onClick={() => setShow(false)}
              className="absolute top-4 right-4 p-2 text-muted hover:text-ink rounded-lg hover:bg-bg"
            >
              <X size={20} />
            </button>
            <h2 className="text-xl font-bold mb-8">Quick View</h2>
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-accent/10 flex items-center justify-center text-accent">
                    <User size={24} />
                </div>
                <div>
                   <p className="text-[10px] font-black uppercase tracking-widest text-muted">Guest</p>
                   <p className="font-bold">{reservation.guestName || 'Anonymous'}</p>
                </div>
              </div>
              
              <div className="bg-bg p-4 rounded-xl space-y-2">
                 <p className="text-[10px] font-black uppercase tracking-widest text-muted">Commission Amount</p>
                 <p className="text-2xl font-black flex items-center text-rose-500">
                    <DollarSign size={20}/>{reservation.commission?.toFixed(2) || '0.00'}
                 </p>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default QuickViewSidebar;
