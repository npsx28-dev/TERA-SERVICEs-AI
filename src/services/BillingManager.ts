import { db, auth } from '../firebase';
import { doc, updateDoc, setDoc, serverTimestamp } from 'firebase/firestore';

export interface SubscriptionProduct {
  id: string;
  name: string;
  type: 'subscription' | 'one_time';
  description: string;
  basePriceTHB: number;
  regionalPrices: Record<string, { currency: string; priceFormatted: string; amount: number }>;
  features: string[];
}

export type BillingConnectionState = 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'CLOSED';

export interface PurchaseResult {
  purchaseToken: string;
  productId: string;
  orderId: string;
  status: 'PURCHASED' | 'PENDING' | 'CANCELLED';
  purchaseTime: number;
  acknowledged: boolean;
}

class BillingManager {
  private static instance: BillingManager;
  private connectionState: BillingConnectionState = 'DISCONNECTED';
  private pendingPurchasesEnabled: boolean = false;
  private connectionListeners: Array<(state: BillingConnectionState) => void> = [];
  private purchaseListeners: Array<(purchase: PurchaseResult) => void> = [];

  // Regional Subscription Products
  private products: SubscriptionProduct[] = [
    {
      id: 'tera_vip_monthly',
      name: 'TERA VIP Pass',
      type: 'subscription',
      description: 'Unlock 24/7 AI Lifestyle Concierge, Priority Smart Booking & Exclusive Rewards',
      basePriceTHB: 299,
      regionalPrices: {
        TH: { currency: 'THB', priceFormatted: '฿299 /เดือน', amount: 299 },
        US: { currency: 'USD', priceFormatted: '$8.99 /mo', amount: 8.99 },
        JP: { currency: 'JPY', priceFormatted: '¥1,350 /月', amount: 1350 },
        SG: { currency: 'SGD', priceFormatted: 'S$12.50 /mo', amount: 12.50 },
      },
      features: [
        'Unlimited AI Voice Assistant Queries',
        'VIP Airport Fast-Track & Butler Requests',
        '0% Service Fee on Property & Yacht Bookings',
        'Dedicated Human Concierge Override'
      ]
    },
    {
      id: 'tera_partner_pro',
      name: 'TERA Partner Pro Tier',
      type: 'subscription',
      description: 'Full Smart-Contract Listing, Multi-Property Dashboard & Instant Split Settlements',
      basePriceTHB: 990,
      regionalPrices: {
        TH: { currency: 'THB', priceFormatted: '฿990 /เดือน', amount: 990 },
        US: { currency: 'USD', priceFormatted: '$29.99 /mo', amount: 29.99 },
        JP: { currency: 'JPY', priceFormatted: '¥4,500 /月', amount: 4500 },
        SG: { currency: 'SGD', priceFormatted: 'S$39.90 /mo', amount: 39.90 },
      },
      features: [
        'Unlimited Luxury Property & Asset Listings',
        'Real-time Occupancy & Price Yield Analytics',
        'Automated QR & WebAuthn Guest Verification',
        '24-Hour Settlement to Local Bank Account'
      ]
    },
    {
      id: 'tera_provider_elite',
      name: 'TERA Service Provider Elite',
      type: 'subscription',
      description: 'Priority Concierge Dispatch, Custom Service Catalogs & Direct Client Messaging',
      basePriceTHB: 590,
      regionalPrices: {
        TH: { currency: 'THB', priceFormatted: '฿590 /เดือน', amount: 590 },
        US: { currency: 'USD', priceFormatted: '$17.99 /mo', amount: 17.99 },
        JP: { currency: 'JPY', priceFormatted: '¥2,700 /月', amount: 2700 },
        SG: { currency: 'SGD', priceFormatted: 'S$24.90 /mo', amount: 24.90 },
      },
      features: [
        'Top-Ranked AI Concierge Dispatch Recommendation',
        'Custom Service Packages (Spa, Chauffeur, Yacht)',
        'Direct Client Chat & Real-Time GPS Dispatch',
        'Guaranteed Escrow Protection'
      ]
    }
  ];

  private constructor() {
    // Automatically enable pending purchases by default to support regional payments (PromptPay, Convenience Stores)
    this.enablePendingPurchases();
  }

  public static getInstance(): BillingManager {
    if (!BillingManager.instance) {
      BillingManager.instance = new BillingManager();
    }
    return BillingManager.instance;
  }

  /**
   * Configures the BillingClient to support pending purchases (e.g. PromptPay, cash or delayed bank transfers)
   * Corresponds to billingClientBuilder.enablePendingPurchases() in Google Play Billing Library.
   */
  public enablePendingPurchases(): void {
    this.pendingPurchasesEnabled = true;
    console.log('[BillingManager] Pending purchases enabled for regional payment support.');
  }

