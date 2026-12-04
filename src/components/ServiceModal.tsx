import React from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Droplets,
  ExternalLink,
  Loader2,
  MapPin,
  Wind,
} from 'lucide-react';
import axios from 'axios';
import { QRCodeSVG } from 'qrcode.react';
import generatePayload from 'promptpay-qr';
import { useTranslation } from 'react-i18next';
import { CRYPTO_RECEIVE_ACCOUNTS, getCryptoQrPayload } from '../constants/cryptoWallets';
import { WISE_CONFIG, getWisePaymentUrl } from '../constants/wiseConfig';
import { WeatherAdvisory } from '../types';

const SERVICE_DESTINATIONS = ['Phuket', 'Bangkok', 'Koh Samui', 'Chiang Mai'] as const;

interface ServiceModalProps {
  selectedService: any;
  setSelectedService: (service: any) => void;
  getPriceForService: (id: string, basePrice: string) => string;
  handleInteraVoice: () => void;
  isListening: boolean;
  aiResponse: string;
  handleCheckout: (
    id: string,
    method: 'card' | 'paypal' | 'crypto' | 'promptpay' | 'wise',
    cryptoCurrency?: 'BTC' | 'ETH' | 'USDT',
    extraMeta?: Record<string, any>
  ) => void;
  handleSetAlert: (serviceId: string, targetPrice: number, crypto: string) => void;
}

