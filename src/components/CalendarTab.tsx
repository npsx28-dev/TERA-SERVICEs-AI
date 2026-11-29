import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Calendar as CalendarIcon, 
  CheckCircle2, 
  Globe, 
  ExternalLink, 
  Plus, 
  Trash2, 
  RefreshCw, 
  Layers, 
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  User,
  QrCode,
  Share2,
  Copy,
  Check,
  AlertTriangle,
  BarChart3,
  CalendarDays,
  List,
  Sparkles,
  Link2,
  Building,
  DollarSign,
  Cpu
} from 'lucide-react';
import { 
  format, 
  addMonths, 
  subMonths, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  isSameMonth, 
  isSameDay, 
  isToday,
  parseISO,
  isValid
} from 'date-fns';
import * as d3 from 'd3';
import axios from 'axios';
import PropertyCheckInQR, { CheckInReservationData } from './PropertyCheckInQR';
import AgodaOtaModal from './AgodaOtaModal';
import BookingOtaModal from './BookingOtaModal';
import {
  PartnerConnectionRecord,
  savePartnerConnection,
  subscribePartnerConnections,
} from '../services/partnerConnections';
import { getApiAuthHeaders, isSafeExternalCalendarUrl } from '../services/apiAuth';

export interface ChannelConfig {
  id: string;
  name: string;
  url: string;
  platform: 'your.rentals' | 'booking' | 'vrbo' | 'custom';
  active: boolean;
}

export interface CalendarEventItem {
  id: string;
  summary: string;
  start: string | Date;
  end: string | Date;
  location?: string;
  source: string;
  priority?: number;
  guestName?: string;
  guestEmail?: string;
  amount?: number;
  unitCode?: string;
}

interface CalendarTabProps {
  syncStatus: string;
  handleSyncAll: (icalUrl: string, calendarId: string, icalUrls?: { name: string; url: string }[]) => void;
  icalUrl: string;
  setIcalUrl: (url: string) => void;
  calendarId: string;
  setCalendarId: (id: string) => void;
  reservations?: any[];
  events?: CalendarEventItem[];
  conflicts?: any[];
  lastSyncTime?: string | null;
  syncedEventsCount?: number;
  syncError?: string | null;
  partnerId?: string;
  partnerEmail?: string;
  listings?: any[];
}

const PRESET_CHANNELS: Omit<ChannelConfig, 'id'>[] = [
  {
    name: 'Your.Rentals (Primary)',
    url: 'https://ical.your.rentals/export/ical/d3eM12k4KxjbRmGxVqyY8ZQl9pLBGNo5/en.ics',
    platform: 'your.rentals',
    active: true
  },
  {
    name: 'Booking.com Channel',
    url: 'https://admin.booking.com/hotel/hoteladmin/ical.html?id=sample',
    platform: 'booking',
    active: false
  },
  {
    name: 'VRBO / HomeAway Feed',
    url: 'https://www.vrbo.com/icalendar/sample.ics',
    platform: 'vrbo',
    active: false
  }
];

