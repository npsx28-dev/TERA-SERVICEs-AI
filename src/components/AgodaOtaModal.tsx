import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Key, 
  RefreshCw, 
  ShieldCheck, 
  AlertCircle, 
  CheckCircle2, 
  ExternalLink, 
  Send, 
  DollarSign, 
  Calendar, 
  Cpu, 
  Clock, 
  Layers, 
  Sparkles,
  Info,
  Sliders,
  Check
} from 'lucide-react';
import axios from 'axios';

interface AgodaOtaModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AgodaOtaModal: React.FC<AgodaOtaModalProps> = ({ isOpen, onClose }) => {
  const [clientId, setClientId] = useState(() => localStorage.getItem('tera_agoda_client_id') || '');
  const [clientSecret, setClientSecret] = useState(() => localStorage.getItem('tera_agoda_client_secret') || '');
  const [hotelId, setHotelId] = useState(() => localStorage.getItem('tera_agoda_hotel_id') || '8135188');
  
  const [isLoading, setIsLoading] = useState(false);
  const [statusData, setStatusData] = useState<any>(null);
  const [logs, setLogs] = useState<Array<{ time: string; type: 'info' | 'success' | 'warn' | 'error'; message: string; raw?: any }>>([]);
  const [activeSubTab, setActiveSubTab] = useState<'status' | 'sync' | 'docs'>('status');

  const [rateAmount, setRateAmount] = useState(450);
  const [currency, setCurrency] = useState('USD');
  const [minStayNights, setMinStayNights] = useState(2);
  const [savedSettings, setSavedSettings] = useState(false);

  const addLog = (type: 'info' | 'success' | 'warn' | 'error', message: string, raw?: any) => {
    setLogs(prev => [
      { time: new Date().toLocaleTimeString(), type, message, raw },
      ...prev.slice(0, 19)
    ]);
  };

