import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  QrCode, 
  KeyRound, 
  Wifi, 
  MapPin, 
  Calendar, 
  Clock, 
  User, 
  CheckCircle2, 
  Copy, 
  Check, 
  Download, 
  Share2, 
  ShieldCheck, 
  Sparkles,
  Info,
  ExternalLink,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { format, parseISO, isValid } from 'date-fns';
import { QRCodeSVG } from 'qrcode.react';
import jsPDF from 'jspdf';

export interface CheckInReservationData {
  id: string;
  serviceName?: string;
  propertyName?: string;
  guestName?: string;
  guestEmail?: string;
  guestPhone?: string;
  startDate: string;
  endDate: string;
  status?: string;
  amount?: number;
  roomNumber?: string;
  unitCode?: string;
  smartLockCode?: string;
  wifiSsid?: string;
  wifiPassword?: string;
  propertyAddress?: string;
  checkInTime?: string;
  checkOutTime?: string;
  specialRequests?: string;
  notes?: string;
  verifiedAt?: string;
}

interface PropertyCheckInQRProps {
  reservation: CheckInReservationData;
  onCheckInVerified?: (reservationId: string) => void;
  className?: string;
  variant?: 'card' | 'modal' | 'compact';
  showVerifyButton?: boolean;
}

export const PropertyCheckInQR: React.FC<PropertyCheckInQRProps> = ({
  reservation,
  onCheckInVerified,
  className = '',
  variant = 'card',
  showVerifyButton = true
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedPin, setCopiedPin] = useState(false);
  const [copiedWifi, setCopiedWifi] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isVerified, setIsVerified] = useState(!!reservation.verifiedAt);
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);
  const [qrSize, setQrSize] = useState<number>(variant === 'compact' ? 140 : 180);

  // Normalize dates safely
  const formattedDates = useMemo(() => {
    try {
      const sDate = typeof reservation.startDate === 'string' ? parseISO(reservation.startDate) : new Date(reservation.startDate);
      const eDate = typeof reservation.endDate === 'string' ? parseISO(reservation.endDate) : new Date(reservation.endDate);

      const checkInStr = isValid(sDate) ? format(sDate, 'EEE, dd MMM yyyy') : reservation.startDate;
      const checkOutStr = isValid(eDate) ? format(eDate, 'EEE, dd MMM yyyy') : reservation.endDate;
      const shortRange = isValid(sDate) && isValid(eDate) 
        ? `${format(sDate, 'MMM dd')} - ${format(eDate, 'MMM dd, yyyy')}`
        : `${reservation.startDate} - ${reservation.endDate}`;

      return { checkInStr, checkOutStr, shortRange };
    } catch {
      return {
        checkInStr: reservation.startDate,
        checkOutStr: reservation.endDate,
        shortRange: `${reservation.startDate} - ${reservation.endDate}`
      };
    }
  }, [reservation.startDate, reservation.endDate]);

  // Generate deterministic, unique check-in reference & smart-lock PIN
  const checkInRef = useMemo(() => {
    const rawId = reservation.id || '0000';
    const cleanId = rawId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    return `TERA-${cleanId.slice(-6) || 'CHK01'}`;
  }, [reservation.id]);

  const smartLockPin = useMemo(() => {
    if (reservation.smartLockCode) return reservation.smartLockCode;
    // Generate a clean 6-digit numeric PIN derived from reservation ID
    let hash = 0;
    const str = `${reservation.id}-${reservation.startDate}`;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    const positiveHash = Math.abs(hash);
    const pin = (positiveHash % 900000 + 100000).toString();
    return `${pin}#`;
  }, [reservation.id, reservation.startDate, reservation.smartLockCode]);

  const propertyTitle = reservation.propertyName || reservation.serviceName || 'TERA Luxury Villa & Suite';
  const unitNumber = reservation.unitCode || reservation.roomNumber || `Villa ${reservation.id?.slice(-3) || '101'}`;
  const wifiNetwork = reservation.wifiSsid || 'TERA-Guest-Ultra';
  const wifiPass = reservation.wifiPassword || 'tera-welcome-2026';
  const checkInTime = reservation.checkInTime || '14:00';
  const checkOutTime = reservation.checkOutTime || '11:00';

  // Construct comprehensive digital QR payload
  const qrPayload = useMemo(() => {
    const payload = {
      app: 'TERA Concierge',
      type: 'PROPERTY_CHECKIN',
      version: '2.0',
      ref: checkInRef,
      reservationId: reservation.id,
      property: propertyTitle,
      unit: unitNumber,
      guest: reservation.guestName || 'Valued Guest',
      email: reservation.guestEmail || '',
      checkIn: reservation.startDate,
      checkOut: reservation.endDate,
      checkInTime,
      checkOutTime,
      smartLockPin,
      status: reservation.status || 'confirmed',
      timestamp: new Date().toISOString(),
      verifyUrl: `${window.location.origin}?checkin=${encodeURIComponent(reservation.id)}&ref=${checkInRef}`
    };
    return JSON.stringify(payload);
  }, [reservation, checkInRef, propertyTitle, unitNumber, checkInTime, checkOutTime, smartLockPin]);

  // Copy helpers
  const handleCopy = (text: string, type: 'code' | 'link' | 'pin' | 'wifi') => {
    navigator.clipboard.writeText(text);
    if (type === 'code') {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } else if (type === 'link') {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } else if (type === 'pin') {
      setCopiedPin(true);
      setTimeout(() => setCopiedPin(false), 2000);
    } else if (type === 'wifi') {
      setCopiedWifi(true);
      setTimeout(() => setCopiedWifi(false), 2000);
    }
  };

  // PDF Pass Generator
  const handleDownloadPDF = () => {
    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a5'
      });

      // Header
      doc.setFillColor(15, 23, 42); // slate-900
      doc.rect(0, 0, 148, 30, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text('TERA PROPERTY CHECK-IN PASS', 14, 14);
      
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(203, 213, 225);
      doc.text(`PASS REF: ${checkInRef} | STATUS: CONFIRMED`, 14, 22);

      // Property & Guest Card
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text(propertyTitle, 14, 42);

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(`Unit / Room: ${unitNumber}`, 14, 48);
      doc.text(`Guest: ${reservation.guestName || 'Guest'} (${reservation.guestEmail || 'N/A'})`, 14, 54);

      // Check-In / Check-Out Box
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(14, 60, 120, 28, 3, 3, 'FD');

      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(71, 85, 105);
      doc.text('CHECK-IN', 18, 68);
      doc.text('CHECK-OUT', 78, 68);

      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(formattedDates.checkInStr, 18, 76);
      doc.text(formattedDates.checkOutStr, 78, 76);

      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(`From ${checkInTime}`, 18, 82);
      doc.text(`Until ${checkOutTime}`, 78, 82);

      // Key PIN & WiFi Box
      doc.setFillColor(241, 245, 249);
      doc.roundedRect(14, 94, 120, 26, 3, 3, 'FD');

      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(`Smart Lock Key PIN: ${smartLockPin}`, 18, 103);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(`WiFi SSID: ${wifiNetwork} | Password: ${wifiPass}`, 18, 111);

      // Footer notice
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text('Present this digital QR code upon arrival at the villa or front desk.', 14, 135);
      doc.text(`Generated securely by TERA AI Concierge • ${format(new Date(), 'yyyy-MM-dd HH:mm')}`, 14, 140);

      doc.save(`TERA_CheckIn_Pass_${checkInRef}.pdf`);
    } catch (err) {
      console.error('Error creating Check-in PDF:', err);
    }
  };

  // Web Share
  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `TERA Check-in Pass: ${propertyTitle}`,
          text: `Check-in Pass for ${propertyTitle}\nRef: ${checkInRef}\nDates: ${formattedDates.shortRange}\nDoor PIN: ${smartLockPin}`,
          url: window.location.href
        });
      } catch (err) {
        console.warn('Share dismissed:', err);
      }
    } else {
      handleCopy(window.location.href, 'link');
    }
  };

  // Simulate Instant Verification
  const handleVerify = () => {
    setIsVerifying(true);
    setTimeout(() => {
      setIsVerifying(false);
      setIsVerified(true);
      if (onCheckInVerified) {
        onCheckInVerified(reservation.id);
      }
    }, 900);
  };

  return (
    <div className={`bg-surface border border-border rounded-[28px] p-6 sm:p-8 shadow-sm text-ink ${className}`}>
      {/* Header Banner */}
      <div className="flex items-start justify-between gap-4 pb-5 border-b border-border/80">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-accent/10 text-accent px-2.5 py-1 rounded-full border border-accent/20">
              <QrCode size={11} /> Property Check-In Pass
            </span>
            {isVerified ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-600 px-2 py-0.5 rounded-full border border-emerald-500/20">
                <CheckCircle2 size={11} /> Checked In
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-blue-500/10 text-blue-600 px-2 py-0.5 rounded-full border border-blue-500/20">
                <Sparkles size={11} /> Ready For Arrival
              </span>
            )}
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-ink tracking-tight">{propertyTitle}</h3>
          <p className="text-xs text-muted font-medium flex items-center gap-1.5 mt-0.5">
            <MapPin size={12} className="text-accent shrink-0" />
            <span>{reservation.propertyAddress || unitNumber}</span>
          </p>
        </div>

        {/* Action icons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleShare}
            title="Share Pass"
            className="p-2 rounded-xl bg-bg border border-border text-muted hover:text-ink hover:border-ink/40 transition-colors"
          >
            <Share2 size={15} />
          </button>
          <button
            onClick={handleDownloadPDF}
            title="Download PDF Pass"
            className="p-2 rounded-xl bg-bg border border-border text-muted hover:text-ink hover:border-ink/40 transition-colors"
          >
            <Download size={15} />
          </button>
        </div>
      </div>

      {/* Main Check-In Pass Body */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 py-6 items-center">
        {/* Left / Center: Interactive QR Code Card */}
        <div className="md:col-span-5 flex flex-col items-center justify-center p-5 bg-bg rounded-3xl border border-border/80 text-center space-y-3">
          <div className="relative p-3 bg-white rounded-2xl shadow-sm border border-slate-200/80 group">
            <QRCodeSVG
              value={qrPayload}
              size={qrSize}
              level="M"
              includeMargin={false}
              className="transition-transform duration-300 group-hover:scale-105"
            />
            {isVerified && (
              <div className="absolute inset-0 bg-emerald-500/90 rounded-2xl flex flex-col items-center justify-center text-white backdrop-blur-[2px] p-2">
                <CheckCircle2 size={42} className="stroke-[2.5] mb-1" />
                <span className="text-xs font-black uppercase tracking-wider">Pass Verified</span>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-center gap-1.5">
              <span className="text-xs font-black text-ink font-mono">{checkInRef}</span>
              <button
                onClick={() => handleCopy(checkInRef, 'code')}
                className="text-muted hover:text-ink p-1 rounded-md transition-colors"
                title="Copy Check-In Reference"
              >
                {copiedCode ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
              </button>
            </div>
            <p className="text-[10px] text-muted font-medium">Scan with concierge scanner or villa tablet</p>
          </div>
        </div>

        {/* Right: Stay & Arrival Details */}
        <div className="md:col-span-7 space-y-4">
          {/* Guest & Reservation Ref */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-bg p-3.5 rounded-2xl border border-border">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted flex items-center gap-1 mb-1">
                <User size={11} className="text-accent" /> Guest Name
              </span>
              <p className="text-xs font-bold text-ink truncate">{reservation.guestName || 'Valued Guest'}</p>
              <p className="text-[10px] text-muted truncate">{reservation.guestEmail || 'Verified Guest'}</p>
            </div>

            <div className="bg-bg p-3.5 rounded-2xl border border-border">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted flex items-center gap-1 mb-1">
                <ShieldCheck size={11} className="text-accent" /> Booking Unit
              </span>
              <p className="text-xs font-bold text-ink truncate">{unitNumber}</p>
              <p className="text-[10px] text-muted uppercase font-mono">ID: {reservation.id?.slice(0, 10)}</p>
            </div>
          </div>

          {/* Schedule Dates */}
          <div className="bg-bg p-4 rounded-2xl border border-border grid grid-cols-2 gap-4">
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-muted flex items-center gap-1 mb-1">
                <Calendar size={11} className="text-emerald-500" /> Check-In
              </span>
              <p className="text-xs font-bold text-ink">{formattedDates.checkInStr}</p>
              <p className="text-[11px] text-muted flex items-center gap-1 mt-0.5">
                <Clock size={10} /> From {checkInTime}
              </p>
            </div>

            <div className="border-l border-border/80 pl-4">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted flex items-center gap-1 mb-1">
                <Calendar size={11} className="text-rose-500" /> Check-Out
              </span>
              <p className="text-xs font-bold text-ink">{formattedDates.checkOutStr}</p>
              <p className="text-[11px] text-muted flex items-center gap-1 mt-0.5">
                <Clock size={10} /> Until {checkOutTime}
              </p>
            </div>
          </div>

          {/* Digital Smart Lock PIN & Villa WiFi */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Door Code PIN */}
            <div className="bg-accent/5 border border-accent/20 p-3.5 rounded-2xl flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-accent flex items-center gap-1 mb-0.5">
                  <KeyRound size={11} /> Door PIN Code
                </span>
                <p className="text-sm font-black font-mono text-ink tracking-wider">{smartLockPin}</p>
              </div>
              <button
                onClick={() => handleCopy(smartLockPin, 'pin')}
                className="px-2.5 py-1.5 bg-surface border border-accent/30 rounded-xl text-[10px] font-bold text-accent hover:bg-accent hover:text-white transition-all flex items-center gap-1"
              >
                {copiedPin ? <Check size={11} /> : <Copy size={11} />}
                <span>{copiedPin ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            {/* Villa WiFi */}
            <div className="bg-bg border border-border p-3.5 rounded-2xl flex items-center justify-between">
              <div className="min-w-0 pr-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-muted flex items-center gap-1 mb-0.5">
                  <Wifi size={11} className="text-accent" /> Villa WiFi
                </span>
                <p className="text-[11px] font-bold text-ink truncate">{wifiNetwork}</p>
                <p className="text-[10px] font-mono text-muted truncate">Pass: {wifiPass}</p>
              </div>
              <button
                onClick={() => handleCopy(wifiPass, 'wifi')}
                className="px-2.5 py-1.5 bg-surface border border-border rounded-xl text-[10px] font-bold text-ink hover:border-ink transition-all flex items-center gap-1 shrink-0"
              >
                {copiedWifi ? <Check size={11} /> : <Copy size={11} />}
                <span>{copiedWifi ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Controls & Host Verification Action */}
      <div className="pt-4 border-t border-border/80 flex flex-col sm:flex-row items-center justify-between gap-3">
        <button
          onClick={() => setShowTechnicalDetails(!showTechnicalDetails)}
          className="text-[11px] font-bold text-muted hover:text-ink flex items-center gap-1 transition-colors"
        >
          <Info size={13} />
          <span>{showTechnicalDetails ? 'Hide Verification Data' : 'View Encoded Payload Data'}</span>
          {showTechnicalDetails ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            onClick={handleDownloadPDF}
            className="flex-1 sm:flex-initial px-4 py-2.5 bg-bg border border-border text-ink rounded-xl text-xs font-bold hover:bg-surface hover:border-ink/40 transition-all flex items-center justify-center gap-1.5"
          >
            <Download size={13} />
            <span>Download Pass (PDF)</span>
          </button>

          {showVerifyButton && (
            <button
              onClick={handleVerify}
              disabled={isVerifying || isVerified}
              className={`flex-1 sm:flex-initial px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm ${
                isVerified
                  ? 'bg-emerald-500 text-white cursor-default'
                  : isVerifying
                  ? 'bg-accent text-white opacity-80'
                  : 'bg-accent text-white hover:opacity-90 active:scale-95'
              }`}
            >
              <CheckCircle2 size={14} className={isVerifying ? 'animate-spin' : ''} />
              <span>{isVerified ? 'Check-In Confirmed' : isVerifying ? 'Verifying...' : 'Simulate Scan & Check-In'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Expandable Encoded Payload / Technical Data */}
      <AnimatePresence>
        {showTechnicalDetails && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-4 overflow-hidden"
          >
            <div className="p-4 bg-bg rounded-2xl border border-border text-left space-y-2 font-mono text-[10px]">
              <div className="flex items-center justify-between text-muted pb-1 border-b border-border">
                <span className="font-bold uppercase tracking-wider">Raw QR Cryptographic Payload (JSON)</span>
                <span>Version 2.0</span>
              </div>
              <pre className="text-ink overflow-x-auto p-2 bg-surface rounded-xl border border-border/50 max-h-36">
                {JSON.stringify(JSON.parse(qrPayload), null, 2)}
              </pre>
              <p className="text-muted text-[9px] font-sans">
                💡 This payload is read by the TERA Concierge tablet scanner at the property entrance for keyless access verification.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default PropertyCheckInQR;