  public isPendingPurchasesEnabled(): boolean {
    return this.pendingPurchasesEnabled;
  }

  public getConnectionState(): BillingConnectionState {
    return this.connectionState;
  }

  /**
   * Connects to the billing service client.
   * Corresponds to billingClient.startConnection(BillingClientStateListener)
   */
  public startBillingConnection(
    onConnected?: () => void,
    onError?: (error: string) => void
  ): void {
    if (this.connectionState === 'CONNECTED') {
      if (onConnected) onConnected();
      return;
    }

    this.updateConnectionState('CONNECTING');

    // Simulate async Google Play / Payment Gateway handshake
    setTimeout(() => {
      if (!this.pendingPurchasesEnabled) {
        console.warn('[BillingManager] Warning: startBillingConnection called without enablePendingPurchases(). Enabling automatically.');
        this.enablePendingPurchases();
      }

      this.updateConnectionState('CONNECTED');
      console.log('[BillingManager] Billing client connected successfully with regional pricing support.');
      if (onConnected) onConnected();
    }, 600);
  }

  public endConnection(): void {
    this.updateConnectionState('CLOSED');
    console.log('[BillingManager] Billing client connection closed.');
  }

  public addConnectionListener(listener: (state: BillingConnectionState) => void): () => void {
    this.connectionListeners.push(listener);
    listener(this.connectionState);
    return () => {
      this.connectionListeners = this.connectionListeners.filter((l) => l !== listener);
    };
  }

  public addPurchaseListener(listener: (purchase: PurchaseResult) => void): () => void {
    this.purchaseListeners.push(listener);
    return () => {
      this.purchaseListeners = this.purchaseListeners.filter((l) => l !== listener);
    };
  }

  public getAvailableProducts(): SubscriptionProduct[] {
    return this.products;
  }

  public getProductById(id: string): SubscriptionProduct | undefined {
    return this.products.find((p) => p.id === id);
  }

  /**
   * Initiates a purchase for a subscription or item.
   * Supports instant or pending purchases (e.g., PromptPay / Regional Bank Transfer)
   */
  public async launchBillingFlow(
    productId: string,
    paymentMethod: 'credit_card' | 'promptpay' | 'passkey_biometric' = 'promptpay'
  ): Promise<PurchaseResult> {
    if (this.connectionState !== 'CONNECTED') {
      await new Promise<void>((resolve, reject) => {
        this.startBillingConnection(
          () => resolve(),
          (err) => reject(new Error(err))
        );
      });
    }

    const product = this.getProductById(productId);
    if (!product) {
      throw new Error(`Product ${productId} not found`);
    }

    const isPending = paymentMethod === 'promptpay';
    const orderId = `TERA_ORD_${Date.now()}_${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const purchaseToken = `token_${Math.random().toString(36).substring(2, 12)}`;

    const result: PurchaseResult = {
      productId,
      orderId,
      purchaseToken,
      status: isPending ? 'PENDING' : 'PURCHASED',
      purchaseTime: Date.now(),
      acknowledged: !isPending
    };

    // If user is authenticated, sync subscription status to Firestore
    const user = auth?.currentUser;
    if (user && db) {
      try {
        const userRef = doc(db, 'users', user.uid);
        await setDoc(
          userRef,
          {
            subscription: {
              productId,
              productName: product.name,
              status: result.status,
              updatedAt: serverTimestamp(),
              orderId,
              purchaseToken,
            },
          },
          { merge: true }
        );
      } catch (err) {
        console.warn('[BillingManager] Failed to update user subscription in Firestore:', err);
      }
    }

    // Broadcast purchase event
    this.purchaseListeners.forEach((listener) => listener(result));

    return result;
  }

  /**
   * Confirms/completes a pending purchase (e.g., after PromptPay payment verification)
   */
  public async completePendingPurchase(orderId: string, productId: string): Promise<PurchaseResult> {
    const result: PurchaseResult = {
      productId,
      orderId,
      purchaseToken: `token_verified_${orderId}`,
      status: 'PURCHASED',
      purchaseTime: Date.now(),
      acknowledged: true
    };

    const user = auth?.currentUser;
    if (user && db) {
      try {
        const userRef = doc(db, 'users', user.uid);
        await updateDoc(userRef, {
          'subscription.status': 'PURCHASED',
          'subscription.acknowledged': true,
          'subscription.verifiedAt': serverTimestamp(),
        });
      } catch (err) {
        console.warn('[BillingManager] Failed to acknowledge pending purchase in Firestore:', err);
      }
    }

    this.purchaseListeners.forEach((listener) => listener(result));
    return result;
  }

  private updateConnectionState(newState: BillingConnectionState): void {
    this.connectionState = newState;
    this.connectionListeners.forEach((listener) => listener(newState));
  }
}

export const billingManager = BillingManager.getInstance();
export default billingManager;
