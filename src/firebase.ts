import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getAuth, 
  initializeAuth, 
  browserLocalPersistence, 
  browserPopupRedirectResolver, 
  GoogleAuthProvider, 
  FacebookAuthProvider, 
  signInWithPopup, 
  onAuthStateChanged 
} from 'firebase/auth';
import { getFirestore, collection, addDoc, getDocs, query, where, onSnapshot, doc, getDoc, getDocFromServer, setDoc, serverTimestamp } from 'firebase/firestore';
import { getMessaging, getToken, onMessage, isSupported } from 'firebase/messaging';
const configModules = import.meta.glob('../firebase-applet-config.json', { eager: true }) as Record<
  string,
  { default?: Record<string, string> } & Record<string, string>
>;
const loadedFileConfig = Object.values(configModules)[0];
const firebaseConfigJson = (loadedFileConfig?.default ?? loadedFileConfig ?? {}) as {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
  measurementId?: string;
  recaptchaSiteKey?: string;
};

const viteEnv = ((import.meta as any).env ?? {}) as Record<string, string | undefined>;
const firebaseConfig = {
  apiKey: viteEnv.VITE_FIREBASE_API_KEY || firebaseConfigJson.apiKey || '',
  authDomain: viteEnv.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfigJson.authDomain || '',
  projectId: viteEnv.VITE_FIREBASE_PROJECT_ID || firebaseConfigJson.projectId || '',
  storageBucket: viteEnv.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfigJson.storageBucket || '',
  messagingSenderId: viteEnv.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfigJson.messagingSenderId || '',
  appId: viteEnv.VITE_FIREBASE_APP_ID || firebaseConfigJson.appId || '',
  ...(viteEnv.VITE_FIREBASE_MEASUREMENT_ID || firebaseConfigJson.measurementId
    ? { measurementId: viteEnv.VITE_FIREBASE_MEASUREMENT_ID || firebaseConfigJson.measurementId }
    : {}),
};

export const recaptchaSiteKey =
  viteEnv.VITE_RECAPTCHA_SITE_KEY || firebaseConfigJson.recaptchaSiteKey || '';

const firestoreDatabaseId =
  viteEnv.VITE_FIREBASE_DATABASE_ID || firebaseConfigJson.firestoreDatabaseId || '';

const hasFirebaseConfig = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

// Initialize Firebase App defensively only when configuration is present
const app = hasFirebaseConfig
  ? getApps().length === 0
    ? initializeApp(firebaseConfig)
    : getApp()
  : null;

function initAuth() {
  if (!app) return null as any;
  try {
    return getAuth(app);
  } catch (err) {
    console.warn('Primary getAuth(app) failed, trying initializeAuth:', err);
    try {
      return initializeAuth(app, {
        persistence: browserLocalPersistence,
        popupRedirectResolver: browserPopupRedirectResolver,
      });
    } catch (err2) {
      console.warn('initializeAuth failed, attempting fallback getAuth():', err2);
      try {
        return getAuth();
      } catch (fallbackErr) {
        console.error('Firebase Auth is not available:', fallbackErr);
        return null as any;
      }
    }
  }
}

export const auth = initAuth();

function initFirestore() {
  if (!app) return null as any;
  try {
    if (firestoreDatabaseId && firestoreDatabaseId !== '(default)') {
      try {
        return getFirestore(app, firestoreDatabaseId);
      } catch (err) {
        console.warn('Failed to get named Firestore instance, trying default:', err);
        return getFirestore(app);
      }
    }
    return getFirestore(app);
  } catch (err) {
    console.warn('Primary getFirestore failed, attempting default getFirestore(app):', err);
    try {
      return getFirestore(app);
    } catch (fallbackErr) {
      console.error('Firestore is not available:', fallbackErr);
      return null as any;
    }
  }
}

export const db = initFirestore();

async function testConnection() {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
if (typeof window !== 'undefined' && db) {
  testConnection();
}

export const getMessagingPromise = async () => {
  if (typeof window === 'undefined' || !app) return null;
  try {
    const supported = await isSupported().catch(() => false);
    if (!supported) {
      return null;
    }
    return getMessaging(app);
  } catch (err) {
    console.warn('Firebase Messaging not supported in this environment:', err);
    return null;
  }
};

// Backwards-compatible exported messaging object (lazy/safe)
export const messaging = null;

export const googleProvider = hasFirebaseConfig ? new GoogleAuthProvider() : (null as any);
export const facebookProvider = hasFirebaseConfig ? new FacebookAuthProvider() : (null as any);

// Push Notifications Helpers
export async function requestNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window) || !hasFirebaseConfig) {
    return null;
  }

  const vapidKey = viteEnv.VITE_FIREBASE_VAPID_KEY;
  if (!vapidKey) {
    console.warn('Push notifications disabled: VITE_FIREBASE_VAPID_KEY is not configured.');
    return null;
  }

  try {
    const msg = await getMessagingPromise();
    if (!msg) {
      console.warn('Firebase Messaging is not supported on this browser/environment.');
      return null;
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      let serviceWorkerRegistration: ServiceWorkerRegistration | undefined;
      if ('serviceWorker' in navigator) {
        const swParams = new URLSearchParams({
          apiKey: firebaseConfig.apiKey,
          authDomain: firebaseConfig.authDomain,
          projectId: firebaseConfig.projectId,
          storageBucket: firebaseConfig.storageBucket,
          messagingSenderId: firebaseConfig.messagingSenderId,
          appId: firebaseConfig.appId,
        });
        serviceWorkerRegistration = await navigator.serviceWorker
          .register(`/firebase-messaging-sw.js?${swParams.toString()}`)
          .catch(() => undefined);
      }

      const token = await getToken(msg, {
        vapidKey,
        ...(serviceWorkerRegistration ? { serviceWorkerRegistration } : {}),
      });

      if (token && auth?.currentUser && db) {
        // Store token in Firestore for this user
        const tokenRef = doc(db, 'fcmTokens', token);
        await setDoc(tokenRef, {
          token,
          uid: auth.currentUser.uid,
          updatedAt: serverTimestamp()
        });
        return token;
      }
    }
  } catch (error) {
    console.error('Notification permission error:', error);
  }
  return null;
}

export function onMessageListener() {
  return new Promise((resolve) => {
    getMessagingPromise().then((msg) => {
      if (!msg) {
        return;
      }
      try {
        onMessage(msg, (payload) => {
          resolve(payload);
        });
      } catch (e) {
        console.warn('Could not attach onMessage listener:', e);
      }
    }).catch(() => {});
  });
}

// Error Handling Helper
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Auth Helpers
export const loginWithGoogle = () => auth ? signInWithPopup(auth, googleProvider) : Promise.reject(new Error('Firebase Auth is not available'));
export const loginWithFacebook = () => auth ? signInWithPopup(auth, facebookProvider) : Promise.reject(new Error('Firebase Auth is not available'));
export const logout = () => auth ? auth.signOut() : Promise.resolve();
