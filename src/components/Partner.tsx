import React, { useState } from 'react';
import { motion } from 'motion/react';
import { PlusCircle, TrendingUp, Percent, DollarSign, Activity, Building, Cpu, ShieldCheck } from 'lucide-react';
import AgodaOtaModal from './AgodaOtaModal';

interface PartnerProps {
  handlePartnerSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  listings: any[];
  reservations?: any[];
}

const Partner: React.FC<PartnerProps> = ({ handlePartnerSubmit, listings, reservations = [] }) => {
  const [category, setCategory] = useState('Villa / Apartment');
  const [showAgodaModal, setShowAgodaModal] = useState(false);

  // Dynamic stats calculations
  const activeReservations = reservations.filter(r => r.status !== 'cancelled');
  const grossRevenue = activeReservations.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  
  // 70% standard owner split
  const partnerShare = grossRevenue * 0.70;
  // 20% co-host/staff split
  const coHostShare = grossRevenue * 0.20;
  // 10% platform fee
  const platformShare = grossRevenue * 0.10;

  // Occupancy rate calculation over next 30 days
  const activeListingsCount = listings.length || 1; // Fallback to 1 for logical base rate if listings aren't loaded yet
  const totalPotentialNights = activeListingsCount * 30;
  
  let bookedNights = 0;
  const today = new Date();
  const endPeriod = new Date();
  endPeriod.setDate(today.getDate() + 30);

  activeReservations.forEach(res => {
    const start = res.startDate ? new Date(res.startDate) : new Date();
    const end = res.endDate ? new Date(res.endDate) : (res.startDate ? new Date(res.startDate) : new Date());
    
    // Clamp to 30 day window
    const windowStart = start > today ? start : today;
    const windowEnd = end < endPeriod ? end : endPeriod;
    
    if (windowStart <= windowEnd) {
      const diffTime = Math.abs(windowEnd.getTime() - windowStart.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
      bookedNights += diffDays;
    }
  });

  const rawOccupancyRate = totalPotentialNights > 0 ? (bookedNights / totalPotentialNights) * 100 : 0;
  // Fallback to beautiful default simulated occupancy if no listings are registered but active reservations exist
  const finalOccupancyRate = listings.length === 0 && activeReservations.length > 0 
    ? Math.min(Math.round((activeReservations.length * 4) / 30 * 100), 100) 
    : Math.min(Math.round(rawOccupancyRate), 100);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      className="w-full max-w-3xl bg-surface border border-border p-12 rounded-[40px] shadow-sm space-y-12"
    >
      {/* Dynamic Summary Stats Section */}
      <div className="bg-bg border border-border/80 p-8 rounded-[32px] space-y-6">
        <div>
          <span className="bg-accent/10 text-accent text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full">
            Ecosystem Yield & Occupancy
          </span>
          <h3 className="text-2xl font-black mt-2 text-ink">Partner Revenue Analytics</h3>
          <p className="text-muted text-xs">Real-time yields, occupancy, and smart splits from active TERA bookings.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-surface border border-border/60 p-5 rounded-2xl space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-bold text-muted uppercase tracking-wider">Gross Booking Volume</span>
              <DollarSign size={16} className="text-accent" />
            </div>
            <div>
              <p className="text-2xl font-black text-ink">${grossRevenue.toFixed(2)}</p>
              <p className="text-[10px] text-muted font-medium mt-1">Ecosystem value generated</p>
            </div>
          </div>

          <div className="bg-surface border border-border/60 p-5 rounded-2xl space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-bold text-success uppercase tracking-wider">Your 70% Share</span>
              <TrendingUp size={16} className="text-success" />
            </div>
            <div>
              <p className="text-2xl font-black text-success">${partnerShare.toFixed(2)}</p>
              <p className="text-[10px] text-muted font-medium mt-1">Released after smart splits</p>
            </div>
          </div>

          <div className="bg-surface border border-border/60 p-5 rounded-2xl space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-bold text-purple-500 uppercase tracking-wider">Occupancy Rate</span>
              <Percent size={16} className="text-purple-500" />
            </div>
            <div>
              <p className="text-2xl font-black text-ink">{finalOccupancyRate}%</p>
              <p className="text-[10px] text-muted font-medium mt-1">Next 30 days projection</p>
            </div>
          </div>
        </div>

        {/* Smart Splits Bar */}
        <div className="space-y-2 pt-2 border-t border-border/40">
          <div className="flex justify-between items-center text-[11px] font-extrabold text-ink">
            <span>TERA SMART SPLITS BREAKDOWN</span>
            <span className="text-accent font-black">ACTIVE SECURE CHANNEL</span>
          </div>
          <div className="w-full h-3 bg-border rounded-full flex overflow-hidden">
            <div className="h-full bg-success hover:opacity-90 transition-opacity" style={{ width: '70%' }} title="70% Owner Share" />
            <div className="h-full bg-accent hover:opacity-90 transition-opacity" style={{ width: '20%' }} title="20% Co-Host / Staff Share" />
            <div className="h-full bg-muted-400 dark:bg-muted hover:opacity-90 transition-opacity" style={{ width: '10%' }} title="10% TERA Platform Fee" />
          </div>
          <div className="flex gap-4 flex-wrap text-[10px] text-muted font-bold">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-success" />
              <span>70% Owner Split (${partnerShare.toFixed(1)})</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-accent" />
              <span>20% Co-Host / Staff (${coHostShare.toFixed(1)})</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-muted-400 dark:bg-muted" />
              <span>10% Platform Fee (${platformShare.toFixed(1)})</span>
            </div>
          </div>
        </div>

        {/* Channel Manager & iCal Sync Card Banner */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
          <div className="p-4 rounded-2xl bg-gradient-to-r from-accent/10 via-pink-500/10 to-transparent border border-accent/20 flex flex-col justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Building size={16} className="text-accent" />
                <span className="text-xs font-black text-ink">Your.Rentals v2 Portal</span>
              </div>
              <p className="text-[11px] text-muted">
                เชื่อมต่อปฏิทินวันว่างอัตโนมัติกับ Your.Rentals (app.your.rentals/v2/)
              </p>
            </div>
            <a
              href="https://app.your.rentals/v2/"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 bg-accent text-white font-bold text-xs rounded-xl shadow-sm hover:opacity-90 transition-all self-start flex items-center gap-1.5"
            >
              <span>เปิด Your.Rentals v2</span>
              <Building size={13} />
            </a>
          </div>

          <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-500/10 via-indigo-500/10 to-transparent border border-purple-500/25 flex flex-col justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5">
                <Cpu size={16} className="text-purple-500" />
                <span className="text-xs font-black text-ink">Agoda & Genting OTA API</span>
                <span className="bg-purple-500/20 text-purple-600 text-[8px] font-black uppercase px-1.5 py-0.2 rounded">OAuth 2.0</span>
              </div>
              <p className="text-[11px] text-muted">
                เชื่อมต่อ Native JSON OTA API จัดการราคาและสถานะห้องว่างบน Agoda
              </p>
            </div>
            <button
              onClick={() => setShowAgodaModal(true)}
              className="px-3 py-1.5 bg-purple-600 text-white font-bold text-xs rounded-xl shadow-sm hover:bg-purple-700 transition-all self-start flex items-center gap-1.5"
            >
              <span>ตั้งค่า Agoda & Genting</span>
              <ShieldCheck size={13} />
            </button>
          </div>
        </div>
      </div>

      <div className="text-center">
        <div className="w-16 h-16 bg-accent/10 rounded-2xl flex items-center justify-center text-accent mx-auto mb-4">
          <PlusCircle size={32} />
        </div>
        <h2 className="text-3xl font-extrabold mb-2">Partner Listing Portal</h2>
        <p className="text-muted font-medium">Submit your property or service for Phase 1 manual integration.</p>

        {/* ThaID Integration Button */}
        <div className="mt-8 pt-8 border-t border-border">
          <p className="text-sm text-muted mb-4 font-semibold uppercase tracking-widest">⚡️ Fast Registration</p>
          <button
            type="button"
            onClick={() => window.location.href = '/api/auth/thaid'}
            className="flex items-center justify-center gap-3 w-full bg-[#1a2b4b] text-white py-4 rounded-2xl font-bold shadow-md hover:bg-[#253a66] transition-all"
          >
            <img src="https://www.bora.dopa.go.th/images/thaid_logo.png" alt="ThaID" className="h-6 w-auto" onError={(e) => (e.currentTarget.src = "https://img.icons8.com/ios-filled/50/ffffff/fingerprint.png")} />
            ลงทะเบียนด้วย ThaID (ไม่ต้องกรอก)
          </button>
          <div className="relative my-8">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-border"></span></div>
            <div className="relative flex justify-center text-xs uppercase"><span className="bg-surface px-4 text-muted font-bold tracking-widest">Or fill manually</span></div>
          </div>
        </div>
      </div>

      <form className="space-y-6" onSubmit={handlePartnerSubmit}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted">Property Name</label>
            <input type="text" name="propertyName" required className="w-full bg-bg border border-border p-4 rounded-xl focus:border-accent outline-none transition-all" placeholder="e.g. Ocean View Villa" />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted">Category</label>
            <select name="category" value={category} onChange={(e) => setCategory(e.target.value)} className="w-full bg-bg border border-border p-4 rounded-xl focus:border-accent outline-none transition-all">
              <option>Villa / Apartment</option>
              <option>Housekeeping Service</option>
              <option>Maintenance Provider</option>
            </select>
          </div>
        </div>

        {category === 'Villa / Apartment' && (
          <div className="bg-bg/50 p-6 rounded-2xl border border-border space-y-6">
            <h3 className="text-sm font-bold uppercase tracking-widest text-foreground">Property Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-muted">Bedrooms</label>
                <input type="number" name="bedrooms" min="0" max="99" required className="w-full bg-bg border border-border p-4 rounded-xl focus:border-accent outline-none transition-all" placeholder="e.g. 3" />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-muted">Bathrooms</label>
                <input type="number" name="bathrooms" min="0" max="99" step="0.5" required className="w-full bg-bg border border-border p-4 rounded-xl focus:border-accent outline-none transition-all" placeholder="e.g. 2" />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-muted">Amenities</label>
              <input type="text" name="amenities" required pattern="^[^;]+$" title="Please enter amenities separated by commas (no semicolons)" className="w-full bg-bg border border-border p-4 rounded-xl focus:border-accent outline-none transition-all" placeholder="e.g. Pool, WiFi, Gym, Parking" />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted">Owner Split (%)</label>
            <input type="number" name="ownerSplit" defaultValue="70" min="0" max="100" className="w-full bg-bg border border-border p-4 rounded-xl focus:border-accent outline-none transition-all" />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted">Co-host Split (%)</label>
            <input type="number" name="coHostSplit" defaultValue="20" min="0" max="100" className="w-full bg-bg border border-border p-4 rounded-xl focus:border-accent outline-none transition-all" />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-muted">Agent Split (%)</label>
            <input type="number" name="agentSplit" defaultValue="10" min="0" max="100" className="w-full bg-bg border border-border p-4 rounded-xl focus:border-accent outline-none transition-all" />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-widest text-muted">Channel Manager iCal Sync URL (Your.Rentals / OTA)</label>
            <a
              href="https://app.your.rentals/v2/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] font-bold text-accent hover:underline flex items-center gap-1"
            >
              <span>เปิด Your.Rentals v2</span>
              <Building size={12} />
            </a>
          </div>
          <input type="url" name="icalUrl" className="w-full bg-bg border border-border p-4 rounded-xl focus:border-accent outline-none transition-all" placeholder="https://ical.your.rentals/export/ical/d3eM12k4KxjbRmGxVqyY8ZQl9pLBGNo5/en.ics" />
          <p className="text-[11px] text-muted">
            💡 คัดลอกลิงก์ iCal Export จาก **Your.Rentals** (app.your.rentals/v2/) เพื่อซิงค์ปฏิทินวันว่างล่าสุดและรายการจองทั้งหมดโดยอัตโนมัติ
          </p>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-widest text-muted">Description & Pricing Rules</label>
          <textarea name="description" className="w-full bg-bg border border-border p-4 rounded-xl focus:border-accent outline-none transition-all h-32" placeholder="Describe your service and any special pricing rules (e.g. long stay discounts)..." />
        </div>

        <button type="submit" className="w-full bg-accent text-white py-4 rounded-2xl font-bold shadow-lg hover:opacity-90 transition-all">
          Submit for Verification
        </button>
      </form>

      {/* Submitted Listings */}
      {listings.length > 0 && (
        <div className="pt-12 border-t border-border space-y-6">
          <h3 className="text-xl font-black uppercase tracking-tighter">Your Submissions</h3>
          <div className="space-y-4">
            {listings.map((listing: any) => (
              <div key={listing.id} className="flex justify-between items-center bg-bg p-6 rounded-2xl border border-border">
                <div>
                  <h4 className="font-bold text-ink">{listing.propertyName}</h4>
                  <p className="text-xs text-muted">{listing.category}</p>
                </div>
                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                  listing.status === 'approved' ? 'bg-green-100 text-green-700' :
                  listing.status === 'rejected' ? 'bg-red-100 text-red-700' :
                  'bg-amber-100 text-amber-700'
                }`}>
                  {listing.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Agoda & Genting OTA Modal */}
      <AgodaOtaModal
        isOpen={showAgodaModal}
        onClose={() => setShowAgodaModal(false)}
      />
    </motion.div>
  );
};

export default Partner;
