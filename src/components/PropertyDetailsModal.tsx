import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Droplets,
  ExternalLink,
  Loader2,
  Maximize,
  Wind,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { WISE_CONFIG, getWisePaymentUrl } from '../constants/wiseConfig';
import { PROPERTIES } from '../constants/properties';
import { WeatherAdvisory } from '../types';

interface Property {
  id: string;
  name: string;
  price: string;
  image: string;
  description: string;
  location?: {
    lat: number;
    lng: number;
    address: string;
    city: string;
  };
}

interface PropertyDetailsModalProps {
  property: Property | null;
  onClose: () => void;
  onBook: (propertyId: string, paymentMethod: 'card' | 'paypal' | 'wise' | 'promptpay') => void;
}

const PropertyDetailsModal: React.FC<PropertyDetailsModalProps> = ({ property, onClose, onBook }) => {
  const { i18n } = useTranslation();
  const isThai = i18n.language?.startsWith('th');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'paypal' | 'wise' | 'promptpay'>('wise');
  const [weatherAdvisory, setWeatherAdvisory] = useState<WeatherAdvisory | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherAcknowledged, setWeatherAcknowledged] = useState(false);

  useEffect(() => {
    if (!property) return;
    let active = true;
    setWeatherLoading(true);
    setWeatherAcknowledged(false);

    const matchedProp = PROPERTIES.find((p) => p.id === property.id);
    const loc = property.location || matchedProp?.location;

    axios
      .get<WeatherAdvisory>('/api/weather/advisory', {
        params: {
          city: loc?.city || property.name,
          lat: loc?.lat,
          lng: loc?.lng,
          serviceName: property.name,
        },
      })
      .then((res) => {
        if (active) {
          const d = res.data;
          setWeatherAdvisory(d && typeof d === 'object' && typeof d.temperatureC === 'number' ? d : null);
        }
      })
      .catch(() => {
        if (active) setWeatherAdvisory(null);
      })
      .finally(() => {
        if (active) setWeatherLoading(false);
      });

    return () => {
      active = false;
    };
  }, [property]);

  if (!property) return null;

  const requiresWarningAck = weatherAdvisory?.severity === 'warning';
  const canSubmitBooking = !requiresWarningAck || weatherAcknowledged;

  const advisoryCardClass =
    weatherAdvisory?.severity === 'warning'
      ? 'bg-rose-500/10 border-rose-500/35 text-rose-800 dark:text-rose-200'
      : weatherAdvisory?.severity === 'caution'
        ? 'bg-amber-500/10 border-amber-500/35 text-amber-800 dark:text-amber-200'
        : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200';

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-8">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 glass-backdrop"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="relative w-full max-w-2xl glass-modal rounded-[48px] overflow-hidden border flex flex-col max-h-[90vh]"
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
                {[property.image, ...PROPERTIES.map((p) => p.image).filter((img) => img !== property.image)].map((img, idx) => (
                  <img
                    key={idx}
                    src={img}
                    referrerPolicy="no-referrer"
                    className="h-32 w-48 object-cover rounded-2xl snap-start border border-border shrink-0"
                    alt={`${property.name} gallery ${idx + 1}`}
                  />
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

          {/* Pre-Reservation Weather & Trip Advisory */}
          <div className="space-y-3">
            <h4 className="text-[10px] font-black uppercase tracking-widest text-muted">
              {isThai ? 'รายงานสภาพอากาศก่อนยืนยันการจอง' : 'Pre-Reservation Weather & Trip Advisory'}
            </h4>
            {weatherLoading ? (
              <div className="p-4 rounded-2xl border border-border bg-bg/70 flex items-center gap-2 text-xs text-muted">
                <Loader2 size={15} className="animate-spin text-accent" />
                <span>{isThai ? 'กำลังตรวจสอบสภาพอากาศปลายทาง...' : 'Checking destination forecast before reservation...'}</span>
              </div>
            ) : weatherAdvisory ? (
              <div className={`p-4 rounded-2xl border space-y-2.5 ${advisoryCardClass}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 shrink-0">
                      {weatherAdvisory.severity === 'good' ? (
                        <CheckCircle2 size={18} />
                      ) : (
                        <AlertTriangle size={18} />
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-black">
                        {isThai ? weatherAdvisory.headlineTh : weatherAdvisory.headlineEn}
                      </div>
                      <p className="text-xs leading-relaxed mt-1 opacity-90">
                        {isThai ? weatherAdvisory.adviceTh : weatherAdvisory.adviceEn}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold pt-1 opacity-90">
                  <span>{weatherAdvisory.city}: {weatherAdvisory.temperatureC}°C ({weatherAdvisory.conditionLabel})</span>
                  <span className="inline-flex items-center gap-1">
                    <Droplets size={12} /> {weatherAdvisory.rainChancePct}% {isThai ? 'โอกาสฝน' : 'rain'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Wind size={12} /> {weatherAdvisory.windKmh} km/h
                  </span>
                </div>

                {requiresWarningAck && (
                  <label className="flex items-start gap-2.5 pt-2 border-t border-rose-500/20 cursor-pointer text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={weatherAcknowledged}
                      onChange={(e) => setWeatherAcknowledged(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-rose-600 rounded shrink-0"
                    />
                    <span>
                      {isThai
                        ? 'ฉันได้รับทราบคำเตือนสภาพอากาศและคำแนะนำการเดินทางก่อนดำเนินการจองที่พักนี้แล้ว'
                        : 'I acknowledge the weather advisory and travel precautions before making this reservation.'}
                    </span>
                  </label>
                )}
              </div>
            ) : null}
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
              onClick={() => {
                if (!canSubmitBooking) return;
                onBook(property.id, paymentMethod);
              }}
              disabled={!canSubmitBooking}
              className={`w-full py-6 rounded-3xl font-black text-xl uppercase tracking-widest transition-all flex items-center justify-center gap-3 ${
                canSubmitBooking
                  ? 'bg-accent text-white hover:opacity-90 shadow-xl shadow-accent/30 animate-pulse hover:animate-none'
                  : 'bg-muted/30 text-muted cursor-not-allowed'
              }`}
            >
              {canSubmitBooking
                ? <>Book Now <ArrowRight size={22} /></>
                : (isThai ? 'กรุณารับทราบคำเตือนอากาศก่อนจอง' : 'Acknowledge Weather Warning First')}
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
