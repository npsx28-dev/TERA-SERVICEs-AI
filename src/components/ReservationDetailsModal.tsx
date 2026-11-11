import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, User, DollarSign, Calendar, QrCode, FileText } from 'lucide-react';
import { format, parseISO, subDays } from 'date-fns';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import PropertyCheckInQR, { CheckInReservationData } from './PropertyCheckInQR';

interface Reservation {
  id: string;
  serviceName: string;
  propertyName?: string;
  guestEmail: string;
  guestName?: string;
  guestPhone?: string;
  status: 'pending' | 'confirmed' | 'cancelled';
  startDate: string;
  endDate: string;
  amount?: number;
  commission?: number;
  unitCode?: string;
  roomNumber?: string;
  smartLockCode?: string;
  wifiSsid?: string;
  wifiPassword?: string;
  propertyAddress?: string;
  checkInTime?: string;
  checkOutTime?: string;
  verifiedAt?: string;
}

const generateMockPriceData = (basePrice: number = 100) => {
  return Array.from({ length: 30 }, (_, i) => ({
    date: format(subDays(new Date(), 29 - i), 'MMM dd'),
    price: basePrice + Math.floor(Math.random() * 50) - 25,
  }));
};

const PriceHistoryChart: React.FC<{ basePrice: number }> = ({ basePrice }) => {
  const data = generateMockPriceData(basePrice);
  return (
    <div className="h-40 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
          <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={{ borderRadius: 12, padding: 8, fontSize: 12 }} />
          <Area type="monotone" dataKey="price" stroke="#6366f1" fill="#e0e7ff" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

interface ReservationDetailsModalProps {
  show: boolean;
  setShow: (show: boolean) => void;
  reservation: Reservation | null;
}

const ReservationDetailsModal: React.FC<ReservationDetailsModalProps> = ({ show, setShow, reservation }) => {
  const [activeTab, setActiveTab] = useState<'details' | 'checkin_qr'>('details');

  if (!reservation) return null;

  const normalizedCheckInData: CheckInReservationData = {
    id: reservation.id,
    serviceName: reservation.serviceName,
    propertyName: reservation.propertyName || reservation.serviceName,
    guestName: reservation.guestName,
    guestEmail: reservation.guestEmail,
    guestPhone: reservation.guestPhone,
    startDate: reservation.startDate,
    endDate: reservation.endDate,
    status: reservation.status,
    amount: reservation.amount,
    unitCode: reservation.unitCode || reservation.roomNumber,
    smartLockCode: reservation.smartLockCode,
    wifiSsid: reservation.wifiSsid,
    wifiPassword: reservation.wifiPassword,
    propertyAddress: reservation.propertyAddress,
    checkInTime: reservation.checkInTime,
    checkOutTime: reservation.checkOutTime,
    verifiedAt: reservation.verifiedAt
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
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="relative z-[101] w-full max-w-2xl bg-surface rounded-[32px] p-6 sm:p-8 shadow-2xl border border-border my-8"
          >
            <button 
              onClick={() => setShow(false)}
              className="absolute top-6 right-6 p-2 text-muted hover:text-ink rounded-xl hover:bg-bg transition-colors"
            >
              <X size={20} />
            </button>

            {/* Header with Navigation Tabs */}
            <div className="flex items-center justify-between mb-6 pr-10">
              <div>
                <h2 className="text-xl font-extrabold text-ink">Reservation Details</h2>
                <p className="text-xs text-muted font-mono mt-0.5">ID: {reservation.id}</p>
              </div>

              <div className="flex items-center gap-1 bg-bg p-1 rounded-xl border border-border">
                <button
                  onClick={() => setActiveTab('details')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                    activeTab === 'details'
                      ? 'bg-surface text-ink shadow-sm'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  <FileText size={13} />
                  <span>Overview</span>
                </button>
                <button
                  onClick={() => setActiveTab('checkin_qr')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                    activeTab === 'checkin_qr'
                      ? 'bg-accent text-white shadow-sm'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  <QrCode size={13} />
                  <span>Check-In QR Pass</span>
                </button>
              </div>
            </div>

            {activeTab === 'checkin_qr' ? (
              <PropertyCheckInQR
                reservation={normalizedCheckInData}
                variant="card"
                className="bg-transparent border-0 p-0 shadow-none"
              />
            ) : (
              <div className="space-y-6">
                <div>
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-muted mb-2">Guest Information</h4>
                  <div className="bg-bg p-4 rounded-xl flex items-center gap-3 border border-border">
                    <User size={20} className="text-accent"/>
                    <div>
                      <p className="font-bold">{reservation.guestName || 'Anonymous'}</p>
                      <p className="text-xs text-muted">{reservation.guestEmail}</p>
                      {reservation.guestPhone && <p className="text-xs text-muted">{reservation.guestPhone}</p>}
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-muted mb-2">Booking Info</h4>
                  <div className="bg-bg p-4 rounded-xl flex justify-between items-center border border-border">
                    <div>
                      <p className="font-bold">{reservation.serviceName}</p>
                      <p className="text-xs text-muted flex items-center gap-1">
                        <Calendar size={12}/> {format(parseISO(reservation.startDate), 'MMM dd')} - {format(parseISO(reservation.endDate), 'MMM dd, yyyy')}
                      </p>
                    </div>
                    <span className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md ${
                      reservation.status === 'confirmed' ? 'bg-success/10 text-success border border-success/20' : 'bg-amber-500/10 text-amber-600 border border-amber-500/20'
                    }`}>
                      {reservation.status}
                    </span>
                  </div>
                </div>
                
                <div>
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-muted mb-2">Price History (30 Days)</h4>
                  <div className="bg-bg p-4 rounded-xl border border-border">
                    <PriceHistoryChart basePrice={reservation.amount || 100} />
                  </div>
                </div>

                <div>
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-muted mb-2">Financial Breakdown</h4>
                  <div className="bg-bg p-4 rounded-xl space-y-2 border border-border">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted">Total Amount</span>
                      <span className="font-bold flex items-center"><DollarSign size={14}/>{reservation.amount?.toFixed(2) || '0.00'}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted">Commission</span>
                      <span className="font-bold text-rose-500 flex items-center">-<DollarSign size={14}/>{reservation.commission?.toFixed(2) || '0.00'}</span>
                    </div>
                    <div className="border-t border-border pt-2 mt-2 flex justify-between font-bold">
                      <span>Net Earnings</span>
                      <span><DollarSign size={14} className="inline"/>{( (reservation.amount || 0) - (reservation.commission || 0)).toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default ReservationDetailsModal;
