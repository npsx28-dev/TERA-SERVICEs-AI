import fs from 'fs';
import path from 'path';
import type { Request } from 'express';
import admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';

export type SupportedOtaChannel =
  | 'agoda'
  | 'booking'
  | 'your_rentals'
  | 'ical'
  | 'grab_delivery'
  | 'lineman_delivery'
  | 'foodpanda_delivery'
  | 'tera_rider';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

// Server-side durable ownership registry: `${channel}:${propertyId}` -> owning partnerId
const DATA_DIR = path.join(process.cwd(), '.data');
const OWNERSHIP_LEDGER_FILE = path.join(DATA_DIR, 'ota-ownership.json');
const propertyOwnershipMap = new Map<string, string>();
let ledgerLoaded = false;

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

let cachedFirebaseConfig: FirebaseAppletConfig | null = null;
let firestoreAdminAvailable: boolean | null = null;

function loadFirebaseAppletConfig(): FirebaseAppletConfig {
  if (cachedFirebaseConfig) return cachedFirebaseConfig;
  try {
    const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      cachedFirebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      return cachedFirebaseConfig!;
    }
  } catch {
    // ignore invalid config read
  }
  cachedFirebaseConfig = {};
  return cachedFirebaseConfig;
}

function getTargetFirestore() {
  if (!admin.apps.length) return null;
  const cfg = loadFirebaseAppletConfig();
  if (cfg.firestoreDatabaseId && cfg.firestoreDatabaseId !== '(default)') {
    return getFirestore(admin.app(), cfg.firestoreDatabaseId);
  }
  return getFirestore(admin.app());
}

function loadOwnershipLedgerOnce() {
  if (ledgerLoaded) return;
  ledgerLoaded = true;
  try {
    if (fs.existsSync(OWNERSHIP_LEDGER_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(OWNERSHIP_LEDGER_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'string' && v.trim()) {
            propertyOwnershipMap.set(k, v.trim());
          }
        }
      }
    }
  } catch {
    // Non-fatal: operate with in-memory map if disk read fails
  }
}

function persistOwnershipLedger() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const obj: Record<string, string> = {};
    for (const [k, v] of propertyOwnershipMap.entries()) {
      obj[k] = v;
    }
    fs.writeFileSync(OWNERSHIP_LEDGER_FILE, JSON.stringify(obj, null, 2), 'utf8');
  } catch {
    // Non-fatal in read-only filesystem environments
  }
}

export function isValidResourceId(value: unknown): value is string {
  return typeof value === 'string' && VALID_ID_REGEX.test(value.trim());
}