const ServiceModal: React.FC<ServiceModalProps> = ({
  selectedService,
  setSelectedService,
  getPriceForService,
  handleInteraVoice,
  isListening,
  aiResponse,
  handleCheckout,
  handleSetAlert,
}) => {
  const { i18n } = useTranslation();
  const isThai = i18n.language?.startsWith('th');

  const [paymentMethod, setPaymentMethod] = React.useState<'card' | 'paypal' | 'crypto' | 'promptpay' | 'wise'>('card');
  const [selectedCrypto, setSelectedCrypto] = React.useState<'BTC' | 'ETH' | 'USDT'>('USDT');
  const [selectedNetworkId, setSelectedNetworkId] = React.useState<string>('TRC20');
  const [selectedPackage, setSelectedPackage] = React.useState<string>('basic');
  const [cryptoPrice, setCryptoPrice] = React.useState<number | null>(null);
  const [exchangeRates, setExchangeRates] = React.useState<Record<string, number> | null>(null);
  const [alertTargetPrice, setAlertTargetPrice] = React.useState<number>(0);
  const [copiedAddress, setCopiedAddress] = React.useState(false);

  const [weatherCity, setWeatherCity] = React.useState<(typeof SERVICE_DESTINATIONS)[number]>('Phuket');
  const [weatherAdvisory, setWeatherAdvisory] = React.useState<WeatherAdvisory | null>(null);
  const [weatherLoading, setWeatherLoading] = React.useState(false);
  const [weatherAcknowledged, setWeatherAcknowledged] = React.useState(false);

  // Food Delivery & Driver Dispatch metadata (used when selectedService.id === 'food-01')
  const [deliveryChannel, setDeliveryChannel] = React.useState<
    'tera_rider' | 'grab_delivery' | 'lineman_delivery' | 'foodpanda_delivery'
  >('tera_rider');
  const [restaurantName, setRestaurantName] = React.useState('');
  const [orderItems, setOrderItems] = React.useState('');
  const [dropoffLocation, setDropoffLocation] = React.useState('');
  const [vehicleType, setVehicleType] = React.useState<'motorbike' | 'car'>('motorbike');

  React.useEffect(() => {
    if (!selectedService) return;
    setSelectedPackage('basic');
    setWeatherAcknowledged(false);
    setRestaurantName('');
    setOrderItems('');
    setDropoffLocation('');
    setDeliveryChannel('tera_rider');
    setVehicleType('motorbike');
  }, [selectedService]);

  React.useEffect(() => {
    if (!selectedService) return;

    axios
      .get('/api/prices/exchange-rates')
      .then((res) => {
        setExchangeRates(res.data);
      })
      .catch((err) => console.error('Failed to fetch rates', err));

    if (paymentMethod === 'crypto') {
      axios
        .get(`/api/prices/crypto/${selectedCrypto}`)
        .then((res) => {
          setCryptoPrice(res.data.price);
        })
        .catch((err) => {
          console.error('Failed to fetch price', err);
          setCryptoPrice(null);
        });
    } else {
      setCryptoPrice(null);
    }
  }, [selectedService, paymentMethod, selectedCrypto]);

  // Sync default network when coin changes
  React.useEffect(() => {
    const asset = CRYPTO_RECEIVE_ACCOUNTS[selectedCrypto];
    if (asset) {
      setSelectedNetworkId(asset.defaultNetwork);
    }
  }, [selectedCrypto]);

  // Fetch pre-reservation weather advisory for the destination & service type
  React.useEffect(() => {
    if (!selectedService) return;
    let active = true;
    setWeatherLoading(true);
    setWeatherAcknowledged(false);

    axios
      .get<WeatherAdvisory>('/api/weather/advisory', {
        params: {
          city: weatherCity,
          serviceName: selectedService.name,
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
  }, [selectedService, weatherCity]);

  if (!selectedService) return null;

  const packageKeys = Object.keys(selectedService.packages || {});
  const activePackageKey = selectedService.packages?.[selectedPackage] ? selectedPackage : packageKeys[0] || 'basic';
  const currentPackage = selectedService.packages[activePackageKey];
  const priceValue = parseFloat(String(currentPackage.price).replace('$', ''));

  const currentAsset = CRYPTO_RECEIVE_ACCOUNTS[selectedCrypto] || CRYPTO_RECEIVE_ACCOUNTS.USDT;
  const currentNetwork = currentAsset.networks.find((n) => n.id === selectedNetworkId) || currentAsset.networks[0];
  const calculatedCryptoAmount =
    cryptoPrice && cryptoPrice > 0
      ? priceValue / cryptoPrice
      : selectedCrypto === 'USDT'
        ? priceValue
        : null;

  const qrCryptoPayload = getCryptoQrPayload(
    selectedCrypto,
    currentNetwork.address,
    calculatedCryptoAmount ? parseFloat(calculatedCryptoAmount.toFixed(selectedCrypto === 'USDT' ? 2 : 6)) : undefined
  );

  const handleCopyAddress = (addr: string) => {
    navigator.clipboard.writeText(addr);
    setCopiedAddress(true);
    setTimeout(() => setCopiedAddress(false), 2000);
  };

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
        onClick={() => setSelectedService(null)}
        className="absolute inset-0 glass-backdrop"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{
          opacity: 1,
          scale: 1,
          y: 0,
          boxShadow:
            isListening || aiResponse
              ? ['0 0 0px rgba(236, 72, 153, 0)', '0 0 20px rgba(236, 72, 153, 0.5)', '0 0 0px rgba(236, 72, 153, 0)']
              : 'none',
        }}
        transition={{
          boxShadow: { repeat: Infinity, duration: 1.5, ease: 'easeInOut' },
        }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="relative w-full max-w-lg glass-modal rounded-[48px] overflow-hidden border flex flex-col max-h-[90vh]"
      >
        <div className="bg-pastel-pink p-8 sm:p-10 flex flex-col items-center text-center gap-4 shrink-0">
          <div className="text-7xl drop-shadow-2xl animate-float">
            {selectedService.icon}
          </div>
          <div className="space-y-2">
            <h2 className="text-3xl font-black text-white uppercase tracking-tighter drop-shadow-sm">
              {selectedService.name}
            </h2>
            <div className="inline-block bg-deep-pastel-pink text-white px-4 py-1 rounded-full font-black text-lg shadow-lg">
              {getPriceForService ? getPriceForService(selectedService.id, currentPackage.price) : currentPackage.price}
            </div>
          </div>
        </div>

        <div className="p-8 sm:p-10 space-y-8 overflow-y-auto">
          <div className="space-y-4">
            <h4 className="text-[10px] font-black uppercase tracking-widest text-muted">Packages</h4>
            <div className="flex gap-2">
              {packageKeys.map((pkg) => (
                <button
                  key={pkg}
                  onClick={() => setSelectedPackage(pkg)}
                  className={`px-4 py-2 rounded-full text-xs font-bold uppercase ${activePackageKey === pkg ? 'bg-accent text-white' : 'bg-bg text-ink'}`}
                >
                  {pkg}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm text-ink/70">
              <p><strong>Duration:</strong> {currentPackage.duration}</p>
              <p><strong>Staff:</strong> {currentPackage.staff}</p>
              <p><strong>Add-ons:</strong> {currentPackage.addons}</p>
              <p><strong>Notes:</strong> {currentPackage.notes}</p>
            </div>
            {exchangeRates && (
              <div className="grid grid-cols-3 gap-2 mt-4 text-[10px] text-muted font-mono bg-bg p-3 rounded-xl border border-border">
                <div>THB: {(priceValue * exchangeRates.THB).toFixed(0)}</div>
                <div>EUR: {(priceValue * exchangeRates.EUR).toFixed(2)}</div>
                <div>JPY: {(priceValue * exchangeRates.JPY).toFixed(0)}</div>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <h4 className="text-[10px] font-black uppercase tracking-widest text-muted">Price Alert</h4>
            <div className="flex gap-2">
              <input
                type="number"
                placeholder="Target Price (USD)"
                value={alertTargetPrice || ''}
                onChange={(e) => setAlertTargetPrice(Number(e.target.value))}
                className="w-full p-3 rounded-2xl border border-border bg-bg text-sm"
              />
              <button
                onClick={() => handleSetAlert(selectedService.id, alertTargetPrice, selectedCrypto)}
                className="px-4 bg-accent text-white rounded-2xl text-xs font-bold uppercase shrink-0"
              >
                Set Alert
              </button>
            </div>
          </div>

          {selectedService.id === 'food-01' && (
            <div className="space-y-3 p-4 rounded-2xl border border-border bg-bg/70">
              <h4 className="text-[10px] font-black uppercase tracking-widest text-accent">
                {isThai ? 'รายละเอียดการสั่งอาหารและเครือข่ายจัดส่ง' : 'Food Order & Delivery Network Dispatch'}
              </h4>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'tera_rider' as const, label: 'TERA Rider Direct' },
                  { id: 'grab_delivery' as const, label: 'GrabFood / GrabExpress' },
                  { id: 'lineman_delivery' as const, label: 'LINE MAN Delivery' },
                  { id: 'foodpanda_delivery' as const, label: 'foodpanda Dispatch' },
                ].map((net) => (
                  <button
                    key={net.id}
                    type="button"
                    onClick={() => setDeliveryChannel(net.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border text-left transition-all ${
                      deliveryChannel === net.id
                        ? 'bg-accent text-white border-accent'
                        : 'bg-surface text-ink border-border hover:border-accent/40'
                    }`}
                  >
                    {net.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                placeholder={isThai ? 'ชื่อร้านอาหาร (เช่น ครัวภูเก็ต / ร้านใกล้ที่พัก)' : 'Restaurant or Merchant Name'}
                value={restaurantName}
                onChange={(e) => setRestaurantName(e.target.value)}
                className="w-full p-3 rounded-xl border border-border bg-surface text-xs text-ink"
              />
              <textarea
                placeholder={isThai ? 'รายการอาหารที่สั่ง (เช่น ข้าวผัดกุ้ง 2, ต้มยำ 1, น้ำมะพร้าว)' : 'Menu items & special notes'}
                value={orderItems}
                onChange={(e) => setOrderItems(e.target.value)}
                rows={2}
                className="w-full p-3 rounded-xl border border-border bg-surface text-xs text-ink"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder={isThai ? 'จุดส่ง (ชื่อวิลล่า / ห้องพัก)' : 'Drop-off Villa / Address'}
                  value={dropoffLocation}
                  onChange={(e) => setDropoffLocation(e.target.value)}
                  className="w-full p-3 rounded-xl border border-border bg-surface text-xs text-ink"
                />
                <select
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value as 'motorbike' | 'car')}
                  className="w-full p-3 rounded-xl border border-border bg-surface text-xs font-bold text-ink"
                >
                  <option value="motorbike">{isThai ? 'มอเตอร์ไซค์ไรเดอร์ (ส่งด่วน)' : 'Motorbike Rider (Express)'}</option>
                  <option value="car">{isThai ? 'รถยนต์ส่งอาหาร (ออเดอร์ใหญ่)' : 'Car Driver (Large Order)'}</option>
                </select>
              </div>
            </div>
          )}

          {/* Pre-Reservation Weather & Service Trip Advisory */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-[10px] font-black uppercase tracking-widest text-muted inline-flex items-center gap-1.5">
                <MapPin size={12} className="text-accent" />
                {isThai ? 'คำเตือนสภาพอากาศก่อนจองทริป/บริการ' : 'Pre-Booking Weather & Service Trip Check'}
              </h4>
              <div className="flex flex-wrap gap-1">
                {SERVICE_DESTINATIONS.map((city) => (
                  <button
                    key={city}
                    type="button"
                    onClick={() => setWeatherCity(city)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                      weatherCity === city
                        ? 'bg-accent text-white border-accent'
                        : 'bg-bg text-muted border-border hover:text-ink'
                    }`}
                  >
                    {city}
                  </button>
                ))}
              </div>
            </div>

            {weatherLoading ? (
              <div className="p-4 rounded-2xl border border-border bg-bg/70 flex items-center gap-2 text-xs text-muted">
                <Loader2 size={15} className="animate-spin text-accent" />
                <span>{isThai ? 'กำลังตรวจสอบสภาพอากาศก่อนจอง...' : 'Checking live weather before reservation...'}</span>
              </div>
            ) : weatherAdvisory ? (
              <div className={`p-4 rounded-2xl border space-y-2.5 ${advisoryCardClass}`}>
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 shrink-0">
                    {weatherAdvisory.severity === 'good' ? (
                      <CheckCircle2 size={17} />
                    ) : (
                      <AlertTriangle size={17} />
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-black">
                      {isThai ? weatherAdvisory.headlineTh : weatherAdvisory.headlineEn}
                    </div>
                    <p className="text-xs leading-relaxed opacity-90">
                      {isThai
                        ? (weatherAdvisory.serviceImpactTh || weatherAdvisory.adviceTh)
                        : (weatherAdvisory.serviceImpactEn || weatherAdvisory.adviceEn)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold opacity-90">
                  <span>{weatherAdvisory.city}: {weatherAdvisory.temperatureC}°C ({weatherAdvisory.conditionLabel})</span>
                  <span className="inline-flex items-center gap-1">
                    <Droplets size={12} /> {weatherAdvisory.rainChancePct}%
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Wind size={12} /> {weatherAdvisory.windKmh} km/h
                  </span>
                </div>

                {requiresWarningAck && (
                  <label className="flex items-start gap-2 pt-2 border-t border-rose-500/20 cursor-pointer text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={weatherAcknowledged}
                      onChange={(e) => setWeatherAcknowledged(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-rose-600 rounded shrink-0"
                    />
                    <span>
                      {isThai
                        ? 'ฉันรับทราบคำเตือนสภาพอากาศและผลกระทบต่อการเดินทาง/บริการก่อนยืนยันการจอง'
                        : 'I acknowledge the weather warning and service precautions before confirming this booking.'}
                    </span>
                  </label>
                )}
              </div>
            ) : null}
          </div>

          <div className="space-y-4">
            <h4 className="text-[10px] font-black uppercase tracking-widest text-muted">Payment Method</h4>
            <div className="grid grid-cols-3 gap-3">
              <button
                onClick={() => setPaymentMethod('paypal')}
                className={`p-3 rounded-2xl border-2 transition-all flex flex-col items-center gap-1 ${paymentMethod === 'paypal' ? 'border-blue-500 bg-blue-50/50' : 'border-border bg-bg'}`}
              >
                <div className="text-lg font-bold text-blue-700 italic">PayPal</div>
                <span className="text-[8px] font-bold text-muted uppercase">Fast</span>
              </button>
              <button
                onClick={() => setPaymentMethod('card')}
                className={`p-3 rounded-2xl border-2 transition-all flex flex-col items-center gap-1 ${paymentMethod === 'card' ? 'border-ink bg-ink/5' : 'border-border bg-bg'}`}
              >
                <div className="text-lg font-bold text-ink">Card</div>
                <span className="text-[8px] font-bold text-muted uppercase">Secure</span>
              </button>
              <button
                onClick={() => setPaymentMethod('crypto')}
                className={`p-3 rounded-2xl border-2 transition-all flex flex-col items-center gap-1 ${paymentMethod === 'crypto' ? 'border-orange-500 bg-orange-50/50' : 'border-border bg-bg'}`}
              >
                <div className="text-lg font-bold text-orange-600 italic">Crypto</div>
                <span className="text-[8px] font-bold text-muted uppercase">USDC/BTC/ETH</span>
              </button>
              <button
                onClick={() => setPaymentMethod('promptpay')}
                className={`p-3 rounded-2xl border-2 transition-all flex flex-col items-center gap-1 ${paymentMethod === 'promptpay' ? 'border-success bg-success/10' : 'border-border bg-bg'}`}
              >
                <div className="text-lg font-bold text-success italic">PromptPay</div>
                <span className="text-[8px] font-bold text-muted uppercase">Thailand QR</span>
              </button>
              <button
                onClick={() => setPaymentMethod('wise')}
                className={`p-3 rounded-2xl border-2 transition-all flex flex-col items-center gap-1 ${paymentMethod === 'wise' ? 'border-green-600 bg-green-50/50' : 'border-border bg-bg'}`}
              >
                <div className="text-lg font-bold text-green-700 italic">Wise</div>
                <span className="text-[8px] font-bold text-muted uppercase">International</span>
              </button>
            </div>
            {paymentMethod === 'crypto' && (
              <div className="space-y-3 bg-bg p-4 rounded-2xl border border-border">
                {/* Coin Selector */}
                <div>
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted block mb-1.5">
                    1. Select Cryptocurrency
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['USDT', 'BTC', 'ETH', 'SOL'] as const).map((curr) => {
                      const isSelected = selectedCrypto === curr;
                      return (
                        <button
                          key={curr}
                          type="button"
                          onClick={() => setSelectedCrypto(curr as any)}
                          className={`p-2 rounded-xl text-xs font-black transition-all flex flex-col items-center gap-0.5 border ${
                            isSelected
                              ? 'bg-ink text-white border-ink shadow-sm scale-[1.02]'
                              : 'bg-surface border-border text-ink hover:border-ink/40'
                          }`}
                        >
                          <span>{curr}</span>
                          <span className={`text-[9px] font-medium ${isSelected ? 'text-white/80' : 'text-muted'}`}>
                            {curr === 'USDT' ? 'Tether' : curr === 'BTC' ? 'Bitcoin' : curr === 'ETH' ? 'Ethereum' : 'Solana'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Network Selector */}
                {currentAsset.networks.length > 1 && (
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-widest text-muted block mb-1.5">
                      2. Choose Network
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {currentAsset.networks.map((net) => (
                        <button
                          key={net.id}
                          type="button"
                          onClick={() => setSelectedNetworkId(net.id)}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all border ${
                            selectedNetworkId === net.id
                              ? 'bg-accent text-white border-accent shadow-xs'
                              : 'bg-surface text-ink border-border hover:border-accent/40'
                          }`}
                        >
                          {net.shortName}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Crypto Amount & Rate Display */}
                <div className="bg-surface p-3 rounded-xl border border-border flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-muted uppercase">Amount to Send</span>
                    <div className="text-sm font-black text-ink">
                      {calculatedCryptoAmount !== null
                        ? `${calculatedCryptoAmount.toFixed(selectedCrypto === 'USDT' ? 2 : 6)} ${selectedCrypto}`
                        : `$${priceValue.toFixed(2)} USD in ${selectedCrypto}`}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold text-muted uppercase">Network</span>
                    <div className="text-xs font-bold text-accent">{currentNetwork.network}</div>
                  </div>
                </div>

                {/* QR Code and Deposit Address Container */}
                <div className="flex flex-col items-center p-4 bg-surface rounded-2xl border border-border space-y-3">
                  <div className="bg-white p-3 rounded-2xl shadow-sm border border-border/80 flex items-center justify-center">
                    <QRCodeSVG value={qrCryptoPayload} size={140} level="M" includeMargin={false} />
                  </div>

                  <div className="w-full space-y-1 text-left">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-widest text-muted">
                        Deposit / Receiving Account
                      </span>
                      <a
                        href={currentNetwork.explorerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] font-bold text-accent hover:underline flex items-center gap-0.5"
                      >
                        <span>Explorer</span>
                        <ExternalLink size={10} />
                      </a>
                    </div>

                    <div className="flex items-center gap-1.5 bg-bg p-2 rounded-xl border border-border">
                      <code className="text-[10px] font-mono font-bold text-ink truncate flex-1 select-all">
                        {currentNetwork.address}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopyAddress(currentNetwork.address)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition-all flex items-center gap-1 shrink-0 ${
                          copiedAddress ? 'bg-success text-white' : 'bg-ink text-white hover:opacity-90'
                        }`}
                      >
                        {copiedAddress ? (
                          <>
                            <Check size={11} />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy size={11} />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>

                    {currentNetwork.note && (
                      <p className="text-[9px] text-muted font-medium pt-0.5">
                        💡 {currentNetwork.note}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
            {paymentMethod === 'promptpay' && (
              <div className="flex flex-col items-center p-4 bg-bg rounded-2xl border border-border">
                <QRCodeSVG value={generatePayload('0812345678', { amount: priceValue })} size={128} />
                <p className="text-xs text-muted mt-2">Scan with any Thai mobile banking app</p>
              </div>
            )}
            {paymentMethod === 'wise' && (
              <div className="flex flex-col items-center p-4 bg-emerald-500/5 rounded-2xl border border-emerald-500/20 space-y-3">
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white font-black text-xs flex items-center justify-center italic shadow-xs">W</span>
                    <span className="font-bold text-xs text-ink">Wise International Pay</span>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 rounded-full">@{WISE_CONFIG.tag}</span>
                </div>

                <div className="bg-white p-3 rounded-2xl shadow-inner border border-border flex items-center justify-center">
                  <QRCodeSVG value={getWisePaymentUrl()} size={128} />
                </div>

                <a
                  href={getWisePaymentUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-sm"
                >
                  <span>Open Wise App / Pay Online</span>
                  <ExternalLink size={12} />
                </a>
                <p className="text-[10px] text-muted text-center leading-relaxed">
                  Fast transfer with real mid-market exchange rate. You will receive an arrival pass and booking reference upon checkout.
                </p>
              </div>
            )}
            <button
              onClick={() => {
                if (!canSubmitBooking) return;
                const extraMeta =
                  selectedService.id === 'food-01'
                    ? {
                        category: 'food_delivery',
                        deliveryChannel,
                        restaurantName: restaurantName.trim() || 'TERA Partner Kitchen',
                        orderItems: orderItems.trim() || 'ชุดอาหารแนะนำส่งถึงที่พัก',
                        dropoffLocation: dropoffLocation.trim() || `${weatherCity} Villa / Residence`,
                        vehicleType,
                      }
                    : undefined;
                handleCheckout(
                  selectedService.id,
                  paymentMethod,
                  paymentMethod === 'crypto' ? selectedCrypto : undefined,
                  extraMeta
                );
                setSelectedService(null);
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
          </div>

          <div className="flex flex-col gap-4">
            <button
              onClick={handleInteraVoice}
              className={`w-full py-5 rounded-3xl font-black ${isListening ? 'bg-red-500 animate-pulse text-white' : 'bg-surface border-2 border-border text-ink'}`}
            >
              {isListening ? '🎤 กำลังฟัง...' : '✨ คุยกับ Intera AI'}
            </button>

            {aiResponse && <div className="p-4 bg-accent/10 border border-accent/20 rounded-2xl text-sm font-medium text-accent">Intera: {aiResponse}</div>}

            <div className="flex gap-4">
              <button
                onClick={() => setSelectedService(null)}
                className="w-full py-5 rounded-3xl font-black text-sm uppercase tracking-widest border-2 border-border hover:bg-bg transition-all text-ink"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default ServiceModal;
