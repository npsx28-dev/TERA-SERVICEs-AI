import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Crown, CheckCircle2, ShieldCheck, Zap, Globe, QrCode, CreditCard, Fingerprint, Sparkles, AlertCircle, RefreshCw, Layers } from 'lucide-react';
import billingManager, { SubscriptionProduct, BillingConnectionState, PurchaseResult } from '../services/BillingManager';

interface SubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  userRole?: string;
}

const SubscriptionModal: React.FC<SubscriptionModalProps> = ({ isOpen, onClose }) => {
  const [selectedRegion, setSelectedRegion] = useState<'TH' | 'US' | 'SG' | 'JP'>('TH');
  const [selectedProduct, setSelectedProduct] = useState<SubscriptionProduct | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'promptpay' | 'credit_card' | 'passkey_biometric'>('promptpay');
  const [connectionState, setConnectionState] = useState<BillingConnectionState>('DISCONNECTED');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [purchaseSuccess, setPurchaseSuccess] = useState<PurchaseResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const products = billingManager.getAvailableProducts();

  useEffect(() => {
    if (isOpen) {
      // Connect to Billing Client using startBillingConnection
      billingManager.startBillingConnection(
        () => {
          setConnectionState(billingManager.getConnectionState());
        },
        (err) => {
          setErrorMsg(err);
        }
      );

      // Select default product
      if (products.length > 0 && !selectedProduct) {
        setSelectedProduct(products[0]);
      }
      setPurchaseSuccess(null);
      setErrorMsg(null);
    }

    const unsubscribe = billingManager.addConnectionListener((state) => {
      setConnectionState(state);
    });

    return () => {
      unsubscribe();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubscribe = async () => {
    if (!selectedProduct) return;

    setIsProcessing(true);
    setErrorMsg(null);

    try {
      // Launch billing flow with BillingManager
      const result = await billingManager.launchBillingFlow(selectedProduct.id, paymentMethod);
      setPurchaseSuccess(result);
    } catch (err: any) {
      console.error('Subscription error:', err);
      setErrorMsg(err.message || 'Billing connection failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmPendingPayment = async () => {
    if (!purchaseSuccess) return;
    setIsProcessing(true);
    try {
      const completed = await billingManager.completePendingPurchase(purchaseSuccess.orderId, purchaseSuccess.productId);
      setPurchaseSuccess(completed);
    } catch (err: any) {
      setErrorMsg(err.message || 'Payment confirmation failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-surface border border-border w-full max-w-3xl rounded-[32px] overflow-hidden flex flex-col shadow-2xl max-h-[90vh]"
        >
          {/* Header */}
          <div className="p-6 border-b border-border flex justify-between items-center bg-gradient-to-r from-bg via-surface to-bg">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-accent to-pink-500 text-white flex items-center justify-center shadow-lg">
                <Crown size={22} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-black text-ink">TERA Ecosystem Subscriptions</h2>
                  <span className="bg-emerald-500/10 text-emerald-600 text-[10px] font-bold px-2.5 py-0.5 rounded-full border border-emerald-500/20 flex items-center gap-1">
                    <ShieldCheck size={12} /> Google Billing Connected
                  </span>
                </div>
                <p className="text-[11px] text-muted font-bold tracking-wide">
                  Regional Pricing • In-App Pending Purchase Support • VIP Benefits
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-10 h-10 rounded-xl hover:bg-bg border border-border flex items-center justify-center transition-colors text-muted hover:text-ink"
            >
              <X size={18} />
            </button>
          </div>

          {/* Region & Connection Bar */}
          <div className="px-6 py-3 bg-bg/80 border-b border-border flex flex-wrap items-center justify-between gap-3 text-xs">
            {/* Region Selector */}
            <div className="flex items-center gap-2">
              <Globe size={14} className="text-accent" />
              <span className="font-bold text-muted">ราคาประจำภูมิภาค:</span>
              <div className="flex bg-surface border border-border rounded-lg p-0.5">
                {(['TH', 'US', 'SG', 'JP'] as const).map((reg) => (
                  <button
                    key={reg}
                    onClick={() => setSelectedRegion(reg)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold transition-all ${
                      selectedRegion === reg
                        ? 'bg-accent text-white shadow-sm'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    {reg === 'TH' ? '🇹🇭 THB' : reg === 'US' ? '🇺🇸 USD' : reg === 'SG' ? '🇸🇬 SGD' : '🇯🇵 JPY'}
                  </button>
                ))}
              </div>
            </div>

            {/* Connection Status Indicator */}
            <div className="flex items-center gap-2 text-[11px] font-semibold">
              <span className="text-muted">Client Status:</span>
              {connectionState === 'CONNECTED' ? (
                <span className="text-emerald-500 font-bold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> Connected (Pending Active)
                </span>
              ) : connectionState === 'CONNECTING' ? (
                <span className="text-amber-500 font-bold flex items-center gap-1">
                  <RefreshCw size={12} className="animate-spin" /> Connecting...
                </span>
              ) : (
                <button
                  onClick={() => billingManager.startBillingConnection()}
                  className="text-accent font-bold underline hover:opacity-80"
                >
                  Connect Billing Client
                </button>
              )}
            </div>
          </div>

          {/* Main Body Content */}
          <div className="p-6 overflow-y-auto space-y-6 flex-1">
            {purchaseSuccess ? (
              /* Purchase Success / Pending View */
              <div className="p-8 bg-gradient-to-b from-surface via-bg to-surface border border-border rounded-2xl flex flex-col items-center text-center space-y-4">
                {purchaseSuccess.status === 'PURCHASED' ? (
                  <>
                    <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shadow-lg animate-bounce">
                      <CheckCircle2 size={38} />
                    </div>
                    <div>
                      <h3 className="text-xl font-black text-ink">สมัครสมาชิกสำเร็จ!</h3>
                      <p className="text-xs text-muted mt-1">
                        Order ID: <span className="font-mono text-ink font-bold">{purchaseSuccess.orderId}</span>
                      </p>
                    </div>
                    <div className="p-4 bg-surface border border-border rounded-xl text-left w-full max-w-md text-xs space-y-2">
                      <div className="flex justify-between">
                        <span className="text-muted">แพ็กเกจ:</span>
                        <span className="font-bold text-ink">{selectedProduct?.name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted">สถานะ:</span>
                        <span className="font-bold text-emerald-500">Active (ยืนยันแล้ว)</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted">Token:</span>
                        <span className="font-mono text-[10px] text-muted">{purchaseSuccess.purchaseToken}</span>
                      </div>
                    </div>
                    <button
                      onClick={onClose}
                      className="px-6 py-3 bg-accent text-white font-bold text-xs rounded-xl shadow-md hover:opacity-90 transition-all"
                    >
                      เริ่มใช้งานสิทธิพิเศษทันที
                    </button>
                  </>
                ) : (
                  <>
                    <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shadow-lg">
                      <QrCode size={36} />
                    </div>
                    <div>
                      <h3 className="text-xl font-black text-ink">รอการชำระเงิน (Pending Purchase)</h3>
                      <p className="text-xs text-muted mt-1">
                        รองรับ PromptPay / Bank Transfer ตามที่กำหนดใน <code className="text-accent font-bold">enablePendingPurchases()</code>
                      </p>
                    </div>

                    <div className="p-4 bg-white rounded-xl border border-slate-200 text-center space-y-3">
                      <div className="text-xs font-bold text-slate-800">
                        สแกนชำระเงินด้วย PromptPay ({selectedProduct?.regionalPrices[selectedRegion]?.priceFormatted})
                      </div>
                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg inline-block">
                        <QrCode size={130} className="text-slate-800 mx-auto" />
                      </div>
                      <p className="text-[10px] text-slate-500">
                        Order Token: {purchaseSuccess.orderId}
                      </p>
                    </div>

                    <button
                      onClick={handleConfirmPendingPayment}
                      disabled={isProcessing}
                      className="px-6 py-3 bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold text-xs rounded-xl shadow-md hover:opacity-90 transition-all flex items-center gap-2 disabled:opacity-50"
                    >
                      {isProcessing ? <RefreshCw size={14} className="animate-spin" /> : <CheckCircle2 size={16} />}
                      <span>จำลองการยืนยันชำระเงิน PromptPay</span>
                    </button>
                  </>
                )}
              </div>
            ) : (
              /* Plan Selection & Payment Method */
              <div className="space-y-6">
                {/* Plan Selector Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {products.map((prod) => {
                    const priceInfo = prod.regionalPrices[selectedRegion] || prod.regionalPrices['TH'];
                    const isSelected = selectedProduct?.id === prod.id;

                    return (
                      <div
                        key={prod.id}
                        onClick={() => setSelectedProduct(prod)}
                        className={`p-5 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between relative ${
                          isSelected
                            ? 'bg-gradient-to-b from-surface via-bg to-surface border-accent shadow-lg ring-2 ring-accent/30'
                            : 'bg-bg/50 border-border hover:border-border/80 hover:bg-surface/50'
                        }`}
                      >
                        {isSelected && (
                          <div className="absolute -top-3 right-4 bg-accent text-white text-[9px] font-black uppercase px-2.5 py-0.5 rounded-full shadow-sm flex items-center gap-1">
                            <Sparkles size={10} /> Selected
                          </div>
                        )}

                        <div>
                          <p className="text-xs font-black uppercase tracking-widest text-accent mb-1">
                            {prod.name}
                          </p>
                          <div className="text-2xl font-black text-ink my-1">
                            {priceInfo.priceFormatted}
                          </div>
                          <p className="text-[11px] text-muted leading-relaxed mb-4">
                            {prod.description}
                          </p>

                          <ul className="space-y-2 text-xs text-ink/90">
                            {prod.features.map((feat, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <CheckCircle2 size={14} className="text-accent shrink-0 mt-0.5" />
                                <span className="text-[11px]">{feat}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Payment Method Selector */}
                <div className="p-4 bg-bg border border-border rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-ink">ช่องทางการชำระเงิน (Payment Methods)</p>
                    <span className="text-[10px] text-emerald-500 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full">
                      Pending Purchases Enabled
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <button
                      onClick={() => setPaymentMethod('promptpay')}
                      className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all ${
                        paymentMethod === 'promptpay'
                          ? 'bg-accent/10 border-accent text-accent shadow-sm'
                          : 'bg-surface border-border text-muted hover:text-ink'
                      }`}
                    >
                      <QrCode size={18} />
                      <span>PromptPay QR (Pending)</span>
                    </button>

                    <button
                      onClick={() => setPaymentMethod('passkey_biometric')}
                      className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all ${
                        paymentMethod === 'passkey_biometric'
                          ? 'bg-accent/10 border-accent text-accent shadow-sm'
                          : 'bg-surface border-border text-muted hover:text-ink'
                      }`}
                    >
                      <Fingerprint size={18} />
                      <span>Passkey / Biometric</span>
                    </button>

                    <button
                      onClick={() => setPaymentMethod('credit_card')}
                      className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all ${
                        paymentMethod === 'credit_card'
                          ? 'bg-accent/10 border-accent text-accent shadow-sm'
                          : 'bg-surface border-border text-muted hover:text-ink'
                      }`}
                    >
                      <CreditCard size={18} />
                      <span>Credit / Debit Card</span>
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-center gap-2">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* Checkout CTA */}
                <button
                  onClick={handleSubscribe}
                  disabled={isProcessing || !selectedProduct}
                  className="w-full bg-gradient-to-r from-accent via-pink-500 to-rose-500 hover:from-accent/90 hover:to-rose-600 text-white font-black text-sm py-4 px-6 rounded-2xl flex items-center justify-center gap-2 shadow-xl transition-all disabled:opacity-50"
                >
                  {isProcessing ? (
                    <>
                      <RefreshCw size={18} className="animate-spin" />
                      <span>Processing Billing Connection...</span>
                    </>
                  ) : (
                    <>
                      <Zap size={18} />
                      <span>
                        สมัครบริการ {selectedProduct?.name} ({selectedProduct?.regionalPrices[selectedRegion]?.priceFormatted})
                      </span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-border bg-bg text-[10px] text-muted flex items-center justify-between">
            <span>TERA Regional Billing Service • Auto-renews monthly • Cancel anytime</span>
            <span className="font-mono">Google Play Billing Client v6.0</span>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default SubscriptionModal;