  const fetchStatus = async () => {
    try {
      const res = await axios.get('/api/ota/agoda/status');
      setStatusData(res.data);
    } catch (err: any) {
      console.warn("Failed to fetch Agoda status", err);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchStatus();
    }
  }, [isOpen]);

  const handleSaveCredentials = () => {
    localStorage.setItem('tera_agoda_client_id', clientId.trim());
    localStorage.setItem('tera_agoda_client_secret', clientSecret.trim());
    localStorage.setItem('tera_agoda_hotel_id', hotelId.trim());
    setSavedSettings(true);
    setTimeout(() => setSavedSettings(false), 2000);
    addLog('info', 'Agoda/Genting credentials saved locally in browser vault.');
  };

  const handleTestHandshake = async () => {
    setIsLoading(true);
    addLog('info', `Initiating OAuth 2.0 exchange with supply.agoda.com...`);
    try {
      const res = await axios.post('/api/ota/agoda/test-connection', {
        clientId: clientId.trim() || undefined,
        clientSecret: clientSecret.trim() || undefined,
        hotelId: hotelId.trim() || undefined
      });

      if (res.data.success) {
        addLog('success', `Handshake PASSED! Token generated. (Response Code: ${res.data.responseCode})`, res.data);
      } else {
        addLog('warn', `Handshake returned warning: ${res.data.message}`);
      }
      fetchStatus();
    } catch (err: any) {
      const msg = err.response?.data?.error || err.message;
      addLog('error', `Handshake FAILED: ${msg}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePushAvailability = async () => {
    setIsLoading(true);
    addLog('info', `Dispatching OTA_HotelAvailNotifRQ (JSON) for Hotel ID: ${hotelId}...`);
    try {
      const res = await axios.post('/api/ota/agoda/sync-avail', {
        hotelId: hotelId.trim() || undefined,
        clientId: clientId.trim() || undefined,
        clientSecret: clientSecret.trim() || undefined,
        inventories: [
          {
            startDate: new Date().toISOString().split('T')[0],
            endDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
            availableUnits: 1,
            minStay: minStayNights,
            closedToArrival: false,
            status: 'open'
          }
        ]
      });

      addLog('success', `Availability synced! Synced ranges for next 30 days. Mode: ${res.data.mode}`, res.data);
      fetchStatus();
    } catch (err: any) {
      const msg = err.response?.data?.error || err.message;
      addLog('error', `Availability Sync Error: ${msg}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePushRates = async () => {
    setIsLoading(true);
    addLog('info', `Dispatching OTA_HotelRateAmountNotifRQ (JSON) rates ($${rateAmount} ${currency})...`);
    try {
      const res = await axios.post('/api/ota/agoda/sync-rates', {
        hotelId: hotelId.trim() || undefined,
        clientId: clientId.trim() || undefined,
        clientSecret: clientSecret.trim() || undefined,
        ratePlanCode: 'TERA_BEST_AVAILABLE_RATE',
        rates: [
          {
            startDate: new Date().toISOString().split('T')[0],
            endDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
            amount: rateAmount,
            currency: currency,
            singleRate: rateAmount * 0.9,
            extraPersonRate: 50
          }
        ]
      });

      addLog('success', `Nightly rates pushed! Base: $${rateAmount} ${currency}. Mode: ${res.data.mode}`, res.data);
      fetchStatus();
    } catch (err: any) {
      const msg = err.response?.data?.error || err.message;
      addLog('error', `Rate Sync Error: ${msg}`);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="w-full max-w-4xl bg-surface border border-border rounded-[32px] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        >
          {/* Header */}
          <div className="p-6 md:p-8 bg-gradient-to-r from-accent/15 via-purple-500/10 to-transparent border-b border-border flex justify-between items-start">
            <div className="flex items-center space-x-3.5">
              <div className="w-12 h-12 rounded-2xl bg-accent/20 border border-accent/30 flex items-center justify-center text-accent">
                <Cpu size={24} />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <span className="bg-accent/20 text-accent text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full">
                    Agoda & Genting OTA Hub
                  </span>
                  <span className="bg-emerald-500/20 text-emerald-500 text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <ShieldCheck size={12} /> OAuth 2.0 (2026 Ready)
                  </span>
                </div>
                <h2 className="text-xl md:text-2xl font-black text-ink mt-1">
                  Genting JSON & Agoda Supply OTA Connector
                </h2>
                <p className="text-xs text-muted">
                  Native JSON token exchange, real-time rates sync, and automatic inventory block management.
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2.5 rounded-2xl bg-surface border border-border text-muted hover:text-ink hover:bg-bg transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          {/* Sub Navigation */}
          <div className="flex border-b border-border px-6 md:px-8 bg-bg/50 text-xs font-bold gap-2 pt-2">
            <button
              onClick={() => setActiveSubTab('status')}
              className={`pb-3 px-4 flex items-center gap-2 border-b-2 transition-all ${
                activeSubTab === 'status' 
                  ? 'border-accent text-accent' 
                  : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              <Sliders size={15} /> Credentials & Connectivity
            </button>
            <button
              onClick={() => setActiveSubTab('sync')}
              className={`pb-3 px-4 flex items-center gap-2 border-b-2 transition-all ${
                activeSubTab === 'sync' 
                  ? 'border-accent text-accent' 
                  : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              <RefreshCw size={15} /> Rate & Availability Push
            </button>
            <button
              onClick={() => setActiveSubTab('docs')}
              className={`pb-3 px-4 flex items-center gap-2 border-b-2 transition-all ${
                activeSubTab === 'docs' 
                  ? 'border-accent text-accent' 
                  : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              <Info size={15} /> YCS & Whitelist Guide
            </button>
          </div>

          {/* Content Area */}
          <div className="p-6 md:p-8 overflow-y-auto flex-1 space-y-6">
            {activeSubTab === 'status' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                {/* Left: Credentials form */}
                <div className="md:col-span-7 space-y-4">
                  <div className="bg-bg border border-border p-6 rounded-2xl space-y-4">
                    <div className="flex justify-between items-center">
                      <h4 className="text-sm font-black text-ink flex items-center gap-2">
                        <Key size={16} className="text-accent" /> Agoda YCS API Credentials
                      </h4>
                      <a 
                        href="https://ycs.agoda.com/mldc/en-us/app/iam/selfservice" 
                        target="_blank" 
                        rel="noreferrer"
                        className="text-[11px] text-accent font-bold hover:underline flex items-center gap-1"
                      >
                        YCS Portal <ExternalLink size={12} />
                      </a>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-bold text-muted uppercase tracking-wider mb-1">
                          Client ID (from YCS API Access)
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX"
                          value={clientId}
                          onChange={(e) => setClientId(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-border text-xs text-ink focus:outline-none focus:border-accent font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-muted uppercase tracking-wider mb-1">
                          Client Secret (sent via Nextcloud email)
                        </label>
                        <input
                          type="password"
                          placeholder="••••••••••••••••••••••••••••••••"
                          value={clientSecret}
                          onChange={(e) => setClientSecret(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-border text-xs text-ink focus:outline-none focus:border-accent font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-muted uppercase tracking-wider mb-1">
                          Agoda Hotel ID / Genting Property Code
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. 8135188"
                          value={hotelId}
                          onChange={(e) => setHotelId(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-border text-xs text-ink focus:outline-none focus:border-accent font-mono"
                        />
                      </div>
                    </div>

                    <div className="flex gap-2 pt-2">
                      <button
                        onClick={handleSaveCredentials}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-surface border border-border text-ink hover:bg-border/40 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                      >
                        {savedSettings ? <Check size={14} className="text-emerald-500" /> : <ShieldCheck size={14} />}
                        {savedSettings ? 'Saved!' : 'Save Credentials'}
                      </button>

                      <button
                        onClick={handleTestHandshake}
                        disabled={isLoading}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-accent text-white font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-accent/90 transition-colors shadow-sm disabled:opacity-50"
                      >
                        {isLoading ? <RefreshCw size={14} className="animate-spin" /> : <Sparkles size={14} />}
                        Test OAuth Handshake
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right: Connectivity Status & Limits */}
                <div className="md:col-span-5 space-y-4">
                  <div className="bg-bg border border-border p-6 rounded-2xl space-y-4">
                    <h4 className="text-sm font-black text-ink flex items-center gap-2">
                      <Clock size={16} className="text-accent" /> Token & Gateway Status
                    </h4>

                    <div className="space-y-2.5">
                      <div className="flex justify-between items-center p-3 rounded-xl bg-surface border border-border/70 text-xs">
                        <span className="text-muted font-medium">Gateway Protocol</span>
                        <span className="font-bold text-ink">OAuth 2.0 Bearer JWT</span>
                      </div>

                      <div className="flex justify-between items-center p-3 rounded-xl bg-surface border border-border/70 text-xs">
                        <span className="text-muted font-medium">Token State</span>
                        {statusData?.hasActiveToken ? (
                          <span className="font-bold text-emerald-500 flex items-center gap-1">
                            <CheckCircle2 size={13} /> Active ({Math.floor(statusData.tokenExpiresInSeconds / 60)}m left)
                          </span>
                        ) : (
                          <span className="font-bold text-amber-500 flex items-center gap-1">
                            <AlertCircle size={13} /> Sandbox Ready
                          </span>
                        )}
                      </div>

                      <div className="flex justify-between items-center p-3 rounded-xl bg-surface border border-border/70 text-xs">
                        <span className="text-muted font-medium">Hourly Rate Limit</span>
                        <span className="font-mono font-bold text-ink">
                          {statusData?.rateLimits?.hourlyUsage || '0 / 100 attempts'}
                        </span>
                      </div>

                      <div className="flex justify-between items-center p-3 rounded-xl bg-surface border border-border/70 text-xs">
                        <span className="text-muted font-medium">Daily Rate Limit</span>
                        <span className="font-mono font-bold text-ink">
                          {statusData?.rateLimits?.dailyUsage || '0 / 2100 attempts'}
                        </span>
                      </div>
                    </div>

                    <div className="p-3 bg-accent/10 border border-accent/20 rounded-xl text-[11px] text-accent space-y-1">
                      <p className="font-bold flex items-center gap-1">
                        <ShieldCheck size={13} /> Automatic 1-Hour Proactive Refresh
                      </p>
                      <p className="text-[10px] text-muted">
                        TERA automatically caches tokens and refreshes them 5 minutes before expiration to prevent HTTP 403 blocks.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeSubTab === 'sync' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Availability Sync Box */}
                <div className="bg-bg border border-border p-6 rounded-2xl space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-black text-ink flex items-center gap-2">
                      <Calendar size={16} className="text-accent" /> Availability & Minimum Stay
                    </h4>
                    <span className="text-[10px] font-mono text-muted bg-surface px-2 py-0.5 rounded border border-border">
                      OTA_HotelAvailNotifRQ
                    </span>
                  </div>

                  <p className="text-xs text-muted">
                    Sync next 30 days of inventory status, room open/closed states, and minimum stay rules directly into Agoda/Genting.
                  </p>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-[11px] font-bold text-muted uppercase tracking-wider mb-1">
                        Minimum Stay (Nights)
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
                      Push Availability to Agoda/Genting
                    </button>
                  </div>
                </div>

                {/* Rates Sync Box */}
                <div className="bg-bg border border-border p-6 rounded-2xl space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-black text-ink flex items-center gap-2">
                      <DollarSign size={16} className="text-emerald-500" /> Rates & Dynamic Pricing
                    </h4>
                    <span className="text-[10px] font-mono text-muted bg-surface px-2 py-0.5 rounded border border-border">
                      OTA_HotelRateAmountNotifRQ
                    </span>
                  </div>

                  <p className="text-xs text-muted">
                    Synchronize daily nightly rates, currencies, and extra person surcharges to Agoda YCS Rate Plans.
                  </p>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-muted uppercase tracking-wider mb-1">
                        Nightly Price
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
                        Currency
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
                    Push Rates to Agoda/Genting
                  </button>
                </div>
              </div>
            )}

            {activeSubTab === 'docs' && (
              <div className="bg-bg border border-border p-6 rounded-2xl space-y-4 text-xs">
                <h4 className="text-sm font-black text-ink">Agoda Supply 2026 OAuth & IP Whitelisting Checklist</h4>
                <ol className="list-decimal pl-5 space-y-2 text-muted leading-relaxed">
                  <li>
                    <strong className="text-ink">Generate Client Credentials:</strong> Log into{' '}
                    <a href="https://ycs.agoda.com/mldc/en-us/app/iam/selfservice" target="_blank" rel="noreferrer" className="text-accent underline font-bold">
                      Agoda YCS API Access
                    </a>
                    , click "API Access" on the top right, and click <span className="text-ink font-bold">+ Generate</span> to obtain your Client Secret via 2 verification emails.
                  </li>
                  <li>
                    <strong className="text-ink">IP Whitelisting (Critical):</strong> Agoda blocks requests from unlisted IPs with <code className="bg-surface px-1 py-0.5 rounded text-amber-500 font-mono">Response Code 60</code>. Add your server host IP into the YCS Whitelist table.
                  </li>
                  <li>
                    <strong className="text-ink">Token Exchange Endpoint:</strong> TERA calls <code className="bg-surface px-1 py-0.5 rounded font-mono text-ink">https://supply.agoda.com/token-based-authentication/exchange</code> with JSON payload.
                  </li>
                  <li>
                    <strong className="text-ink">Rate Limits:</strong> 100 requests / hour and 2,100 requests / 24 hours per Client ID. TERA uses intelligent caching to prevent unnecessary calls.
                  </li>
                </ol>
              </div>
            )}

            {/* Diagnostic Logs Terminal */}
            <div className="bg-black/90 text-white p-4 rounded-2xl border border-border/40 font-mono text-[11px] space-y-2">
              <div className="flex justify-between items-center border-b border-zinc-800 pb-2 text-zinc-400">
                <span className="flex items-center gap-1.5">
                  <Layers size={13} className="text-accent" /> OTA Activity & Handshake Logs
                </span>
                <button
                  onClick={() => setLogs([])}
                  className="text-[10px] text-zinc-500 hover:text-zinc-300"
                >
                  Clear Logs
                </button>
              </div>

              <div className="max-h-36 overflow-y-auto space-y-1.5 pr-2">
                {logs.length === 0 ? (
                  <p className="text-zinc-600 italic">No events yet. Click "Test OAuth Handshake" or "Push Availability" to test.</p>
                ) : (
                  logs.map((log, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <span className="text-zinc-500 text-[10px]">[{log.time}]</span>
                      <span
                        className={
                          log.type === 'success'
                            ? 'text-emerald-400'
                            : log.type === 'error'
                            ? 'text-rose-400 font-bold'
                            : log.type === 'warn'
                            ? 'text-amber-400'
                            : 'text-zinc-300'
                        }
                      >
                        {log.message}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 px-6 md:px-8 bg-bg border-t border-border flex justify-between items-center text-xs">
            <span className="text-muted">TERA AI Concierge & OTA Channel Manager v2.4</span>
            <button
              onClick={onClose}
              className="py-2 px-5 rounded-xl bg-surface border border-border text-ink font-bold hover:bg-border/30 transition-colors"
            >
              Done
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
export default AgodaOtaModal;
