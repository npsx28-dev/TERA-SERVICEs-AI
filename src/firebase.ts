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
import firebaseConfigJson from '../firebase-applet-config.json';

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: firebaseConfigJson.apiKey,
  authDomain: firebaseConfigJson.authDomain,
  projectId: firebaseConfigJson.projectId,
  storageBucket: firebaseConfigJson.storageBucket,
  messagingSenderId: firebaseConfigJson.messagingSenderId,
  appId: firebaseConfigJson.appId
};

// Initialize Firebase App defensively
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

function initAuth() {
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
  try {
    if (firebaseConfigJson.firestoreDatabaseId && firebaseConfigJson.firestoreDatabaseId !== '(default)') {
      try {
        return getFirestore(app, firebaseConfigJson.firestoreDatabaseId);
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
if (typeof window !== 'undefined') {
  testConnection();
}

export const getMessagingPromise = async () => {
  if (typeof window === 'undefined') return null;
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

export const googleProvider = new GoogleAuthProvider();
export const facebookProvider = new FacebookAuthProvider();

// Push Notifications Helpers
export async function requestNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    console.warn('Notifications not supported');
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
      const token = await getToken(msg, { 
        vapidKey: 'BMTx7_K5v7v7zX6vG8_6Z9-v5G8Z6Z-v5G8Z6Z-v5G8Z6Z-v5G8Z6Z' // Replace with your real VAPID key if needed
      });
      
      if (token && auth?.currentUser) {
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