export function isSafeExternalHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host.endsWith('.local') ||
      host.startsWith('169.254.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Verifies caller identity (when Bearer Firebase ID token is supplied)
 * and enforces strict partnerId -> propertyId isolation backed by:
 * 1. Firestore (`partnerConnections` & `partners` in configured `firestoreDatabaseId`) when Admin Firestore access is available,
 * 2. Durable server-side ownership ledger (`.data/ota-ownership.json` + memory cache) so isolation persists across restarts.
 */
export async function verifyPartnerPropertyAccess(
  req: Request,
  partnerIdInput: unknown,
  channel: SupportedOtaChannel,
  propertyIdInput: unknown
): Promise<
  | { ok: true; partnerId: string; propertyId: string; ownershipSource: 'firestore' | 'ledger' }
  | { ok: false; status: number; error: string }
> {
  loadOwnershipLedgerOnce();

  if (!isValidResourceId(partnerIdInput)) {
    return {
      ok: false,
      status: 400,
      error: 'ไม่พบรหัสบัญชี Partner ที่ถูกต้อง กรุณาเข้าสู่ระบบใหม่อีกครั้ง',
    };
  }
  const partnerId = partnerIdInput.trim();

  if (!isValidResourceId(propertyIdInput)) {
    return {
      ok: false,
      status: 400,
      error: 'กรุณาระบุรหัสที่พัก (Property / Hotel ID) เป็นตัวอักษรภาษาอังกฤษหรือตัวเลขให้ถูกต้อง',
    };
  }
  const propertyId = propertyIdInput.trim();

  // Verify Firebase ID Token whenever caller provides a Bearer token
  const authHeader = req.headers.authorization;
  if (admin.apps.length > 0 && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const idToken = authHeader.slice(7).trim();
    if (idToken) {
      try {
        const decoded = await admin.auth().verifyIdToken(idToken);
        if (decoded.uid !== partnerId) {
          return {
            ok: false,
            status: 403,
            error: 'บัญชีที่เข้าสู่ระบบไม่ตรงกับรหัส Partner ที่ส่งคำขอเข้ามา',
          };
        }
      } catch {
        return {
          ok: false,
          status: 401,
          error: 'โทเคนยืนยันตัวตนไม่ถูกต้องหรือหมดอายุ กรุณาเข้าสู่ระบบใหม่',
        };
      }
    }
  }

  const ownershipKey = `${channel}:${propertyId}`;
  let verifiedByFirestore = false;

  // Check Firestore (`ai-studio-3faca08f-a025-40cc-aa4a-ccd4bbd87c0d`) partnerConnections & partners collections
  if (admin.apps.length > 0 && firestoreAdminAvailable !== false) {
    try {
      const db = getTargetFirestore();
      if (db) {
        const snap = await db
          .collection('partnerConnections')
          .where('provider', '==', channel)
          .where('propertyId', '==', propertyId)
          .limit(5)
          .get();

        firestoreAdminAvailable = true;
        verifiedByFirestore = true;

        const conflictingConn = snap.docs.find((doc) => doc.data()?.partnerId && doc.data().partnerId !== partnerId);
        if (conflictingConn) {
          const ownerId = String(conflictingConn.data().partnerId);
          propertyOwnershipMap.set(ownershipKey, ownerId);
          persistOwnershipLedger();
          return {
            ok: false,
            status: 403,
            error: 'รหัสที่พักนี้ถูกผูกใช้งานกับบัญชี Partner รายอื่นแล้ว ไม่สามารถแก้ไขข้ามบัญชีได้',
          };
        }

        const ownedConn = snap.docs.find((doc) => doc.data()?.partnerId === partnerId);
        if (ownedConn) {
          propertyOwnershipMap.set(ownershipKey, partnerId);
          persistOwnershipLedger();
        }

        // Also check `partners` listing collection if propertyId matches a partner listing document ID
        const partnerDoc = await db.collection('partners').doc(propertyId).get();
        if (partnerDoc.exists) {
          const submittedBy = partnerDoc.data()?.submittedBy;
          if (typeof submittedBy === 'string' && submittedBy.trim() && submittedBy.trim() !== partnerId) {
            return {
              ok: false,
              status: 403,
              error: 'ข้อมูลที่พักนี้เป็นของบัญชี Partner รายอื่นในระบบ ไม่สามารถใช้งานข้ามบัญชีได้',
            };
          }
        }
      }
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (
        msg.includes('PERMISSION_DENIED') ||
        msg.includes('Could not load the default credentials') ||
        msg.includes('Unable to detect a Project Id')
      ) {
        firestoreAdminAvailable = false;
      }
    }
  }

  const existingOwner = propertyOwnershipMap.get(ownershipKey);
  if (existingOwner && existingOwner !== partnerId) {
    return {
      ok: false,
      status: 403,
      error: 'รหัสที่พักนี้ถูกผูกใช้งานกับบัญชี Partner รายอื่นแล้ว ไม่สามารถแก้ไขข้ามบัญชีได้',
    };
  }

  propertyOwnershipMap.set(ownershipKey, partnerId);
  persistOwnershipLedger();

  return {
    ok: true,
    partnerId,
    propertyId,
    ownershipSource: verifiedByFirestore ? 'firestore' : 'ledger',
  };
}

/**
 * Releases a previously bound propertyId only if the caller is the verified owner.
 */
export async function releasePartnerPropertyOwnership(
  req: Request,
  partnerIdInput: unknown,
  channel: SupportedOtaChannel,
  propertyIdInput: unknown
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const access = await verifyPartnerPropertyAccess(req, partnerIdInput, channel, propertyIdInput);
  if (!access.ok) {
    return access;
  }

  const ownershipKey = `${channel}:${access.propertyId}`;
  propertyOwnershipMap.delete(ownershipKey);
  persistOwnershipLedger();
  return { ok: true };
}
