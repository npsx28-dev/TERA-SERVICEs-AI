import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Send,
  Calendar,
  Cpu,
  Search,
  Copy,
  Check,
  Building2,
} from 'lucide-react';
import axios from 'axios';
import {
  PartnerConnectionRecord,
  getStatusDisplayInfo,
  savePartnerConnection,
} from '../services/partnerConnections';
import { getApiAuthHeaders, isSafeExternalCalendarUrl } from '../services/apiAuth';

interface BookingOtaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddBookingIcal?: (name: string, url: string) => void;
  partnerId?: string;
  partnerEmail?: string;
  listings?: any[];
  existingConnections?: PartnerConnectionRecord[];
}

export const BookingOtaModal: React.FC<BookingOtaModalProps> = ({
  isOpen,
  onClose,
  onAddBookingIcal,
  partnerId = 'user_npsx28',
  partnerEmail = '',
  listings = [],
  existingConnections = [],
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'ical' | 'connectivity' | 'demand'>('ical');
  const [statusData, setStatusData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Partner property fields ONLY (zero API key or secret fields)
  const [bookingIcalUrl, setBookingIcalUrl] = useState('');
  const [bookingPropertyName, setBookingPropertyName] = useState('Booking.com Samui Villa');
  const [copiedExport, setCopiedExport] = useState(false);

  const [hotelId, setHotelId] = useState('');
  const [roomId, setRoomId] = useState('VILLA_01');
  const [rateId, setRateId] = useState('STANDARD_RATE');
  const [ratePrice, setRatePrice] = useState(250);

  const [connectionState, setConnectionState] = useState<'connected' | 'pending_sync' | 'connecting' | 'standby_simulated' | 'error'>('pending_sync');
  const [connectionMode, setConnectionMode] = useState<'live' | 'standby_simulated' | 'pending_approval'>('standby_simulated');
  const [statusBanner, setStatusBanner] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState('');

  const [useSandbox, setUseSandbox] = useState(true);
  const [demandResults, setDemandResults] = useState<any>(null);
  const [logs, setLogs] = useState<Array<{ time: string; type: 'info' | 'success' | 'warn' | 'error'; message: string }>>([]);

  const addLog = (type: 'info' | 'success' | 'warn' | 'error', message: string) => {
    setLogs((prev) => [{ time: new Date().toLocaleTimeString(), type, message }, ...prev.slice(0, 14)]);
  };

  // Purge any legacy secret keys from localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('tera_booking_client_id');
      localStorage.removeItem('tera_booking_client_secret');
      localStorage.removeItem('tera_booking_demand_token');
      localStorage.removeItem('tera_booking_affiliate_id');
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const saved = existingConnections.find((c) => c.provider === 'booking');
    if (saved) {
      setBookingPropertyName(saved.propertyName || 'Booking.com Samui Villa');
      setHotelId(saved.hotelCode || (saved.propertyId !== 'ical_feed' ? saved.propertyId : ''));
      setRoomId(saved.roomId || 'VILLA_01');
      setRateId(saved.ratePlanCode || 'STANDARD_RATE');
      setBookingIcalUrl(saved.icalUrl || '');
      setConnectionState(saved.status);
      setConnectionMode(saved.connectionMode);
      setStatusBanner(saved.statusMessage || '');
      setLastSyncedAt(saved.lastSyncedAt || '');
    } else {
      setBookingPropertyName(listings[0]?.propertyName || 'Booking.com Samui Villa');
      setHotelId('');
      setRoomId('VILLA_01');
      setRateId('STANDARD_RATE');
      setBookingIcalUrl('');
      setConnectionState('pending_sync');
      setConnectionMode('standby_simulated');
      setStatusBanner('');
      setLastSyncedAt('');
      setDemandResults(null);
      setLogs([]);
    }
  }, [isOpen, partnerId, existingConnections, listings]);

  const fetchStatus = async () => {
    try {
      const headers = await getApiAuthHeaders();
      const res = await axios.get('/api/ota/booking/status', {
        params: { partnerId },
        headers,
      });
      setStatusData(res.data);
      const hasSaved = existingConnections.some((c) => c.provider === 'booking');
      if (!hasSaved && res.data?.mode === 'standby_simulated') {
        setConnectionMode('standby_simulated');
        setConnectionState('standby_simulated');
      }
    } catch {
      // Non-blocking status check
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchStatus();
    }
  }, [isOpen, partnerId]);

  const exportIcsUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/calendar/export.ics?property=${encodeURIComponent(partnerId)}`
      : `/api/calendar/export.ics?property=${encodeURIComponent(partnerId)}`;

  const handleCopyExport = () => {
    navigator.clipboard.writeText(exportIcsUrl);
    setCopiedExport(true);
    addLog('success', 'คัดลอกลิงก์ปฏิทิน .ics ของ TERA SERVICEs AI เรียบร้อยแล้ว');
    setTimeout(() => setCopiedExport(false), 2000);
  };

  const handleConnectIcal = async () => {
    const cleanUrl = bookingIcalUrl.trim();
    const cleanName = bookingPropertyName.trim() || 'Booking.com Channel';
    if (!isSafeExternalCalendarUrl(cleanUrl)) {
      const msg = 'ลิงก์ปฏิทิน .ics ไม่ปลอดภัยหรือไม่ถูกต้อง กรุณาวางลิงก์ https:// จาก Booking.com เท่านั้น';
      setConnectionState('error');
      setStatusBanner(msg);
      addLog('warn', msg);
      return;
    }

    setIsLoading(true);
    setConnectionState('connecting');
    try {
      const safePartnerSlug = partnerId.replace(/[^a-zA-Z0-9_-]/g, '_');
      const targetPropId = hotelId.trim() || `${safePartnerSlug}_booking_ical`;
      const headers = await getApiAuthHeaders();
      await axios.post(
        '/api/ota/sync',
        {
          partnerId,
          propertyId: targetPropId,
          channel: 'booking',
          action: 'ical',
          propertyName: cleanName,
          icalUrl: cleanUrl,
        },
        { headers }
      );

      const syncedAt = new Date().toISOString();
      if (onAddBookingIcal) {
        onAddBookingIcal(cleanName, cleanUrl);
      }

      await savePartnerConnection({
        partnerId,
        provider: 'booking',
        propertyId: targetPropId,
        propertyName: cleanName,
        hotelCode: hotelId.trim() || undefined,
        icalUrl: cleanUrl,
        connectionMode: 'live',
        status: 'connected',
        statusMessage: 'เชื่อมต่อปฏิทิน Booking.com 2 ทางผ่านระบบกลาง TERA SERVICEs AI สำเร็จ',
        gatewayProvider: 'TERA SERVICEs AI Central Proxy',
        lastSyncedAt: syncedAt,
      });

      setConnectionMode('live');
      setConnectionState('connected');
      setLastSyncedAt(syncedAt);
      setStatusBanner('เชื่อมต่อปฏิทิน Booking.com และเริ่มซิงค์วันว่างเรียบร้อยแล้ว');
      addLog('success', `เชื่อมต่อปฏิทิน 2 ทางสำหรับ "${cleanName}" สำเร็จ`);
      setBookingIcalUrl('');
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        'ไม่สามารถบันทึกลิงก์ปฏิทินได้ กรุณาลองกดซิงค์ใหม่อีกครั้ง';
      setConnectionState('error');
      setStatusBanner(msg);
      addLog('error', msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConnectApiProperty = async () => {
    const cleanHotelId = hotelId.trim();
    const cleanName = bookingPropertyName.trim() || `Booking Property #${cleanHotelId}`;
    if (!cleanHotelId) {
      const msg = 'กรุณาระบุรหัสที่พัก Booking.com (Hotel ID) ก่อนกดเชื่อมต่อ';
      setStatusBanner(msg);
      addLog('warn', msg);
      return;
    }

    setIsLoading(true);
    setConnectionState('connecting');
    addLog('info', `กำลังเชื่อมต่อที่พัก ID: ${cleanHotelId} ผ่านระบบกลาง TERA SERVICEs AI...`);

    try {
      const headers = await getApiAuthHeaders();
      const res = await axios.post(
        '/api/ota/sync',
        {
          partnerId,
          propertyId: cleanHotelId,
          channel: 'booking',
          action: 'connect',
          propertyName: cleanName,
        },
        { headers }
      );

      const data = res.data;
      const mode: 'live' | 'standby_simulated' = data.mode === 'live' ? 'live' : 'standby_simulated';
      const nextStatus = mode === 'live' ? 'connected' : 'standby_simulated';
      const syncedAt = data.syncedAt || new Date().toISOString();

      await savePartnerConnection({
        partnerId,
        provider: 'booking',
        propertyId: cleanHotelId,
        propertyName: cleanName,
        hotelCode: cleanHotelId,
        roomId: roomId.trim() || 'VILLA_01',
        ratePlanCode: rateId.trim() || 'STANDARD_RATE',
        icalUrl: bookingIcalUrl.trim() || undefined,
        connectionMode: mode,
        status: nextStatus,
        statusMessage: data.friendlyMessage,
        gatewayProvider: 'TERA SERVICEs AI Central Proxy',
        lastSyncedAt: syncedAt,
      });

      setConnectionMode(mode);
      setConnectionState(nextStatus);
      setStatusBanner(data.friendlyMessage);
      setLastSyncedAt(syncedAt);
      addLog(mode === 'live' ? 'success' : 'info', data.friendlyMessage);
      fetchStatus();
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'ไม่สามารถเชื่อมต่อได้ชั่วคราว ลองกดซิงค์ใหม่อีกครั้ง';
      setConnectionState('error');
      setStatusBanner(msg);
      addLog('error', msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePushAvail = async () => {
    const cleanHotelId = hotelId.trim();
    const cleanName = bookingPropertyName.trim() || `Booking Property #${cleanHotelId}`;
    if (!cleanHotelId) {
      const msg = 'กรุณาระบุรหัสที่พัก Booking.com (Hotel ID) ก่อนซิงค์ห้องว่าง';
      setStatusBanner(msg);
      addLog('warn', msg);
      return;
    }

    setIsLoading(true);
    setConnectionState('connecting');
    addLog('info', `กำลังส่งข้อมูลห้องว่างสำหรับที่พัก ${cleanHotelId}...`);

    try {
      const headers = await getApiAuthHeaders();
      const res = await axios.post(
        '/api/ota/sync',
        {
          partnerId,
          propertyId: cleanHotelId,
          channel: 'booking',
          action: 'avail',
          propertyName: cleanName,
          roomId: roomId.trim() || 'VILLA_01',
          roomsToSell: 1,
        },
        { headers }
      );

      const data = res.data;
      const mode: 'live' | 'standby_simulated' = data.mode === 'live' ? 'live' : 'standby_simulated';
      const nextStatus = mode === 'live' ? 'connected' : 'standby_simulated';
      const syncedAt = data.syncedAt || new Date().toISOString();

      await savePartnerConnection({
        partnerId,
        provider: 'booking',
        propertyId: cleanHotelId,
        propertyName: cleanName,
        hotelCode: cleanHotelId,
        roomId: roomId.trim() || 'VILLA_01',
        ratePlanCode: rateId.trim() || 'STANDARD_RATE',
        connectionMode: mode,
        status: nextStatus,
        statusMessage: data.friendlyMessage,
        gatewayProvider: 'TERA SERVICEs AI Central Proxy',
        lastSyncedAt: syncedAt,
      });

      setConnectionMode(mode);
      setConnectionState(nextStatus);
      setStatusBanner(data.friendlyMessage);
      setLastSyncedAt(syncedAt);
      addLog('success', data.friendlyMessage);
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'ส่งข้อมูลห้องว่างไม่สำเร็จชั่วคราว กรุณาลองใหม่อีกครั้ง';
      setConnectionState('error');
      setStatusBanner(msg);
      addLog('error', msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePushRates = async () => {
    const cleanHotelId = hotelId.trim();
    const cleanName = bookingPropertyName.trim() || `Booking Property #${cleanHotelId}`;
    if (!cleanHotelId) {
      const msg = 'กรุณาระบุรหัสที่พัก Booking.com (Hotel ID) ก่อนซิงค์ราคา';
      setStatusBanner(msg);
      addLog('warn', msg);
      return;
    }

    setIsLoading(true);
    setConnectionState('connecting');
    addLog('info', `กำลังอัปเดตราคา $${ratePrice} สำหรับที่พัก ${cleanHotelId}...`);

    try {
      const headers = await getApiAuthHeaders();
      const res = await axios.post(
        '/api/ota/sync',
        {
          partnerId,
          propertyId: cleanHotelId,
          channel: 'booking',
          action: 'rates',
          propertyName: cleanName,
          roomId: roomId.trim() || 'VILLA_01',
          rateId: rateId.trim() || 'STANDARD_RATE',
          price: ratePrice,
          currency: 'USD',
        },
        { headers }
      );

      const data = res.data;
      const mode: 'live' | 'standby_simulated' = data.mode === 'live' ? 'live' : 'standby_simulated';
      const nextStatus = mode === 'live' ? 'connected' : 'standby_simulated';
      const syncedAt = data.syncedAt || new Date().toISOString();

      await savePartnerConnection({
        partnerId,
        provider: 'booking',
        propertyId: cleanHotelId,
        propertyName: cleanName,
        hotelCode: cleanHotelId,
        roomId: roomId.trim() || 'VILLA_01',
        ratePlanCode: rateId.trim() || 'STANDARD_RATE',
        connectionMode: mode,
        status: nextStatus,
        statusMessage: data.friendlyMessage,
        gatewayProvider: 'TERA SERVICEs AI Central Proxy',
        lastSyncedAt: syncedAt,
      });

      setConnectionMode(mode);
      setConnectionState(nextStatus);
      setStatusBanner(data.friendlyMessage);
      setLastSyncedAt(syncedAt);
      addLog('success', data.friendlyMessage);
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'ส่งราคาไม่สำเร็จชั่วคราว กรุณาลองใหม่อีกครั้ง';
      setConnectionState('error');
      setStatusBanner(msg);
      addLog('error', msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestDemandSearch = async () => {
    setIsLoading(true);
    setDemandResults(null);
    addLog('info', 'กำลังทดสอบดึงราคาตลาดผ่านระบบกลาง TERA SERVICEs AI...');
    try {
      const headers = await getApiAuthHeaders();
      const res = await axios.post(
        '/api/ota/booking/demand-search',
        {
          partnerId,
          sandbox: useSandbox,
        },
        { headers }
      );
      setDemandResults(res.data.data);
      setStatusBanner(res.data.friendlyMessage);
      addLog('success', res.data.friendlyMessage);
    } catch {
      const msg = 'ไม่สามารถดึงข้อมูลตลาดได้ชั่วคราว กรุณาลองใหม่อีกครั้ง';
      setStatusBanner(msg);
      addLog('error', msg);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  const displayInfo = getStatusDisplayInfo(connectionState, connectionMode);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 glass-backdrop z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="glass-modal border w-full max-w-3xl rounded-[32px] overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="p-6 border-b border-border/70 flex justify-between items-center bg-gradient-to-r from-[#003580]/10 via-transparent to-blue-500/10 gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#003580] text-white flex items-center justify-center shadow-lg font-black text-lg shrink-0">
                B.
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl font-black text-ink">เชื่อมต่อ Booking.com ผ่าน TERA SERVICEs AI</h2>
                  <span
                    className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                      displayInfo.tone === 'emerald'
                        ? 'bg-emerald-500/15 text-emerald-600'
                        : displayInfo.tone === 'amber'
                        ? 'bg-amber-500/15 text-amber-600'
                        : displayInfo.tone === 'rose'
                        ? 'bg-rose-500/15 text-rose-600'
                        : 'bg-blue-500/15 text-blue-600'
                    }`}
                  >
                    {displayInfo.label}
                  </span>
                </div>
                <p className="text-[11px] text-muted font-bold tracking-wide">
                  ระบบกลางจัดการ API Key และ Token อัตโนมัติ • รองรับทั้งซิงค์ปฏิทิน 2 ทางและ Connectivity API
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-10 h-10 rounded-xl hover:bg-bg border border-border flex items-center justify-center transition-colors text-muted hover:text-ink shrink-0"
            >
              <X size={18} />
            </button>
          </div>

          {/* Sub Tabs */}
          <div className="px-6 py-3 bg-bg/70 border-b border-border flex gap-2 overflow-x-auto">
            {[
              { id: 'ical', label: '1. เชื่อมต่อปฏิทิน 2 ทาง (พร้อมใช้ทันที)', icon: Calendar },
              { id: 'connectivity', label: '2. ซิงค์ที่พักผ่านระบบกลาง (ไม่ต้องใช้ Key)', icon: Cpu },
              { id: 'demand', label: '3. สำรวจราคาตลาด Booking.com', icon: Search },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveSubTab(tab.id as any)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap transition-all ${
                    activeSubTab === tab.id
                      ? 'bg-[#003580] text-white shadow-sm'
                      : 'bg-surface border border-border text-muted hover:text-ink'
                  }`}
                >
                  <Icon size={14} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Body */}
          <div className="p-6 overflow-y-auto space-y-4 flex-1">
            {/* Centralized Notice */}
            <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-start gap-2.5 text-xs text-ink">
              <ShieldCheck size={17} className="text-blue-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold">
                  เชื่อมต่อผ่านระบบกลางของ TERA SERVICEs AI ({partnerEmail || partnerId})
                </p>
                <p className="text-muted text-[11px]">
                  ไม่จำเป็นต้องกรอก Client Secret หรือ API Token เอง เพียงระบุชื่อที่พัก รหัสที่พัก หรือลิงก์ปฏิทิน .ics
                  {lastSyncedAt ? ` • ซิงค์ล่าสุด: ${new Date(lastSyncedAt).toLocaleString('th-TH')}` : ''}
                </p>
              </div>
            </div>

            {statusBanner && (
              <div
                className={`p-3.5 rounded-2xl border text-xs flex items-start gap-2.5 ${
                  connectionState === 'error'
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
                    : connectionMode === 'live'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
                }`}
              >
                {connectionState === 'error' ? (
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                )}
                <span>{statusBanner}</span>
              </div>
            )}

            {activeSubTab === 'ical' && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-bg border border-border space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-wider text-muted block">
                    ขั้นที่ 1: คัดลอกลิงก์จาก TERA ไปวางในหน้า Extranet ของ Booking.com
                  </label>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 bg-surface border border-border rounded-xl px-3 py-2 text-[11px] font-mono text-ink truncate">
                      {exportIcsUrl}
                    </code>
                    <button
                      onClick={handleCopyExport}
                      className="px-3.5 py-2 bg-ink text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0"
                    >
                      {copiedExport ? <Check size={14} /> : <Copy size={14} />}
                      <span>{copiedExport ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์'}</span>
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-bg border border-border space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-wider text-muted block">
                    ขั้นที่ 2: ระบุชื่อที่พักและลิงก์ .ics จาก Booking.com แล้วกดเชื่อมต่อปฏิทิน
                  </label>

                  {listings.length > 0 && (
                    <select
                      onChange={(e) => {
                        const found = listings.find((l) => l.id === e.target.value);
                        if (found) setBookingPropertyName(found.propertyName || bookingPropertyName);
                      }}
                      defaultValue=""
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-border text-xs text-ink"
                    >
                      <option value="" disabled>
                        -- เลือกที่พักจากรายการของคุณ (ไม่บังคับ) --
                      </option>
                      {listings.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.propertyName}
                        </option>
                      ))}
                    </select>
                  )}

                  <input
                    type="text"
                    value={bookingPropertyName}
                    onChange={(e) => setBookingPropertyName(e.target.value)}
                    placeholder="ชื่อที่พัก (เช่น Samui Sunset Villa)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-border text-xs font-bold text-ink"
                  />
                  <input
                    type="url"
                    value={bookingIcalUrl}
                    onChange={(e) => setBookingIcalUrl(e.target.value)}
                    placeholder="https://admin.booking.com/hotel/hoteladmin/ical.html?t=..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-border text-xs font-mono text-ink"
                  />
                  <button
                    onClick={handleConnectIcal}
                    disabled={isLoading}
                    className="w-full py-2.5 bg-[#003580] hover:opacity-95 text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
                    <span>เชื่อมต่อปฏิทิน Booking.com ทันที</span>
                  </button>
                </div>
              </div>
            )}

            {activeSubTab === 'connectivity' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-black uppercase text-muted block mb-1">ชื่อที่พักของ Partner</label>
                    <input
                      type="text"
                      value={bookingPropertyName}
                      onChange={(e) => setBookingPropertyName(e.target.value)}
                      placeholder="เช่น Samui Sunset Villa"
                      className="w-full px-3 py-2 rounded-xl bg-bg border border-border text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-muted block mb-1">รหัสที่พัก Booking.com (Hotel ID)</label>
                    <input
                      type="text"
                      value={hotelId}
                      onChange={(e) => setHotelId(e.target.value)}
                      placeholder="เช่น 1234567"
                      className="w-full px-3 py-2 rounded-xl bg-bg border border-border text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] font-black uppercase text-muted block mb-1">รหัสห้อง (Room ID)</label>
                    <input
                      type="text"
                      value={roomId}
                      onChange={(e) => setRoomId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-bg border border-border text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-muted block mb-1">แผนราคา (Rate Plan)</label>
                    <input
                      type="text"
                      value={rateId}
                      onChange={(e) => setRateId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-bg border border-border text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-muted block mb-1">ราคาต่อคืน (USD)</label>
                    <input
                      type="number"
                      value={ratePrice}
                      onChange={(e) => setRatePrice(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-bg border border-border text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleConnectApiProperty}
                    disabled={isLoading}
                    className="px-4 py-2.5 bg-[#003580] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <ShieldCheck size={14} />
                    <span>{isLoading ? 'กำลังเชื่อมต่อ...' : 'เชื่อมต่อผ่านระบบกลาง TERA'}</span>
                  </button>
                  <button
                    onClick={handlePushAvail}
                    disabled={isLoading}
                    className="px-4 py-2.5 bg-indigo-600 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
                  >
                    <Send size={14} />
                    <span>ซิงค์ห้องว่าง</span>
                  </button>
                  <button
                    onClick={handlePushRates}
                    disabled={isLoading}
                    className="px-4 py-2.5 bg-emerald-600 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
                  >
                    <Building2 size={14} />
                    <span>ซิงค์ราคาต่อคืน</span>
                  </button>
                </div>

                {statusData && (
                  <div className="p-3 rounded-xl bg-bg border border-border text-[11px] flex flex-wrap gap-4 text-muted">
                    <span>ระบบกลาง: <b className="text-ink">{statusData.gatewayProvider}</b></span>
                    <span>สถานะระบบกลาง: <b className="text-ink">{statusData.statusLabel}</b></span>
                    <span>โควต้า Token ต่อชั่วโมง: <b className="text-ink">{statusData.hourlyTokenRequests}/{statusData.tokenHourlyLimit}</b></span>
                  </div>
                )}
              </div>
            )}

            {activeSubTab === 'demand' && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-bg border border-border text-xs text-muted">
                  เรียกดูข้อมูลที่พักและราคาตลาดจาก Booking.com ผ่านระบบกลางของ TERA SERVICEs AI โดยไม่ต้องตั้งค่า Affiliate Key เอง
                </div>

                <div className="flex items-center justify-between flex-wrap gap-2">
                  <label className="flex items-center gap-2 text-xs font-bold text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useSandbox}
                      onChange={(e) => setUseSandbox(e.target.checked)}
                      className="rounded accent-[#003580]"
                    />
                    <span>โหมดทดสอบ Sandbox (ปลอดภัยสำหรับลองเชื่อมต่อ)</span>
                  </label>
                  <button
                    onClick={handleTestDemandSearch}
                    disabled={isLoading}
                    className="px-4 py-2 bg-[#003580] text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
                  >
                    <Search size={13} />
                    <span>{isLoading ? 'กำลังดึงข้อมูล...' : 'ดึงราคาตลาดตัวอย่าง (กรุงเทพฯ)'}</span>
                  </button>
                </div>

                {demandResults && (
                  <pre className="p-3 rounded-xl bg-slate-950 text-emerald-300 text-[10px] font-mono max-h-40 overflow-auto">
                    {JSON.stringify(demandResults, null, 2)}
                  </pre>
                )}
              </div>
            )}

            {logs.length > 0 && (
              <div className="bg-slate-950 rounded-2xl p-3.5 text-[11px] font-mono space-y-1.5 max-h-36 overflow-y-auto border border-slate-800">
                <div className="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-1">
                  ประวัติการเชื่อมต่อ Booking.com
                </div>
                {logs.map((log, i) => (
                  <div
                    key={i}
                    className={
                      log.type === 'error'
                        ? 'text-rose-400'
                        : log.type === 'success'
                        ? 'text-emerald-400'
                        : log.type === 'warn'
                        ? 'text-amber-400'
                        : 'text-slate-300'
                    }
                  >
                    <span className="text-slate-500">[{log.time}]</span> {log.message}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-3.5 bg-bg border-t border-border flex items-center justify-between text-[11px] text-muted">
            <span>เชื่อมต่อปลอดภัยผ่านระบบกลางของ TERA SERVICEs AI</span>
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-surface border border-border text-ink font-bold hover:bg-border/30"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default BookingOtaModal;
