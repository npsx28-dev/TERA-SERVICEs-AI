import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, ArrowRight, QrCode, Ticket, Check, Copy, ExternalLink, ShieldCheck, Globe, Send } from 'lucide-react';
import { format } from 'date-fns';
import axios from 'axios';
import { QRCodeSVG } from 'qrcode.react';
import generatePayload from 'promptpay-qr';
import JSZip from 'jszip';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { CRYPTO_RECEIVE_ACCOUNTS, getCryptoQrPayload } from '../constants/cryptoWallets';
import { WISE_CONFIG, getWisePaymentUrl } from '../constants/wiseConfig';

interface ConfirmationModalProps {
  showConfirmation: boolean;
  setShowConfirmation: (show: boolean) => void;
  confirmedReservation: any;
  handleVoiceRecord: () => void;
  isListening: boolean;
  transcript: string;
}

const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  showConfirmation,
  setShowConfirmation,
  confirmedReservation,
  handleVoiceRecord,
  isListening,
  transcript
}) => {
  const [exchangeRates, setExchangeRates] = useState<Record<string, number> | null>(null);
  const [qrTab, setQrTab] = useState<'payment' | 'checkin'>('checkin');
  const [paymentSubTab, setPaymentSubTab] = useState<'promptpay' | 'crypto' | 'wise'>('promptpay');
  const [selectedCrypto, setSelectedCrypto] = useState<'USDT' | 'BTC' | 'ETH' | 'SOL'>('USDT');
  const [selectedNetworkId, setSelectedNetworkId] = useState<string>('LIGHTNING_SPEED');
  const [cryptoPrice, setCryptoPrice] = useState<number | null>(null);
  const [copiedCryptoAddress, setCopiedCryptoAddress] = useState(false);
  const [selectedWiseCurrency, setSelectedWiseCurrency] = useState<'USD' | 'EUR' | 'GBP'>('USD');
  const [copiedWiseField, setCopiedWiseField] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showPassAlert, setShowPassAlert] = useState(false);
  const [liveReservation, setLiveReservation] = useState<any>(confirmedReservation);

  // Real-time synchronization of reservation payment_status from Firestore
  useEffect(() => {
    setLiveReservation(confirmedReservation);
    if (confirmedReservation?.paymentMethod === 'crypto') {
      setPaymentSubTab('crypto');
      if (confirmedReservation.cryptoCurrency && ['BTC', 'ETH', 'USDT', 'SOL'].includes(confirmedReservation.cryptoCurrency)) {
        setSelectedCrypto(confirmedReservation.cryptoCurrency);
      }
    } else if (confirmedReservation?.paymentMethod === 'wise') {
      setPaymentSubTab('wise');
      setQrTab('payment');
    }
    if (!confirmedReservation?.id || !db) return;

    const unsubscribe = onSnapshot(doc(db, "reservations", confirmedReservation.id), (docSnap) => {
      if (docSnap.exists()) {
        setLiveReservation({ id: docSnap.id, ...docSnap.data() });
      }
    }, (err) => {
      console.error("Error listening to reservation updates:", err);
    });

    return () => unsubscribe();
  }, [confirmedReservation]);

  // Fetch crypto rate
  useEffect(() => {
    if (paymentSubTab === 'crypto') {
      axios.get(`/api/prices/crypto/${selectedCrypto}`)
        .then(res => setCryptoPrice(res.data.price))
        .catch(() => setCryptoPrice(null));
    }
  }, [paymentSubTab, selectedCrypto]);

  useEffect(() => {
    const asset = CRYPTO_RECEIVE_ACCOUNTS[selectedCrypto];
    if (asset) {
      setSelectedNetworkId(asset.defaultNetwork);
    }
  }, [selectedCrypto]);

  // Helper to compute SHA-1 hash for the PKPass manifest
  const sha1 = async (str: string): Promise<string> => {
    const buf = new TextEncoder().encode(str);
    const hashBuf = await window.crypto.subtle.digest('SHA-1', buf);
    const hashArray = Array.from(new Uint8Array(hashBuf));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  };

  useEffect(() => {
    if (showConfirmation) {
      axios.get('/api/prices/exchange-rates')
        .then(res => {
          setExchangeRates(res.data);
        })
        .catch(err => {
          console.error("Failed to fetch exchange rates for QR payment:", err);
        });
    }
  }, [showConfirmation]);

  if (!showConfirmation || !confirmedReservation) return null;

  // Use live data if available, falling back to passed prop
  const currentReservation = liveReservation || confirmedReservation;

  const currentPaymentStatus = currentReservation ? (
    currentReservation.payment_status || 
    currentReservation.paymentStatus || 
    currentReservation.status || 
    'unpaid'
  ).toLowerCase() : 'unpaid';

  // Show "Payment QR" only when payment_status is: pending, awaiting_payment, unpaid, partially_paid
  const isPaymentPending = [
    'pending',
    'awaiting_payment',
    'unpaid',
    'partially_paid'
  ].includes(currentPaymentStatus);

  // Hide "Payment QR" when payment_status is: paid, confirmed, completed, checked_in, cancelled
  const isPaymentCompleted = [
    'paid',
    'confirmed',
    'completed',
    'checked_in'
  ].includes(currentPaymentStatus);

  const getPaidDate = () => {
    const d = currentReservation.updatedAt || currentReservation.createdAt;
    if (!d) return '08 Jul 2026';
    try {
      const dateObj = d.toMillis ? new Date(d.toMillis()) : d.seconds ? new Date(d.seconds * 1000) : new Date(d);
      return format(dateObj, "dd MMM yyyy");
    } catch {
      return "08 Jul 2026";
    }
  };

  const amountUSD = parseFloat(String(currentReservation.amount).replace('$', '')) || 0;
  const thbRate = exchangeRates ? exchangeRates.THB : 35.0;
  const thbAmount = Math.round(amountUSD * thbRate);
  
  // Static corporate PromptPay ID (e.g. mobile number or tax ID)
  const staticPromptPayId = '0812345678';
  const qrPayload = generatePayload(staticPromptPayId, { amount: thbAmount });

  // Dynamic Check-In QR code payload
  const checkInPayload = JSON.stringify({
    type: 'property_checkin',
    bookingId: currentReservation.id,
    guest: currentReservation.guestEmail || 'Guest',
    service: currentReservation.serviceName,
    date: currentReservation.startDate,
    timestamp: new Date(currentReservation.startDate).getTime(),
    signature: `TERA-${currentReservation.id ? currentReservation.id.substring(0, 8).toUpperCase() : 'CONFIRMED'}`
  });

  const handleAddToAppleWallet = async () => {
    setIsGenerating(true);
    try {
      // Create pass.json conforming to official Apple Wallet schema
      const passJson = {
        formatVersion: 1,
        passTypeIdentifier: "pass.com.tera.conciergely",
        serialNumber: currentReservation.id || "TERA-MOCK-SERIAL",
        teamIdentifier: "TERATEAM123",
        organizationName: "TERA Concierge",
        description: `TERA Property Boarding Pass - ${currentReservation.serviceName}`,
        logoText: "TERA AI Concierge",
        foregroundColor: "rgb(255, 255, 255)",
        backgroundColor: "rgb(15, 23, 42)", // Dark Slate
        labelColor: "rgb(148, 163, 184)",
        barcodes: [
          {
            message: checkInPayload,
            format: "PKBarcodeFormatQR",
            messageEncoding: "iso-8859-1"
          }
        ],
        eventTicket: {
          primaryFields: [
            {
              key: "service",
              label: "PROPERTY / SERVICE",
              value: currentReservation.serviceName || "Premium Stay"
            }
          ],
          secondaryFields: [
            {
              key: "guest",
              label: "CONFIRMED GUEST",
              value: currentReservation.guestEmail || "Verified Guest"
            }
          ],
          auxiliaryFields: [
            {
              key: "checkin",
              label: "CHECK-IN",
              value: currentReservation.startDate ? format(new Date(currentReservation.startDate), "MMM d, yyyy") : "TBA"
            },
            {
              key: "checkout",
              label: "CHECK-OUT",
              value: currentReservation.endDate ? format(new Date(currentReservation.endDate), "MMM d, yyyy") : "TBA"
            }
          ],
          backFields: [
            {
              key: "terms",
              label: "Terms & Conditions",
              value: "Present this digital boarding pass at the front desk upon arrival. Self-service check-in is fully enabled via the QR code. Thank you for booking with TERA AI Premium Concierge."
            },
            {
              key: "support",
              label: "Support",
              value: "For any assistance, contact concierge support or email npsx28@gmail.com."
            }
          ]
        }
      };

      const passJsonStr = JSON.stringify(passJson, null, 2);
      const passHash = await sha1(passJsonStr);

      const manifestJson = {
        "pass.json": passHash
      };
      const manifestJsonStr = JSON.stringify(manifestJson, null, 2);

      // Initialize JSZip and pack the PKPass structure
      const zip = new JSZip();
      zip.file("pass.json", passJsonStr);
      zip.file("manifest.json", manifestJsonStr);
      
      // Stand-in PKCS7 signature block
      const dummySignature = new Uint8Array([
        0x30, 0x80, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x07, 0x02, 0xa0, 0x80, 0x30,
        0x80, 0x02, 0x01, 0x01, 0x31, 0x00, 0x30, 0x0b, 0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03,
        0x04, 0x02, 0x01, 0x30, 0x80, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x07, 0x01,
        0xa0, 0x80, 0x24, 0x80, 0x04, 0x00, 0x00, 0x00, 0x31, 0x80, 0x30, 0x80, 0x02, 0x01, 0x01, 0x30,
        0x00, 0x04, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00
      ]);
      zip.file("signature", dummySignature);

      // Generate the package blob
      const content = await zip.generateAsync({ type: "blob" });
      
      // Simulate premium digital generation experience
      await new Promise(resolve => setTimeout(resolve, 800));

      // Trigger standard browser download
      const link = document.createElement("a");
      link.href = URL.createObjectURL(content);
      const bookingIdAbbr = currentReservation.id ? currentReservation.id.substring(0, 8).toUpperCase() : 'BOOKING';
      link.download = `TERA-Pass-${bookingIdAbbr}.pkpass`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Show the customized success toast
      setShowPassAlert(true);
      setTimeout(() => setShowPassAlert(false), 4000);
    } catch (error) {
      console.error("Error creating Apple Wallet pass:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 md:p-8">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => setShowConfirmation(false)}
        className="absolute inset-0 bg-ink/80 backdrop-blur-xl"
      />
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 30 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 30 }}
        className="relative w-full max-w-md max-h-[90vh] overflow-y-auto bg-surface rounded-[40px] shadow-2xl border border-border scrollbar-thin scrollbar-thumb-border"
      >
        <div className="bg-success/10 p-10 flex flex-col items-center text-center gap-4">
          <div className="w-20 h-20 bg-success text-white rounded-full flex items-center justify-center shadow-lg shadow-success/20">
            <CheckCircle2 size={40} />
          </div>
          <div className="space-y-1">
            <h2 className="text-2xl font-black uppercase tracking-tight text-ink">Booking Confirmed!</h2>
            <p className="text-muted text-sm font-medium">Your reservation has been successfully recorded.</p>
          </div>
        </div>

        <div className="p-8 space-y-6">
          <div className="bg-bg rounded-3xl p-6 border border-border space-y-4 text-ink">
            <div className="flex justify-between items-center pb-4 border-b border-border/50">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted">Service</span>
              <span className="font-bold">{currentReservation.serviceName}</span>
            </div>
            <div className="flex justify-between items-center pb-4 border-b border-border/50">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted">Amount</span>
              <span className="font-bold text-accent">${currentReservation.amount}</span>
            </div>
            <div className="flex justify-between items-center pb-4 border-b border-border/50">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted">Date</span>
              <span className="font-bold text-xs">{format(new Date(currentReservation.startDate), 'PPP')}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted">Payment Status</span>
              {isPaymentCompleted ? (
                <span className="flex items-center gap-1.5 text-success font-black text-xs uppercase bg-success/10 px-2.5 py-1 rounded-full border border-success/20">
                  <Check size={12} strokeWidth={3} /> Paid
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-amber-500 font-black text-xs uppercase bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20">
                  {currentPaymentStatus}
                </span>
              )}
            </div>
          </div>

          {/* Tab Selector for QR Type */}
          <div className="flex bg-bg p-1.5 rounded-2xl border border-border/80">
            <button
              onClick={() => setQrTab('checkin')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-3 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                qrTab === 'checkin'
                  ? 'bg-surface text-accent shadow-sm border border-border/50'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <Ticket size={13} /> Check-In QR
            </button>
            <button
              onClick={() => setQrTab('payment')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-3 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                qrTab === 'payment'
                  ? 'bg-surface text-success shadow-sm border border-border/50'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <QrCode size={13} /> Payment QR
            </button>
          </div>

          {/* Dynamic QR Container */}
          {qrTab === 'checkin' ? (
            <div className="bg-bg rounded-3xl p-6 border-2 border-dashed border-accent/30 space-y-4 flex flex-col items-center">
              <div className="flex items-center gap-2 justify-center w-full">
                <div className="h-2 w-2 rounded-full bg-accent animate-ping" />
                <span className="text-[10px] font-black uppercase tracking-widest text-accent bg-accent/10 px-2.5 py-1 rounded-full flex items-center gap-1.5">
                  <Ticket size={12} /> Property Check-In Desk
                </span>
              </div>

              <div className="bg-white p-4 rounded-2xl shadow-inner border border-border flex items-center justify-center">
                <QRCodeSVG value={checkInPayload} size={160} level="M" includeMargin={false} />
              </div>

              <div className="text-center space-y-1">
                <div className="text-lg font-black text-ink uppercase tracking-tight">
                  TERA-{currentReservation.id ? currentReservation.id.substring(0, 8).toUpperCase() : 'CONFIRMED'}
                </div>
                <div className="text-[10px] text-muted font-bold uppercase tracking-wider">
                  Guest: {currentReservation.guestEmail || 'Verified Guest'}
                </div>
                <div className="text-xs text-ink/80 font-medium bg-accent/5 px-3 py-1.5 rounded-xl border border-accent/10 inline-block mt-1">
                  Status: <span className="font-bold text-accent uppercase">Confirmed & Ready</span>
                </div>

                {isPaymentCompleted && (
                  <div className="mt-2 flex justify-center">
                    <span className="flex items-center gap-1.5 text-success bg-success/10 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border border-success/20">
                      <CheckCircle2 size={12} className="text-success" />
                      Payment Confirmed
                    </span>
                  </div>
                )}
              </div>

              <div className="text-[10px] text-muted text-center max-w-[240px] leading-relaxed font-medium">
                Present this QR code to the property check-in desk upon arrival. The receptionist will scan it to instantly verify your digital boarding pass.
              </div>

              {/* Apple Wallet Badge Button */}
              <div className="w-full pt-2 flex flex-col items-center gap-2">
                <button
                  onClick={handleAddToAppleWallet}
                  disabled={isGenerating}
                  className="relative group overflow-hidden bg-black hover:bg-zinc-900 border border-zinc-800 text-white w-full rounded-2xl py-3.5 px-4 font-bold text-xs tracking-wide uppercase shadow-lg active:scale-[0.98] transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
                >
                  {isGenerating ? (
                    <div className="flex items-center gap-2 justify-center">
                      <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      <span>Generating Pass...</span>
                    </div>
                  ) : (
                    <>
                      {/* Apple Wallet Icon */}
                      <svg className="w-5 h-5 text-white group-hover:scale-105 transition-transform" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M38 12H10C7.79086 12 6 13.7909 6 16V36C6 38.2091 7.79086 40 10 40H38C40.2091 40 42 38.2091 42 36V16C42 13.7909 40.2091 12 38 12Z" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="3.5" strokeLinejoin="round"/>
                        <path d="M42 20H6" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round"/>
                        <path d="M12 28H18" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round"/>
                        <path d="M24 28H36" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round"/>
                        <path d="M38 12V24C38 25.1046 37.1046 26 36 26H12C10.8954 26 10 25.1046 10 24V12" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                      <span>Add to Apple Wallet</span>
                    </>
                  )}
                </button>

                {showPassAlert && (
                  <motion.div 
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    className="flex items-center gap-2 bg-success/10 text-success border border-success/20 px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider text-center"
                  >
                    <Check size={12} className="text-success" />
                    <span>Pass generated! Download started.</span>
                  </motion.div>
                )}
              </div>
            </div>
          ) : (
            isPaymentCompleted ? (
              <div className="bg-bg rounded-3xl p-8 border border-success/30 space-y-4 flex flex-col items-center justify-center text-center w-full">
                <div className="text-3xl">✅</div>
                <div className="text-lg font-black text-success uppercase tracking-wider">Payment Confirmed</div>
                <div className="space-y-2 text-xs font-medium text-ink bg-success/5 border border-success/10 px-6 py-4 rounded-2xl w-full text-left">
                  <div className="flex justify-between items-center pb-2 border-b border-success/10">
                    <span className="text-muted">Paid on:</span>
                    <span className="font-bold text-ink">{getPaidDate()}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted">Transaction ID:</span>
                    <span className="font-mono font-bold text-accent">
                      {currentReservation.id ? currentReservation.id.substring(0, 8).toUpperCase() : 'XXXXX'}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-bg rounded-3xl p-6 border-2 border-dashed border-success/30 space-y-4 flex flex-col items-center">
                {/* Sub Tab: PromptPay vs Crypto vs Wise */}
                <div className="grid grid-cols-3 bg-surface p-1 rounded-2xl border border-border w-full gap-1">
                  <button
                    onClick={() => setPaymentSubTab('promptpay')}
                    className={`py-2 px-1 rounded-xl text-[11px] font-black uppercase transition-all text-center ${
                      paymentSubTab === 'promptpay'
                        ? 'bg-success text-white shadow-sm'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    PromptPay
                  </button>
                  <button
                    onClick={() => setPaymentSubTab('crypto')}
                    className={`py-2 px-1 rounded-xl text-[11px] font-black uppercase transition-all text-center ${
                      paymentSubTab === 'crypto'
                        ? 'bg-ink text-white shadow-sm'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    Crypto / Speed
                  </button>
                  <button
                    onClick={() => setPaymentSubTab('wise')}
                    className={`py-2 px-1 rounded-xl text-[11px] font-black uppercase transition-all text-center flex items-center justify-center gap-1 ${
                      paymentSubTab === 'wise'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    <span className="font-bold italic">Wise</span> App
                  </button>
                </div>

                {paymentSubTab === 'promptpay' ? (
                  <>
                    <div className="flex items-center gap-2 justify-center w-full">
                      <div className="h-2 w-2 rounded-full bg-success animate-ping" />
                      <span className="text-[10px] font-black uppercase tracking-widest text-success-content bg-success/10 px-2.5 py-1 rounded-full flex items-center gap-1.5">
                        <QrCode size={12} /> PromptPay QR Payment
                      </span>
                    </div>

                    <div className="bg-white p-4 rounded-2xl shadow-inner border border-border flex items-center justify-center">
                      {qrPayload ? (
                        <QRCodeSVG value={qrPayload} size={150} level="M" includeMargin={false} />
                      ) : (
                        <div className="w-[150px] h-[150px] flex items-center justify-center text-xs text-muted">
                          Generating QR Code...
                        </div>
                      )}
                    </div>

                    <div className="text-center space-y-1">
                      <div className="text-2xl font-black text-ink">
                        ฿{thbAmount.toLocaleString()} THB
                      </div>
                      <div className="text-[10px] text-muted font-bold uppercase tracking-wider">
                        Ref: ${amountUSD.toFixed(2)} USD @ {thbRate.toFixed(2)} THB/USD
                      </div>
                      <div className="text-xs text-ink/80 font-medium">
                        PromptPay ID: <span className="font-mono font-bold text-accent">081-234-5678</span>
                      </div>
                    </div>

                    <div className="text-[10px] text-muted text-center max-w-[240px] leading-relaxed font-medium">
                      Scan with any Thai Mobile Banking app (SCB, KBank, Bangkok Bank, etc.) to complete payment instantly.
                    </div>
                  </>
                ) : paymentSubTab === 'crypto' ? (
                  (() => {
                    const currentAsset = CRYPTO_RECEIVE_ACCOUNTS[selectedCrypto] || CRYPTO_RECEIVE_ACCOUNTS.USDT;
                    const currentNetwork = currentAsset.networks.find(n => n.id === selectedNetworkId) || currentAsset.networks[0];
                    const cryptoAmount = cryptoPrice && cryptoPrice > 0 
                      ? (amountUSD / cryptoPrice) 
                      : (selectedCrypto === 'USDT' ? amountUSD : null);
                    
                    const cryptoQr = getCryptoQrPayload(
                      selectedCrypto,
                      currentNetwork.address,
                      cryptoAmount ? parseFloat(cryptoAmount.toFixed(selectedCrypto === 'USDT' ? 2 : 6)) : undefined
                    );

                    return (
                      <div className="w-full space-y-3">
                        {/* Coin Pills */}
                        <div className="grid grid-cols-4 gap-1">
                          {(['USDT', 'BTC', 'ETH', 'SOL'] as const).map(coin => (
                            <button
                              key={coin}
                              onClick={() => setSelectedCrypto(coin)}
                              className={`py-1.5 rounded-lg text-xs font-black uppercase transition-all border ${
                                selectedCrypto === coin 
                                  ? 'bg-ink text-white border-ink shadow-xs' 
                                  : 'bg-surface text-muted border-border hover:text-ink'
                              }`}
                            >
                              {coin}
                            </button>
                          ))}
                        </div>

                        {/* Network Selector */}
                        {currentAsset.networks.length > 1 && (
                          <div className="flex flex-wrap gap-1 justify-center">
                            {currentAsset.networks.map(net => (
                              <button
                                key={net.id}
                                onClick={() => setSelectedNetworkId(net.id)}
                                className={`px-2.5 py-1 rounded-md text-[10px] font-bold border transition-all ${
                                  selectedNetworkId === net.id
                                    ? 'bg-accent text-white border-accent'
                                    : 'bg-surface text-muted border-border'
                                }`}
                              >
                                {net.shortName}
                              </button>
                            ))}
                          </div>
                        )}

                        {/* QR Code */}
                        <div className="bg-white p-3 rounded-2xl shadow-inner border border-border flex items-center justify-center mx-auto w-fit">
                          <QRCodeSVG value={cryptoQr} size={140} level="M" includeMargin={false} />
                        </div>

                        {/* Amount & Network Tag */}
                        <div className="text-center space-y-0.5">
                          <div className="text-xl font-black text-ink">
                            {cryptoAmount !== null 
                              ? `${cryptoAmount.toFixed(selectedCrypto === 'USDT' ? 2 : 6)} ${selectedCrypto}`
                              : `$${amountUSD.toFixed(2)} USD in ${selectedCrypto}`}
                          </div>
                          <div className="text-[10px] font-bold text-accent uppercase">
                            Network: {currentNetwork.network}
                          </div>
                        </div>

                        {/* Receiving Account Address Box */}
                        <div className="bg-surface p-3 rounded-2xl border border-border text-left space-y-1.5">
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-bold text-muted uppercase tracking-wider">Deposit Address</span>
                            <a
                              href={currentNetwork.explorerUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-accent font-bold hover:underline flex items-center gap-0.5"
                            >
                              <span>Explorer</span>
                              <ExternalLink size={9} />
                            </a>
                          </div>

                          <div className="flex items-center gap-1.5 bg-bg p-2 rounded-xl border border-border">
                            <code className="text-[10px] font-mono font-bold text-ink truncate flex-1 select-all">
                              {currentNetwork.address}
                            </code>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(currentNetwork.address);
                                setCopiedCryptoAddress(true);
                                setTimeout(() => setCopiedCryptoAddress(false), 2000);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition-all flex items-center gap-1 shrink-0 ${
                                copiedCryptoAddress ? 'bg-success text-white' : 'bg-ink text-white hover:opacity-90'
                              }`}
                            >
                              {copiedCryptoAddress ? (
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
                            <p className="text-[9px] text-muted font-medium">
                              💡 {currentNetwork.note}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  /* Wise App & International Transfer Section */
                  (() => {
                    const reservationRef = `TERA-${currentReservation.id ? currentReservation.id.substring(0, 8).toUpperCase() : 'RES'}`;
                    const currentBank = WISE_CONFIG.bankAccounts[selectedWiseCurrency];
                    const wisePayUrl = getWisePaymentUrl(WISE_CONFIG.tag);

                    const copyWiseField = (text: string, fieldKey: string) => {
                      navigator.clipboard.writeText(text);
                      setCopiedWiseField(fieldKey);
                      setTimeout(() => setCopiedWiseField(null), 2000);
                    };

                    return (
                      <div className="w-full space-y-3.5">
                        {/* Wise Header Badge */}
                        <div className="flex items-center justify-between bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 rounded-2xl">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-lg bg-emerald-600 text-white font-black text-xs flex items-center justify-center italic shadow-xs">
                              W
                            </div>
                            <div className="text-left">
                              <div className="text-xs font-black text-emerald-800 dark:text-emerald-300">
                                Wise App Payment
                              </div>
                              <div className="text-[9px] text-muted">
                                Real mid-market rate • Low transparent fee
                              </div>
                            </div>
                          </div>
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 rounded-full">
                            @{WISE_CONFIG.tag}
                          </span>
                        </div>

                        {/* Direct Wise App Action Button */}
                        <a
                          href={wisePayUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 px-4 rounded-2xl font-black text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-emerald-600/20 active:scale-[0.99] group text-center"
                        >
                          <Send size={15} className="group-hover:translate-x-0.5 transition-transform" />
                          <span>Open Wise App to Pay</span>
                          <ExternalLink size={13} className="opacity-80" />
                        </a>

                        {/* Wise QR Code */}
                        <div className="bg-white p-3 rounded-2xl shadow-inner border border-border flex items-center justify-center mx-auto w-fit">
                          <QRCodeSVG value={wisePayUrl} size={140} level="M" includeMargin={false} />
                        </div>

                        <div className="text-center space-y-0.5">
                          <div className="text-xl font-black text-ink">
                            ${amountUSD.toFixed(2)} USD
                          </div>
                          <p className="text-[10px] text-muted">
                            Scan with phone camera or Wise app to pay @{WISE_CONFIG.tag}
                          </p>
                        </div>

                        {/* Required Payment Reference Note */}
                        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 p-2.5 rounded-xl space-y-1 text-left">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-300">
                              Payment Reference / Memo
                            </span>
                            <button
                              type="button"
                              onClick={() => copyWiseField(reservationRef, 'ref')}
                              className="text-[10px] font-bold text-accent flex items-center gap-1 hover:underline"
                            >
                              {copiedWiseField === 'ref' ? <Check size={10} /> : <Copy size={10} />}
                              <span>{copiedWiseField === 'ref' ? 'Copied' : 'Copy Ref'}</span>
                            </button>
                          </div>
                          <div className="font-mono text-xs font-bold text-ink bg-white dark:bg-black/30 px-2 py-1 rounded border border-amber-200 dark:border-amber-800/30 text-center select-all">
                            {reservationRef}
                          </div>
                          <p className="text-[9px] text-amber-700 dark:text-amber-400">
                            💡 Please paste this reference in your Wise transfer note to auto-match your booking.
                          </p>
                        </div>

                        {/* Currency Selector for Bank Transfer Details */}
                        <div className="space-y-1.5 text-left">
                          <div className="flex justify-between items-center text-[10px]">
                            <span className="font-bold text-muted uppercase tracking-wider">
                              Or Direct Wise Bank Details
                            </span>
                            <div className="flex gap-1">
                              {(['USD', 'EUR', 'GBP'] as const).map(curr => (
                                <button
                                  key={curr}
                                  type="button"
                                  onClick={() => setSelectedWiseCurrency(curr)}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-all ${
                                    selectedWiseCurrency === curr
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : 'bg-surface text-muted border-border hover:text-ink'
                                  }`}
                                >
                                  {curr}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="bg-surface p-3 rounded-2xl border border-border space-y-2">
                            <div className="flex justify-between items-center text-xs pb-1.5 border-b border-border/50">
                              <span className="text-muted text-[10px] font-bold uppercase">Beneficiary</span>
                              <span className="font-bold text-ink text-right">{currentBank.accountHolder}</span>
                            </div>

                            <div className="flex justify-between items-center text-xs pb-1.5 border-b border-border/50">
                              <span className="text-muted text-[10px] font-bold uppercase">Wise Tag</span>
                              <button
                                type="button"
                                onClick={() => copyWiseField(WISE_CONFIG.tag, 'tag')}
                                className="font-mono font-bold text-emerald-600 flex items-center gap-1 hover:underline"
                              >
                                @{WISE_CONFIG.tag}
                                {copiedWiseField === 'tag' ? <Check size={10} /> : <Copy size={10} />}
                              </button>
                            </div>

                            <div className="flex justify-between items-center text-xs pb-1.5 border-b border-border/50">
                              <span className="text-muted text-[10px] font-bold uppercase">{currentBank.identifierType}</span>
                              <button
                                type="button"
                                onClick={() => copyWiseField(currentBank.identifierValue, 'id1')}
                                className="font-mono font-bold text-ink flex items-center gap-1 hover:underline"
                              >
                                {currentBank.identifierValue}
                                {copiedWiseField === 'id1' ? <Check size={10} /> : <Copy size={10} />}
                              </button>
                            </div>

                            {currentBank.secondaryType && currentBank.secondaryValue && (
                              <div className="flex justify-between items-center text-xs pb-1.5 border-b border-border/50">
                                <span className="text-muted text-[10px] font-bold uppercase">{currentBank.secondaryType}</span>
                                <button
                                  type="button"
                                  onClick={() => copyWiseField(currentBank.secondaryValue!, 'id2')}
                                  className="font-mono font-bold text-ink flex items-center gap-1 hover:underline"
                                >
                                  {currentBank.secondaryValue}
                                  {copiedWiseField === 'id2' ? <Check size={10} /> : <Copy size={10} />}
                                </button>
                              </div>
                            )}

                            <div className="flex justify-between items-center text-[10px] pt-0.5">
                              <span className="text-muted uppercase">Bank Institution</span>
                              <span className="text-muted font-medium text-right">{currentBank.bankName}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()
                )}
              </div>
            )
          )}

          <div className="mb-4">
            <button
              onClick={handleVoiceRecord}
              className={`w-full py-4 rounded-3xl font-black text-sm uppercase tracking-widest transition-all shadow-lg ${
                isListening 
                  ? "bg-red-500 animate-pulse text-white" 
                  : "bg-surface text-ink border-2 border-border"
              }`}
            >
              {isListening ? "🔴 กำลังฟังความสุขของคุณ..." : "🎤 กดเพื่อบันทึกความสุข"}
            </button>
            
            {transcript && (
              <p className="mt-2 text-xs text-center italic text-muted">
                " {transcript} "
              </p>
            )}
          </div>
          <button 
            onClick={() => setShowConfirmation(false)}
            className="w-full bg-ink text-white py-5 rounded-3xl font-black text-sm uppercase tracking-widest hover:opacity-90 transition-all shadow-xl"
          >
            Done
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default ConfirmationModal;
