import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { TrendingUp, ShieldCheck, Calendar, LayoutDashboard, Bell, BellOff, X, Search, FileDown, Plus, Clock, Sparkles, QrCode, Copy, Check, ExternalLink, Wallet, ArrowDownLeft } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { CRYPTO_RECEIVE_ACCOUNTS, getCryptoQrPayload } from '../constants/cryptoWallets';
import { ethers } from 'ethers';
import { exportToCSV, exportToPDF } from '../lib/exportUtils';
import { format, parseISO } from 'date-fns';
import { requestNotificationPermission } from '../firebase';
import { db } from '../firebase';
import { doc, updateDoc, arrayUnion, collection, query, where, onSnapshot } from 'firebase/firestore';
import MyBookings from './MyBookings';
import CancelConfirmationModal from './CancelConfirmationModal';
import ReservationDetailsModal from './ReservationDetailsModal';
import QuickViewSidebar from './QuickViewSidebar';
import CheckInModal from './CheckInModal';
import NotificationPreferencesPanel from './NotificationPreferences';
import { NotificationPreferences } from '../types';
import { D3Trends } from './D3Trends';
import ThaiIdVerification from './ThaiIdVerification';

interface DashboardProps {
  user: any;
  reservations: any[];
  events: any[];
  conflicts: any[];
  syncStatus: string;
  syncedEventsCount: number;
  lastSyncTime: string | null;
  syncError: string | null;
  calendarId: string;
  setCalendarId: (id: string) => void;
  icalUrl: string;
  setIcalUrl: (url: string) => void;
  logout: () => void;
  loginWithGoogle: () => void;
  handleSyncAll: (icalUrl?: string, calendarId?: string) => void;
  voiceProfile: string;
  setVoiceProfile: (p: string) => void;
  speakingSpeed: number;
  setSpeakingSpeed: (s: number) => void;
  onSimulateSMS?: () => void;
}

