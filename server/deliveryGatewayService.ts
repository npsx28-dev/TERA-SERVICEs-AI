import fs from 'fs';
import path from 'path';

export type DeliveryChannelId =
  | 'tera_rider'
  | 'grab_delivery'
  | 'lineman_delivery'
  | 'foodpanda_delivery';

export type DeliveryOrderStatus =
  | 'pending'
  | 'confirmed'
  | 'in-progress'
  | 'completed'
  | 'cancelled';

export interface FoodDeliveryOrder {
  id: string;
  trackingCode: string;
  serviceId: string;
  serviceName: string;
  category: 'food_delivery';
  deliveryChannel: DeliveryChannelId;
  deliveryChannelLabel: string;
  restaurantName: string;
  orderItems: string;
  pickupLocation: string;
  dropoffLocation: string;
  vehicleType: 'motorbike' | 'car';
  customerEmail: string;
  partnerId?: string;
  amount: number;
  etaMinutes: number;
  status: DeliveryOrderStatus;
  assignedStaff?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryChannelConnectionStatus {
  channel: DeliveryChannelId;
  name: string;
  description: string;
  mode: 'live' | 'standby_simulated';
  status: 'connected' | 'standby_simulated';
  statusLabel: string;
  supportsDriverDispatch: boolean;
  supportsMerchantSync: boolean;
}

const DATA_DIR = path.join(process.cwd(), '.data');
const ORDERS_FILE = path.join(DATA_DIR, 'delivery-orders.json');

const ordersStore = new Map<string, FoodDeliveryOrder>();
let ordersLoaded = false;

const isConfiguredEnvValue = (value?: string): boolean => {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return !(
    normalized.length === 0 ||
    normalized === 'undefined' ||
    normalized === 'null' ||
    normalized === 'dummy' ||
    normalized.includes('placeholder') ||
    normalized.startsWith('your_')
  );
};

export const DELIVERY_CHANNEL_META: Record<
  DeliveryChannelId,
  { name: string; description: string }
> = {
  tera_rider: {
    name: 'TERA Rider Fleet',
    description: 'ไรเดอร์และคนขับในเครือ TERA สำหรับส่งอาหารถึงที่พักโดยตรง',
  },
  grab_delivery: {
    name: 'GrabFood & GrabExpress',
    description: 'เชื่อมต่อระบบรับงานส่งอาหารและเรียกรถส่งด่วนร่วมกับเครือข่าย Grab Partner',
  },
  lineman_delivery: {
    name: 'LINE MAN Delivery',
    description: 'ซิงค์ออเดอร์ร้านอาหารและจัดส่งผ่านไรเดอร์ LINE MAN',
  },
  foodpanda_delivery: {
    name: 'foodpanda Dispatch',
    description: 'รับออเดอร์และประสานงานคนขับส่งอาหารผ่านเครือข่าย foodpanda',
  },
};

function loadOrdersOnce() {
  if (ordersLoaded) return;
  ordersLoaded = true;
  try {
    if (fs.existsSync(ORDERS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8'));
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item.id === 'string') {
            ordersStore.set(item.id, item as FoodDeliveryOrder);
          }
        }
      }
    }
  } catch {
    // Non-fatal fallback if disk read fails
  }
}

function persistOrders() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const items = Array.from(ordersStore.values()).sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    );
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(items.slice(0, 200), null, 2), 'utf8');
  } catch {
    // Non-fatal in read-only environments
  }
}

function isChannelLive(channel: DeliveryChannelId): boolean {
  if (channel === 'tera_rider') return true;
  if (channel === 'grab_delivery') {
    return (
      isConfiguredEnvValue(process.env.GRAB_PARTNER_CLIENT_ID) &&
      isConfiguredEnvValue(process.env.GRAB_PARTNER_CLIENT_SECRET)
    );
  }
  if (channel === 'lineman_delivery') {
    return isConfiguredEnvValue(process.env.LINEMAN_API_KEY);
  }
  if (channel === 'foodpanda_delivery') {
    return isConfiguredEnvValue(process.env.FOODPANDA_API_KEY);
  }
  return false;
}

export function normalizeDeliveryChannel(raw: unknown): DeliveryChannelId {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (val === 'grab' || val === 'grab_delivery' || val === 'grabfood' || val === 'grabexpress') {
    return 'grab_delivery';
  }
  if (val === 'lineman' || val === 'lineman_delivery' || val === 'line_man') {
    return 'lineman_delivery';
  }
  if (val === 'foodpanda' || val === 'foodpanda_delivery') {
    return 'foodpanda_delivery';
  }
  return 'tera_rider';
}

export function getDeliveryGatewayStatus(): {
  gatewayProvider: string;
  channels: DeliveryChannelConnectionStatus[];
  activeOrderCount: number;
} {
  loadOrdersOnce();
  const channelIds: DeliveryChannelId[] = [
    'tera_rider',
    'grab_delivery',
    'lineman_delivery',
    'foodpanda_delivery',
  ];

  const channels: DeliveryChannelConnectionStatus[] = channelIds.map((channel) => {
    const live = isChannelLive(channel);
    const meta = DELIVERY_CHANNEL_META[channel];
    return {
      channel,
      name: meta.name,
      description: meta.description,
      mode: live ? 'live' : 'standby_simulated',
      status: live ? 'connected' : 'standby_simulated',
      statusLabel: live
        ? 'พร้อมใช้งาน (เชื่อมต่อสด)'
        : 'พร้อมเตรียมเชื่อม API (โหมดสแตนด์บาย)',
      supportsDriverDispatch: true,
      supportsMerchantSync: channel !== 'tera_rider',
    };
  });

  const activeOrderCount = Array.from(ordersStore.values()).filter(
    (o) => o.status !== 'completed' && o.status !== 'cancelled'
  ).length;

  return {
    gatewayProvider: 'TERA SERVICEs AI Delivery Dispatch Proxy',
    channels,
    activeOrderCount,
  };
}

