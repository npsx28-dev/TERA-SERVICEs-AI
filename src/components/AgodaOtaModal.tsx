import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Send,
  DollarSign,
  Calendar,
  Cpu,
  Clock,
  Layers,
  Sparkles,
  Info,
  Sliders,
  Building2,
} from 'lucide-react';
import axios from 'axios';
import {
  PartnerConnectionRecord,
  getStatusDisplayInfo,
  savePartnerConnection,
} from '../services/partnerConnections';
import { getApiAuthHeaders } from '../services/apiAuth';

interface AgodaOtaModalProps {
  isOpen: boolean;
  onClose: () => void;
  partnerId?: string;
  partnerEmail?: string;
  listings?: any[];
  existingConnections?: PartnerConnectionRecord[];
}

export const AgodaOtaModal: React.FC<AgodaOtaModalProps> = ({
  isOpen,
  onClose,
  partnerId = 'user_npsx28',
  partnerEmail = '',
  listings = [],
  existingConnections = [],
}) => {
  const [propertyName, setPropertyName] = useState('TERA Samui Sunset Villa');
  const [hotelId, setHotelId] = useState('8135188');

  const [isLoading, setIsLoading] = useState(false);
  const [statusData, setStatusData] = useState<any>(null);
  const [connectionState, setConnectionState] = useState<'connected' | 'pending_sync' | 'connecting' | 'standby_simulated' | 'error'>('pending_sync');
  const [connectionMode, setConnectionMode] = useState<'live' | 'standby_simulated' | 'pending_approval'>('standby_simulated');
  const [statusBanner, setStatusBanner] = useState<string>('');
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const [logs, setLogs] = useState<Array<{ time: string; type: 'info' | 'success' | 'warn' | 'error'; message: string }>>([]);
  const [activeSubTab, setActiveSubTab] = useState<'connect' | 'sync' | 'guide'>('connect');

  const [rateAmount, setRateAmount] = useState(450);
  const [currency, setCurrency] = useState('USD');
  const [minStayNights, setMinStayNights] = useState(2);

  const addLog = (type: 'info' | 'success' | 'warn' | 'error', message: string) => {
    setLogs((prev) => [{ time: new Date().toLocaleTimeString(), type, message }, ...prev.slice(0, 14)]);
  };

  // Purge any legacy secret keys from localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('tera_agoda_client_id');
      localStorage.removeItem('tera_agoda_client_secret');
    }
  }, []);

  // Preload Partner's existing Agoda connection if saved in Firestore, or reset when switching Partner
  useEffect(() => {
    if (!isOpen) return;
    const saved = existingConnections.find((c) => c.provider === 'agoda');
    if (saved) {
      setPropertyName(saved.propertyName || 'TERA Samui Sunset Villa');
      setHotelId(saved.hotelCode || saved.propertyId || '8135188');
      setConnectionState(saved.status);
      setConnectionMode(saved.connectionMode);
      setStatusBanner(saved.statusMessage || '');
      setLastSyncedAt(saved.lastSyncedAt || '');
    } else {
      setPropertyName(listings[0]?.propertyName || 'TERA Samui Sunset Villa');
      setConnectionState('pending_sync');
      setConnectionMode('standby_simulated');
      setStatusBanner('');
      setLastSyncedAt('');
      setLogs([]);
    }
  }, [isOpen, partnerId, existingConnections, listings]);

  const fetchStatus = async () => {
    try {
      const headers = await getApiAuthHeaders();
      const res = await axios.get('/api/ota/agoda/status', {
        params: { partnerId },
        headers,
      });
      setStatusData(res.data);
      const hasSaved = existingConnections.some((c) => c.provider === 'agoda');
      if (!hasSaved && res.data?.mode === 'standby_simulated') {
        setConnectionMode('standby_simulated');
        setConnectionState('standby_simulated');
      }
    } catch {
      // Keep UI operational even if status check temporarily fails
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchStatus();
    }
  }, [isOpen, partnerId]);

  const handleSelectListing = (listingId: string) => {
    const found = listings.find((l) => l.id === listingId);
    if (found) {
      setPropertyName(found.propertyName || propertyName);
    }
  };

  const handleConnectProperty = async () => {
    const cleanHotelId = hotelId.trim();
    const cleanPropName = propertyName.trim() || `ที่พัก Agoda #${cleanHotelId}`;
    if (!cleanHotelId) {
      const msg = 'กรุณาระบุรหัสที่พัก Agoda / Genting (Hotel ID) ของคุณก่อนกดเชื่อมต่อ';
      setStatusBanner(msg);
      addLog('warn', msg);
      return;
    }

    setIsLoading(true);
    setConnectionState('connecting');
    addLog('info', `กำลังผูกที่พัก "${cleanPropName}" (ID: ${cleanHotelId}) ผ่านระบบกลาง TERA SERVICEs AI...`);

    try {
      const headers = await getApiAuthHeaders();
      const res = await axios.post(
        '/api/ota/sync',
        {
          partnerId,
          propertyId: cleanHotelId,
          channel: 'agoda',
          action: 'connect',
          propertyName: cleanPropName,
        },
        { headers }
      );

      const data = res.data;
      const mode: 'live' | 'standby_simulated' = data.mode === 'live' ? 'live' : 'standby_simulated';
      const nextStatus = mode === 'live' ? 'connected' : 'standby_simulated';
      const syncedAt = data.syncedAt || new Date().toISOString();

      await savePartnerConnection({
        partnerId,
        provider: 'agoda',
        propertyId: cleanHotelId,
        propertyName: cleanPropName,
        hotelCode: cleanHotelId,
        ratePlanCode: 'TERA_BEST_AVAILABLE_RATE',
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
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        'ไม่สามารถเชื่อมต่อได้ในขณะนี้ ลองกดซิงค์ใหม่อีกครั้งหรือตรวจสอบรหัสที่พัก';
      setConnectionState('error');
      setStatusBanner(msg);
      addLog('error', msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePushAvailability = async () => {
    const cleanHotelId = hotelId.trim();
    const cleanPropName = propertyName.trim() || `ที่พัก Agoda #${cleanHotelId}`;
    if (!cleanHotelId) {
      const msg = 'กรุณาระบุรหัสที่พัก (Hotel ID) ก่อนซิงค์ห้องว่าง';
      setStatusBanner(msg);
      addLog('warn', msg);
      return;
    }

    setIsLoading(true);
    setConnectionState('connecting');
    addLog('info', `กำลังซิงค์ห้องว่าง 30 วันถัดไปสำหรับ "${cleanPropName}"...`);

    try {
      const headers = await getApiAuthHeaders();
      const res = await axios.post(
        '/api/ota/sync',
        {
          partnerId,
          propertyId: cleanHotelId,
          channel: 'agoda',
          action: 'avail',
          propertyName: cleanPropName,
          minStay: minStayNights,
          inventories: [
            {
              startDate: new Date().toISOString().split('T')[0],
              endDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
              availableUnits: 1,
              minStay: minStayNights,
              closedToArrival: false,
              status: 'open',
            },
          ],
        },
        { headers }
      );

      const data = res.data;
      const mode: 'live' | 'standby_simulated' = data.mode === 'live' ? 'live' : 'standby_simulated';
      const nextStatus = mode === 'live' ? 'connected' : 'standby_simulated';
      const syncedAt = data.syncedAt || new Date().toISOString();

      await savePartnerConnection({
        partnerId,
        provider: 'agoda',
        propertyId: cleanHotelId,
        propertyName: cleanPropName,
        hotelCode: cleanHotelId,
        ratePlanCode: 'TERA_BEST_AVAILABLE_RATE',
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
      fetchStatus();
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'ซิงค์ห้องว่างไม่สำเร็จชั่วคราว ลองกดซิงค์ใหม่อีกครั้ง';
      setConnectionState('error');
      setStatusBanner(msg);
      addLog('error', msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePushRates = async () => {
    const cleanHotelId = hotelId.trim();
    const cleanPropName = propertyName.trim() || `ที่พัก Agoda #${cleanHotelId}`;
    if (!cleanHotelId) {
      const msg = 'กรุณาระบุรหัสที่พัก (Hotel ID) ก่อนซิงค์ราคา';
      setStatusBanner(msg);
      addLog('warn', msg);
      return;
    }

    setIsLoading(true);
    setConnectionState('connecting');
    addLog('info', `กำลังอัปเดตราคา ${rateAmount} ${currency}/คืน สำหรับ "${cleanPropName}"...`);

    try {
      const headers = await getApiAuthHeaders();
      const res = await axios.post(
        '/api/ota/sync',
        {
          partnerId,
          propertyId: cleanHotelId,
          channel: 'agoda',
          action: 'rates',
          propertyName: cleanPropName,
          ratePlanCode: 'TERA_BEST_AVAILABLE_RATE',
          price: rateAmount,
          currency,
          rates: [
            {
              startDate: new Date().toISOString().split('T')[0],
              endDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
              amount: rateAmount,
              currency,
              singleRate: Math.round(rateAmount * 0.9),
              extraPersonRate: 50,
            },
          ],
        },
        { headers }
      );

      const data = res.data;
      const mode: 'live' | 'standby_simulated' = data.mode === 'live' ? 'live' : 'standby_simulated';
      const nextStatus = mode === 'live' ? 'connected' : 'standby_simulated';
      const syncedAt = data.syncedAt || new Date().toISOString();

      await savePartnerConnection({
        partnerId,
        provider: 'agoda',
        propertyId: cleanHotelId,
        propertyName: cleanPropName,
        hotelCode: cleanHotelId,
        ratePlanCode: 'TERA_BEST_AVAILABLE_RATE',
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
      fetchStatus();
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'ซิงค์ราคาไม่สำเร็จชั่วคราว ลองกดซิงค์ใหม่อีกครั้ง';
      setConnectionState('error');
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
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 glass-backdrop">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="w-full max-w-4xl glass-modal border rounded-[32px] overflow-hidden flex flex-col max-h-[92vh]"
        >
          {/* Header */}
          <div className="p-6 md:p-8 bg-gradient-to-r from-accent/15 via-purple-500/10 to-transparent border-b border-border/70 flex justify-between items-start gap-4">
            <div className="flex items-center space-x-3.5">
              <div className="w-12 h-12 rounded-2xl bg-purple-600/15 border border-purple-500/30 flex items-center justify-center text-purple-600 shrink-0">
                <Cpu size={24} />
              </div>
              <div>
                <div className="flex items-center flex-wrap gap-2">
                  <span className="bg-purple-600/15 text-purple-600 text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full">
                    Agoda & Genting OTA Hub
                  </span>
                  <span
                    className={`text-[10px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1 ${
                      displayInfo.tone === 'emerald'
                        ? 'bg-emerald-500/15 text-emerald-600'
                        : displayInfo.tone === 'amber'
                        ? 'bg-amber-500/15 text-amber-600'
                        : displayInfo.tone === 'rose'
                        ? 'bg-rose-500/15 text-rose-600'
                        : 'bg-blue-500/15 text-blue-600'
                    }`}
                  >
                    <ShieldCheck size={12} /> {displayInfo.label}
                  </span>
                </div>
                <h2 className="text-xl md:text-2xl font-black text-ink mt-1">
                  เชื่อมต่อ Agoda & Genting ผ่าน TERA SERVICEs AI
                </h2>
                <p className="text-xs text-muted">
                  ระบบกลางจัดการ OAuth 2.0 Token และต่ออายุให้อัตโนมัติ Partner ไม่ต้องกรอก API Key หรือ Secret เอง
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2.5 rounded-2xl bg-surface border border-border text-muted hover:text-ink hover:bg-bg transition-colors shrink-0"
            >
              <X size={20} />
            </button>
          </div>

          {/* Sub Navigation */}
          <div className="flex border-b border-border px-6 md:px-8 bg-bg/50 text-xs font-bold gap-2 pt-2">
            <button
              onClick={() => setActiveSubTab('connect')}
              className={`pb-3 px-4 flex items-center gap-2 border-b-2 transition-all ${
                activeSubTab === 'connect' ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              <Sliders size={15} /> เชื่อมต่อที่พัก (ไม่ต้องใช้ Key)
            </button>
            <button
              onClick={() => setActiveSubTab('sync')}
              className={`pb-3 px-4 flex items-center gap-2 border-b-2 transition-all ${
                activeSubTab === 'sync' ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              <RefreshCw size={15} /> ซิงค์ราคาและห้องว่าง
            </button>
            <button
              onClick={() => setActiveSubTab('guide')}
              className={`pb-3 px-4 flex items-center gap-2 border-b-2 transition-all ${
                activeSubTab === 'guide' ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              <Info size={15} /> วิธีการทำงานของระบบกลาง
            </button>
          </div>

          {/* Content Area */}
          <div className="p-6 md:p-8 overflow-y-auto flex-1 space-y-5">
            {/* Centralized Notice Banner */}
            <div className="p-4 rounded-2xl bg-accent/10 border border-accent/25 flex items-start gap-3 text-xs">
              <ShieldCheck size={18} className="text-accent shrink-0 mt-0.5" />
              <div className="space-y-0.5 text-ink">
                <p className="font-extrabold">
                  เชื่อมต่อผ่านระบบกลางของ TERA SERVICEs AI ({partnerEmail || partnerId})
                </p>
                <p className="text-muted">
                  คุณเพียงเลือกหรือระบุรหัสที่พักของคุณเท่านั้น ระบบหลังบ้านจะแนบสิทธิ์กลางและต่ออายุ Token ให้อัตโนมัติโดยปลอดภัย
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

            {activeSubTab === 'connect' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                {/* Left: Partner Property Selector */}
                <div className="md:col-span-7 space-y-4">
                  <div className="bg-bg border border-border p-6 rounded-2xl space-y-4">
                    <h4 className="text-sm font-black text-ink flex items-center gap-2">
                      <Building2 size={16} className="text-accent" /> ข้อมูลที่พักของ Partner
                    </h4>

                    {listings.length > 0 && (
                      <div>
                        <label className="block text-[11px] font-bold text-muted uppercase tracking-wider mb-1">
                          เลือกจากที่พักที่คุณลงทะเบียนไว้
                        </label>
                        <select
                          onChange={(e) => handleSelectListing(e.target.value)}
                          defaultValue=""
                          className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-border text-xs text-ink focus:outline-none focus:border-accent"
                        >
                          <option value="" disabled>
                            -- เลือกที่พักจากบัญชีของคุณ --
                          </option>
                          {listings.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.propertyName} ({item.category})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-bold text-muted uppercase tracking-wider mb-1">
                          ชื่อที่พัก (Property Name)
                        </label>
                        <input
                          type="text"
                          placeholder="เช่น Ocean View Villa Samui"
                          value={propertyName}
                          onChange={(e) => setPropertyName(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-border text-xs text-ink focus:outline-none focus:border-accent"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-muted uppercase tracking-wider mb-1">
                          รหัสที่พัก Agoda / Genting (Hotel ID)
                        </label>
                        <input
                          type="text"
                          placeholder="เช่น 8135188"
                          value={hotelId}
                          onChange={(e) => setHotelId(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-border text-xs text-ink focus:outline-none focus:border-accent font-mono"
                        />
                      </div>
                    </div>

                    <button
                      onClick={handleConnectProperty}
                      disabled={isLoading}
                      className="w-full py-3 px-4 rounded-xl bg-purple-600 text-white font-bold text-xs flex items-center justify-center gap-2 hover:bg-purple-700 transition-colors shadow-sm disabled:opacity-50"
                    >
                      {isLoading ? <RefreshCw size={14} className="animate-spin" /> : <Sparkles size={14} />}
                      <span>เปิดใช้งานการเชื่อมต่อผ่าน TERA SERVICEs AI</span>
                    </button>
                  </div>
                </div>

                {/* Right: Gateway Status */}
                <div className="md:col-span-5 space-y-4">
                  <div className="bg-bg border border-border p-6 rounded-2xl space-y-3">
                    <h4 className="text-sm font-black text-ink flex items-center gap-2">
                      <Clock size={16} className="text-accent" /> สถานะการเชื่อมต่อปัจจุบัน
                    </h4>

                    <div className="space-y-2.5 text-xs">
                      <div className="flex justify-between items-center p-3 rounded-xl bg-surface border border-border/70">
                        <span className="text-muted font-medium">ระบบผู้ให้บริการ</span>
                        <span className="font-bold text-ink">TERA SERVICEs AI</span>
                      </div>

                      <div className="flex justify-between items-center p-3 rounded-xl bg-surface border border-border/70">
                        <span className="text-muted font-medium">สถานะปัจจุบัน</span>
                        <span
                          className={`font-bold ${
                            displayInfo.tone === 'emerald'
                              ? 'text-emerald-600'
                              : displayInfo.tone === 'amber'
                              ? 'text-amber-600'
                              : displayInfo.tone === 'rose'
                              ? 'text-rose-600'
                              : 'text-blue-600'
                          }`}
                        >
                          {displayInfo.label}
                        </span>
                      </div>

                      <div className="flex justify-between items-center p-3 rounded-xl bg-surface border border-border/70">
                        <span className="text-muted font-medium">การต่ออายุ Token</span>
                        <span className="font-bold text-emerald-600">อัตโนมัติฝั่งเซิร์ฟเวอร์</span>
                      </div>

                      <div className="flex justify-between items-center p-3 rounded-xl bg-surface border border-border/70">
                        <span className="text-muted font-medium">ซิงค์ล่าสุด</span>
                        <span className="font-mono text-[11px] font-bold text-ink">
                          {lastSyncedAt ? new Date(lastSyncedAt).toLocaleString('th-TH') : 'ยังไม่เคยซิงค์'}
                        </span>
                      </div>

                      {statusData?.rateLimits && (
                        <div className="flex justify-between items-center p-3 rounded-xl bg-surface border border-border/70">
                          <span className="text-muted font-medium">โควต้าระบบกลาง</span>
                          <span className="font-mono font-bold text-ink">{statusData.rateLimits.hourlyUsage}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeSubTab === 'sync' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-bg border border-border p-6 rounded-2xl space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-black text-ink flex items-center gap-2">
                      <Calendar size={16} className="text-accent" /> ซิงค์วันว่างและวันพักขั้นต่ำ
                    </h4>
                  </div>

                  <p className="text-xs text-muted">
                    อัปเดตสถานะห้องว่าง 30 วันถัดไปสำหรับ <strong>{propertyName}</strong> (รหัส {hotelId || '-'})
                  </p>

                  <div>
                    <label className="block text-[11px] font-bold text-muted uppercase tracking-wider mb-1">
                      จำนวนคืนขั้นต่ำ (Minimum Stay)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="30"
                      value={minStayNights}
                      onChange={(e) => setMinStayNights(Number(e.target.value))}
                      className="w-full px-3.5 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
                    />
                  </div>

                  <button
                    onClick={handlePushAvailability}
                    disabled={isLoading}
                    className="w-full py-3 px-4 rounded-xl bg-accent text-white font-bold text-xs flex items-center justify-center gap-2 hover:bg-accent/90 transition-colors shadow-sm disabled:opacity-50"
                  >
                    {isLoading ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}
                    <span>ซิงค์ห้องว่างไปยัง Agoda / Genting</span>
                  </button>
                </div>

                <div className="bg-bg border border-border p-6 rounded-2xl space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-black text-ink flex items-center gap-2">
                      <DollarSign size={16} className="text-emerald-500" /> ซิงค์ราคาห้องพักรายคืน
                    </h4>
                  </div>

                  <p className="text-xs text-muted">
                    ส่งราคาต่อคืนไปยังแผนราคา TERA_BEST_AVAILABLE_RATE ผ่านระบบกลาง
                  </p>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-muted uppercase tracking-wider mb-1">
                        ราคาต่อคืน
                      </label>
                      <input
                        type="number"
                        value={rateAmount}
                        onChange={(e) => setRateAmount(Number(e.target.value))}
                        className="w-full px-3.5 py-2 rounded-xl bg-surface border border-border text-xs text-ink font-mono font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-muted uppercase tracking-wider mb-1">
                        สกุลเงิน
                      </label>
                      <select
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl bg-surface border border-border text-xs text-ink"
                      >
                        <option value="USD">USD ($)</option>
                        <option value="THB">THB (฿)</option>
                        <option value="MYR">MYR (RM)</option>
                        <option value="EUR">EUR (€)</option>
                      </select>
                    </div>
                  </div>

                  <button
                    onClick={handlePushRates}
                    disabled={isLoading}
                    className="w-full py-3 px-4 rounded-xl bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-2 hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-50"
                  >
                    {isLoading ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}
                    <span>อัปเดตราคาไปยัง Agoda / Genting</span>
                  </button>
                </div>
              </div>
            )}

            {activeSubTab === 'guide' && (
              <div className="bg-bg border border-border p-6 rounded-2xl space-y-3 text-xs text-muted leading-relaxed">
                <h4 className="text-sm font-black text-ink">การทำงานของระบบเชื่อมต่อกลาง TERA SERVICEs AI</h4>
                <ul className="list-disc pl-5 space-y-2">
                  <li>
                    <strong className="text-ink">ไม่ต้องกรอก API Key หรือ Client Secret:</strong> ระบบหลังบ้านของ TERA SERVICEs AI เป็นผู้ถือสิทธิ์กลางทั้งหมดและต่ออายุ OAuth 2.0 Token อัตโนมัติ
                  </li>
                  <li>
                    <strong className="text-ink">ผูกบัญชี Partner แยกเป็นรายบุคคล:</strong> ข้อมูลรหัสที่พักและเวลาซิงค์ล่าสุดถูกบันทึกแยกตามบัญชี Partner ของคุณโดยเฉพาะ ไม่ปะปนกับรายอื่น
                  </li>
                  <li>
                    <strong className="text-ink">โหมดสำรองอัตโนมัติ:</strong> หากสิทธิ์ API กลางกำลังรอการอนุมัติจาก Agoda ระบบจะเปิดเป็นสถานะ "เปิดใช้งานแบบจำลอง / รอเชื่อมต่อ" ให้คุณตั้งค่าราคาและห้องว่างรอไว้ได้ทันที
                  </li>
                </ul>
              </div>
            )}

            {/* Activity Feed */}
            {logs.length > 0 && (
              <div className="bg-slate-950 text-white p-4 rounded-2xl border border-border/40 font-mono text-[11px] space-y-2">
                <div className="flex justify-between items-center border-b border-zinc-800 pb-2 text-zinc-400">
                  <span className="flex items-center gap-1.5">
                    <Layers size={13} className="text-accent" /> ประวัติการเชื่อมต่อและซิงค์
                  </span>
                  <button onClick={() => setLogs([])} className="text-[10px] text-zinc-500 hover:text-zinc-300">
                    ล้างประวัติ
                  </button>
                </div>

                <div className="max-h-32 overflow-y-auto space-y-1.5 pr-2">
                  {logs.map((log, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <span className="text-zinc-500 text-[10px]">[{log.time}]</span>
                      <span
                        className={
                          log.type === 'success'
                            ? 'text-emerald-400'
                            : log.type === 'error'
                            ? 'text-rose-400'
                            : log.type === 'warn'
                            ? 'text-amber-400'
                            : 'text-zinc-300'
                        }
                      >
                        {log.message}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 px-6 md:px-8 bg-bg border-t border-border flex justify-between items-center text-xs">
            <span className="text-muted">เชื่อมต่อปลอดภัยผ่านระบบกลางของ TERA SERVICEs AI</span>
            <button
              onClick={onClose}
              className="py-2 px-5 rounded-xl bg-surface border border-border text-ink font-bold hover:bg-border/30 transition-colors"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
export default AgodaOtaModal;
