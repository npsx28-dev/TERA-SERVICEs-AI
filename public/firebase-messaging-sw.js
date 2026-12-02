// Firebase Cloud Messaging Service Worker
// Config is passed dynamically via registration query string when FCM is enabled via environment variables.
importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-messaging-compat.js');

try {
  const params = new URL(self.location.href).searchParams;
  const apiKey = params.get('apiKey');
  const projectId = params.get('projectId');
  const messagingSenderId = params.get('messagingSenderId');
  const appId = params.get('appId');

  if (apiKey && projectId && messagingSenderId && appId) {
    firebase.initializeApp({
      apiKey,
      authDomain: params.get('authDomain') || `${projectId}.firebaseapp.com`,
      projectId,
      storageBucket: params.get('storageBucket') || `${projectId}.firebasestorage.app`,
      messagingSenderId,
      appId,
    });

    const messaging = firebase.messaging();
    messaging.onBackgroundMessage((payload) => {
      const notificationTitle = payload?.notification?.title || 'TERA SERVICEs AI';
      const notificationOptions = {
        body: payload?.notification?.body || '',
        icon: '/manifest.json',
      };
      self.registration.showNotification(notificationTitle, notificationOptions);
    });
  }
} catch (err) {
  console.warn('[firebase-messaging-sw.js] Skipping initialization:', err);
}
