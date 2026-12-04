import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export type OtaProviderType =
  | 'agoda'
  | 'booking'
  | 'your_rentals'
  | 'ical'
  | 'grab_delivery'
  | 'lineman_delivery'
  | 'foodpanda_delivery';
export type ConnectionModeType = 'live' | 'standby_simulated' | 'pending_approval';
export type ConnectionStatusType =
  | 'connected'
  | 'pending_sync'
  | 'connecting'
  | 'standby_simulated'
  | 'error';

export interface PartnerConnectionRecord {
  id: string;
  partnerId: string;
  provider: OtaProviderType;
  propertyId: string;
  propertyName: string;
  hotelCode?: string;
  roomId?: string;
  ratePlanCode?: string;
  icalUrl?: string;
  connectionMode: ConnectionModeType;
  status: ConnectionStatusType;
  statusMessage?: string;
  gatewayProvider: string;
  lastSyncedAt: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface UpsertPartnerConnectionInput {
  partnerId: string;
  provider: OtaProviderType;
  propertyId: string;
  propertyName: string;
  hotelCode?: string;
  roomId?: string;
  ratePlanCode?: string;
  icalUrl?: string;
  connectionMode: ConnectionModeType;
  status: ConnectionStatusType;
  statusMessage?: string;
  gatewayProvider?: string;
  lastSyncedAt?: string;
}

const COLLECTION_NAME = 'partnerConnections';

export function sanitizeFirestoreId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').slice(0, 60);
  return cleaned || 'default';
}

export function buildConnectionDocId(
  partnerId: string,
  provider: OtaProviderType,
  propertyKey: string
): string {
  const p = sanitizeFirestoreId(partnerId);
  const prop = sanitizeFirestoreId(propertyKey);
  return `${p}__${provider}__${prop}`.slice(0, 128);
}

export function getStatusDisplayInfo(
  status: ConnectionStatusType,
  mode?: ConnectionModeType
): {
  label: string;
  tone: 'emerald' | 'amber' | 'blue' | 'rose';
} {
  if (status === 'connecting') {
    return { label: 'กำลังเชื่อมต่อ...', tone: 'blue' };
  }
  if (status === 'connected' && mode === 'live') {
    return { label: 'พร้อมใช้งาน (เชื่อมต่อสด)', tone: 'emerald' };
  }
  if (status === 'connected' || status === 'standby_simulated' || mode === 'standby_simulated' || mode === 'pending_approval') {
    return { label: 'เปิดใช้งานแบบจำลอง / รอเชื่อมต่อ', tone: 'amber' };
  }
  if (status === 'pending_sync') {
    return { label: 'รอซิงค์ข้อมูล', tone: 'blue' };
  }
  return { label: 'ซิงค์ไม่สำเร็จชั่วคราว', tone: 'rose' };
}

export function formatFriendlyFirestoreError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return 'บัญชีนี้ยังไม่มีสิทธิ์เข้าถึงการตั้งค่าที่พัก กรุณาเข้าสู่ระบบด้วยบัญชี Partner ของคุณอีกครั้ง';
  }
  if (raw.includes('unavailable') || raw.includes('offline')) {
    return 'เครือข่ายขาดการเชื่อมต่อชั่วคราว กรุณาลองกดบันทึกใหม่อีกครั้ง';
  }
  return 'ไม่สามารถบันทึกสถานะการเชื่อมต่อลงฐานข้อมูลได้ กรุณาลองใหม่อีกครั้ง';
}

export function subscribePartnerConnections(
  partnerId: string,
  onData: (items: PartnerConnectionRecord[]) => void,
  onError?: (friendlyError: string) => void
): () => void {
  if (!db || !partnerId) {
    onData([]);
    return () => {};
  }

  const safePartnerId = sanitizeFirestoreId(partnerId);
  const q = query(collection(db, COLLECTION_NAME), where('partnerId', '==', safePartnerId));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: PartnerConnectionRecord[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<PartnerConnectionRecord, 'id'>),
      }));
      items.sort((a, b) => (b.lastSyncedAt || '').localeCompare(a.lastSyncedAt || ''));
      onData(items);
    },
    (error) => {
      if (onError) {
        onError(formatFriendlyFirestoreError(error));
      }
      try {
        handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
      } catch {
        // Structured error logged via handleFirestoreError; keep UI resilient
      }
    }
  );
}

export async function savePartnerConnection(
  input: UpsertPartnerConnectionInput
): Promise<PartnerConnectionRecord> {
  if (!db) {
    throw new Error('ระบบฐานข้อมูลยังไม่พร้อมใช้งาน กรุณารีเฟรชหน้าเว็บ');
  }

  const safePartnerId = sanitizeFirestoreId(input.partnerId);
  const safePropertyId = (input.propertyId || input.hotelCode || 'default').trim().slice(0, 128);
  const docId = buildConnectionDocId(safePartnerId, input.provider, safePropertyId);
  const docRef = doc(db, COLLECTION_NAME, docId);
  const syncedAt = (input.lastSyncedAt || new Date().toISOString()).slice(0, 64);

  const baseFields: Record<string, any> = {
    partnerId: safePartnerId,
    provider: input.provider,
    propertyId: safePropertyId,
    propertyName: (input.propertyName || `Property ${safePropertyId}`).trim().slice(0, 200),
    connectionMode: input.connectionMode,
    status: input.status,
    gatewayProvider: (input.gatewayProvider || 'TERA SERVICEs AI Central Proxy').slice(0, 100),
    lastSyncedAt: syncedAt,
  };

  if (input.hotelCode !== undefined) {
    baseFields.hotelCode = input.hotelCode.trim().slice(0, 128);
  }
  if (input.roomId !== undefined) {
    baseFields.roomId = input.roomId.trim().slice(0, 128);
  }
  if (input.ratePlanCode !== undefined) {
    baseFields.ratePlanCode = input.ratePlanCode.trim().slice(0, 128);
  }
  if (input.icalUrl !== undefined) {
    baseFields.icalUrl = input.icalUrl.trim().slice(0, 1000);
  }
  if (input.statusMessage !== undefined) {
    baseFields.statusMessage = input.statusMessage.trim().slice(0, 500);
  }

  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      const updatePayload: Record<string, unknown> = { ...baseFields, updatedAt: serverTimestamp() };
      delete updatePayload.partnerId; // Keep immutable field untouched in updateDoc
      await updateDoc(docRef, updatePayload);
    } else {
      await setDoc(docRef, {
        ...baseFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      id: docId,
      ...(baseFields as Omit<PartnerConnectionRecord, 'id'>),
    };
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.WRITE, `${COLLECTION_NAME}/${docId}`);
    } catch {
      // Throw readable error for UI toast/banner
    }
    throw new Error(formatFriendlyFirestoreError(error));
  }
}

export async function removePartnerConnection(connectionId: string): Promise<void> {
  if (!db) return;
  const path = `${COLLECTION_NAME}/${connectionId}`;
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, connectionId));
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.DELETE, path);
    } catch {
      // ignore after structured log
    }
    throw new Error(formatFriendlyFirestoreError(error));
  }
}
