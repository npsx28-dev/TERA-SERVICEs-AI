import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  PlusCircle,
  TrendingUp,
  Percent,
  DollarSign,
  Building,
  Cpu,
  ShieldCheck,
  Clock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Trash2,
  UserCheck,
  Fingerprint,
  Layers,
  ExternalLink,
  Bike,
  UtensilsCrossed,
} from 'lucide-react';
import axios from 'axios';
import AgodaOtaModal from './AgodaOtaModal';
import BookingOtaModal from './BookingOtaModal';
import {
  PartnerConnectionRecord,
  getStatusDisplayInfo,
  removePartnerConnection,
  savePartnerConnection,
  subscribePartnerConnections,
} from '../services/partnerConnections';
import { db } from '../firebase';
import { getApiAuthHeaders } from '../services/apiAuth';

interface PartnerProps {
  handlePartnerSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  listings: any[];
  reservations?: any[];
  partnerId?: string;
  partnerEmail?: string;
  onSwitchDemoPartner?: (nextPartnerId: string, nextEmail: string) => void;
  isFirebaseAuthenticated?: boolean;
}

const Partner: React.FC<PartnerProps> = ({
  handlePartnerSubmit,
  listings,
  reservations = [],
  partnerId = 'user_npsx28',
  partnerEmail = 'npsx28@gmail.com',
  onSwitchDemoPartner,
  isFirebaseAuthenticated = false,
}) => {
  const [subTab, setSubTab] = useState<'overview' | 'register' | 'listings'>('overview');
  const [category, setCategory] = useState('Villa / Apartment');
  const [showAgodaModal, setShowAgodaModal] = useState(false);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [connections, setConnections] = useState<PartnerConnectionRecord[]>([]);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [quickSyncBusy, setQuickSyncBusy] = useState<string | null>(null);
  const [agodaGatewayMode, setAgodaGatewayMode] = useState<'live' | 'standby_simulated'>('standby_simulated');
  const [bookingGatewayMode, setBookingGatewayMode] = useState<'live' | 'standby_simulated'>('standby_simulated');
  const [deliveryChannels, setDeliveryChannels] = useState<any[]>([]);
  const [deliveryStoreName, setDeliveryStoreName] = useState('');

  useEffect(() => {
    setConnectionError(null);
    const unsub = subscribePartnerConnections(
      partnerId,
      (items) => {
        setConnections(items);
      },
      (friendlyErr) => {
        setConnectionError(friendlyErr);
      }
    );

    Promise.all([
      axios.get('/api/ota/agoda/status', { params: { partnerId } }).catch(() => null),
      axios.get('/api/ota/booking/status', { params: { partnerId } }).catch(() => null),
      axios.get('/api/delivery/status').catch(() => null),
    ]).then(([agodaRes, bookingRes, deliveryRes]) => {
      if (agodaRes?.data?.mode === 'live') {
        setAgodaGatewayMode('live');
      } else {
        setAgodaGatewayMode('standby_simulated');
      }
      if (bookingRes?.data?.mode === 'live') {
        setBookingGatewayMode('live');
      } else {
        setBookingGatewayMode('standby_simulated');
      }
      if (Array.isArray(deliveryRes?.data?.channels)) {
        setDeliveryChannels(deliveryRes.data.channels);
      }
    });

    return () => unsub();
  }, [partnerId]);

  const agodaConn = connections.find((c) => c.provider === 'agoda');
  const bookingConn = connections.find((c) => c.provider === 'booking');
  const yrConn = connections.find((c) => c.provider === 'your_rentals');
  const grabConn = connections.find((c) => c.provider === 'grab_delivery');
  const linemanConn = connections.find((c) => c.provider === 'lineman_delivery');
  const foodpandaConn = connections.find((c) => c.provider === 'foodpanda_delivery');

  const handleQuickConnectDelivery = async (
    provider: 'grab_delivery' | 'lineman_delivery' | 'foodpanda_delivery',
    defaultName: string
  ) => {
    setQuickSyncBusy(provider);
    setConnectionError(null);
    try {
      const safePartnerSlug = partnerId.replace(/[^a-zA-Z0-9_-]/g, '_');
      const targetStoreId = `${safePartnerSlug}_${provider}`;
      const targetStoreName =
        deliveryStoreName.trim() || listings[0]?.propertyName || defaultName;

      const headers = await getApiAuthHeaders();
      const res = await axios.post(
        '/api/delivery/connect',
        {
          partnerId,
          channel: provider,
          storeId: targetStoreId,
          storeName: targetStoreName,
        },
        { headers }
      );

      const mode: 'live' | 'standby_simulated' =
        res.data?.mode === 'live' ? 'live' : 'standby_simulated';

      if (db) {
        await savePartnerConnection({
          partnerId,
          provider,
          propertyId: targetStoreId,
          propertyName: targetStoreName,
          connectionMode: mode,
          status: mode === 'live' ? 'connected' : 'standby_simulated',
          statusMessage:
            res.data?.friendlyMessage ||
            `เตรียมพร้อมการเชื่อมต่อ ${defaultName} ผ่านระบบกลาง TERA เรียบร้อยแล้ว`,
          gatewayProvider: 'TERA SERVICEs AI Delivery Proxy',
          lastSyncedAt: new Date().toISOString(),
        });
      } else {
        const localRec: PartnerConnectionRecord = {
          id: `${partnerId}__${provider}__${targetStoreId}`,
          partnerId,
          provider,
          propertyId: targetStoreId,
          propertyName: targetStoreName,
          connectionMode: mode,
          status: mode === 'live' ? 'connected' : 'standby_simulated',
          statusMessage:
            res.data?.friendlyMessage ||
            `เตรียมพร้อมการเชื่อมต่อ ${defaultName} ผ่านระบบกลาง TERA เรียบร้อยแล้ว`,
          gatewayProvider: 'TERA SERVICEs AI Delivery Proxy',
          lastSyncedAt: new Date().toISOString(),
        };
        setConnections((prev) => [localRec, ...prev.filter((c) => c.id !== localRec.id)]);
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        `ไม่สามารถเชื่อมต่อ ${defaultName} ได้ในขณะนี้`;
      setConnectionError(msg);
    } finally {
      setQuickSyncBusy(null);
    }
  };

  const agodaBadge = agodaConn
    ? getStatusDisplayInfo(agodaConn.status, agodaConn.connectionMode)
    : agodaGatewayMode === 'standby_simulated'
      ? getStatusDisplayInfo('standby_simulated', 'standby_simulated')
      : getStatusDisplayInfo('pending_sync');
  const bookingBadge = bookingConn
    ? getStatusDisplayInfo(bookingConn.status, bookingConn.connectionMode)
    : bookingGatewayMode === 'standby_simulated'
      ? getStatusDisplayInfo('standby_simulated', 'standby_simulated')
      : getStatusDisplayInfo('pending_sync');
  const yrBadge = yrConn
    ? getStatusDisplayInfo(yrConn.status, yrConn.connectionMode)
    : getStatusDisplayInfo('pending_sync');

  const handleQuickConnectYourRentals = async () => {
    setQuickSyncBusy('your_rentals');
    setConnectionError(null);
    try {
      const targetProp = listings[0];
      const safePartnerSlug = partnerId.replace(/[^a-zA-Z0-9_-]/g, '_');
      const targetPropertyId = targetProp?.id || `${safePartnerSlug}_yr_villa`;
      const targetPropertyName = targetProp?.propertyName || 'Your.Rentals Samui Villa';
      const targetIcalUrl =
        targetProp?.icalUrl ||
        'https://ical.your.rentals/export/ical/d3eM12k4KxjbRmGxVqyY8ZQl9pLBGNo5/en.ics';

      const headers = await getApiAuthHeaders();
      const syncRes = await axios.post(
        '/api/ota/sync',
        {
          partnerId,
          propertyId: targetPropertyId,
          channel: 'your_rentals',
          action: 'connect',
          propertyName: targetPropertyName,
          icalUrl: targetIcalUrl,
        },
        { headers }
      );

      const mode: 'live' | 'standby_simulated' =
        syncRes.data?.mode === 'live' ? 'live' : 'standby_simulated';

      await savePartnerConnection({
        partnerId,
        provider: 'your_rentals',
        propertyId: targetPropertyId,
        propertyName: targetPropertyName,
        icalUrl: targetIcalUrl,
        connectionMode: mode,
        status: mode === 'live' ? 'connected' : 'standby_simulated',
        statusMessage:
          syncRes.data?.friendlyMessage ||
          'เชื่อมต่อปฏิทิน Your.Rentals v2 ผ่านระบบกลาง TERA SERVICEs AI เรียบร้อยแล้ว',
        gatewayProvider: 'TERA SERVICEs AI Central Proxy',
        lastSyncedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        'ไม่สามารถเปิดการซิงค์ Your.Rentals ได้ในขณะนี้';
      setConnectionError(msg);
    } finally {
      setQuickSyncBusy(null);
    }
  };

  // Dynamic stats calculations
  const activeReservations = reservations.filter((r) => r.status !== 'cancelled');
  const grossRevenue = activeReservations.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  const partnerShare = grossRevenue * 0.7;
  const coHostShare = grossRevenue * 0.2;
  const platformShare = grossRevenue * 0.1;

  const activeListingsCount = listings.length || 1;
  const totalPotentialNights = activeListingsCount * 30;
  let bookedNights = 0;
  const today = new Date();
  const endPeriod = new Date();
  endPeriod.setDate(today.getDate() + 30);

  activeReservations.forEach((res) => {
    const start = res.startDate ? new Date(res.startDate) : new Date();
    const end = res.endDate ? new Date(res.endDate) : res.startDate ? new Date(res.startDate) : new Date();
    const windowStart = start > today ? start : today;
    const windowEnd = end < endPeriod ? end : endPeriod;

    if (windowStart <= windowEnd) {
      const diffTime = Math.abs(windowEnd.getTime() - windowStart.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
      bookedNights += diffDays;
    }
  });

  const rawOccupancyRate = totalPotentialNights > 0 ? (bookedNights / totalPotentialNights) * 100 : 0;
  const finalOccupancyRate =
    listings.length === 0 && activeReservations.length > 0
      ? Math.min(Math.round(((activeReservations.length * 4) / 30) * 100), 100)
      : Math.min(Math.round(rawOccupancyRate), 100);

  const renderStatusText = (tone: string, label: string) => {
    const colorClass =
      tone === 'emerald'
        ? 'text-emerald-600 dark:text-emerald-400'
        : tone === 'amber'
          ? 'text-amber-600 dark:text-amber-400'
          : tone === 'rose'
            ? 'text-rose-600 dark:text-rose-400'
            : 'text-blue-600 dark:text-blue-400';

    return (
      <span className={`inline-flex items-center gap-1 text-xs font-semibold ${colorClass}`}>
        {tone === 'emerald' ? <CheckCircle2 size={13} /> : <Clock size={13} />}
        <span>{label}</span>
      </span>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full flex flex-col gap-8"
    >
      {/* Workspace Header & Active Partner Account Scope */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-6 border-b border-border">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-muted font-medium">
            <span>Partner Hub</span>
            <span aria-hidden="true">·</span>
            <span>ระบบกลาง TERA SERVICEs AI (ไม่ต้องกรอก API Key)</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
            จัดการรายได้ ที่พัก และช่องทาง OTA
          </h2>
        </div>

        {/* Partner Identity Box */}
        <div className="glass-card border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-muted font-medium">
              <UserCheck size={13} className="text-accent" />
              <span>บัญชี Partner ที่ใช้งาน</span>
            </div>
            <div className="text-sm font-bold text-ink truncate">{partnerEmail || partnerId}</div>
            <div className="text-[11px] font-mono text-muted truncate">ID: {partnerId}</div>
          </div>

          {!isFirebaseAuthenticated && onSwitchDemoPartner && (
            <div className="flex items-center gap-1.5 bg-bg p-1 rounded-xl border border-border shrink-0">
              <button
                type="button"
                onClick={() => onSwitchDemoPartner('user_npsx28', 'npsx28@gmail.com')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  partnerId === 'user_npsx28'
                    ? 'bg-accent text-white'
                    : 'text-muted hover:text-ink'
                }`}
              >
                บัญชี #1
              </button>
              <button
                type="button"
                onClick={() => onSwitchDemoPartner('partner_samui_02', 'samui-villa2@tera.app')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  partnerId === 'partner_samui_02'
                    ? 'bg-accent text-white'
                    : 'text-muted hover:text-ink'
                }`}
              >
                บัญชี #2
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Sub-view Segmented Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 glass-card border rounded-xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setSubTab('overview')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              subTab === 'overview' ? 'bg-accent text-white' : 'text-muted hover:text-ink'
            }`}
          >
            <TrendingUp size={14} />
            <span>ภาพรวมและช่องทาง OTA</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('register')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              subTab === 'register' ? 'bg-accent text-white' : 'text-muted hover:text-ink'
            }`}
          >
            <PlusCircle size={14} />
            <span>ลงทะเบียนที่พัก / บริการ</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('listings')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer tabular-nums ${
              subTab === 'listings' ? 'bg-accent text-white' : 'text-muted hover:text-ink'
            }`}
          >
            <Layers size={14} />
            <span>รายการที่พัก ({listings.length})</span>
          </button>
        </div>

        {subTab !== 'register' && (
          <button
            type="button"
            onClick={() => setSubTab('register')}
            className="px-4 py-2 bg-bg hover:glass-card border text-ink text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PlusCircle size={14} className="text-accent" />
            <span>เพิ่มที่พักใหม่</span>
          </button>
        )}
      </div>

      {/* TAB 1: Overview & OTA Channel Hub */}
      {subTab === 'overview' && (
        <div className="space-y-8">
          {/* 3 Clean KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="glass-card border rounded-2xl p-6 space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-muted">
                <span>ยอดจองรวม (Gross Volume)</span>
                <DollarSign size={16} className="text-accent" />
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-ink tabular-nums">
                ${grossRevenue.toFixed(2)}
              </div>
              <p className="text-xs text-muted">คำนวณจากการจองที่ใช้งานอยู่ทั้งหมด</p>
            </div>

            <div className="glass-card border rounded-2xl p-6 space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-muted">
                <span>ส่วนแบ่งเจ้าของที่พัก (70%)</span>
                <TrendingUp size={16} className="text-emerald-600" />
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                ${partnerShare.toFixed(2)}
              </div>
              <p className="text-xs text-muted">โอนอัตโนมัติหลังหัก Smart Splits</p>
            </div>

            <div className="glass-card border rounded-2xl p-6 space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-muted">
                <span>อัตราการเข้าพัก (30 วัน)</span>
                <Percent size={16} className="text-indigo-500" />
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-ink tabular-nums">
                {finalOccupancyRate}%
              </div>
              <p className="text-xs text-muted">คาดการณ์ความหนาแน่นการจองล่วงหน้า</p>
            </div>
          </div>

          {/* Smart Splits Breakdown Bar */}
          <div className="glass-card border rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-ink">สัดส่วนรายได้อัตโนมัติ (TERA Smart Splits)</h3>
                <p className="text-xs text-muted">แบ่งยอดชำระทันทีเมื่อลูกค้าทำรายการสำเร็จ</p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-muted tabular-nums">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
                  เจ้าของ 70% (${partnerShare.toFixed(1)})
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-accent" />
                  ผู้ดูแล/ทีมงาน 20% (${coHostShare.toFixed(1)})
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-400" />
                  ระบบ 10% (${platformShare.toFixed(1)})
                </span>
              </div>
            </div>
            <div className="w-full h-2.5 bg-bg rounded-full flex overflow-hidden border border-border">
              <div className="h-full bg-emerald-500" style={{ width: '70%' }} />
              <div className="h-full bg-accent" style={{ width: '20%' }} />
              <div className="h-full bg-slate-400" style={{ width: '10%' }} />
            </div>
          </div>

          {/* Centralized OTA Connections */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="text-lg font-bold text-ink flex items-center gap-2">
                  <ShieldCheck size={18} className="text-accent" />
                  <span>เชื่อมต่อช่องทาง OTA และปฏิทินอัตโนมัติ</span>
                </h3>
                <p className="text-xs text-muted">
                  จัดการ Token และความปลอดภัยผ่านระบบกลางของ TERA โดยไม่ต้องกรอก API Key เอง
                </p>
              </div>
            </div>

            {connectionError && (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2.5">
                <AlertCircle size={16} className="shrink-0" />
                <span>{connectionError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Your.Rentals v2 */}
              <div className="glass-card border rounded-2xl p-5 flex flex-col justify-between gap-5">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-sm text-ink">
                      <Building size={16} className="text-accent" />
                      <span>Your.Rentals v2</span>
                    </div>
                  </div>
                  <div>{renderStatusText(yrBadge.tone, yrBadge.label)}</div>
                  <p className="text-xs text-muted leading-relaxed">
                    ซิงค์ปฏิทินวันว่างและรายการจองข้ามแพลตฟอร์มอัตโนมัติ
                  </p>
                  {yrConn && (
                    <p className="text-xs text-ink font-medium truncate">
                      {yrConn.propertyName} · {new Date(yrConn.lastSyncedAt).toLocaleTimeString('th-TH')}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleQuickConnectYourRentals}
                  disabled={quickSyncBusy === 'your_rentals'}
                  className="w-full py-2.5 px-4 bg-accent hover:opacity-90 disabled:opacity-50 text-white text-xs font-semibold rounded-xl transition-opacity flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw size={14} className={quickSyncBusy === 'your_rentals' ? 'animate-spin' : ''} />
                  <span>{yrConn ? 'ซิงค์ปฏิทินอีกครั้ง' : 'เปิดใช้งานการซิงค์'}</span>
                </button>
              </div>

              {/* Agoda & Genting */}
              <div className="glass-card border rounded-2xl p-5 flex flex-col justify-between gap-5">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-sm text-ink">
                      <Cpu size={16} className="text-purple-600" />
                      <span>Agoda & Genting</span>
                    </div>
                  </div>
                  <div>{renderStatusText(agodaBadge.tone, agodaBadge.label)}</div>
                  <p className="text-xs text-muted leading-relaxed">
                    เชื่อมต่อด้วยรหัสที่พัก (Hotel ID) ผ่านเกตเวย์กลางของ TERA
                  </p>
                  {agodaConn && (
                    <p className="text-xs text-ink font-medium truncate">
                      {agodaConn.propertyName} (ID: {agodaConn.propertyId})
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowAgodaModal(true)}
                  className="w-full py-2.5 px-4 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck size={14} />
                  <span>{agodaConn ? 'จัดการการเชื่อมต่อ' : 'เชื่อมต่อ Agoda'}</span>
                </button>
              </div>

              {/* Booking.com */}
              <div className="glass-card border rounded-2xl p-5 flex flex-col justify-between gap-5">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-sm text-ink">
                      <span className="w-5 h-5 rounded-md bg-[#003580] text-white text-[10px] font-extrabold flex items-center justify-center">
                        B.
                      </span>
                      <span>Booking.com</span>
                    </div>
                  </div>
                  <div>{renderStatusText(bookingBadge.tone, bookingBadge.label)}</div>
                  <p className="text-xs text-muted leading-relaxed">
                    เชื่อมต่อปฏิทิน 2 ทาง และปรับราคาห้องพักผ่านระบบกลาง
                  </p>
                  {bookingConn && (
                    <p className="text-xs text-ink font-medium truncate">
                      {bookingConn.propertyName} ({bookingConn.propertyId})
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowBookingModal(true)}
                  className="w-full py-2.5 px-4 bg-[#003580] hover:opacity-90 text-white text-xs font-semibold rounded-xl transition-opacity flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck size={14} />
                  <span>{bookingConn ? 'จัดการการเชื่อมต่อ' : 'เชื่อมต่อ Booking.com'}</span>
                </button>
              </div>
            </div>

            {/* Food Delivery & Driver Partner Gateways (Grab / LINE MAN / foodpanda) */}
            <div className="space-y-4 pt-2">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="space-y-0.5">
                  <h3 className="text-lg font-bold text-ink flex items-center gap-2">
                    <Bike size={18} className="text-emerald-600" />
                    <span>เชื่อมต่อเครือข่ายส่งอาหารและระบบไรเดอร์ (Grab & Delivery Partners)</span>
                  </h3>
                  <p className="text-xs text-muted">
                    เตรียมพร้อมเชื่อมร้านอาหาร ที่พัก และกลุ่มคนขับส่งอาหารเข้ากับ GrabFood / GrabExpress, LINE MAN และ foodpanda ผ่านเกตเวย์กลางของ TERA
                  </p>
                </div>
                <input
                  type="text"
                  value={deliveryStoreName}
                  onChange={(e) => setDeliveryStoreName(e.target.value)}
                  placeholder="ชื่อร้าน / กลุ่มไรเดอร์ (ตัวเลือก)"
                  className="glass-card border focus:border-accent px-3.5 py-2 rounded-xl text-xs text-ink outline-none w-full sm:w-60"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {[
                  {
                    id: 'grab_delivery' as const,
                    title: 'GrabFood & GrabExpress',
                    desc: 'เชื่อมระบบรับออเดอร์อาหารและกระจายงานให้คนขับ/ไรเดอร์ในเครือข่าย Grab',
                    conn: grabConn,
                    accentBtn: 'bg-[#00B14F] hover:opacity-90 text-white',
                  },
                  {
                    id: 'lineman_delivery' as const,
                    title: 'LINE MAN Delivery',
                    desc: 'ซิงค์รายการอาหารจากร้านค้าเข้าสู่กระดานจัดส่งและติดตามสถานะไรเดอร์',
                    conn: linemanConn,
                    accentBtn: 'bg-[#06C755] hover:opacity-90 text-white',
                  },
                  {
                    id: 'foodpanda_delivery' as const,
                    title: 'foodpanda Dispatch',
                    desc: 'เชื่อมคิวงานส่งอาหารและรับส่งพัสดุด่วนสำหรับพันธมิตรร้านอาหารและไรเดอร์',
                    conn: foodpandaConn,
                    accentBtn: 'bg-[#D70F64] hover:opacity-90 text-white',
                  },
                ].map((gateway) => {
                  const serverInfo = deliveryChannels.find((c) => c.channel === gateway.id);
                  const badge = gateway.conn
                    ? getStatusDisplayInfo(gateway.conn.status, gateway.conn.connectionMode)
                    : serverInfo?.mode === 'live'
                      ? getStatusDisplayInfo('connected', 'live')
                      : getStatusDisplayInfo('standby_simulated', 'standby_simulated');
                  return (
                    <div
                      key={gateway.id}
                      className="glass-card border rounded-2xl p-5 flex flex-col justify-between gap-5"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 font-bold text-sm text-ink">
                            <UtensilsCrossed size={15} className="text-emerald-600" />
                            <span>{gateway.title}</span>
                          </div>
                        </div>
                        <div>{renderStatusText(badge.tone, badge.label)}</div>
                        <p className="text-xs text-muted leading-relaxed">{gateway.desc}</p>
                        {gateway.conn && (
                          <p className="text-xs text-ink font-medium truncate">
                            {gateway.conn.propertyName} (ID: {gateway.conn.propertyId})
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleQuickConnectDelivery(gateway.id, gateway.title)}
                        disabled={quickSyncBusy === gateway.id}
                        className={`w-full py-2.5 px-4 text-xs font-semibold rounded-xl transition-opacity flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${gateway.accentBtn}`}
                      >
                        <RefreshCw
                          size={14}
                          className={quickSyncBusy === gateway.id ? 'animate-spin' : ''}
                        />
                        <span>
                          {gateway.conn ? 'อัปเดตการเชื่อมต่อ' : `เตรียมเชื่อม ${gateway.title.split(' ')[0]}`}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Saved Connections Table */}
            {connections.length > 0 && (
              <div className="glass-card border rounded-2xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-border flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-ink">
                    รายการเชื่อมต่อของบัญชี {partnerId} ({connections.length})
                  </span>
                  <span className="text-xs text-muted">แยกสิทธิ์ข้อมูลเฉพาะบัญชี Partner นี้เท่านั้น</span>
                </div>
                <div className="divide-y divide-border">
                  {connections.map((conn) => {
                    const badge = getStatusDisplayInfo(conn.status, conn.connectionMode);
                    return (
                      <div
                        key={conn.id}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:bg-bg/50 transition-colors"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold uppercase text-ink">{conn.provider}</span>
                            <span aria-hidden="true" className="text-muted">·</span>
                            <span className="font-semibold text-ink truncate">{conn.propertyName}</span>
                            <span aria-hidden="true" className="text-muted">·</span>
                            <span className="font-mono text-muted">ID: {conn.propertyId}</span>
                          </div>
                          <div className="text-muted flex items-center gap-2 flex-wrap tabular-nums">
                            <span>ซิงค์ล่าสุด: {new Date(conn.lastSyncedAt).toLocaleString('th-TH')}</span>
                            <span aria-hidden="true">·</span>
                            <span>{conn.gatewayProvider}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          {renderStatusText(badge.tone, badge.label)}
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const headers = await getApiAuthHeaders();
                                await axios.post(
                                  '/api/ota/sync',
                                  {
                                    partnerId,
                                    propertyId: conn.propertyId,
                                    channel: conn.provider,
                                    action: 'disconnect',
                                  },
                                  { headers }
                                );
                              } catch {
                                // Keep Firestore cleanup non-blocking
                              }
                              removePartnerConnection(conn.id).catch((err: any) => {
                                setConnectionError(err?.message || 'ไม่สามารถยกเลิกการเชื่อมต่อได้');
                              });
                            }}
                            className="p-1.5 rounded-lg text-muted hover:text-rose-600 hover:bg-bg transition-colors cursor-pointer"
                            title="ยกเลิกการเชื่อมต่อ"
                            aria-label="Disconnect channel"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Fast Registration & Property Onboarding Form */}
      {subTab === 'register' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Fast ThaID Verification Card */}
          <div className="lg:col-span-4 glass-card border rounded-2xl p-6 space-y-5">
            <div className="w-11 h-11 rounded-xl bg-accent/10 text-accent flex items-center justify-center">
              <Fingerprint size={22} />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-bold text-ink">ยืนยันตัวตนด่วนด้วย ThaID</h3>
              <p className="text-xs text-muted leading-relaxed">
                ดึงข้อมูลยืนยันตัวตนจากระบบรัฐเพื่อเปิดใช้งานที่พักและรับสิทธิ์เจ้าของที่พักได้รวดเร็วขึ้นโดยไม่ต้องกรอกซ้ำ
              </p>
            </div>
            <button
              type="button"
              onClick={() => (window.location.href = '/api/auth/thaid')}
              className="w-full py-3 px-4 bg-[#1a2b4b] hover:bg-[#253a66] text-white text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Fingerprint size={16} />
              <span>ลงทะเบียนด้วย ThaID</span>
            </button>
          </div>

          {/* Manual Property Form */}
          <form
            className="lg:col-span-8 glass-card border rounded-2xl p-6 sm:p-8 space-y-6"
            onSubmit={handlePartnerSubmit}
          >
            <div className="space-y-1 pb-4 border-b border-border">
              <h3 className="text-lg font-bold text-ink">ลงทะเบียนที่พักหรือบริการใหม่</h3>
              <p className="text-xs text-muted">กรอกข้อมูลเบื้องต้นเพื่อส่งตรวจสอบและเปิดขายในระบบ TERA</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">ชื่อที่พักหรือบริการ</label>
                <input
                  type="text"
                  name="propertyName"
                  required
                  className="w-full bg-bg border border-border focus:border-accent px-4 py-3 rounded-xl text-sm text-ink outline-none transition-colors"
                  placeholder="เช่น Ocean View Villa Phuket"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">ประเภท</label>
                <select
                  name="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-bg border border-border focus:border-accent px-4 py-3 rounded-xl text-sm text-ink outline-none transition-colors"
                >
                  <option>Villa / Apartment</option>
                  <option>Food Delivery / Restaurant Partner</option>
                  <option>Food Delivery Driver / Rider Fleet</option>
                  <option>Housekeeping Service</option>
                  <option>Maintenance Provider</option>
                </select>
              </div>
            </div>

            {category === 'Villa / Apartment' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">จำนวนห้องนอน</label>
                  <input
                    type="number"
                    name="bedrooms"
                    min="0"
                    max="99"
                    required
                    className="w-full bg-bg border border-border focus:border-accent px-4 py-3 rounded-xl text-sm text-ink tabular-nums outline-none transition-colors"
                    placeholder="3"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">จำนวนห้องน้ำ</label>
                  <input
                    type="number"
                    name="bathrooms"
                    min="0"
                    max="99"
                    step="0.5"
                    required
                    className="w-full bg-bg border border-border focus:border-accent px-4 py-3 rounded-xl text-sm text-ink tabular-nums outline-none transition-colors"
                    placeholder="2"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">สิ่งอำนวยความสะดวก</label>
                  <input
                    type="text"
                    name="amenities"
                    required
                    pattern="^[^;]+$"
                    title="กรุณาคั่นด้วยเครื่องหมายจุลภาค (,) เท่านั้น"
                    className="w-full bg-bg border border-border focus:border-accent px-4 py-3 rounded-xl text-sm text-ink outline-none transition-colors"
                    placeholder="Pool, WiFi, Parking"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">ส่วนแบ่งเจ้าของ (%)</label>
                <input
                  type="number"
                  name="ownerSplit"
                  defaultValue="70"
                  min="0"
                  max="100"
                  className="w-full bg-bg border border-border focus:border-accent px-4 py-3 rounded-xl text-sm text-ink tabular-nums outline-none transition-colors"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">ส่วนแบ่ง Co-host (%)</label>
                <input
                  type="number"
                  name="coHostSplit"
                  defaultValue="20"
                  min="0"
                  max="100"
                  className="w-full bg-bg border border-border focus:border-accent px-4 py-3 rounded-xl text-sm text-ink tabular-nums outline-none transition-colors"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">ค่าธรรมเนียมระบบ (%)</label>
                <input
                  type="number"
                  name="agentSplit"
                  defaultValue="10"
                  min="0"
                  max="100"
                  className="w-full bg-bg border border-border focus:border-accent px-4 py-3 rounded-xl text-sm text-ink tabular-nums outline-none transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-ink">
                  ลิงก์ปฏิทิน iCal (Your.Rentals / Booking.com)
                </label>
                <a
                  href="https://app.your.rentals/v2/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-accent hover:underline inline-flex items-center gap-1"
                >
                  <span>เปิด Your.Rentals v2</span>
                  <ExternalLink size={12} />
                </a>
              </div>
              <input
                type="url"
                name="icalUrl"
                className="w-full bg-bg border border-border focus:border-accent px-4 py-3 rounded-xl text-sm text-ink outline-none transition-colors"
                placeholder="https://ical.your.rentals/export/ical/..."
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink">รายละเอียดและเงื่อนไขราคา</label>
              <textarea
                name="description"
                className="w-full bg-bg border border-border focus:border-accent px-4 py-3 rounded-xl text-sm text-ink outline-none transition-colors h-28"
                placeholder="อธิบายจุดเด่นของที่พัก กฎการเข้าพัก หรือหมายเหตุราคาพิเศษ..."
              />
            </div>

            <button
              type="submit"
              className="w-full py-3.5 px-6 bg-accent hover:opacity-90 text-white text-sm font-semibold rounded-xl transition-opacity cursor-pointer"
            >
              ส่งข้อมูลเพื่อตรวจสอบและเปิดใช้งาน
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: Partner Submitted Listings */}
      {subTab === 'listings' && (
        <div className="space-y-4">
          {listings.length === 0 ? (
            <div className="glass-card border rounded-2xl p-12 text-center space-y-4">
              <p className="text-sm text-muted">ยังไม่มีรายการที่พักหรือบริการที่ลงทะเบียนไว้ในบัญชีนี้</p>
              <button
                type="button"
                onClick={() => setSubTab('register')}
                className="px-5 py-2.5 bg-accent text-white text-xs font-semibold rounded-xl hover:opacity-90 transition-opacity cursor-pointer"
              >
                ลงทะเบียนที่พักแรกของคุณ
              </button>
            </div>
          ) : (
            <div className="glass-card border rounded-2xl divide-y divide-border overflow-hidden">
              {listings.map((listing: any) => (
                <div
                  key={listing.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-bg/40 transition-colors"
                >
                  <div className="space-y-1">
                    <h4 className="font-bold text-ink text-base">{listing.propertyName}</h4>
                    <div className="flex items-center gap-2 text-xs text-muted">
                      <span>{listing.category}</span>
                      {listing.ownerSplit && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">ส่วนแบ่งเจ้าของ {listing.ownerSplit}%</span>
                        </>
                      )}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold inline-flex items-center gap-1.5 ${
                      listing.status === 'approved'
                        ? 'text-emerald-600'
                        : listing.status === 'rejected'
                          ? 'text-rose-600'
                          : 'text-amber-600'
                    }`}
                  >
                    {listing.status === 'approved' ? <CheckCircle2 size={14} /> : <Clock size={14} />}
                    <span>
                      {listing.status === 'approved'
                        ? 'อนุมัติแล้ว'
                        : listing.status === 'rejected'
                          ? 'ไม่ผ่านการตรวจสอบ'
                          : 'รอตรวจสอบ'}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Agoda & Genting OTA Modal */}
      <AgodaOtaModal
        isOpen={showAgodaModal}
        onClose={() => setShowAgodaModal(false)}
        partnerId={partnerId}
        partnerEmail={partnerEmail}
        listings={listings}
        existingConnections={connections}
      />

      {/* Booking.com OTA Modal */}
      <BookingOtaModal
        isOpen={showBookingModal}
        onClose={() => setShowBookingModal(false)}
        partnerId={partnerId}
        partnerEmail={partnerEmail}
        listings={listings}
        existingConnections={connections}
      />
    </motion.div>
  );
};

export default Partner;
