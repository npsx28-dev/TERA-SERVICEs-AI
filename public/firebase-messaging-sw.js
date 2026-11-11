// Scripts for firebase and firebase messaging
importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-messaging-compat.js');

// Initialize the Firebase app in the service worker by passing in the messagingSenderId.
firebase.initializeApp({
  apiKey: "AIzaSyD9dsRj0L-szr5VeYApHsDu96NFzQkYDn8",
  authDomain: "teraservice-app.firebaseapp.com",
  projectId: "teraservice-app",
  storageBucket: "teraservice-app.firebasestorage.app",
  messagingSenderId: "541397041604",
  appId: "1:541397041604:web:5a26898881438c087e2491"
});

// Retrieve an instance of Firebase Messaging so that it can handle background messages.
const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Received background message ', payload);
  // Customize notification here
  const notificationTitle = payload.notification.title;
  const notificationOptions = {
    body: payload.notification.body,
    icon: '/logo.png' // Adjust to your logo path
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
