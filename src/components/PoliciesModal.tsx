import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Shield, Clock, DollarSign, Users, FileText, CheckCircle, HelpCircle } from 'lucide-react';

interface PoliciesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PoliciesModal: React.FC<PoliciesModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'booking' | 'payment' | 'providers' | 'privacy'>('booking');

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-surface border border-border w-full max-w-4xl h-[85vh] rounded-[32px] overflow-hidden flex flex-col shadow-2xl"
        >
          {/* Header */}
          <div className="p-6 border-b border-border flex justify-between items-center bg-bg">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-accent/10 text-accent flex items-center justify-center">
                <Shield size={20} />
              </div>
              <div>
                <h2 className="text-xl font-black text-ink">TERA SERVICES AI</h2>
                <p className="text-[10px] text-muted uppercase font-black tracking-widest">Ecosystem Policies & Terms of Service</p>
              </div>
            </div>
            <button 
              onClick={onClose}
              className="w-10 h-10 rounded-xl hover:bg-bg border border-border flex items-center justify-center transition-colors text-muted hover:text-ink"
            >
              <X size={18} />
            </button>
          </div>

          {/* Body Split */}
          <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
            {/* Sidebar Tabs */}
            <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-border bg-bg/50 p-4 space-y-2 flex md:flex-col overflow-x-auto md:overflow-x-visible">
              <button
                onClick={() => setActiveTab('booking')}
                className={`w-full text-left px-4 py-3 rounded-xl flex items-center gap-3 text-xs font-bold transition-all whitespace-nowrap ${
                  activeTab === 'booking' ? 'bg-accent text-white font-black' : 'text-muted hover:bg-bg hover:text-ink'
                }`}
              >
                <Clock size={16} />
                <span>1. Booking & Cancel (นโยบายการจอง)</span>
              </button>

              <button
                onClick={() => setActiveTab('payment')}
                className={`w-full text-left px-4 py-3 rounded-xl flex items-center gap-3 text-xs font-bold transition-all whitespace-nowrap ${
                  activeTab === 'payment' ? 'bg-accent text-white font-black' : 'text-muted hover:bg-bg hover:text-ink'
                }`}
              >
                <DollarSign size={16} />
                <span>2. Payment & Splits (การเงิน)</span>
              </button>

              <button
                onClick={() => setActiveTab('providers')}
                className={`w-full text-left px-4 py-3 rounded-xl flex items-center gap-3 text-xs font-bold transition-all whitespace-nowrap ${
                  activeTab === 'providers' ? 'bg-accent text-white font-black' : 'text-muted hover:bg-bg hover:text-ink'
                }`}
              >
                <Users size={16} />
                <span>3. Provider Rules (ผู้ให้บริการ)</span>
              </button>

              <button
                onClick={() => setActiveTab('privacy')}
                className={`w-full text-left px-4 py-3 rounded-xl flex items-center gap-3 text-xs font-bold transition-all whitespace-nowrap ${
                  activeTab === 'privacy' ? 'bg-accent text-white font-black' : 'text-muted hover:bg-bg hover:text-ink'
                }`}
              >
                <FileText size={16} />
                <span>4. Privacy & Safety (ความปลอดภัย)</span>
              </button>
            </div>

            {/* Content Area */}
            <div className="flex-1 p-8 overflow-y-auto space-y-6">
              {activeTab === 'booking' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-xl font-black text-ink mb-1">1. Reservation & Cancellation Policies</h3>
                    <p className="text-xs text-muted font-bold uppercase tracking-widest">นโยบายการจอง การยกเลิก และการยืนยันการรับบริการ</p>
                  </div>

                  <div className="space-y-4 text-sm text-ink/90 leading-relaxed">
                    <div className="p-4 bg-bg rounded-xl border border-border">
                      <h4 className="font-bold text-accent mb-2 flex items-center gap-2">
                        <CheckCircle size={16} />
                        Booking Confirmation (การจองและอนุมัติ)
                      </h4>
                      <p className="text-xs text-muted mb-2">
                        To guarantee high-end service standards in Phuket, all luxury accommodations, transport bookings, and wellness session assignments require full authentication.
                      </p>
                      <p className="text-xs text-muted">
                        การจองทุกรายการต้องการยืนยันตัวตนผู้ใช้ในระบบ เพื่อรักษามาตรฐานสูงสุดของพูลวิลล่าและบริการสุดพิเศษในภูเก็ต
                      </p>
                    </div>

                    <div className="p-4 bg-bg rounded-xl border border-border">
                      <h4 className="font-bold text-accent mb-2 flex items-center gap-2">
                        <Clock size={16} />
                        Cancellation Window (กรอบเวลายกเลิกบริการ)
                      </h4>
                      <ul className="list-disc list-inside text-xs text-muted space-y-1">
                        <li><strong>More than 24 Hours:</strong> Full refund or hassle-free schedule amendment via Intella AI. (ยกเลิกก่อน 24 ชั่วโมง: คืนเงินเต็มจำนวนหรือเลื่อนนัดหมายได้โดยไม่มีค่าธรรมเนียม)</li>
                        <li><strong>Within 24 Hours:</strong> A 50% reservation hold fee is deducted to compensate assigned professionals. (ยกเลิกภายใน 24 ชั่วโมง: หัก 50% ของค่าบริการเพื่อชดเชยการจองคิวของพนักงาน)</li>
                        <li><strong>No-show:</strong> Non-refundable. (ไม่เข้ารับบริการโดยไม่แจ้งล่วงหน้า: สงวนสิทธิ์ในการคืนเงิน)</li>
                      </ul>
                    </div>

                    <div className="p-4 bg-bg rounded-xl border border-border">
                      <h4 className="font-bold text-accent mb-2 flex items-center gap-2">
                        <HelpCircle size={16} />
                        Rescheduling (การเปลี่ยนเวลา)
                      </h4>
                      <p className="text-xs text-muted">
                        Customers can dynamically adjust schedules directly with our AI Concierge, subject to provider availability.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'payment' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-xl font-black text-ink mb-1">2. Payment & Smart Splits Rules</h3>
                    <p className="text-xs text-muted font-bold uppercase tracking-widest">ระบบธุรกรรมและการจัดสรรรายได้แบบอัจฉริยะ</p>
                  </div>

                  <div className="space-y-4 text-sm text-ink/90 leading-relaxed">
                    <div className="p-5 bg-bg rounded-xl border border-border space-y-2">
                      <h4 className="font-bold text-success flex items-center gap-2">
                        <DollarSign size={16} />
                        Smart Multi-Party Split (ระบบแบ่งเงินอัตโนมัติ)
                      </h4>
                      <p className="text-xs text-muted">
                        All transactions on the TERA SERVICES platform are secured with smart blockchain-inspired financial logic:
                      </p>
                      <div className="grid grid-cols-3 gap-3 my-2 text-center">
                        <div className="bg-surface p-2 border border-border rounded-lg">
                          <p className="text-lg font-black text-success">70%</p>
                          <p className="text-[9px] text-muted uppercase font-bold">Property/Business Owner</p>
                        </div>
                        <div className="bg-surface p-2 border border-border rounded-lg">
                          <p className="text-lg font-black text-accent">20%</p>
                          <p className="text-[9px] text-muted uppercase font-bold">On-Site Dispatch Staff</p>
                        </div>
                        <div className="bg-surface p-2 border border-border rounded-lg">
                          <p className="text-lg font-black text-ink">10%</p>
                          <p className="text-[9px] text-muted uppercase font-bold">TERA Platform Fee</p>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 bg-bg rounded-xl border border-border">
                      <h4 className="font-bold text-accent mb-2">Secure Escrow Protection</h4>
                      <p className="text-xs text-muted">
                        Payments remain safely escrowed in the ecosystem until the on-site staff checks in and clicks "Complete Job". Once validated, payouts are instantly dispatched to partners and provider wallets.
                      </p>
                      <p className="text-xs text-muted mt-2">
                        ยอดชำระจะถูกพักไว้ในระบบอย่างปลอดภัย จนกว่าผู้ให้บริการจะยืนยันการสิ้นสุดการบริการ (Check-in/Out) เพื่อป้องกันความเสี่ยงของทุกฝ่าย
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'providers' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-xl font-black text-ink mb-1">3. Provider & Partner Code of Conduct</h3>
                    <p className="text-xs text-muted font-bold uppercase tracking-widest">กฎเกณฑ์และมาตรฐานของผู้รับงานและพันธมิตร</p>
                  </div>

                  <div className="space-y-4 text-sm text-ink/90 leading-relaxed">
                    <div className="p-4 bg-bg rounded-xl border border-border">
                      <h4 className="font-bold text-accent mb-2">Vetting & Verification (การคัดกรองประวัติ)</h4>
                      <p className="text-xs text-muted">
                        All chefs, massage therapists, private drivers, and babysitters under TERA must pass multi-level background checks and carry valid certifications.
                      </p>
                      <p className="text-xs text-muted mt-1 font-bold">
                        ผู้ปฏิบัติงานทุกคน (เทรนเนอร์ เชฟ พี่เลี้ยงเด็ก คนขับรถ และสปา) ต้องผ่านการตรวจสอบประวัติอาชญากรรมและได้รับใบรับรองถูกต้อง
                      </p>
                    </div>

                    <div className="p-4 bg-bg rounded-xl border border-border">
                      <h4 className="font-bold text-accent mb-2">Punctuality & Ratings (คะแนนและเวลาปฏิบัติงาน)</h4>
                      <p className="text-xs text-muted">
                        Providers must check in 15 minutes before the booking time using the Provider Portal. Consistently maintaining a 4.5+ star rating secures higher dispatch preference in the Phuket premium cluster.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'privacy' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-xl font-black text-ink mb-1">4. Data Privacy & Ecosystem Safety</h3>
                    <p className="text-xs text-muted font-bold uppercase tracking-widest">การคุ้มครองข้อมูลส่วนบุคคลและความปลอดภัยระดับสากล</p>
                  </div>

                  <div className="space-y-4 text-sm text-ink/90 leading-relaxed">
                    <div className="p-4 bg-bg rounded-xl border border-border">
                      <h4 className="font-bold text-accent mb-1">GDPR & PDPA Compliance (การคุ้มครองข้อมูลส่วนบุคคล)</h4>
                      <p className="text-xs text-muted">
                        We encrypt your location, contact data, booking logs, and payment details. We never sell personal lifestyle preferences to advertising syndicates.
                      </p>
                    </div>

                    <div className="p-4 bg-bg rounded-xl border border-border">
                      <h4 className="font-bold text-accent mb-1">AI Safety (ความปลอดภัยในการใช้ AI)</h4>
                      <p className="text-xs text-muted">
                        Conversations with Tera AI are used strictly to optimize booking dispatching and personalize local recommendations.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="p-6 border-t border-border bg-bg flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-muted">
            <span className="font-mono">Secure Core Version 2.4 (Encrypted SSL)</span>
            <button 
              onClick={onClose}
              className="w-full sm:w-auto px-6 py-2.5 bg-accent hover:opacity-90 text-white font-bold rounded-xl transition-all"
            >
              I Accept TERA Terms (ฉันยอมรับเงื่อนไข)
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default PoliciesModal;