export const CalendarTab: React.FC<CalendarTabProps> = ({ 
  syncStatus, 
  handleSyncAll, 
  icalUrl, 
  setIcalUrl, 
  calendarId, 
  setCalendarId,
  reservations = [],
  events = [],
  conflicts = [],
  lastSyncTime,
  syncedEventsCount = 0,
  syncError = null,
  partnerId = 'user_npsx28',
  partnerEmail = 'npsx28@gmail.com',
  listings = [],
}) => {
  const chartRef = useRef<HTMLDivElement>(null);
  const [currentMonth, setCurrentMonth] = useState<Date>(new Date());
  const [viewMode, setViewMode] = useState<'month' | 'agenda' | 'stats'>('month');
  const [selectedDay, setSelectedDay] = useState<Date | null>(new Date());
  const [selectedEventForQR, setSelectedEventForQR] = useState<CheckInReservationData | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedExportUrl, setCopiedExportUrl] = useState(false);

  const [channels, setChannels] = useState<ChannelConfig[]>([
    {
      id: 'chan_your_rentals_primary',
      name: 'Your.Rentals v2 Feed (Primary)',
      url: icalUrl || 'https://ical.your.rentals/export/ical/d3eM12k4KxjbRmGxVqyY8ZQl9pLBGNo5/en.ics',
      platform: 'your.rentals',
      active: true
    }
  ]);

  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelUrl, setNewChannelUrl] = useState('');
  const [channelError, setChannelError] = useState<string | null>(null);
  const [isAddingChannel, setIsAddingChannel] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showAgodaModal, setShowAgodaModal] = useState(false);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [partnerConnections, setPartnerConnections] = useState<PartnerConnectionRecord[]>([]);

  useEffect(() => {
    const unsub = subscribePartnerConnections(partnerId, (items) => {
      setPartnerConnections(items);
    });
    return () => unsub();
  }, [partnerId]);

  // Normalize all calendar events across iCal feeds and direct reservations
  const allNormalizedEvents = useMemo(() => {
    const combined: Array<CalendarEventItem & { rawRes?: any }> = [];

    // 1. Direct App Reservations
    reservations.forEach((r: any) => {
      combined.push({
        id: r.id || `res_${Math.random()}`,
        summary: r.serviceName || r.propertyName || 'TERA Villa Reservation',
        start: r.startDate,
        end: r.endDate,
        location: r.propertyAddress || 'Koh Samui, Thailand',
        source: 'Direct Booking',
        priority: 1,
        guestName: r.guestName || r.guestEmail?.split('@')[0] || 'Direct Guest',
        guestEmail: r.guestEmail,
        amount: r.amount,
        unitCode: r.unitCode || r.roomNumber || 'Villa 101',
        rawRes: r
      });
    });

    // 2. Synced iCal / External Events
    events.forEach((e: any) => {
      // Avoid exact duplicate IDs if already in direct
      if (!combined.some(c => c.id === e.id)) {
        combined.push({
          id: e.id || `evt_${Math.random()}`,
          summary: e.summary || 'Channel Booking',
          start: e.start,
          end: e.end,
          location: e.location || 'Na Thon Beach, Thailand',
          source: e.source || 'Your.Rentals',
          priority: e.priority || 2,
          guestName: e.summary?.split('(')[0]?.trim() || 'Verified Guest',
          unitCode: e.summary?.includes('Property:') ? e.summary.split('Property:')[1]?.trim() : 'Villa Suite'
        });
      }
    });

    return combined;
  }, [reservations, events]);

  // D3 Occupancy & Trend Chart
  useEffect(() => {
    if (!chartRef.current || viewMode !== 'stats') return;

    const margin = { top: 20, right: 30, bottom: 40, left: 40 };
    const width = Math.min(chartRef.current.clientWidth || 600, 680) - margin.left - margin.right;
    const height = 220 - margin.top - margin.bottom;

    d3.select(chartRef.current).selectAll('*').remove();

    const svg = d3.select(chartRef.current)
      .append('svg')
      .attr('width', width + margin.left + margin.right)
      .attr('height', height + margin.top + margin.bottom)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Aggregate bookings by day
    const dateCounts: Record<string, number> = {};
    allNormalizedEvents.forEach(res => {
      try {
        const s = typeof res.start === 'string' ? parseISO(res.start) : new Date(res.start);
        if (isValid(s)) {
          const key = format(s, 'yyyy-MM-dd');
          dateCounts[key] = (dateCounts[key] || 0) + 1;
        }
      } catch (err) {
        console.warn("Date parse error", err);
      }
    });

    // Generate upcoming 30 days
    const today = new Date();
    const data = Array.from({ length: 30 }).map((_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const key = format(d, 'yyyy-MM-dd');
      return {
        date: d,
        dateKey: key,
        count: dateCounts[key] || 0
      };
    });

    // Scales
    const x = d3.scaleBand()
      .domain(data.map(d => d.dateKey))
      .range([0, width])
      .padding(0.2);

    const maxCount = Math.max(d3.max(data, d => d.count) || 1, 3);
    const y = d3.scaleLinear()
      .domain([0, maxCount])
      .range([height, 0]);

    // Grid lines
    svg.append('g')
      .attr('class', 'grid')
      .attr('opacity', 0.1)
      .call(d3.axisLeft(y).ticks(4).tickSize(-width).tickFormat(() => ''));

    // Bars
    svg.selectAll('.bar')
      .data(data)
      .enter()
      .append('rect')
      .attr('class', 'bar')
      .attr('x', d => x(d.dateKey) || 0)
      .attr('y', d => y(d.count))
      .attr('width', x.bandwidth())
      .attr('height', d => height - y(d.count))
      .attr('rx', 4)
      .attr('fill', d => d.count > 0 ? '#10b981' : 'var(--color-border, #e2e8f0)')
      .attr('opacity', d => d.count > 0 ? 0.9 : 0.4);

    // X Axis with few labels
    const xAxis = d3.axisBottom(x)
      .tickValues(data.filter((_, i) => i % 5 === 0).map(d => d.dateKey))
      .tickFormat(d => {
        try {
          return format(parseISO(d as string), 'MMM dd');
        } catch {
          return d as string;
        }
      });

    svg.append('g')
      .attr('transform', `translate(0,${height})`)
      .attr('font-size', '10px')
      .attr('color', 'var(--color-muted, #64748b)')
      .call(xAxis);

    // Y Axis
    svg.append('g')
      .attr('font-size', '10px')
      .attr('color', 'var(--color-muted, #64748b)')
      .call(d3.axisLeft(y).ticks(3));

  }, [allNormalizedEvents, viewMode]);

  // Calendar Day Computation
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart);
  const endDate = endOfWeek(monthEnd);
  const calendarDays = eachDayOfInterval({ start: startDate, end: endDate });

  const getEventsForDay = (day: Date) => {
    return allNormalizedEvents.filter(event => {
      try {
        const s = typeof event.start === 'string' ? parseISO(event.start) : new Date(event.start);
        const e = typeof event.end === 'string' ? parseISO(event.end) : new Date(event.end);
        if (!isValid(s) || !isValid(e)) return false;
        return (
          isSameDay(day, s) ||
          isSameDay(day, e) ||
          (day > s && day < e)
        );
      } catch {
        return false;
      }
    });
  };

  const selectedDayEvents = useMemo(() => {
    if (!selectedDay) return [];
    return getEventsForDay(selectedDay);
  }, [selectedDay, allNormalizedEvents]);

  // Handle Channel Add
  const handleAddChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = newChannelUrl.trim();
    if (!cleanUrl) return;

    if (!isSafeExternalCalendarUrl(cleanUrl)) {
      setChannelError('ลิงก์ปฏิทินไม่ปลอดภัยหรือไม่รองรับ กรุณาใช้ลิงก์ https:// จากผู้ให้บริการภายนอก (ห้ามใช้ localhost หรือ IP ภายใน)');
      return;
    }

    setChannelError(null);
    setIsAddingChannel(true);

    let detectedPlatform: ChannelConfig['platform'] = 'custom';
    const lowerUrl = cleanUrl.toLowerCase();
    if (lowerUrl.includes('your.rentals')) detectedPlatform = 'your.rentals';
    else if (lowerUrl.includes('booking')) detectedPlatform = 'booking';
    else if (lowerUrl.includes('vrbo')) detectedPlatform = 'vrbo';

    const name = newChannelName.trim() || (
      detectedPlatform === 'your.rentals' ? 'Your.Rentals Channel' : 
      detectedPlatform === 'booking' ? 'Booking.com Feed' : 
      detectedPlatform === 'vrbo' ? 'VRBO Feed' : 
      'External Website iCal'
    );

    const safePartnerSlug = partnerId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const newChan: ChannelConfig = {
      id: `${safePartnerSlug}_chan_${Date.now()}`,
      name,
      url: cleanUrl,
      platform: detectedPlatform,
      active: true
    };

    const provider =
      detectedPlatform === 'your.rentals'
        ? 'your_rentals'
        : detectedPlatform === 'booking'
          ? 'booking'
          : 'ical';

    try {
      const headers = await getApiAuthHeaders();
      await axios.post(
        '/api/ota/sync',
        {
          partnerId,
          propertyId: newChan.id,
          channel: provider,
          action: 'connect',
          propertyName: name,
          icalUrl: newChan.url,
        },
        { headers }
      );

      setChannels(prev => [...prev, newChan]);
      setNewChannelName('');
      setNewChannelUrl('');
      setShowAddModal(false);

      await savePartnerConnection({
        partnerId,
        provider,
        propertyId: newChan.id,
        propertyName: name,
        icalUrl: newChan.url,
        connectionMode: 'live',
        status: 'connected',
        statusMessage: 'เชื่อมต่อปฏิทิน iCal ผ่านระบบกลาง TERA SERVICEs AI เรียบร้อยแล้ว',
        gatewayProvider: 'TERA SERVICEs AI Central Proxy',
        lastSyncedAt: new Date().toISOString(),
      }).catch(() => {});
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        'ไม่สามารถเพิ่มช่องทางปฏิทินได้ กรุณาตรวจสอบลิงก์แล้วลองอีกครั้ง';
      setChannelError(msg);
    } finally {
      setIsAddingChannel(false);
    }
  };

  const handleRemoveChannel = (id: string) => {
    setChannels(prev => prev.filter(c => c.id !== id));
  };

  const toggleChannelActive = (id: string) => {
    setChannels(prev => prev.map(c => c.id === id ? { ...c, active: !c.active } : c));
  };

  const triggerMultiSync = () => {
    const activeChans = channels.filter(c => c.active).map(c => ({ name: c.name, url: c.url }));
    const primaryUrl = channels.find(c => c.active)?.url || icalUrl || 'https://ical.your.rentals/export/ical/d3eM12k4KxjbRmGxVqyY8ZQl9pLBGNo5/en.ics';
    handleSyncAll(primaryUrl, calendarId, activeChans);
  };

  // Copy Direct Link to this Calendar Tab
  const handleCopyDirectLink = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('tab', 'calendar');
    navigator.clipboard.writeText(url.toString());
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Copy TERA Calendar Export Feed
  const handleCopyExportFeed = () => {
    const exportFeedUrl = `${window.location.origin}/api/calendar/export.ics?property=tera_villa_01`;
    navigator.clipboard.writeText(exportFeedUrl);
    setCopiedExportUrl(true);
    setTimeout(() => setCopiedExportUrl(false), 2000);
  };

  // Launch QR Pass for an event
  const openQRForEvent = (event: CalendarEventItem & { rawRes?: any }) => {
    const qrData: CheckInReservationData = {
      id: event.id,
      serviceName: event.summary,
      propertyName: event.summary,
      guestName: event.guestName || 'Valued Guest',
      guestEmail: event.guestEmail || '',
      startDate: typeof event.start === 'string' ? event.start : event.start.toISOString(),
      endDate: typeof event.end === 'string' ? event.end : event.end.toISOString(),
      status: 'confirmed',
      amount: event.amount || 250,
      unitCode: event.unitCode || 'Villa 101',
      smartLockCode: '829412#',
      wifiSsid: 'TERA-Guest-Ultra',
      wifiPassword: 'tera-welcome-2026',
      propertyAddress: event.location || 'Na Thon Beach Sunset Villa, Koh Samui',
      checkInTime: '14:00',
      checkOutTime: '11:00'
    };
    setSelectedEventForQR(qrData);
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-5xl mx-auto space-y-6 text-ink pb-12"
    >
      {/* Top Header Card */}
      <div className="glass-card border rounded-[32px] p-6 sm:p-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-border">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 bg-accent/10 text-accent rounded-2xl flex items-center justify-center shrink-0 shadow-inner">
              <CalendarIcon size={28} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black uppercase tracking-wider bg-accent/10 text-accent px-2.5 py-0.5 rounded-full border border-accent/20">
                  Live Multi-Website Channel Manager
                </span>
                <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-600 px-2 py-0.5 rounded-full border border-emerald-500/20 flex items-center gap-1">
                  <ShieldCheck size={11} /> Auto-Conflict Resolution Active
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-ink tracking-tight mt-1">
                TERA Calendar & Channel Hub
              </h2>
              <p className="text-xs text-muted font-medium mt-0.5">
                Real-time booking synchronization across Your.Rentals v2, Booking.com, VRBO & Direct In-App reservations.
              </p>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
            <button
              onClick={handleCopyDirectLink}
              title="Copy link to open this Calendar Tab directly"
              className="px-3.5 py-2.5 bg-bg border border-border rounded-xl text-xs font-bold text-ink hover:border-ink/40 transition-all flex items-center gap-1.5 shadow-2xs"
            >
              {copiedLink ? <Check size={14} className="text-emerald-500" /> : <Link2 size={14} />}
              <span>{copiedLink ? 'Link Copied!' : 'Share Calendar'}</span>
            </button>

            <button
              onClick={triggerMultiSync}
              disabled={syncStatus === 'syncing'}
              className={`px-5 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center gap-2 shadow-md ${
                syncStatus === 'success' 
                  ? 'bg-emerald-500 text-white' 
                  : 'bg-accent text-white hover:opacity-90 active:scale-95'
              }`}
            >
              <RefreshCw size={14} className={syncStatus === 'syncing' ? 'animate-spin' : ''} />
              <span>{syncStatus === 'syncing' ? 'Syncing...' : syncStatus === 'success' ? 'Synced!' : 'Sync All Feeds'}</span>
            </button>
          </div>
        </div>

        {/* Sync Status Banner */}
        <div className="pt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
          <div className="p-3 bg-bg rounded-2xl border border-border">
            <span className="text-[10px] font-black uppercase text-muted tracking-wider block">Total Bookings</span>
            <p className="text-lg font-black text-ink mt-0.5">{allNormalizedEvents.length}</p>
            <span className="text-[10px] text-muted">Across all channels</span>
          </div>

          <div className="p-3 bg-bg rounded-2xl border border-border">
            <span className="text-[10px] font-black uppercase text-muted tracking-wider block">Active Channels</span>
            <p className="text-lg font-black text-emerald-600 mt-0.5">{channels.filter(c => c.active).length} Connected</p>
            <span className="text-[10px] text-muted">Your.Rentals v2 enabled</span>
          </div>

          <div className="p-3 bg-bg rounded-2xl border border-border">
            <span className="text-[10px] font-black uppercase text-muted tracking-wider block">Schedule Conflicts</span>
            <p className={`text-lg font-black mt-0.5 ${conflicts.length > 0 ? 'text-amber-500' : 'text-emerald-500'}`}>
              {conflicts.length > 0 ? `${conflicts.length} Resolved` : '0 Conflicts'}
            </p>
            <span className="text-[10px] text-muted">Auto-blocked dates</span>
          </div>

          <div className="p-3 bg-bg rounded-2xl border border-border">
            <span className="text-[10px] font-black uppercase text-muted tracking-wider block">Last Synced</span>
            <p className="text-xs font-bold text-ink mt-1 truncate">{lastSyncTime || 'Just now'}</p>
            <span className="text-[10px] text-muted">Feed: ...d3eM12k4Kx</span>
          </div>
        </div>
      </div>

      {/* Sync Error / Skipped Unsafe URL Warning Box */}
      {syncError && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-amber-500/10 border border-amber-500/30 p-4 rounded-3xl text-left flex items-start gap-3"
        >
          <AlertTriangle size={18} className="text-amber-500 shrink-0 mt-0.5" />
          <div className="flex-1 text-xs">
            <h4 className="font-bold text-amber-800 dark:text-amber-300">แจ้งเตือนการซิงค์ปฏิทิน</h4>
            <p className="text-amber-700 dark:text-amber-200 mt-0.5">{syncError}</p>
          </div>
        </motion.div>
      )}

      {/* Conflicts Alert Box if any */}
      {conflicts.length > 0 && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-amber-500/10 border border-amber-500/30 p-4 sm:p-5 rounded-3xl text-left flex items-start gap-3"
        >
          <AlertTriangle size={20} className="text-amber-500 shrink-0 mt-0.5" />
          <div className="flex-1 text-xs">
            <h4 className="font-bold text-amber-700 dark:text-amber-400 text-sm">
              Schedule Overlaps Resolved ({conflicts.length})
            </h4>
            <p className="text-amber-600/90 dark:text-amber-300 mt-0.5">
              The TERA intelligent priority engine automatically prioritized Direct & Your.Rentals bookings over secondary feeds to prevent double-booking.
            </p>
          </div>
        </motion.div>
      )}

      {/* View Mode Tabs & Navigation Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 glass-card border p-3 sm:p-4 rounded-2xl">
        {/* Month Picker Controls */}
        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-start">
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
              className="p-2 rounded-xl bg-bg border border-border text-ink hover:border-ink/40 transition-colors"
              title="Previous Month"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => setCurrentMonth(new Date())}
              className="px-3 py-1.5 rounded-xl bg-bg border border-border text-xs font-bold text-ink hover:border-ink/40 transition-colors"
            >
              Today
            </button>
            <button
              onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
              className="p-2 rounded-xl bg-bg border border-border text-ink hover:border-ink/40 transition-colors"
              title="Next Month"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <h3 className="text-base sm:text-lg font-black text-ink tracking-tight ml-2">
            {format(currentMonth, 'MMMM yyyy')}
          </h3>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center gap-1 bg-bg p-1 rounded-xl border border-border w-full sm:w-auto justify-center">
          <button
            onClick={() => setViewMode('month')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              viewMode === 'month' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
            }`}
          >
            <CalendarDays size={14} />
            <span>Month Grid</span>
          </button>
          <button
            onClick={() => setViewMode('agenda')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              viewMode === 'agenda' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
            }`}
          >
            <List size={14} />
            <span>Agenda ({allNormalizedEvents.length})</span>
          </button>
          <button
            onClick={() => setViewMode('stats')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              viewMode === 'stats' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
            }`}
          >
            <BarChart3 size={14} />
            <span>Occupancy Trends</span>
          </button>
        </div>
      </div>

      {/* Main View Area */}
      <AnimatePresence mode="wait">
        {viewMode === 'month' && (
          <motion.div
            key="month-view"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6"
          >
            {/* Calendar 7-Day Grid */}
            <div className="lg:col-span-8 glass-card border rounded-[32px] p-5 sm:p-7">
              {/* Day Headers */}
              <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2 text-center">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => (
                  <div key={i} className="text-[11px] font-black uppercase tracking-wider text-muted py-1">
                    {d}
                  </div>
                ))}
              </div>

              {/* Day Cells */}
              <div className="grid grid-cols-7 gap-1 sm:gap-2">
                {calendarDays.map((day, idx) => {
                  const isCurrentMonth = isSameMonth(day, currentMonth);
                  const isCurrentDay = isToday(day);
                  const isSelected = selectedDay && isSameDay(day, selectedDay);
                  const dayEvents = getEventsForDay(day);
                  const hasEvents = dayEvents.length > 0;

                  return (
                    <button
                      key={idx}
                      onClick={() => setSelectedDay(day)}
                      className={`min-h-[85px] sm:min-h-[105px] p-1.5 sm:p-2 rounded-2xl border text-left flex flex-col justify-between transition-all relative ${
                        isSelected 
                          ? 'border-accent bg-accent/5 ring-2 ring-accent/30' 
                          : isCurrentDay
                          ? 'border-emerald-500 bg-emerald-500/5'
                          : isCurrentMonth
                          ? 'border-border/80 bg-bg/50 hover:bg-bg hover:border-ink/20'
                          : 'border-border/30 bg-bg/20 text-muted/40'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className={`text-xs font-bold ${
                          isCurrentDay 
                            ? 'w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[11px]'
                            : isSelected
                            ? 'text-accent font-black'
                            : isCurrentMonth ? 'text-ink' : 'text-muted/40'
                        }`}>
                          {format(day, 'd')}
                        </span>
                        {hasEvents && (
                          <span className="w-2 h-2 rounded-full bg-accent"></span>
                        )}
                      </div>

                      {/* Event Mini Indicators */}
                      <div className="space-y-1 w-full mt-1 overflow-hidden">
                        {dayEvents.slice(0, 2).map((ev, i) => (
                          <div
                            key={i}
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md truncate ${
                              ev.source.includes('Your.Rentals') ? 'bg-accent/20 text-accent border border-accent/30' :
                              ev.source.includes('Direct') ? 'bg-emerald-500/20 text-emerald-600 border border-emerald-500/30' :
                              'bg-blue-500/20 text-blue-600 border border-blue-500/30'
                            }`}
                          >
                            {ev.summary}
                          </div>
                        ))}
                        {dayEvents.length > 2 && (
                          <span className="text-[9px] text-muted font-bold block pl-1">
                            +{dayEvents.length - 2} more
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Day Details Drawer */}
            <div className="lg:col-span-4 glass-card border rounded-[32px] p-6 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-muted block">Selected Date</span>
                    <h4 className="text-base font-black text-ink">
                      {selectedDay ? format(selectedDay, 'EEEE, dd MMMM yyyy') : 'Pick a Date'}
                    </h4>
                  </div>
                  <span className="text-xs font-bold text-accent bg-accent/10 px-2.5 py-1 rounded-xl">
                    {selectedDayEvents.length} Bookings
                  </span>
                </div>

                {/* List of events on this day */}
                <div className="mt-4 space-y-3 max-h-[380px] overflow-y-auto pr-1">
                  {selectedDayEvents.length > 0 ? (
                    selectedDayEvents.map((ev, i) => (
                      <div key={i} className="p-4 bg-bg rounded-2xl border border-border space-y-2 text-left">
                        <div className="flex items-start justify-between gap-2">
                          <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                            ev.source.includes('Your.Rentals') ? 'bg-accent/20 text-accent border border-accent/30' :
                            ev.source.includes('Direct') ? 'bg-emerald-500/20 text-emerald-600 border border-emerald-500/30' :
                            'bg-blue-500/20 text-blue-600 border border-blue-500/30'
                          }`}>
                            {ev.source}
                          </span>
                          <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
                            <CheckCircle2 size={11} /> Confirmed
                          </span>
                        </div>

                        <h5 className="font-bold text-xs text-ink">{ev.summary}</h5>
                        
                        <div className="text-[11px] text-muted space-y-1">
                          <p className="flex items-center gap-1.5">
                            <Clock size={12} />
                            <span>
                              {format(new Date(ev.start), 'MMM dd')} - {format(new Date(ev.end), 'MMM dd, yyyy')}
                            </span>
                          </p>
                          <p className="flex items-center gap-1.5">
                            <User size={12} />
                            <span>{ev.guestName || 'Valued Guest'} ({ev.unitCode || 'Villa 101'})</span>
                          </p>
                        </div>

                        <button
                          onClick={() => openQRForEvent(ev)}
                          className="w-full mt-2 py-2 bg-surface border border-accent/30 text-accent rounded-xl text-xs font-bold hover:bg-accent hover:text-white transition-all flex items-center justify-center gap-1.5 shadow-2xs"
                        >
                          <QrCode size={13} />
                          <span>Generate Check-In QR Pass</span>
                        </button>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-10 text-muted space-y-2">
                      <CalendarIcon size={32} className="mx-auto opacity-40 text-muted" />
                      <p className="text-xs font-medium">No bookings scheduled on this date.</p>
                      <p className="text-[11px] text-emerald-600 font-bold">Available for guest reservation</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Quick sync tip */}
              <div className="p-3 bg-bg/80 border border-border rounded-2xl text-[11px] text-muted text-left">
                💡 Bookings from <strong>Your.Rentals v2</strong> and all connected feeds reflect immediately upon synchronization.
              </div>
            </div>
          </motion.div>
        )}

        {viewMode === 'agenda' && (
          <motion.div
            key="agenda-view"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="glass-card border rounded-[32px] p-6 sm:p-8 space-y-4"
          >
            <div className="flex items-center justify-between pb-4 border-b border-border">
              <div>
                <h3 className="text-lg font-black text-ink">Upcoming Reservations & Schedule Agenda</h3>
                <p className="text-xs text-muted">Chronological timeline of all incoming guest arrivals.</p>
              </div>
              <span className="text-xs font-bold text-ink bg-bg px-3 py-1 rounded-xl border border-border">
                {allNormalizedEvents.length} Total Records
              </span>
            </div>

            <div className="space-y-3">
              {allNormalizedEvents.length > 0 ? (
                allNormalizedEvents.map((ev, index) => (
                  <div 
                    key={index} 
                    className="p-4 sm:p-5 bg-bg rounded-2xl border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left hover:border-ink/20 transition-all"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-accent/10 text-accent flex items-center justify-center shrink-0 font-bold text-xs mt-0.5">
                        #{index + 1}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-bold text-sm text-ink">{ev.summary}</h4>
                          <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                            ev.source.includes('Your.Rentals') ? 'bg-accent/20 text-accent border border-accent/30' :
                            ev.source.includes('Direct') ? 'bg-emerald-500/20 text-emerald-600 border border-emerald-500/30' :
                            'bg-blue-500/20 text-blue-600 border border-blue-500/30'
                          }`}>
                            {ev.source}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs text-muted mt-1 flex-wrap">
                          <span className="flex items-center gap-1 text-ink font-medium">
                            <Clock size={12} className="text-accent" />
                            {format(new Date(ev.start), 'EEE, dd MMM')} &rarr; {format(new Date(ev.end), 'EEE, dd MMM yyyy')}
                          </span>
                          <span className="flex items-center gap-1">
                            <User size={12} />
                            {ev.guestName || 'Guest'}
                          </span>
                          <span className="flex items-center gap-1">
                            <MapPin size={12} />
                            {ev.unitCode || 'Villa 101'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <button
                        onClick={() => openQRForEvent(ev)}
                        className="px-4 py-2 bg-accent text-white rounded-xl text-xs font-bold shadow-sm hover:opacity-90 transition-all flex items-center gap-1.5"
                      >
                        <QrCode size={13} />
                        <span>Check-In Pass</span>
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-16 text-center text-muted space-y-3">
                  <CalendarIcon size={40} className="mx-auto opacity-30" />
                  <p className="text-sm font-bold">No active reservations loaded.</p>
                  <button
                    onClick={triggerMultiSync}
                    className="px-4 py-2 bg-accent text-white rounded-xl text-xs font-bold shadow-md hover:opacity-90"
                  >
                    Sync Your.Rentals Calendar Feed Now
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {viewMode === 'stats' && (
          <motion.div
            key="stats-view"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="glass-card border rounded-[32px] p-6 sm:p-8 space-y-6"
          >
            <div className="flex items-center justify-between pb-4 border-b border-border">
              <div>
                <h3 className="text-lg font-black text-ink">Occupancy Density & 30-Day Outlook</h3>
                <p className="text-xs text-muted">Daily booked room nights and channel distribution analytics.</p>
              </div>
            </div>

            {/* D3 Visualizer Canvas */}
            <div className="p-4 bg-bg rounded-3xl border border-border flex flex-col items-center justify-center">
              <div ref={chartRef} className="w-full flex justify-center" />
              <p className="text-[10px] text-muted font-medium mt-2">
                Green bars indicate confirmed reservations on corresponding calendar dates.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Connected Channel Websites List & Management */}
      <div className="glass-card border rounded-[32px] p-6 sm:p-8 text-left space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
          <div>
            <h3 className="text-base font-black text-ink flex items-center gap-2">
              <Layers size={18} className="text-accent" />
              <span>Multi-Website Channel Feed Manager ({channels.length})</span>
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Manage live calendar feeds to keep dates blocked and sync arrival passes seamlessly.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyExportFeed}
              className="px-3.5 py-2 bg-bg border border-border text-ink font-bold text-xs rounded-xl flex items-center gap-1.5 hover:border-ink/40 transition-colors shadow-2xs"
            >
              {copiedExportUrl ? <Check size={13} className="text-emerald-500" /> : <Share2 size={13} />}
              <span>{copiedExportUrl ? 'Export URL Copied' : 'Export TERA iCal'}</span>
            </button>

            <button
              onClick={() => setShowAddModal(true)}
              className="px-3.5 py-2 bg-accent text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-md hover:opacity-90 transition-all"
            >
              <Plus size={13} />
              <span>Add Channel URL</span>
            </button>
          </div>
        </div>

        {/* Quick Launch Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-gradient-to-br from-accent/10 to-pink-500/10 border border-accent/30 flex items-center justify-between">
            <div>
              <span className="text-xs font-black uppercase text-accent tracking-wider">Primary Channel</span>
              <h4 className="text-sm font-bold text-ink">Your.Rentals v2</h4>
              <p className="text-[11px] text-muted">app.your.rentals/v2/ sync</p>
            </div>
            <a
              href="https://app.your.rentals/v2/"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 bg-accent text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm hover:opacity-90 shrink-0"
            >
              <span>Open</span>
              <ExternalLink size={12} />
            </a>
          </div>

          <div className="p-4 rounded-2xl bg-gradient-to-br from-purple-500/10 to-accent/10 border border-purple-500/30 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black uppercase text-purple-500 tracking-wider">JSON OTA API</span>
                <span className="bg-purple-500/20 text-purple-600 text-[8px] font-black uppercase px-1.5 py-0.2 rounded">OAuth 2.0</span>
              </div>
              <h4 className="text-sm font-bold text-ink">Agoda & Genting</h4>
              <p className="text-[11px] text-muted">Rates & Availability Push</p>
            </div>
            <button
              onClick={() => setShowAgodaModal(true)}
              className="px-3 py-1.5 bg-purple-600 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm hover:bg-purple-700 shrink-0 transition-colors"
            >
              <Cpu size={12} />
              <span>Connect</span>
            </button>
          </div>

          <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-500/10 to-indigo-500/10 border border-blue-500/30 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black uppercase text-blue-500 tracking-wider">OTA API & iCal</span>
                <span className="bg-blue-500/20 text-blue-600 text-[8px] font-black uppercase px-1.5 py-0.2 rounded">2-Way</span>
              </div>
              <h4 className="text-sm font-bold text-ink">Booking.com & VRBO</h4>
              <p className="text-[11px] text-muted">Connectivity API + .ics</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => setShowBookingModal(true)}
                className="px-3 py-1.5 bg-[#003580] text-white font-bold text-xs rounded-xl flex items-center gap-1 shadow-sm hover:opacity-90 transition-opacity"
              >
                <Cpu size={12} />
                <span>API</span>
              </button>
              <button
                onClick={() => setShowAddModal(true)}
                className="px-2.5 py-1.5 bg-surface border border-border text-ink font-bold text-xs rounded-xl flex items-center gap-1 shadow-2xs hover:bg-bg"
                title="Add custom .ics feed"
              >
                <Plus size={12} />
              </button>
            </div>
          </div>
        </div>

        {/* Channels List */}
        <div className="space-y-2.5">
          {channels.map((chan) => (
            <div key={chan.id} className="p-4 rounded-2xl bg-bg border border-border flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <input
                  type="checkbox"
                  checked={chan.active}
                  onChange={() => toggleChannelActive(chan.id)}
                  className="w-4 h-4 rounded text-accent focus:ring-accent accent-accent cursor-pointer"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-ink truncate">{chan.name}</span>
                    <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                      chan.platform === 'your.rentals' ? 'bg-accent/20 text-accent border border-accent/30' :
                      chan.platform === 'booking' ? 'bg-blue-500/20 text-blue-500 border border-blue-500/30' :
                      'bg-purple-500/20 text-purple-500 border border-purple-500/30'
                    }`}>
                      {chan.platform}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted truncate mt-0.5 font-mono">{chan.url}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[10px] font-bold text-emerald-500 flex items-center gap-1 bg-emerald-500/10 px-2 py-1 rounded-lg border border-emerald-500/20">
                  <ShieldCheck size={11} />
                  <span>Ready</span>
                </span>
                {channels.length > 1 && (
                  <button
                    onClick={() => handleRemoveChannel(chan.id)}
                    className="p-1.5 text-muted hover:text-rose-500 transition-colors"
                    title="Remove Feed"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Embedded QR Code Check-In Pass Modal */}
      <AnimatePresence>
        {selectedEventForQR && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 overflow-y-auto">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedEventForQR(null)}
              className="fixed inset-0 glass-backdrop"
            />
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="relative z-[121] w-full max-w-2xl glass-modal rounded-[32px] p-6 sm:p-8 border my-8"
            >
              <PropertyCheckInQR
                reservation={selectedEventForQR}
                variant="modal"
                onCheckInVerified={() => {
                  setTimeout(() => setSelectedEventForQR(null), 1200);
                }}
              />
              <div className="text-center mt-4">
                <button
                  onClick={() => setSelectedEventForQR(null)}
                  className="px-6 py-2 rounded-xl bg-bg border border-border text-xs font-bold text-muted hover:text-ink transition-colors"
                >
                  Close Pass Window
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add New Channel Feed Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 glass-backdrop">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md glass-modal border rounded-3xl p-6 text-left"
            >
              <h3 className="text-lg font-bold text-ink">Sync Another Website / iCal Feed</h3>
              <p className="text-xs text-muted mt-1">Paste the iCal export link from Your.Rentals, Booking.com, VRBO or your custom website.</p>

              <form onSubmit={handleAddChannel} className="mt-5 space-y-4">
                {channelError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
                    <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                    <span>{channelError}</span>
                  </div>
                )}

                <div>
                  <label className="text-xs font-bold text-muted uppercase tracking-wider block mb-1">Channel / Property Feed Name</label>
                  <input
                    type="text"
                    value={newChannelName}
                    onChange={(e) => setNewChannelName(e.target.value)}
                    placeholder="e.g. Your.Rentals Samui Villa or Booking.com"
                    className="w-full bg-bg border border-border rounded-xl px-4 py-2.5 text-xs text-ink outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-muted uppercase tracking-wider block mb-1">iCal Calendar URL (*)</label>
                  <input
                    type="url"
                    required
                    value={newChannelUrl}
                    onChange={(e) => {
                      setNewChannelUrl(e.target.value);
                      if (channelError) setChannelError(null);
                    }}
                    placeholder="https://ical.your.rentals/export/ical/... or .ics URL"
                    className="w-full bg-bg border border-border rounded-xl px-4 py-2.5 text-xs text-ink outline-none focus:border-accent font-mono"
                  />
                </div>

                <div className="p-3 bg-bg/80 border border-border rounded-xl text-[11px] text-muted leading-relaxed">
                  💡 <strong>Your.Rentals tip:</strong> Go to <a href="https://app.your.rentals/v2/" target="_blank" rel="noopener noreferrer" className="text-accent underline font-bold">app.your.rentals/v2/</a> &gt; Channel Manager &gt; Calendar Export to copy your <code>.ics</code> feed.
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setChannelError(null);
                      setShowAddModal(false);
                    }}
                    className="px-4 py-2 rounded-xl border border-border text-xs font-bold text-muted hover:bg-bg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isAddingChannel}
                    className="px-4 py-2 rounded-xl bg-accent text-white text-xs font-bold shadow-md hover:opacity-90 disabled:opacity-50"
                  >
                    {isAddingChannel ? 'Checking...' : 'Add & Connect Feed'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Agoda & Genting OTA Channel Manager Modal */}
      <AgodaOtaModal
        isOpen={showAgodaModal}
        onClose={() => setShowAgodaModal(false)}
        partnerId={partnerId}
        partnerEmail={partnerEmail}
        listings={listings}
        existingConnections={partnerConnections}
      />

      {/* Booking.com Channel & API Hub Modal */}
      <BookingOtaModal
        isOpen={showBookingModal}
        onClose={() => setShowBookingModal(false)}
        partnerId={partnerId}
        partnerEmail={partnerEmail}
        listings={listings}
        existingConnections={partnerConnections}
        onAddBookingIcal={(name, url) => {
          const newChan: ChannelConfig = {
            id: `chan_${Date.now()}`,
            name,
            url,
            platform: 'booking',
            active: true,
          };
          setChannels((prev) => [...prev, newChan]);
          handleSyncAll(url, calendarId, [
            ...channels.filter((c) => c.active).map((c) => ({ name: c.name, url: c.url })),
            { name, url },
          ]);
        }}
      />
    </motion.div>
  );
};

export default CalendarTab;
