import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Play,
  UserCheck,
  Briefcase,
  DollarSign,
  Clock,
  MapPin,
  CheckSquare,
  Shield,
  Search,
  X,
  Bike,
  Car,
  UtensilsCrossed,
  Navigation,
} from 'lucide-react';
import axios from 'axios';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

interface ProviderPortalProps {
  user: any;
  reservations: any[];
  deliveryOrders?: any[];
  onRefreshDeliveryOrders?: () => void;
  onNotifyCustomerSms?: (message?: string, sender?: string) => void;
}

const ProviderPortal: React.FC<ProviderPortalProps> = ({
  user,
  reservations,
  deliveryOrders = [],
  onRefreshDeliveryOrders,
  onNotifyCustomerSms,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'available' | 'my-tasks' | 'earnings'>('available');
  const [isOnline, setIsOnline] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'in-progress'>('all');
  const [jobCategoryFilter, setJobCategoryFilter] = useState<'all' | 'food_delivery' | 'stays'>('all');
  const [driverVehicle, setDriverVehicle] = useState<'motorbike' | 'car' | 'crew'>('motorbike');
  const [acceptGrabBridge, setAcceptGrabBridge] = useState(true);
  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const currentProviderIdentity = user?.displayName || user?.email || 'Demo Driver / Provider';

  // Merge Firestore reservations + backend Food Delivery orders seamlessly without duplicates
  const combinedJobs = React.useMemo(() => {
    const map = new Map<string, any>();
    reservations.forEach((r) => {
      map.set(r.id, { ...r, _source: 'firestore' });
    });
    deliveryOrders.forEach((o) => {
      const linkedFirestore = Array.from(map.values()).find((r) => r.deliveryOrderId === o.id);
      if (linkedFirestore) {
        map.set(linkedFirestore.id, {
          ...o,
          ...linkedFirestore,
          id: linkedFirestore.id,
          deliveryOrderId: o.id,
          _source: 'firestore',
        });
      } else if (!map.has(o.id)) {
        map.set(o.id, { ...o, _source: 'delivery_api' });
      }
    });
    return Array.from(map.values());
  }, [reservations, deliveryOrders]);

  const isFoodJob = (job: any) =>
    job?.category === 'food_delivery' || job?.serviceId === 'food-01' || Boolean(job?.deliveryChannel);

  const availableJobs = combinedJobs.filter((r) => {
    if (r.status === 'cancelled' || r.status === 'completed') return false;
    if (jobCategoryFilter === 'food_delivery' && !isFoodJob(r)) return false;
    if (jobCategoryFilter === 'stays' && isFoodJob(r)) return false;
    const matchesSearch =
      !searchQuery.trim() ||
      (r.serviceName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.orderItems || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.restaurantName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.dropoffLocation || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.guestEmail || r.customerEmail || '').toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;
    if (statusFilter === 'open') return !r.assignedStaff;
    if (statusFilter === 'in-progress') return r.status === 'in-progress';
    return true;
  });

  const myTasks = combinedJobs.filter(
    (r) =>
      r.assignedStaff === currentProviderIdentity &&
      r.status !== 'completed' &&
      r.status !== 'cancelled'
  );

  const completedTasks = combinedJobs.filter(
    (r) => r.assignedStaff === currentProviderIdentity && r.status === 'completed'
  );

  const totalEarnings = completedTasks.reduce((sum, r) => sum + (Number(r.amount) * 0.1 || 15), 0);

  const handleUpdateStatus = async (job: any, nextStatus: string, assignSelf = false) => {
    const resId = job.id;
    const foodOrderId = job.deliveryOrderId || (job._source === 'delivery_api' ? job.id : null);
    const isFood = isFoodJob(job);

    setBusyJobId(resId);
    setFeedbackBanner(null);
    try {
      const assignedStaff = assignSelf && user ? currentProviderIdentity : job.assignedStaff;

      if (job._source === 'firestore' && db) {
        const updateData: any = { status: nextStatus };
        if (assignSelf && user) {
          updateData.assignedStaff = currentProviderIdentity;
        }
        await updateDoc(doc(db, 'reservations', resId), updateData);
      }

      if (foodOrderId) {
        await axios.patch(`/api/delivery/orders/${encodeURIComponent(foodOrderId)}`, {
          status: nextStatus,
          ...(assignedStaff ? { assignedStaff } : {}),
        });
        onRefreshDeliveryOrders?.();
      }

      const label =
        nextStatus === 'confirmed'
          ? isFood
            ? 'รับงานส่งอาหารเรียบร้อยแล้ว กรุณาเดินทางไปรับอาหารที่ร้าน'
            : 'รับงานและมอบหมายให้คุณเรียบร้อยแล้ว'
          : nextStatus === 'in-progress'
            ? isFood
              ? 'อัปเดตสถานะ: รับอาหารแล้ว กำลังเดินทางไปส่งลูกค้า'
              : 'อัปเดตสถานะเป็นกำลังให้บริการ'
            : isFood
              ? 'ส่งอาหารสำเร็จเรียบร้อยแล้ว บันทึกค่าตอบแทนเข้าบัญชี'
              : 'ปิดงานบริการเรียบร้อยแล้ว';

      setFeedbackBanner({ type: 'success', message: label });

      if (isFood && onNotifyCustomerSms) {
        const smsMsg =
          nextStatus === 'confirmed'
            ? `🛵 ไรเดอร์ ${currentProviderIdentity} รับงานส่งอาหาร (${job.orderItems || job.serviceName}) แล้ว`
            : nextStatus === 'in-progress'
              ? `🛵 ไรเดอร์รับอาหารจาก ${job.restaurantName || 'ร้านอาหาร'} แล้ว กำลังนำส่งถึง ${job.dropoffLocation || 'ที่พักของคุณ'}`
              : `✅ ส่งอาหารเรียบร้อยแล้ว ขอบคุณที่ใช้บริการ TERA Food Dispatch ค่ะ`;
        onNotifyCustomerSms(smsMsg, 'TERA Rider Dispatch');
      }
    } catch (err) {
      console.error('Failed to update job status:', err);
      setFeedbackBanner({
        type: 'error',
        message: 'ไม่สามารถอัปเดตสถานะงานได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
      });
    } finally {
      setBusyJobId(null);
    }
  };

  const renderStatusText = (status: string) => {
    if (status === 'completed') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
          <CheckCircle2 size={13} />
          <span>เสร็จสิ้น</span>
        </span>
      );
    }
    if (status === 'in-progress') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600">
          <Play size={13} />
          <span>กำลังให้บริการ</span>
        </span>
      );
    }
    if (status === 'confirmed') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
          <UserCheck size={13} />
          <span>ยืนยันแล้ว</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
        <Clock size={13} />
        <span>รอรับงาน</span>
      </span>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full flex flex-col gap-8"
    >
      {/* Header & Availability Switch */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-6 border-b border-border">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-muted font-medium">
            <span>TERA Operations & Rider Dispatch</span>
            <span aria-hidden="true">·</span>
            <span>ระบบรับงานส่งอาหาร คนขับ Grab/พาร์ทเนอร์ และทีมบริการ</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
            กระดานรับงานผู้ให้บริการและไรเดอร์ (Provider & Driver Hub)
          </h2>
        </div>

        <div className="flex items-center gap-1 p-1 glass-card border rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setIsOnline(true)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              isOnline ? 'bg-emerald-600 text-white' : 'text-muted hover:text-ink'
            }`}
          >
            พร้อมรับงาน / วิ่งงาน (Online)
          </button>
          <button
            type="button"
            onClick={() => setIsOnline(false)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              !isOnline ? 'bg-rose-600 text-white' : 'text-muted hover:text-ink'
            }`}
          >
            พักงานชั่วคราว
          </button>
        </div>
      </div>

      {/* Driver Vehicle & Delivery Partner Bridge Readiness Strip */}
      <div className="glass-card border rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-ink">
            <Bike size={15} className="text-accent" />
            <span>โหมดคนขับรถส่งอาหารและพาหนะ (Driver & Rider Profile)</span>
          </div>
          <p className="text-xs text-muted">
            เลือกประเภทพาหนะและเปิดรับออเดอร์จากเครือข่าย TERA Rider รวมถึงระบบเชื่อม GrabFood / LINE MAN / foodpanda
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'motorbike' as const, label: 'มอเตอร์ไซค์ไรเดอร์', icon: Bike },
            { id: 'car' as const, label: 'รถยนต์ส่งอาหาร/รับส่ง', icon: Car },
            { id: 'crew' as const, label: 'ทีมดูแลที่พัก', icon: Briefcase },
          ].map((v) => {
            const Icon = v.icon;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => setDriverVehicle(v.id)}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  driverVehicle === v.id
                    ? 'bg-accent text-white border-accent'
                    : 'bg-bg text-ink border-border hover:border-accent/50'
                }`}
              >
                <Icon size={13} />
                <span>{v.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setAcceptGrabBridge((prev) => !prev)}
            className={`px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              acceptGrabBridge
                ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                : 'bg-bg text-muted border-border'
            }`}
          >
            <Navigation size={13} />
            <span>รับงานเชื่อม Grab / Delivery: {acceptGrabBridge ? 'เปิด' : 'ปิด'}</span>
          </button>
        </div>
      </div>

      {/* Inline Feedback Toast Banner (No window.alert) */}
      {feedbackBanner && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
            feedbackBanner.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span>{feedbackBanner.message}</span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="p-1 hover:opacity-75 cursor-pointer"
            aria-label="Close message"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* 3 Clean KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="glass-card border rounded-2xl p-6 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-muted">
            <span>งานที่เปิดรับในระบบ</span>
            <Briefcase size={16} className="text-blue-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-ink tabular-nums">
            {availableJobs.length}
          </div>
          <p className="text-xs text-muted">อัปเดตเรียลไทม์จากคำสั่งจองลูกค้า</p>
        </div>

        <div className="glass-card border rounded-2xl p-6 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-muted">
            <span>งานของฉันที่กำลังดำเนินการ</span>
            <CheckSquare size={16} className="text-accent" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-ink tabular-nums">
            {myTasks.length}
          </div>
          <p className="text-xs text-muted">งานที่มอบหมายให้ {currentProviderIdentity}</p>
        </div>

        <div className="glass-card border rounded-2xl p-6 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-muted">
            <span>รายได้สะสม (ส่วนแบ่ง 10%)</span>
            <DollarSign size={16} className="text-emerald-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
            ${totalEarnings.toFixed(2)}
          </div>
          <p className="text-xs text-muted">คำนวณจากงานที่ปิดเรียบร้อยแล้ว</p>
        </div>
      </div>

      {/* Sub-navigation + Search/Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 glass-card border rounded-xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveSubTab('available')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
              activeSubTab === 'available' ? 'bg-accent text-white' : 'text-muted hover:text-ink'
            }`}
          >
            กระดานรับงาน ({availableJobs.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('my-tasks')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
              activeSubTab === 'my-tasks' ? 'bg-accent text-white' : 'text-muted hover:text-ink'
            }`}
          >
            งานของฉัน ({myTasks.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('earnings')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeSubTab === 'earnings' ? 'bg-accent text-white' : 'text-muted hover:text-ink'
            }`}
          >
            ประวัติค่าตอบแทน
          </button>
        </div>

        {activeSubTab === 'available' && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={jobCategoryFilter}
              onChange={(e) => setJobCategoryFilter(e.target.value as any)}
              className="glass-card border px-3 py-2 rounded-xl text-xs font-semibold text-ink outline-none"
            >
              <option value="all">ทุกประเภทงาน</option>
              <option value="food_delivery">งานส่งอาหาร & ไรเดอร์</option>
              <option value="stays">งานที่พักและรถรับส่ง</option>
            </select>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหางานส่งอาหาร ร้าน หรือลูกค้า..."
                className="glass-card border focus:border-accent pl-8 pr-3 py-2 rounded-xl text-xs text-ink outline-none w-52"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="glass-card border px-3 py-2 rounded-xl text-xs font-semibold text-ink outline-none"
            >
              <option value="all">ทุกสถานะ</option>
              <option value="open">งานที่ยังไม่ถูกรับ</option>
              <option value="in-progress">กำลังดำเนินการ</option>
            </select>
          </div>
        )}
      </div>

      {/* TAB 1: Dispatch Board */}
      {activeSubTab === 'available' && (
        <div className="space-y-4">
          {availableJobs.length === 0 ? (
            <div className="glass-card border rounded-2xl p-12 text-center space-y-2">
              <p className="text-sm font-semibold text-ink">ยังไม่มีรายการงานที่เปิดรับในขณะนี้</p>
              <p className="text-xs text-muted">
                เมื่อลูกค้าสร้างคำสั่งจองที่พักหรือบริการ รายการงานจะแสดงในหน้านี้โดยอัตโนมัติ
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {availableJobs.map((job) => {
                const isAssigned = !!job.assignedStaff;
                const isMyJob = job.assignedStaff === currentProviderIdentity;
                const isFood = isFoodJob(job);
                const step =
                  job.status === 'in-progress' ? 2 : isAssigned ? 1 : 0;
                const progressSteps = isFood
                  ? ['รอไรเดอร์รับงาน', 'กำลังไปรับอาหาร', 'กำลังจัดส่งถึงจุดหมาย']
                  : ['รอรับงาน', 'เตรียมดำเนินการ', 'กำลังให้บริการ'];

                return (
                  <div
                    key={job.id}
                    className={`p-6 glass-card border rounded-2xl flex flex-col justify-between gap-5 transition-colors ${
                      isMyJob ? '!border-accent' : ''
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 text-xs text-muted flex-wrap">
                            <span className="font-mono">
                              #{job.trackingCode || job.id.substring(0, 8)}
                            </span>
                            <span aria-hidden="true">·</span>
                            {isFood && (
                              <span className="inline-flex items-center gap-1 font-bold text-accent">
                                <UtensilsCrossed size={11} />
                                <span>{job.deliveryChannelLabel || job.deliveryChannel || 'TERA Rider'}</span>
                              </span>
                            )}
                            {!isFood && (
                              <span className="truncate">{job.serviceName || 'Stay Service'}</span>
                            )}
                          </div>
                          <h4 className="font-bold text-base text-ink truncate">
                            {isFood
                              ? job.restaurantName
                                ? `ส่งอาหาร: ${job.restaurantName}`
                                : job.serviceName || 'Food Delivery Dispatch'
                              : job.serviceName
                                ? `บริการ ${job.serviceName}`
                                : 'ดูแลที่พักระดับพรีเมียม'}
                          </h4>
                        </div>
                        <div className="shrink-0">{renderStatusText(job.status)}</div>
                      </div>

                      {/* 3-Step Visual Progress */}
                      <div className="grid grid-cols-3 gap-1.5 pt-1">
                        {progressSteps.map((label, idx) => (
                          <div key={label} className="space-y-1">
                            <div
                              className={`h-1.5 rounded-full ${
                                idx <= step ? 'bg-accent' : 'bg-border'
                              }`}
                            />
                            <span className="block text-[10px] text-muted truncate">{label}</span>
                          </div>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-border/70 space-y-1.5 text-xs text-muted tabular-nums">
                        {isFood && job.orderItems && (
                          <div className="flex items-start gap-2 text-ink font-medium">
                            <UtensilsCrossed size={13} className="mt-0.5 shrink-0 text-accent" />
                            <span>เมนู: {job.orderItems}</span>
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <Clock size={13} />
                          <span>
                            {isFood
                              ? `คาดว่าถึงใน ${job.etaMinutes || 25} นาที · ${job.vehicleType === 'car' ? 'รถยนต์' : 'มอเตอร์ไซค์ไรเดอร์'}`
                              : `เริ่ม: ${job.startDate ? new Date(job.startDate).toLocaleDateString('th-TH') : 'ยืดหยุ่น'}`}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <MapPin size={13} />
                          <span>
                            {isFood
                              ? `จุดส่ง: ${job.dropoffLocation || 'ที่พักลูกค้าในเครือ TERA'} (${job.guestEmail || job.customerEmail || job.uid || 'Guest'})`
                              : `ลูกค้า: ${job.guestEmail || job.uid}`}
                          </span>
                        </div>
                        {job.assignedStaff && (
                          <div className="flex items-center gap-2 text-ink font-semibold">
                            <UserCheck size={13} className="text-accent" />
                            <span>{isFood ? 'ไรเดอร์ผู้รับงาน:' : 'ผู้รับผิดชอบ:'} {job.assignedStaff}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div>
                      {!isAssigned ? (
                        <button
                          type="button"
                          disabled={!isOnline || busyJobId === job.id}
                          onClick={() => handleUpdateStatus(job, 'confirmed', true)}
                          className="w-full bg-accent hover:opacity-90 disabled:opacity-45 text-white text-xs font-semibold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-opacity cursor-pointer"
                        >
                          <UserCheck size={14} />
                          <span>
                            {isOnline
                              ? isFood
                                ? 'รับงานส่งอาหารนี้'
                                : 'รับงานและมอบหมายให้ฉัน'
                              : 'กรุณาเปิดสถานะพร้อมรับงาน'}
                          </span>
                        </button>
                      ) : isMyJob ? (
                        job.status !== 'in-progress' ? (
                          <button
                            type="button"
                            disabled={busyJobId === job.id}
                            onClick={() => handleUpdateStatus(job, 'in-progress')}
                            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-45 text-white text-xs font-semibold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                          >
                            <Play size={14} />
                            <span>{isFood ? 'รับอาหารแล้ว / กำลังไปส่ง' : 'เริ่มให้บริการ'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyJobId === job.id}
                            onClick={() => handleUpdateStatus(job, 'completed')}
                            className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-semibold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                          >
                            <CheckCircle2 size={14} />
                            <span>{isFood ? 'ส่งอาหารสำเร็จ' : 'ปิดงานเสร็จสิ้น'}</span>
                          </button>
                        )
                      ) : (
                        <div className="text-xs text-center text-muted py-2 border border-border rounded-xl bg-bg">
                          มอบหมายให้ผู้ให้บริการ/ไรเดอร์ท่านอื่นแล้ว
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: My Assignments */}
      {activeSubTab === 'my-tasks' && (
        <div className="space-y-4">
          {myTasks.length === 0 ? (
            <div className="glass-card border rounded-2xl p-12 text-center space-y-3">
              <p className="text-sm font-semibold text-ink">คุณยังไม่มีงานที่กำลังดำเนินการ</p>
              <button
                type="button"
                onClick={() => setActiveSubTab('available')}
                className="px-4 py-2 bg-accent text-white text-xs font-semibold rounded-xl hover:opacity-90 transition-opacity cursor-pointer"
              >
                ไปที่กระดานรับงาน
              </button>
            </div>
          ) : (
            <div className="glass-card border rounded-2xl divide-y divide-border overflow-hidden">
              {myTasks.map((job) => (
                <div
                  key={job.id}
                  className="p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-muted font-mono">
                      <span>#{job.id.substring(0, 8)}</span>
                      <span aria-hidden="true">·</span>
                      {renderStatusText(job.status)}
                    </div>
                    <h4 className="font-bold text-base text-ink">{job.serviceName || 'บริการที่พัก'}</h4>
                    <p className="text-xs text-muted">
                      ลูกค้า: {job.guestEmail || 'Phuket Guest'} · เริ่ม{' '}
                      {job.startDate ? new Date(job.startDate).toLocaleDateString('th-TH') : 'ยืดหยุ่น'}
                    </p>
                  </div>

                  {job.status !== 'in-progress' ? (
                    <button
                      type="button"
                      disabled={busyJobId === job.id}
                      onClick={() => handleUpdateStatus(job, 'in-progress')}
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2.5 px-5 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      <Play size={14} />
                      <span>{isFoodJob(job) ? 'รับอาหารแล้ว / กำลังไปส่ง' : 'เริ่มให้บริการ'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyJobId === job.id}
                      onClick={() => handleUpdateStatus(job, 'completed')}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold py-2.5 px-5 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      <CheckCircle2 size={14} />
                      <span>{isFoodJob(job) ? 'ส่งอาหารสำเร็จ' : 'ปิดงานเสร็จสิ้น'}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Payout Split History */}
      {activeSubTab === 'earnings' && (
        <div className="space-y-5">
          <div className="glass-card border p-5 rounded-2xl flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
            <div className="space-y-1">
              <p className="text-xs font-bold text-ink">โครงสร้างการจัดสรรค่าตอบแทนอัตโนมัติ</p>
              <p className="text-xs text-muted">
                ทุกงานที่เสร็จสิ้นจะถูกจัดสรร: เจ้าของที่พัก 70% · ผู้ดูแล/ผู้ให้บริการ 20% · ค่าบริการระบบ 10%
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 shrink-0">
              <Shield size={16} />
              <span>Smart-Split เปิดใช้งานแล้ว</span>
            </div>
          </div>

          {completedTasks.length === 0 ? (
            <div className="glass-card border rounded-2xl p-12 text-center text-sm text-muted">
              ยังไม่มีประวัติงานที่เสร็จสิ้น เมื่อปิดงานใน "งานของฉัน" รายการค่าตอบแทนจะปรากฏที่นี่
            </div>
          ) : (
            <div className="glass-card border rounded-2xl divide-y divide-border overflow-hidden">
              {completedTasks.map((job) => {
                const share = Number(job.amount) * 0.1 || 15;
                return (
                  <div key={job.id} className="p-5 flex justify-between items-center gap-4">
                    <div className="space-y-0.5">
                      <h4 className="font-bold text-sm text-ink">
                        เสร็จสิ้น: {job.serviceName || 'บริการที่พัก'}
                      </h4>
                      <p className="text-xs text-muted tabular-nums">
                        มูลค่างาน ${job.amount || 0} · ส่วนแบ่งผู้ให้บริการ 10%
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="text-base font-extrabold text-emerald-600">+${share.toFixed(2)}</p>
                      <p className="text-[11px] text-muted">โอนเข้าบัญชีแล้ว</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
};

export default ProviderPortal;