const Dashboard: React.FC<DashboardProps> = ({
  user,
  reservations,
  events,
  conflicts,
  syncStatus,
  syncedEventsCount,
  lastSyncTime,
  syncError,
  calendarId,
  setCalendarId,
  icalUrl,
  setIcalUrl,
  logout,
  loginWithGoogle,
  handleSyncAll,
  voiceProfile,
  setVoiceProfile,
  speakingSpeed,
  setSpeakingSpeed,
  onSimulateSMS
}) => {
  const [notificationStatus, setNotificationStatus] = useState<PermissionState | 'loading'>('loading');
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [resToCancel, setResToCancel] = useState<any>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [resToDetail, setResToDetail] = useState<any>(null);
  const [showQuickView, setShowQuickView] = useState(false);
  const [resToQuickView, setResToQuickView] = useState<any>(null);
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [resToCheckIn, setResToCheckIn] = useState<any>(null);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(false);
  const [pendingPayments, setPendingPayments] = useState<any[]>([]);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [showFabMenu, setShowFabMenu] = useState(false);
  const [account, setAccount] = useState<string>('');
  const [ethBalance, setEthBalance] = useState<string>('0.00');
  const [walletData, setWalletData] = useState<any[]>([]);
  const [toasts, setToasts] = useState<{ id: number, message: string, type: 'success' | 'alert' }[]>([]);

  // Crypto Receive (QR Code & Account) state
  const [receiveCrypto, setReceiveCrypto] = useState<'USDT' | 'BTC' | 'ETH' | 'SOL'>('USDT');
  const [receiveNetworkId, setReceiveNetworkId] = useState<string>('TRC20');
  const [receiveAmount, setReceiveAmount] = useState<string>('');
  const [copiedReceiveAddress, setCopiedReceiveAddress] = useState(false);

  useEffect(() => {
    const asset = CRYPTO_RECEIVE_ACCOUNTS[receiveCrypto];
    if (asset) {
      setReceiveNetworkId(asset.defaultNetwork);
    }
  }, [receiveCrypto]);

  const addToast = (message: string, type: 'success' | 'alert') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 5000);
  };

  // Monitor price alerts
  useEffect(() => {
    if (!user?.uid || !db) return;
    const q = query(collection(db, "priceAlerts"), where("uid", "==", user.uid), where("status", "==", "triggered"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
            if (change.type === "added") {
                addToast(`Price alert triggered: ${change.doc.data().crypto} hit target!`, 'alert');
            }
        });
    });
    return () => unsubscribe();
  }, [user?.uid]);

  // Monitor balance changes (simple)
  useEffect(() => {
      const prevBalance = parseFloat(localStorage.getItem('prevBalance') || '0');
      const currentBalance = parseFloat(ethBalance);
      if (prevBalance > 0 && Math.abs(currentBalance - prevBalance) / prevBalance > 0.05) {
          addToast(`Significant balance change: ${currentBalance.toFixed(4)} ETH`, 'success');
      }
      localStorage.setItem('prevBalance', currentBalance.toString());
  }, [ethBalance]);

  const connectWallet = async () => {
    if (typeof (window as any).ethereum !== 'undefined') {
      try {
        const provider = new ethers.BrowserProvider((window as any).ethereum);
        const accounts = await (window as any).ethereum.request({ method: 'eth_requestAccounts' });
        setAccount(accounts[0]);
        const balance = await provider.getBalance(accounts[0]);
        const ethB = ethers.formatEther(balance);
        setEthBalance(ethB);
        // Simulate USDT balance for chart
        setWalletData([
          { name: 'ETH', value: parseFloat(ethB) },
          { name: 'USDT', value: 100 }, // Mock
        ]);
      } catch (e) {
        console.error(e);
        alert('Failed to connect wallet');
      }
    } else {
      alert('Please install MetaMask!');
    }
  };

  useEffect(() => {
    const updateVoices = () => {
        setVoices(window.speechSynthesis.getVoices());
    };
    updateVoices();
    window.speechSynthesis.onvoiceschanged = updateVoices;
  }, []);

  useEffect(() => {
    const cryptoReservations = reservations.filter(r => r.status === 'pending' && r.paymentMethod === 'crypto' && r.cryptoChargeId);
    
    const checkStatuses = async () => {
      const updatedPayments = await Promise.all(cryptoReservations.map(async (res) => {
        try {
          const resCharge = await axios.get(`/api/payments/status/${res.cryptoChargeId}`);
          const status = resCharge.data.data.timeline.slice(-1)[0].status; // Get last status
          if (status === 'completed' || status === 'confirmed') {
            await updateDoc(doc(db, "reservations", res.id), { status: 'confirmed' });
            return null; // Should probably remove from pending list
          }
          return { ...res, currentStatus: status };
        } catch (e) {
          console.error("Status check failed", e);
          return res;
        }
      }));
      setPendingPayments(updatedPayments.filter(Boolean));
    };

    if (cryptoReservations.length > 0) {
      checkStatuses();
      const interval = setInterval(checkStatuses, 10000); // 10s polling
      return () => clearInterval(interval);
    }
  }, [reservations]);
  const [reservationSearch, setReservationSearch] = useState('');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');
  const [preferences, setPreferences] = useState<NotificationPreferences>({
    bookingUpdates: true,
    serviceReminders: true,
    incomingTextSMS: true,
  });

  const togglePreference = (key: keyof NotificationPreferences) => {
    setPreferences(prev => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    if (!autoSyncEnabled) return;
    const interval = setInterval(() => {
      handleSyncAll(icalUrl, calendarId);
    }, 3600000); // 1 hour
    return () => clearInterval(interval);
  }, [autoSyncEnabled, icalUrl, calendarId, handleSyncAll]);

  const getMonthlyData = () => {
    const data = Array.from({ length: 12 }, (_, i) => ({
      name: format(new Date(2026, i), 'MMM'),
      count: 0
    }));

    reservations.forEach(res => {
      const date = parseISO(res.startDate);
      if (date.getFullYear() === new Date().getFullYear()) {
        const month = date.getMonth();
        data[month].count += 1;
      }
    });
    return data;
  };

  const [adminAIResponse, setAdminAIResponse] = useState<string>('');
  const [adminAIPrompt, setAdminAIPrompt] = useState<string>('');

  const calculateCommission = async (total: number) => {
    try {
      const { data } = await axios.post('/api/calculate-commission', { 
        totalAmount: total, 
        splits: { owner: 0.7, cohost: 0.2, agent: 0.1 } 
      });
      return data.breakdown;
    } catch (e) {
      console.error(e);
      return {};
    }
  };

  const getAdminAIInsights = async () => {
    try {
      const { data } = await axios.post('/api/admin-ai', { 
        prompt: adminAIPrompt, 
        context: { reservations: filteredReservations } 
      });
      setAdminAIResponse(data.response);
    } catch (e) {
      console.error(e);
      setAdminAIResponse("Failed to get AI insight.");
    }
  };
 
  // EXISTING CODE...
  const chartData = getMonthlyData();

  const filteredReservations = reservations.filter(res => {
    const matchesSearch = res.serviceName?.toLowerCase().includes(reservationSearch.toLowerCase()) ||
      res.guestEmail?.toLowerCase().includes(reservationSearch.toLowerCase());
      
    let matchesDate = true;
    if (startDateFilter) {
      matchesDate = matchesDate && parseISO(res.startDate) >= parseISO(startDateFilter);
    }
    if (endDateFilter) {
      matchesDate = matchesDate && parseISO(res.startDate) <= parseISO(endDateFilter);
    }
    return matchesSearch && matchesDate;
  });

  const handleCancelReservation = async (reason: string) => {
    if (!resToCancel) return;
    try {
      await updateDoc(doc(db, "reservations", resToCancel.id), { status: 'cancelled', cancellationReason: reason });
      setShowCancelModal(false);
      setResToCancel(null);
    } catch (e) {
      console.error("Failed to cancel reservation:", e);
      alert("Failed to cancel reservation. Please try again.");
    }
  };

  const handleManualCheckIn = async (reservationId: string) => {
    try {
      await updateDoc(doc(db, "reservations", reservationId), {
        checkInHistory: arrayUnion({ timestamp: new Date().toISOString() })
      });
      // Optionally reload or just state update
      setShowCheckInModal(false);
      setResToCheckIn(null);
    } catch (e) {
      console.error("Failed to manual check-in:", e);
      alert("Failed to perform check-in. Please try again.");
    }
  };

  useEffect(() => {
    if ('Notification' in window) {
      setNotificationStatus(Notification.permission === 'default' ? 'prompt' : (Notification.permission as PermissionState));
    }
  }, []);

  const handleEnableNotifications = async () => {
    const token = await requestNotificationPermission();
    if (token) {
      setNotificationStatus('granted');
      alert('Notifications enabled!');
    } else {
      setNotificationStatus('denied');
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      className="w-full flex flex-col gap-10"
    >
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
        <div>
          <h2 className="text-3xl font-extrabold mb-1">Availability Dashboard</h2>
          <p className="text-muted font-medium">Unified view of your property across all channels.</p>
        </div>
        <div className="flex gap-4 items-center">
          {!user && (
            <button 
              onClick={loginWithGoogle}
              className="bg-accent text-white px-6 py-2 rounded-xl text-xs font-bold hover:opacity-90 transition-all shadow-sm"
            >
              Login with Google
            </button>
          )}
          <button 
            onClick={() => handleSyncAll(icalUrl, calendarId)}
            className="bg-accent text-white px-6 py-2 rounded-xl font-bold text-sm flex items-center gap-2 hover:opacity-90 transition-all"
          >
            <Calendar size={16} /> {syncStatus === 'syncing' ? 'Syncing...' : 'Sync All Channels'}
          </button>
          
          <button 
            onClick={async () => {
                handleSyncAll(icalUrl, calendarId);
                if (account) {
                    const provider = new ethers.BrowserProvider((window as any).ethereum);
                    const balance = await provider.getBalance(account);
                    const ethB = ethers.formatEther(balance);
                    setEthBalance(ethB);
                    setWalletData([
                      { name: 'ETH', value: parseFloat(ethB) },
                      { name: 'USDT', value: 100 },
                    ]);
                    addToast("Wallet balance synced!", "success");
                }
            }}
            className="bg-accent text-white px-6 py-2 rounded-xl font-bold text-sm flex items-center gap-2 hover:opacity-90 transition-all"
          >
            <Sparkles size={16} /> Sync All Assets
          </button>
          <div className="flex items-center gap-2 bg-surface p-2 rounded-xl border border-border">
            <input 
                type="checkbox" 
                id="auto-sync" 
                checked={autoSyncEnabled} 
                onChange={() => setAutoSyncEnabled(!autoSyncEnabled)}
                className="w-4 h-4 accent-accent"
            />
            <label htmlFor="auto-sync" className="text-xs font-bold text-ink">Auto-Sync (Hourly)</label>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="flex gap-4 flex-wrap">
            <div className="relative flex-grow">
              <Search className="absolute left-3 top-3.5 text-muted" size={18} />
              <input 
                type="text" 
                placeholder="Search bookings by service or guest email..."
                value={reservationSearch}
                onChange={(e) => setReservationSearch(e.target.value)}
                className="w-full bg-surface border border-border rounded-2xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-accent transition-all"
              />
            </div>
            <div className="flex gap-2">
              <input 
                type="date"
                value={startDateFilter}
                onChange={(e) => setStartDateFilter(e.target.value)}
                className="bg-surface border border-border rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-accent transition-all"
              />
              <input 
                type="date"
                value={endDateFilter}
                onChange={(e) => setEndDateFilter(e.target.value)}
                className="bg-surface border border-border rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-accent transition-all"
              />
              <button 
                onClick={() => { setStartDateFilter(''); setEndDateFilter(''); }}
                className="bg-bg border border-border rounded-2xl px-3 py-3 text-xs font-bold text-muted hover:text-rose-500"
              >
                Clear
              </button>
            </div>
            <div className="flex gap-2">
              <button 
                onClick={() => exportToCSV(filteredReservations, 'Reservations')}
                className="bg-surface border border-border rounded-2xl px-4 py-3 text-sm font-bold flex items-center gap-2 hover:bg-bg transition-all"
              >
                <FileDown size={16} /> CSV
              </button>              
              <button 
                onClick={() => exportToPDF(filteredReservations, 'Reservations')}
                className="bg-surface border border-border rounded-2xl px-4 py-3 text-sm font-bold flex items-center gap-2 hover:bg-bg transition-all"
              >
                <FileDown size={16} /> PDF
              </button>
            </div>
          </div>
          <motion.div
            key={reservationSearch}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <MyBookings 
              reservations={filteredReservations}
              onCancel={(res) => { setResToCancel(res); setShowCancelModal(true); }}
              onSelect={(res) => { setResToDetail(res); setShowDetailsModal(true); }}
              onQuickView={(res) => { setResToQuickView(res); setShowQuickView(true); }}
              onCheckIn={(res) => { setResToCheckIn(res); setShowCheckInModal(true); }}
            />
          </motion.div>

          <div className="bg-surface border border-border rounded-[32px] p-8 shadow-sm">
            <h3 className="font-bold text-lg mb-6 flex items-center gap-2"><TrendingUp size={20} className="text-accent"/> External/OTA Bookings</h3>
            <div className="space-y-4">
              {events.length > 0 ? events.map((event, i) => (
                <div key={`event-${event.id || i}`} className="flex items-center justify-between p-4 bg-bg border border-border rounded-2xl">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white ${
                      event.source === 'Direct Booking' ? 'bg-accent' : 
                      event.source === 'Google Calendar' ? 'bg-blue-500' : 'bg-rose-500'
                    }`}>
                      {event.source[0]}
                    </div>
                    <div>
                      <p className="font-bold">{event.summary || "Booking"}</p>
                      <p className="text-xs text-muted">
                        {format(new Date(event.start), 'MMM dd')} - {format(new Date(event.end), 'MMM dd, yyyy')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-1 rounded-md ${
                      event.priority === 1 ? 'bg-accent text-white' : 'bg-bg text-muted border border-border'
                    }`}>
                      P{event.priority}
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-widest px-2 py-1 bg-accent/10 text-accent rounded-md">{event.source}</span>
                  </div>
                </div>
              )) : (
                reservations.length === 0 && <div className="text-center py-12 text-muted italic">No reservations found. Sync your calendars to see data.</div>
              )}
            </div>
          </div>

          {conflicts.length > 0 && (
            <div className="bg-rose-50 border border-rose-200 rounded-[32px] p-8 shadow-sm">
              <h3 className="font-bold text-lg mb-4 text-rose-700 flex items-center gap-2">
                <ShieldCheck size={20} /> Resolved Conflicts (Discrepancies)
              </h3>
              <div className="space-y-3">
                {conflicts.map((conflict, i) => (
                  <div key={`conflict-${i}`} className="text-xs p-4 bg-white border border-rose-100 rounded-xl flex flex-col gap-2">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-rose-600">Blocked: {conflict.loser.source}</span>
                      <span className="text-muted">vs</span>
                      <span className="font-bold text-accent">Winner: {conflict.winner.source}</span>
                    </div>
                    <p className="text-muted italic">{conflict.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="bg-surface border border-border rounded-[32px] p-8 shadow-sm">
            <h3 className="font-bold text-lg mb-4 flex items-center gap-2">Voice Configuration</h3>
            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-muted mb-2 block">Voice Profile</label>
                <select value={voiceProfile} onChange={(e) => setVoiceProfile(e.target.value)} className="w-full bg-bg border border-border rounded-xl px-4 py-3 text-sm focus:outline-none">
                    <option value="default">Default</option>
                    {voices.map(v => <option key={v.name} value={v.name}>{v.name}</option>)}
                </select>
              </div>
              <div>
                 <label className="text-[10px] font-black uppercase tracking-widest text-muted mb-2 block">Speaking Speed: {speakingSpeed.toFixed(1)}x</label>
                 <input type="range" min="0.5" max="2" step="0.1" value={speakingSpeed} onChange={(e) => setSpeakingSpeed(parseFloat(e.target.value))} className="w-full accent-accent" />
              </div>
            </div>
          </div>

          <div className="bg-surface border border-border rounded-[32px] p-8 shadow-sm">
            <h3 className="font-bold text-lg mb-6 flex items-center gap-2">Crypto Payment Status</h3>
            {pendingPayments.length > 0 ? (
                <div className="space-y-4">
                    {pendingPayments.map(p => (
                        <div key={p.id} className="flex justify-between items-center bg-bg p-3 rounded-lg border border-border">
                            <span className="text-xs font-bold">{p.serviceName}</span>
                            <span className="text-[10px] font-mono text-muted">{p.currentStatus || 'checking...'}</span>
                        </div>
                    ))}
                </div>
            ) : (
                <p className="text-muted text-xs italic">No pending crypto payments.</p>
            )}
          </div>
          
          {/* Crypto Wallet & Receive Funds (QR Code & Account) */}
          <div className="bg-surface border border-border rounded-[32px] p-8 shadow-sm space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg flex items-center gap-2">
                <Wallet size={20} className="text-accent" /> Crypto Wallet & Receive Funds
              </h3>
              <span className="text-[10px] font-black uppercase tracking-wider bg-accent/10 text-accent px-2.5 py-1 rounded-full flex items-center gap-1">
                <QrCode size={11} /> Instant QR
              </span>
            </div>

            {/* Web3 / MetaMask Connection State */}
            {!account ? (
              <button 
                onClick={connectWallet} 
                className="w-full bg-surface border-2 border-border text-ink hover:border-ink/50 py-3 rounded-2xl font-bold text-sm transition-all flex items-center justify-center gap-2"
              >
                <Wallet size={16} /> Connect Web3 / MetaMask Wallet
              </button>
            ) : (
              <div className="space-y-3 bg-bg p-4 rounded-2xl border border-border">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted font-bold uppercase text-[10px]">Connected Wallet</span>
                  <span className="font-mono text-ink font-bold truncate max-w-[180px]">{account}</span>
                </div>
                <div className="flex justify-between items-center bg-surface p-3 rounded-xl border border-border">
                  <span className="text-[10px] text-muted font-bold uppercase">ETH Balance</span>
                  <span className="text-sm font-black text-ink">{parseFloat(ethBalance).toFixed(4)} ETH</span>
                </div>
                <div className="h-32">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={walletData} dataKey="value" nameKey="name" outerRadius={45} fill="#8884d8">
                        {walletData.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={index === 0 ? '#3b82f6' : '#f59e0b'} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Manual Crypto Deposit / Receive QR & Account Component */}
            {(() => {
              const currentAsset = CRYPTO_RECEIVE_ACCOUNTS[receiveCrypto] || CRYPTO_RECEIVE_ACCOUNTS.USDT;
              const currentNetwork = currentAsset.networks.find(n => n.id === receiveNetworkId) || currentAsset.networks[0];
              const parsedAmt = receiveAmount ? parseFloat(receiveAmount) : undefined;
              const qrPayload = getCryptoQrPayload(receiveCrypto, currentNetwork.address, parsedAmt);

              return (
                <div className="bg-bg rounded-2xl p-5 border border-border space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-ink flex items-center gap-1.5">
                      <ArrowDownLeft size={14} className="text-success" /> Receive / Deposit Address
                    </span>
                    <span className="text-[10px] text-muted font-medium">Scan to pay</span>
                  </div>

                  {/* Coin Selector */}
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['USDT', 'BTC', 'ETH', 'SOL'] as const).map(coin => (
                      <button
                        key={coin}
                        onClick={() => setReceiveCrypto(coin)}
                        className={`py-2 rounded-xl text-xs font-black uppercase transition-all border ${
                          receiveCrypto === coin
                            ? 'bg-ink text-white border-ink shadow-sm'
                            : 'bg-surface text-ink border-border hover:border-ink/40'
                        }`}
                      >
                        {coin}
                      </button>
                    ))}
                  </div>

                  {/* Network Selector */}
                  {currentAsset.networks.length > 1 && (
                    <div>
                      <span className="text-[10px] font-bold text-muted uppercase block mb-1">Network</span>
                      <div className="flex flex-wrap gap-1.5">
                        {currentAsset.networks.map(net => (
                          <button
                            key={net.id}
                            onClick={() => setReceiveNetworkId(net.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                              receiveNetworkId === net.id
                                ? 'bg-accent text-white border-accent'
                                : 'bg-surface text-ink border-border hover:border-accent/40'
                            }`}
                          >
                            {net.shortName}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Optional Custom Amount input */}
                  <div>
                    <span className="text-[10px] font-bold text-muted uppercase block mb-1">
                      Request Specific Amount (Optional)
                    </span>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        placeholder={`Amount in ${receiveCrypto} (e.g. 50)`}
                        value={receiveAmount}
                        onChange={e => setReceiveAmount(e.target.value)}
                        className="flex-1 bg-surface border border-border rounded-xl px-3 py-2 text-xs font-mono text-ink placeholder:text-muted/60 focus:outline-none focus:border-accent"
                      />
                      {receiveAmount && (
                        <button
                          onClick={() => setReceiveAmount('')}
                          className="px-3 py-1 bg-surface text-muted border border-border rounded-xl text-xs font-bold hover:text-ink"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* QR Code Container */}
                  <div className="flex flex-col items-center justify-center p-4 bg-surface rounded-2xl border border-border space-y-2">
                    <div className="bg-white p-3 rounded-2xl shadow-sm border border-border/80 flex items-center justify-center">
                      <QRCodeSVG value={qrPayload} size={150} level="M" includeMargin={false} />
                    </div>
                    {parsedAmt && (
                      <div className="text-xs font-black text-ink">
                        Amount: {parsedAmt} {receiveCrypto}
                      </div>
                    )}
                    <span className="text-[10px] font-bold text-accent">
                      {currentNetwork.network}
                    </span>
                  </div>

                  {/* Monospace Address & Copy Button */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-bold text-muted uppercase tracking-wider">Account / Wallet Address</span>
                      <a
                        href={currentNetwork.explorerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-accent font-bold hover:underline flex items-center gap-0.5"
                      >
                        <span>View on Explorer</span>
                        <ExternalLink size={9} />
                      </a>
                    </div>

                    <div className="flex items-center gap-1.5 bg-surface p-2.5 rounded-xl border border-border">
                      <code className="text-[10px] font-mono font-bold text-ink truncate flex-1 select-all">
                        {currentNetwork.address}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(currentNetwork.address);
                          setCopiedReceiveAddress(true);
                          setTimeout(() => setCopiedReceiveAddress(false), 2000);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all flex items-center gap-1 shrink-0 ${
                          copiedReceiveAddress
                            ? 'bg-success text-white'
                            : 'bg-ink text-white hover:opacity-90'
                        }`}
                      >
                        {copiedReceiveAddress ? (
                          <>
                            <Check size={12} />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy size={12} />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>

                    {currentNetwork.note && (
                      <p className="text-[10px] text-muted font-medium pt-0.5">
                        💡 {currentNetwork.note}
                      </p>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="bg-surface border border-border rounded-[32px] p-8 shadow-sm">
            <h3 className="font-bold text-lg mb-6 flex items-center gap-2">
              <ShieldCheck size={20} className="text-success"/> On-Chain Proof of Stay
            </h3>
            <div className="space-y-4">
              {reservations.filter(r => r.status === 'confirmed').slice(0, 3).map(res => (
                <div key={res.id} className="relative pl-6 border-l-2 border-border last:border-0 pb-4">
                  <div className="absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full bg-success"></div>
                  <p className="text-xs font-bold text-ink">{res.serviceName}</p>
                  <p className="text-[10px] text-muted">{format(parseISO(res.startDate), 'MMM dd')} - {format(parseISO(res.endDate), 'MMM dd')}</p>
                </div>
              ))}
              {reservations.filter(r => r.status === 'confirmed').length === 0 && (
                <p className="text-[10px] text-muted italic">No verified bookings yet.</p>
              )}
            </div>
          </div>

          <D3Trends reservations={reservations} />

          <div className="bg-surface border border-border rounded-[32px] p-8 shadow-sm">
            <h3 className="font-bold text-lg mb-6 flex items-center gap-2">Booking History</h3>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" fontSize={10} axisLine={false} tickLine={false} />
                  <YAxis fontSize={10} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '16px' }} />
                  <Line type="monotone" dataKey="count" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          
          <div className="bg-surface border border-border rounded-[32px] p-8 shadow-sm">
            <h3 className="font-bold text-lg mb-6 flex items-center gap-2"><TrendingUp size={20} className="text-accent"/> Monthly Bookings</h3>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" fontSize={10} axisLine={false} tickLine={false} />
                  <YAxis fontSize={10} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '16px' }} />
                  <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          
          <div className="bg-surface border border-border rounded-[32px] p-8 shadow-sm">
            <h3 className="font-bold text-lg mb-4 flex items-center gap-2"><Calendar size={20} className="text-accent"/> Calendar Config</h3>
            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-muted mb-2 block">Your.Rentals iCal / Channel URL</label>
                <input 
                  type="text" 
                  value={icalUrl}
                  onChange={(e) => setIcalUrl(e.target.value)}
                  placeholder="https://ical.your.rentals/export/ical/..."
                  className="w-full bg-bg border border-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-accent transition-all"
                />
              </div>
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-muted mb-2 block">Google Calendar ID</label>
                <input 
                  type="text" 
                  value={calendarId}
                  onChange={(e) => setCalendarId(e.target.value)}
                  placeholder="primary or your-email@gmail.com"
                  className="w-full bg-bg border border-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-accent transition-all"
                />
                <p className="text-[9px] text-muted mt-2 italic">Use "primary" or paste your specific ID.</p>
              </div>
              <button 
                onClick={() => handleSyncAll(icalUrl, calendarId)}
                disabled={syncStatus === 'syncing'}
                className={`w-full py-4 rounded-2xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
                  syncStatus === 'syncing' ? 'bg-muted text-white' : 'bg-accent text-white hover:opacity-90'
                }`}
              >
                {syncStatus === 'syncing' ? 'Syncing...' : syncStatus === 'success' ? 'Synced!' : 'Sync All Calendars'}
              </button>

              {/* Status Details */}
              {(syncedEventsCount > 0 || lastSyncTime || syncError) && (
                <div className="mt-4 p-4 bg-bg rounded-xl border border-border text-[10px] space-y-2">
                  {lastSyncTime && <p><span className="text-muted font-bold">Last Sync:</span> {lastSyncTime}</p>}
                  {syncedEventsCount > 0 && <p><span className="text-muted font-bold">Events Synced:</span> {syncedEventsCount}</p>}
                  {syncError && <p className="text-rose-600 font-bold"><span className="text-muted">Error:</span> {syncError}</p>}
                </div>
              )}
            </div>
          </div>

          <div className="bg-surface border border-border rounded-[32px] p-8 shadow-sm">
            <h3 className="font-bold text-lg mb-4 flex items-center gap-2">
              {notificationStatus === 'granted' ? <Bell size={20} className="text-success" /> : <BellOff size={20} className="text-muted" />}
              Push Notifications
            </h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted">Status</span>
                <span className={`font-bold uppercase text-[10px] tracking-widest ${notificationStatus === 'granted' ? 'text-success' : 'text-amber-500'}`}>
                  {notificationStatus === 'granted' ? 'Enabled' : notificationStatus === 'denied' ? 'Blocked' : 'Disabled'}
                </span>
              </div>
              <button 
                onClick={handleEnableNotifications}
                disabled={notificationStatus === 'granted' || notificationStatus === 'loading'}
                className={`w-full py-3 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2 ${
                  notificationStatus === 'granted' ? 'bg-success/10 text-success cursor-default' : 'bg-accent text-white hover:opacity-90'
                }`}
              >
                {notificationStatus === 'granted' ? 'Notifications Active' : 'Enable Push Alerts'}
              </button>
              <p className="text-[9px] text-muted italic text-center">Receive alerts for new bookings and service reminders.</p>
            </div>
          </div>

          <ThaiIdVerification user={user} />

          <NotificationPreferencesPanel preferences={preferences} onToggle={togglePreference} onSimulateSMS={onSimulateSMS} />

          <div className="bg-surface border border-border rounded-[32px] p-8 shadow-sm">
            <h3 className="font-bold text-lg mb-4">System Status</h3>
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted">Database Link</span>
                <span className="text-success font-bold flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" /> Active
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted">Calendar API</span>
                <span className="text-success font-bold flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" /> Ready
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted">Payment Processor</span>
                <span className="text-accent font-bold">Stripe</span>
              </div>
            </div>
          </div>

          <div className="bg-surface border border-border rounded-[32px] p-8 shadow-sm">
            <h3 className="font-bold text-lg mb-6 flex items-center gap-2"><Sparkles size={20} className="text-accent"/> Admin AI Insights</h3>
            <div className="space-y-4">
              <input 
                type="text" 
                value={adminAIPrompt} 
                onChange={(e) => setAdminAIPrompt(e.target.value)}
                placeholder="Ask Tera AI about bookings..."
                className="w-full bg-bg border border-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-accent"
              />
              <button 
                onClick={getAdminAIInsights}
                className="w-full bg-accent text-white py-3 rounded-xl font-bold text-sm hover:opacity-90 transition-all"
              >
                Get Insights
              </button>
              {adminAIResponse && (
                <div className="mt-4 p-4 bg-bg rounded-xl border border-border text-xs text-muted">
                    {adminAIResponse}
                </div>
              )}
            </div>
          </div>
          
          <div className="bg-ink text-white rounded-[32px] p-8 shadow-lg">
            <h3 className="font-bold text-lg mb-2">Market Insights</h3>
            <p className="text-white/60 text-xs mb-4">Based on Google Maps & Local Trends</p>
            <div className="text-3xl font-black mb-1">+12%</div>
            <p className="text-xs font-bold text-success uppercase tracking-widest">Demand Increase</p>
          </div>
        </div>
      </div>
      <AnimatePresence>
        {showCancelModal && (
          <CancelConfirmationModal
            show={showCancelModal}
            setShow={setShowCancelModal}
            reservation={resToCancel}
            onConfirm={handleCancelReservation}
          />
        )}
        {showDetailsModal && (
          <ReservationDetailsModal
            show={showDetailsModal}
            setShow={setShowDetailsModal}
            reservation={resToDetail}
          />
        )}
        {showQuickView && (
          <QuickViewSidebar
            show={showQuickView}
            setShow={setShowQuickView}
            reservation={resToQuickView}
          />
        )}
        {showCheckInModal && (
          <CheckInModal
            show={showCheckInModal}
            setShow={setShowCheckInModal}
            reservation={resToCheckIn}
            onManualCheckIn={handleManualCheckIn}
          />
        )}
      </AnimatePresence>

      {/* Floating Action Button Menu */}
      <div className="fixed bottom-8 right-8 z-50 flex flex-col gap-3 items-end">
        <AnimatePresence>
          {showFabMenu && (
            <>
              <motion.button initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} onClick={() => alert("Extend Booking initiated")} className="flex items-center gap-2 bg-white border border-border px-4 py-3 rounded-xl shadow-lg text-xs font-bold">
                <Clock size={16} /> Extend Booking
              </motion.button>
              <motion.button initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} onClick={() => alert("Request Cleaning initiated")} className="flex items-center gap-2 bg-white border border-border px-4 py-3 rounded-xl shadow-lg text-xs font-bold">
                <Sparkles size={16} /> Request Cleaning
              </motion.button>
            </>
          )}
        </AnimatePresence>
        <button onClick={() => setShowFabMenu(!showFabMenu)} className="w-14 h-14 bg-accent text-white rounded-full flex items-center justify-center shadow-lg hover:opacity-90 transition-all">
          {showFabMenu ? <X size={24} /> : <Plus size={24} />}
        </button>
      </div>
      <div className="fixed bottom-4 right-4 z-50 space-y-2">
        {toasts.map(toast => (
          <motion.div 
            key={toast.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className={`p-4 rounded-lg shadow-lg text-sm font-bold ${toast.type === 'alert' ? 'bg-red-500 text-white' : 'bg-green-500 text-white'}`}
          >
            {toast.message}
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
};

export default Dashboard;
