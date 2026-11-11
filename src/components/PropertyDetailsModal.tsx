import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, X, Maximize, ExternalLink, Send } from 'lucide-react';
import { WISE_CONFIG, getWisePaymentUrl } from '../constants/wiseConfig';

interface Property {
  id: string;
  name: string;
  price: string;
  image: string;
  description: string;
}

interface PropertyDetailsModalProps {
  property: Property | null;
  onClose: () => void;
  onBook: (propertyId: string, paymentMethod: 'card' | 'paypal' | 'wise' | 'promptpay') => void;
}

const PropertyDetailsModal: React.FC<PropertyDetailsModalProps> = ({ property, onClose, onBook }) => {
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'paypal' | 'wise' | 'promptpay'>('wise');

  if (!property) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-8">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-ink/60 backdrop-blur-md"
      />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="relative w-full max-w-2xl bg-surface rounded-[48px] overflow-hidden shadow-2xl border border-border flex flex-col max-h-[90vh]"
      >
        <button 
          onClick={onClose}
          className="absolute top-6 right-6 z-10 w-10 h-10 bg-black/20 hover:bg-black/40 text-white rounded-full flex items-center justify-center transition-colors backdrop-blur-sm"
        >
          <X size={20} />
        </button>

        <div className="relative h-64 md:h-80 w-full shrink-0">
          <img src={property.image} alt={property.name} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent flex flex-col justify-end p-8">
            <h2 className="text-3xl font-black text-white uppercase tracking-tighter drop-shadow-sm">
              {property.name}
            </h2>
            <div className="text-white font-bold text-lg drop-shadow-md">
              {property.price}/night
            </div>
          </div>
        </div>

        <div className="p-8 md:p-10 space-y-8 overflow-y-auto">
          <div className="space-y-4">
            <h4 className="text-[10px] font-black uppercase tracking-widest text-muted">Property Description</h4>
            <p className="text-base text-ink/80 leading-relaxed font-medium">
              {property.description}
            </p>
            <button 
              onClick={() => alert(`Opening 360-degree tour for ${property.name}...`)}
              className="flex items-center gap-2 text-sm font-bold text-accent hover:underline"
            >
              <Maximize size={16} /> View 360-Degree Virtual Tour
            </button>

            <div className="space-y-4">
              <h4 className="text-[10px] font-black uppercase tracking-widest text-muted">Villa Gallery</h4>
              <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
                {[
                  "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&q=80&w=600",
                  "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&q=80&w=600",
                  "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&q=80&w=600",
                  "https://images.unsplash.com/photo-1582719478250-c89cae47854f?auto=format&fit=crop&q=80&w=600"
                ].map((img, idx) => (
                  <img key={idx} src={img} className="h-32 w-48 object-cover rounded-2xl snap-start border border-border" alt="Villa view" />
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-bg p-4 rounded-2xl border border-border">
              <p className="text-[8px] font-black uppercase tracking-widest text-muted mb-1">Availability</p>
              <p className="font-bold text-sm text-accent">Instant Booking ✨</p>
            </div>
            <div className="bg-bg p-4 rounded-2xl border border-border">
              <p className="text-[8px] font-black uppercase tracking-widest text-muted mb-1">Provider</p>
              <p className="font-bold text-sm text-ink">Verified Host</p>
            </div>
          </div>

          <div className="space-y-4">
            <h4 className="text-[10px] font-black uppercase tracking-widest text-muted">Payment Method & Direct Booking</h4>
            <div className="grid grid-cols-3 gap-2">
              <button 
                onClick={() => setPaymentMethod('wise')}
                className={`p-3 rounded-2xl border-2 transition-all flex flex-col items-center gap-1 ${paymentMethod === 'wise' ? 'border-emerald-600 bg-emerald-500/10' : 'border-border bg-bg'}`}
              >
                <div className="text-lg font-bold text-emerald-700 italic">Wise</div>
                <span className="text-[8px] font-bold text-muted uppercase">App / Intl</span>
              </button>
              <button 
                onClick={() => setPaymentMethod('promptpay')}
                className={`p-3 rounded-2xl border-2 transition-all flex flex-col items-center gap-1 ${paymentMethod === 'promptpay' ? 'border-success bg-success/10' : 'border-border bg-bg'}`}
              >
                <div className="text-lg font-bold text-success italic">PromptPay</div>
                <span className="text-[8px] font-bold text-muted uppercase">Thai QR</span>
              </button>
              <button 
                onClick={() => setPaymentMethod('card')}
                className={`p-3 rounded-2xl border-2 transition-all flex flex-col items-center gap-1 ${paymentMethod === 'card' ? 'border-ink bg-ink/5' : 'border-border bg-bg'}`}
              >
                <div className="text-lg font-bold text-ink">Card</div>
                <span className="text-[8px] font-bold text-muted uppercase">Credit / Debit</span>
              </button>
            </div>

            {paymentMethod === 'wise' && (
              <div className="bg-emerald-500/10 border border-emerald-500/20 p-3 rounded-2xl flex items-center justify-between gap-3 text-left">
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-emerald-600 text-white font-black text-xs flex items-center justify-center italic">W</span>
                  <div>
                    <div className="text-xs font-black text-emerald-900 dark:text-emerald-200">
                      Wise App Instant Transfer
                    </div>
                    <div className="text-[10px] text-muted">
                      Direct to @{WISE_CONFIG.tag} • Mid-market exchange rate
                    </div>
                  </div>
                </div>
                <a
                  href={getWisePaymentUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black px-3 py-1.5 rounded-xl flex items-center gap-1 shadow-sm shrink-0"
                >
                  <span>Open App</span>
                  <ExternalLink size={11} />
                </a>
              </div>
            )}

            <button 
              onClick={() => onBook(property.id, paymentMethod)}
              className="w-full bg-accent text-white py-6 rounded-3xl font-black text-xl uppercase tracking-widest hover:opacity-90 transition-all shadow-xl shadow-accent/30 flex items-center justify-center gap-3 animate-pulse hover:animate-none"
            >
              Book Now <ArrowRight size={22} />
            </button>
            <p className="text-center text-xs text-muted">
              {paymentMethod === 'wise' ? 'Direct transfer via Wise App with zero hidden markups' : 'Instant digital confirmation & boarding pass'}
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default PropertyDetailsModal;
