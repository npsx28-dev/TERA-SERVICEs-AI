import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Clock, CheckCircle2 } from 'lucide-react';
import PropertyCheckInQR, { CheckInReservationData } from './PropertyCheckInQR';

interface CheckInModalProps {
  show: boolean;
  setShow: (show: boolean) => void;
  reservation: any | null;
  onManualCheckIn: (reservationId: string) => void;
}

const CheckInModal: React.FC<CheckInModalProps> = ({ show, setShow, reservation, onManualCheckIn }) => {
  if (!reservation) return null;

  const normalizedReservation: CheckInReservationData = {
    id: reservation.id || 'res_default',
    serviceName: reservation.serviceName || reservation.propertyName || 'TERA Luxury Villa',
    propertyName: reservation.propertyName || reservation.serviceName || 'TERA Luxury Villa',
    guestName: reservation.guestName || reservation.guestEmail?.split('@')[0] || 'Guest',
    guestEmail: reservation.guestEmail || '',
    guestPhone: reservation.guestPhone,
    startDate: reservation.startDate || new Date().toISOString(),
    endDate: reservation.endDate || new Date(Date.now() + 86400000 * 2).toISOString(),
    status: reservation.status || 'confirmed',
    amount: reservation.amount,
    unitCode: reservation.unitCode || reservation.roomNumber,
    smartLockCode: reservation.smartLockCode,
    wifiSsid: reservation.wifiSsid,
    wifiPassword: reservation.wifiPassword,
    propertyAddress: reservation.propertyAddress,
    checkInTime: reservation.checkInTime || '14:00',
    checkOutTime: reservation.checkOutTime || '11:00',
    verifiedAt: reservation.verifiedAt || (reservation.checkInHistory?.length ? reservation.checkInHistory[0]?.timestamp : undefined)
  };

  return (
    <AnimatePresence>
      {show && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-y-auto">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShow(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div 
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.92, opacity: 0 }}
            className="relative z-[101] w-full max-w-2xl bg-surface rounded-[32px] p-6 sm:p-8 shadow-2xl border border-border my-8"
          >
            <button 
              onClick={() => setShow(false)}
              className="absolute top-6 right-6 p-2 text-muted hover:text-ink rounded-xl hover:bg-bg transition-colors"
            >
              <X size={20} />
            </button>

            {/* Embedded High-Craft Check-In QR Pass */}
            <PropertyCheckInQR
              reservation={normalizedReservation}
              onCheckInVerified={(resId) => {
                onManualCheckIn(resId);
              }}
              variant="modal"
            />

            {/* Check-in History Log */}
            <div className="mt-6 border-t border-border pt-5">
              <h4 className="text-xs font-black uppercase tracking-wider text-muted mb-3 flex items-center gap-1.5">
                <Clock size={13} className="text-accent" />
                <span>Check-In History & Verification Log</span>
              </h4>
              {reservation.checkInHistory && reservation.checkInHistory.length > 0 ? (
                <div className="space-y-2 max-h-36 overflow-y-auto">
                  {reservation.checkInHistory.map((item: any, index: number) => (
                    <div key={index} className="flex justify-between items-center text-xs bg-bg p-3 rounded-xl border border-border">
                      <span className="text-ink font-bold flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-emerald-500" /> Verified Entry
                      </span>
                      <span className="text-muted font-mono text-[11px]">
                        {new Date(item.timestamp).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted text-xs italic bg-bg p-3.5 rounded-xl border border-border">
                  No previous check-in attempts recorded for this reservation.
                </p>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default CheckInModal;