export async function connectDeliveryChannelForPartner(params: {
  partnerId: string;
  channel: DeliveryChannelId;
  storeId: string;
  storeName?: string;
}): Promise<{
  success: boolean;
  channel: DeliveryChannelId;
  partnerId: string;
  propertyId: string;
  propertyName: string;
  mode: 'live' | 'standby_simulated';
  status: 'connected' | 'standby_simulated';
  statusLabel: string;
  friendlyMessage: string;
  lastSyncedAt: string;
}> {
  const live = isChannelLive(params.channel);
  const meta = DELIVERY_CHANNEL_META[params.channel];
  const mode: 'live' | 'standby_simulated' = live ? 'live' : 'standby_simulated';
  const status: 'connected' | 'standby_simulated' = live ? 'connected' : 'standby_simulated';
  const cleanName = (params.storeName || `${meta.name} (${params.storeId})`).trim();
  const syncedAt = new Date().toISOString();

  return {
    success: true,
    channel: params.channel,
    partnerId: params.partnerId,
    propertyId: params.storeId,
    propertyName: cleanName,
    mode,
    status,
    statusLabel: live
      ? 'พร้อมใช้งาน (เชื่อมต่อสด)'
      : 'เปิดใช้งานโหมดจำลอง / รอเชื่อม API Partner',
    friendlyMessage: live
      ? `เชื่อมต่อ ${meta.name} สำเร็จ พร้อมรับออเดอร์และกระจายงานไรเดอร์อัตโนมัติ`
      : `ลงทะเบียนช่องทาง ${meta.name} ผ่านระบบกลาง TERA เรียบร้อยแล้ว (โหมดพร้อมเชื่อม Partner API ทันทีเมื่อเปิด Production Key)`,
    lastSyncedAt: syncedAt,
  };
}

export function createFoodDeliveryOrder(input: {
  id?: string;
  serviceId?: string;
  serviceName?: string;
  deliveryChannel?: unknown;
  restaurantName?: string;
  orderItems?: string;
  pickupLocation?: string;
  dropoffLocation?: string;
  vehicleType?: string;
  customerEmail?: string;
  partnerId?: string;
  amount?: number;
}): FoodDeliveryOrder {
  loadOrdersOnce();
  const channel = normalizeDeliveryChannel(input.deliveryChannel);
  const channelMeta = DELIVERY_CHANNEL_META[channel];
  const now = new Date().toISOString();
  const orderId =
    typeof input.id === 'string' && input.id.trim()
      ? input.id.trim()
      : `fd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const trackingCode = `TERA-FD-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

  const cleanItems = (input.orderItems || 'ชุดอาหารไทยและเครื่องดื่มส่งถึงที่พัก').trim().slice(0, 300);
  const cleanRestaurant = (input.restaurantName || 'TERA Partner Kitchen & Local Spot').trim().slice(0, 140);
  const cleanDropoff = (input.dropoffLocation || 'ที่พักลูกค้าในเครือ TERA').trim().slice(0, 200);
  const vehicle: 'motorbike' | 'car' =
    input.vehicleType === 'car' ? 'car' : 'motorbike';

  const order: FoodDeliveryOrder = {
    id: orderId,
    trackingCode,
    serviceId: input.serviceId || 'food-01',
    serviceName: (input.serviceName || `Food Delivery: ${cleanItems}`).slice(0, 160),
    category: 'food_delivery',
    deliveryChannel: channel,
    deliveryChannelLabel: channelMeta.name,
    restaurantName: cleanRestaurant,
    orderItems: cleanItems,
    pickupLocation: (input.pickupLocation || cleanRestaurant).trim().slice(0, 200),
    dropoffLocation: cleanDropoff,
    vehicleType: vehicle,
    customerEmail: (input.customerEmail || 'guest@tera.app').trim().slice(0, 140),
    ...(input.partnerId ? { partnerId: input.partnerId } : {}),
    amount: Number.isFinite(Number(input.amount)) && Number(input.amount) > 0 ? Number(input.amount) : 15,
    etaMinutes: vehicle === 'motorbike' ? 22 : 30,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  };

  ordersStore.set(order.id, order);
  persistOrders();
  return order;
}

export function listFoodDeliveryOrders(): FoodDeliveryOrder[] {
  loadOrdersOnce();
  return Array.from(ordersStore.values()).sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  );
}

export function updateFoodDeliveryOrderStatus(params: {
  orderId: string;
  status: DeliveryOrderStatus;
  assignedStaff?: string;
}): FoodDeliveryOrder | null {
  loadOrdersOnce();
  const existing = ordersStore.get(params.orderId);
  if (!existing) return null;

  const updated: FoodDeliveryOrder = {
    ...existing,
    status: params.status,
    updatedAt: new Date().toISOString(),
    ...(params.assignedStaff ? { assignedStaff: params.assignedStaff.trim().slice(0, 140) } : {}),
  };
  ordersStore.set(existing.id, updated);
  persistOrders();
  return updated;
}
