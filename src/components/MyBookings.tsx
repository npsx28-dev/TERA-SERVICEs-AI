import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Calendar, X } from 'lucide-react';
import { format, isFuture, isPast, parseISO } from 'date-fns';
import { CountdownTimer } from './CountdownTimer';

interface Reservation {
  id: string;
  serviceName: string;
  guestEmail: string;
  status: 'pending' | 'confirmed' | 'cancelled';
  startDate: string;
  endDate: string;
  amount?: number;
}

interface MyBookingsProps {
  reservations: Reservation[];
  onCancel: (reservation: Reservation) => void;
  onSelect: (reservation: Reservation) => void;
  onQuickView: (reservation: Reservation) => void;
  onCheckIn: (reservation: Reservation) => void;
}

const MyBookings: React.FC<MyBookingsProps> = ({ reservations, onCancel, onSelect, onQuickView, onCheckIn }) => {
  const [filter, setFilter] = useState<'upcoming' | 'past'>('upcoming');
  const [sortKey, setSortKey] = useState<'date' | 'amount'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const filteredReservations = reservations
    .filter(res => {
      const date = parseISO(res.startDate);
      return filter === 'upcoming' ? isFuture(date) : isPast(date);
    })
    .sort((a, b) => {
      let comparison = 0;
      if (sortKey === 'date') {
        comparison = parseISO(a.startDate).getTime() - parseISO(b.startDate).getTime();
      } else {
        comparison = (a.amount || 0) - (b.amount || 0);
      }
      return sortDir === 'asc' ? comparison : -comparison;
    });

  return (
    <div className="bg-surface border border-border rounded-[32px] p-8 shadow-sm">
      <div className="flex justify-between items-center mb-6">
        <h3 className="font-bold text-lg flex items-center gap-2"><Calendar size={20} className="text-accent"/> My Bookings</h3>
        <div className="flex gap-2">
          <div className="flex bg-bg rounded-xl p-1">
            {(['upcoming', 'past'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-2 rounded-lg text-xs font-bold capitalize transition-all ${filter === f ? 'bg-white shadow-sm' : 'text-muted'}`}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="flex gap-1 items-center bg-bg rounded-xl p-1">
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as 'date' | 'amount')}
              className="bg-transparent text-xs font-bold text-muted focus:outline-none capitalize py-1 px-2 cursor-pointer"
            >
              <option value="date">Date</option>
              <option value="amount">Amount</option>
            </select>

            <button 
              onClick={() => setSortDir(prev => prev === 'asc' ? 'desc' : 'asc')}
              className="px-2 py-1 bg-white rounded-lg text-xs font-bold text-accent shadow-sm"
            >
              {sortDir === 'asc' ? '▲' : '▼'}
            </button>
          </div>
        </div>
      </div>
      <div className="space-y-4">
        {filteredReservations.length > 0 ? (
          filteredReservations.map((res) => (
            <div key={res.id} onClick={() => onSelect(res)} className="flex items-center justify-between p-4 bg-accent/5 border border-accent/10 rounded-2xl cursor-pointer hover:bg-accent/10 transition-all">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center font-bold text-white uppercase text-xs">
                  {res.serviceName.substring(0, 2)}
                </div>
                <div>
                  <p className="font-bold">{res.serviceName}</p>
                  <p className="text-xs text-muted">{format(parseISO(res.startDate), 'MMM dd')} - {format(parseISO(res.endDate), 'MMM dd, yyyy')}</p>
                  {filter === 'upcoming' && res.status !== 'cancelled' && <div className="mt-1"><CountdownTimer targetDate={res.startDate} /></div>}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-md ${
                  res.status === 'confirmed' ? 'bg-success/10 text-success' : res.status === 'cancelled' ? 'bg-zinc-100 text-zinc-500' : 'bg-amber-500/10 text-amber-600'
                }`}>
                  {res.status}
                </span>
                <button onClick={(e) => { e.stopPropagation(); onQuickView(res); }} className="text-[10px] bg-bg px-2 py-1 rounded-lg font-bold text-accent hover:bg-accent/10">Quick View</button>
                <button onClick={(e) => { e.stopPropagation(); onCheckIn(res); }} className="text-[10px] bg-bg px-2 py-1 rounded-lg font-bold text-success hover:bg-success/10">Check-in</button>
                {res.status !== 'cancelled' && isFuture(parseISO(res.startDate)) && (
                  <button onClick={(e) => { e.stopPropagation(); onCancel(res); }} className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg">
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-12 text-muted italic">No {filter} bookings found.</div>
        )}
      </div>
    </div>
  );
};

export default MyBookings;
