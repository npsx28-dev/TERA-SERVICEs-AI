import React, { useState } from 'react';
import { motion } from 'motion/react';
import { AlertTriangle } from 'lucide-react';

interface CancelConfirmationModalProps {
  show: boolean;
  setShow: (show: boolean) => void;
  reservation: any;
  onConfirm: (reason: string) => void;
}

const CancelConfirmationModal: React.FC<CancelConfirmationModalProps> = ({ show, setShow, reservation, onConfirm }) => {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const handleConfirm = () => {
    if (!reason.trim()) {
      setError('Please provide a reason for cancellation.');
      return;
    }
    setError('');
    onConfirm(reason);
  };

  if (!show || !reservation) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => setShow(false)}
        className="absolute inset-0 bg-ink/80 backdrop-blur-sm"
      />
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="relative w-full max-w-sm bg-surface rounded-[32px] p-8 shadow-2xl border border-border"
      >
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center">
            <AlertTriangle size={32} />
          </div>
          <h2 className="text-xl font-black uppercase text-ink">Cancel Reservation?</h2>
          <p className="text-muted text-sm">Are you sure you want to cancel the reservation for <span className="font-bold text-ink">{reservation.serviceName}</span>? This action cannot be undone.</p>
          <textarea
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError('');
            }}
            placeholder="Reason for cancellation (required)"
            className={`w-full mt-4 bg-bg border ${error ? 'border-rose-500' : 'border-border'} rounded-xl p-3 text-sm focus:outline-none focus:border-accent`}
            rows={3}
          />
          {error && <p className="text-rose-500 text-xs w-full text-left">{error}</p>}
        </div>
        <div className="flex flex-col gap-3 mt-8">
          <button 
            onClick={handleConfirm}
            className="w-full bg-rose-600 text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest hover:opacity-90 transition-all"
          >
            Confirm Cancellation
          </button>
          <button 
            onClick={() => setShow(false)}
            className="w-full bg-bg text-ink py-4 rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-border transition-all"
          >
            Keep Reservation
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default CancelConfirmationModal;
