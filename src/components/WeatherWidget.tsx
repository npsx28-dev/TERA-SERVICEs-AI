import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
  AlertTriangle,
  CheckCircle2,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  Loader2,
  MapPin,
  Sun,
  Wind,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { WeatherAdvisory } from '../types';

const DESTINATIONS = ['Phuket', 'Bangkok', 'Koh Samui', 'Chiang Mai'] as const;

const renderWeatherIcon = (code: number, size = 22) => {
  if (code >= 95) return <CloudLightning size={size} className="text-rose-500" />;
  if (code >= 51) return <CloudRain size={size} className="text-blue-500" />;
  if (code === 0) return <Sun size={size} className="text-amber-500" />;
  return <CloudSun size={size} className="text-amber-400" />;
};

const WeatherWidget: React.FC = () => {
  const { i18n } = useTranslation();
  const isThai = i18n.language?.startsWith('th');
  const [selectedCity, setSelectedCity] = useState<(typeof DESTINATIONS)[number]>('Phuket');
  const [advisory, setAdvisory] = useState<WeatherAdvisory | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    axios
      .get<WeatherAdvisory>('/api/weather/advisory', { params: { city: selectedCity } })
      .then((res) => {
        if (active) {
          const d = res.data;
          setAdvisory(d && typeof d === 'object' && typeof d.temperatureC === 'number' ? d : null);
        }
      })
      .catch(() => {
        if (active) setAdvisory(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedCity]);

  const severityStyles =
    advisory?.severity === 'warning'
      ? 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
      : advisory?.severity === 'caution'
        ? 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-200'
        : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200';

  return (
    <div className="glass-card border p-6 rounded-3xl space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <MapPin size={15} className="text-accent" />
            <h4 className="font-black text-base text-ink tracking-tight">
              {isThai
                ? 'พยากรณ์อากาศและคำแนะนำก่อนเดินทาง'
                : 'Pre-Trip Weather & Travel Advisory'}
            </h4>
          </div>
          <p className="text-xs text-muted">
            {isThai
              ? 'ตรวจสอบสภาพอากาศล่วงหน้า 3 วันก่อนจองที่พักหรือทริปบริการ'
              : 'Live 3-day outlook to advise guests before making any stay or service reservation'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {DESTINATIONS.map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => setSelectedCity(city)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border whitespace-nowrap ${
                selectedCity === city
                  ? 'bg-accent text-white border-accent shadow-sm'
                  : 'bg-bg/70 text-ink/80 border-border hover:border-accent/40'
              }`}
            >
              {city}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8 gap-2 text-xs font-semibold text-muted">
          <Loader2 size={16} className="animate-spin text-accent" />
          <span>{isThai ? 'กำลังโหลดข้อมูลสภาพอากาศ...' : 'Loading live forecast...'}</span>
        </div>
      ) : advisory ? (
        <>
          <div className={`p-4 rounded-2xl border flex items-start gap-3 ${severityStyles}`}>
            <div className="mt-0.5 shrink-0">
              {advisory.severity === 'good' ? (
                <CheckCircle2 size={18} />
              ) : (
                <AlertTriangle size={18} />
              )}
            </div>
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black tracking-tight">
                  {isThai ? advisory.headlineTh : advisory.headlineEn}
                </span>
                <div className="flex items-center gap-3 text-[11px] font-bold opacity-90">
                  <span className="inline-flex items-center gap-1">
                    <Droplets size={12} /> {advisory.rainChancePct}%
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Wind size={12} /> {advisory.windKmh} km/h
                  </span>
                </div>
              </div>
              <p className="text-xs leading-relaxed opacity-90">
                {isThai ? advisory.adviceTh : advisory.adviceEn}
              </p>
            </div>
          </div>

          {advisory.forecastDays.length > 0 && (
            <div className="grid grid-cols-3 gap-3">
              {advisory.forecastDays.map((day) => (
                <div
                  key={day.date}
                  className="flex flex-col items-center gap-1.5 p-3.5 bg-bg/70 border border-border/60 rounded-2xl text-center"
                >
                  <span className="text-xs font-black text-ink">{day.dayLabel}</span>
                  {renderWeatherIcon(day.weatherCode, 22)}
                  <span className="text-sm font-black text-ink">
                    {day.tempMaxC}° <span className="text-xs font-semibold text-muted">/ {day.tempMinC}°</span>
                  </span>
                  <span className="text-[11px] font-semibold text-muted truncate max-w-full">
                    {day.conditionLabel}
                  </span>
                  <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400">
                    {day.rainChancePct}% {isThai ? 'ฝน' : 'rain'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="p-4 rounded-2xl border border-border bg-bg/60 text-xs text-muted">
          {isThai
            ? 'ไม่สามารถโหลดพยากรณ์อากาศได้ชั่วคราว โปรดสอบถาม TERA AI ก่อนยืนยันการจอง'
            : 'Forecast temporarily unavailable. Please ask TERA AI for a travel weather check before booking.'}
        </div>
      )}
    </div>
  );
};

export default WeatherWidget;
