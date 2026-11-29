/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import axios from 'axios';
import { format } from 'date-fns';

import { auth, db, loginWithGoogle, logout, handleFirestoreError, OperationType, onMessageListener } from './firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, addDoc, onSnapshot, query, orderBy, serverTimestamp, where, updateDoc, doc, getDoc, setDoc } from 'firebase/firestore';
import { Preferences } from '@capacitor/preferences';

import Catalog from './components/Catalog';
import Navbar from './components/Navbar';
import { useVoiceChat } from './hooks/useVoiceChat';
import Dashboard from './components/Dashboard';
import Assistant from './components/Assistant';
import AiVoiceWidget from './components/AiVoiceWidget';
import Partner from './components/Partner';
import ProviderPortal from './components/ProviderPortal';
import CalendarTab from './components/CalendarTab';
import LocationsTab from './components/LocationsTab';
import Footer from './components/Footer';
import ServiceModal from './components/ServiceModal';
import ConfirmationModal from './components/ConfirmationModal';
import PropertyDetailsModal from './components/PropertyDetailsModal';
import PoliciesModal from './components/PoliciesModal';
import LoginModal from './components/LoginModal';
import SubscriptionModal from './components/SubscriptionModal';
import CustomerShareModal from './components/CustomerShareModal';
import ThaiIdVerification from './components/ThaiIdVerification';
import OfflineIndicator from './components/OfflineIndicator';
import IncomingSmsNotification from './components/IncomingSmsNotification';
import SplashScreen from './components/SplashScreen';
import UserProfile from './components/UserProfile';
import { SMSNotification } from './types';
import { PROPERTIES, SERVICES } from './constants/properties';
import { getApiAuthHeaders } from './services/apiAuth';

export default function App() {
  const [userRole, setUserRole] = useState<'customer' | 'partner' | 'provider'>('customer');
  const [activeTab, setActiveTab] = useState<any>('assistant');
  const [isListening, setIsListening] = useState(false);
  const [isPoliciesOpen, setIsPoliciesOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isSubscriptionOpen, setIsSubscriptionOpen] = useState(false);
  const [isCustomerShareOpen, setIsCustomerShareOpen] = useState(false);
  const [isCustomerOnly, setIsCustomerOnly] = useState(false);
  const [isSplashOpen, setIsSplashOpen] = useState(false);
  const { isActive: isVoiceActive, toggleVoiceChat, error: voiceError, setError: setVoiceError } = useVoiceChat();
  const [transcript, setTranscript] = useState("");
  const [aiResponse, setAiResponse] = useState(""); // เอาไว้เก็บคำตอบจาก Intera
  const [language, setLanguage] = useState({ code: 'th-TH', label: 'TH', name: 'Thai' });

  const LANGUAGES = [
    { code: 'th-TH', label: 'TH', name: 'Thai' },
    { code: 'en-US', label: 'EN', name: 'English' },
    { code: 'ja-JP', label: 'JA', name: 'Japanese' },
    { code: 'zh-CN', label: 'ZH', name: 'Chinese' },
    { code: 'fr-FR', label: 'FR', name: 'French' },
    { code: 'es-ES', label: 'ES', name: 'Spanish' },
    { code: 'de-DE', label: 'DE', name: 'German' },
    { code: 'ko-KR', label: 'KO', name: 'Korean' },
  ];
  const [isHighThinking, setIsHighThinking] = useState(false);
  const [response, setResponse] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'success'>('idle');
  const [syncedEventsCount, setSyncedEventsCount] = useState<number>(0);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [conflicts, setConflicts] = useState<any[]>([]);
  const [calendarId, setCalendarId] = useState<string>("a29954ad05e076ef054be814acc96564");
  const [icalUrl, setIcalUrl] = useState<string>("https://ical.your.rentals/export/ical/d3eM12k4KxjbRmGxVqyY8ZQl9pLBGNo5/en.ics");
  const [user, setUser] = useState<User | null>({
    uid: 'user_npsx28',
    email: 'npsx28@gmail.com',
    displayName: 'npsx28@gmail.com',
    emailVerified: true
  } as User);
  const [reservations, setReservations] = useState<any[]>([]);
  const [partnerListings, setPartnerListings] = useState<any[]>([]); // New state
  const [services, setServices] = useState<any[]>(SERVICES);
  const [marketplaceConfig, setMarketplaceConfig] = useState<any>(null);
  const [dynamicPricing, setDynamicPricing] = useState<any>(null);
  const [selectedService, setSelectedService] = useState<any>(null);
  const [selectedProperty, setSelectedProperty] = useState<any>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [confirmedReservation, setConfirmedReservation] = useState<any>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [voiceProfile, setVoiceProfile] = useState<string>('default');
  const [speakingSpeed, setSpeakingSpeed] = useState<number>(1);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [userPhoneNumber, setUserPhoneNumber] = useState<string>(() => {
    return localStorage.getItem('tera_user_phone') || '+66 81 430 0030';
  });
  const [smsNotifications, setSmsNotifications] = useState<SMSNotification[]>([]);

  const triggerSimulatedSMS = useCallback((customMessage?: string, customSender?: string, customPhone?: string) => {
    const templates = [
      "สวัสดีค่ะ คนขับรถสำหรับการเดินทางไปที่พักกำลังเดินทางไปรับนะคะ",
      "การจอง #8291 ได้รับการยืนยันแล้ว: ที่พักพร้อม Check-in เวลา 14:00 น.",
      "ทีมงานแม่บ้านทำความสะอาดเรียบร้อยแล้ว รหัสประตูดิจิทัลคือ #4912 ค่ะ",
      "TERA AI Concierge: เรือเฟอร์รี่เที่ยวถัดไปจะออกในอีก 45 นาทีค่ะ"
    ];
    const msg = customMessage || templates[Math.floor(Math.random() * templates.length)];
    const sender = customSender || "TERA Service";
    const phone = customPhone || userPhoneNumber;

    const newSMS: SMSNotification = {
      id: `sms_${Date.now()}`,
      sender: sender,
      phoneNumber: phone,
      message: msg,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      read: false
    };

    setSmsNotifications(prev => [newSMS, ...prev]);

    // Async trigger backend endpoint
    axios.post('/api/notifications/sms', {
      sender: sender,
      phoneNumber: phone,
      message: msg
    }).catch(e => console.error("SMS notification send failed", e));
  }, [userPhoneNumber]);

  const handleDismissSMS = useCallback((id: string) => {
    setSmsNotifications(prev => prev.filter(s => s.id !== id));
  }, []);

  const handleReplySMS = useCallback((sms: SMSNotification) => {
    setActiveTab('assistant');
    setAiResponse(`SMS reply to ${sms.sender}: Thank you for your update regarding "${sms.message}". Our concierge is assisting you now.`);
  }, []);

  const handleClearAllSMS = useCallback(() => {
    setSmsNotifications([]);
  }, []);

  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);
    
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    setAiResponse("");
  }, [selectedService]);

  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  useEffect(() => {
    // Listen for foreground FCM messages
    onMessageListener().then((payload: any) => {
      console.log("Foreground message received:", payload);
      if (payload.notification) {
        // You could use a toast here for a better UI
        alert(`${payload.notification.title}: ${payload.notification.body}`);
      }
    }).catch(err => console.log('failed to receive foreground message ', err));
  }, []);

  useEffect(() => {
    const handleUrlRouting = () => {
      const params = new URLSearchParams(window.location.search);
      const queryTab = params.get('tab');
      const hash = window.location.hash.replace('#', '');
      const queryRole = params.get('role');
      const guestParam = params.get('guest');
      const lockedParam = params.get('locked');

      if (queryRole === 'customer' || guestParam === 'true' || guestParam === '1') {
        setUserRole('customer');
        if (guestParam === 'true' || guestParam === '1' || lockedParam === 'true') {
          setIsCustomerOnly(true);
        }
      } else if (queryRole === 'provider') {
        setUserRole('provider');
      } else if (queryRole === 'partner') {
        setUserRole('partner');
      }

      // Check tab from query or hash
      const targetTab = queryTab || hash;
      if (targetTab) {
        if (['assistant', 'dashboard', 'marketplace', 'locations', 'partner', 'provider', 'calendar', 'profile'].includes(targetTab)) {
          setActiveTab(targetTab);
          if (targetTab === 'partner') setUserRole('partner');
          if (targetTab === 'provider') setUserRole('provider');
        }
      }
    };

    handleUrlRouting();
    window.addEventListener('popstate', handleUrlRouting);
    window.addEventListener('hashchange', handleUrlRouting);
    
    // Initial silent sync for calendar feeds
    handleSyncAll();

    return () => {
      window.removeEventListener('popstate', handleUrlRouting);
      window.removeEventListener('hashchange', handleUrlRouting);
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('status') === 'success' && params.get('rid')) {
      const rid = params.get('rid');
      // We'll wait for reservations to load then find it
      if (reservations.length > 0) {
        const found = reservations.find(r => r.id === rid);
        if (found) {
          setConfirmedReservation(found);
          setShowConfirmation(true);

          // Trigger Push Notification & SMS Alert
          triggerSimulatedSMS(`🎉 Reservation Confirmed: ${found.serviceName}. Your concierge assistant is ready.`, 'TERA Booking Desk');

          if (user) {
            axios.post('/api/reservations/notify-new', {
              uid: user.uid,
              serviceName: found.serviceName,
              guestEmail: user.email,
              hangoutLink: found.hangoutLink
            }).catch(e => console.error("Notification trigger failed", e));
          }

          // Clean up URL
          window.history.replaceState({}, '', window.location.pathname);
        }
      }
    }
    
    // Notify on conflicts
    if (conflicts && conflicts.length > 0 && user) {
        axios.post('/api/reservations/notify-conflicts', {
            uid: user.uid,
            conflictCount: conflicts.length
        }).catch(e => console.error("Conflict notification trigger failed", e));
    }
  }, [reservations, user, conflicts]);

  useEffect(() => {
    if (!auth) return;
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      if (u) {
        setUser(u);
      } else {
        setUser({
          uid: 'user_npsx28',
          email: 'npsx28@gmail.com',
          displayName: 'npsx28@gmail.com',
          emailVerified: true
        } as User);
      }
    });
    return () => unsubscribe();
  }, []);

  // Synchronize user profile role to Firestore users collection
  useEffect(() => {
    if (!user || !db) return;

    const syncUserProfile = async () => {
      try {
        const userRef = doc(db, "users", user.uid);
        const docSnap = await getDoc(userRef);
        if (docSnap.exists()) {
          const dbRole = docSnap.data().role;
          if (dbRole && dbRole !== userRole) {
            if (['customer', 'partner', 'provider'].includes(dbRole)) {
              setUserRole(dbRole as any);
            } else if (['Owner', 'Co-host', 'Agent', 'Sub-manager'].includes(dbRole)) {
              setUserRole('partner');
            } else {
              setUserRole('customer');
            }
          }
        } else {
          await setDoc(userRef, {
            uid: user.uid,
            email: user.email || '',
            role: userRole,
            thaiIdVerified: false,
            thaiIdPending: false,
            thaiIdInfo: null
          });
        }
      } catch (err) {
        console.error("Error syncing user profile:", err);
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
      }
    };

    syncUserProfile();
  }, [user]);

  // Auto-sync iCal calendar on initial mount
  useEffect(() => {
    handleSyncAll("https://ical.your.rentals/export/ical/d3eM12k4KxjbRmGxVqyY8ZQl9pLBGNo5/en.ics");
  }, []);

  // Handle role changes from navbar - persist role to Firestore in real-time
  const handleRoleChange = async (newRole: 'customer' | 'partner' | 'provider') => {
    setUserRole(newRole);
    if (!user || !db) return;
    try {
      const userRef = doc(db, 'users', user.uid);
      await setDoc(userRef, {
        uid: user.uid,
        email: user.email || '',
        role: newRole
      }, { merge: true });
    } catch (err) {
      console.error("Error updating user role in Firestore:", err);
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }
  };

  useEffect(() => {
    if (!user || !db) return;
    
    // Dynamic query: Customers see only their own bookings; Partners & Providers see all bookings
    const reservationsRef = collection(db, "reservations");
    const q = userRole === 'customer'
      ? query(reservationsRef, where("uid", "==", user.uid))
      : query(reservationsRef);

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      // Sort client-side to prevent Firestore composite index requirements
      const sorted = [...data].sort((a: any, b: any) => {
        const getMs = (val: any) => {
          if (!val) return 0;
          if (val.toMillis) return val.toMillis();
          if (val.seconds) return val.seconds * 1000 + (val.nanoseconds ? val.nanoseconds / 1000000 : 0);
          if (val instanceof Date) return val.getTime();
          if (typeof val === 'string') return new Date(val).getTime();
          return 0;
        };
        return getMs(b.createdAt) - getMs(a.createdAt);
      });
      setReservations(sorted);
    }, (error) => {
      console.error("Firestore loading error:", error);
      handleFirestoreError(error, OperationType.LIST, "reservations");
    });
    
    return () => unsubscribe();
  }, [user, userRole]);

  // Fetch partners
  useEffect(() => {
    if (!user || !db) return;
    
    const q = query(
      collection(db, "partners"), 
      where("submittedBy", "==", user.uid)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      // Sort client-side to prevent Firestore composite index requirements
      const sorted = [...data].sort((a: any, b: any) => {
        const getMs = (val: any) => {
          if (!val) return 0;
          if (val.toMillis) return val.toMillis();
          if (val.seconds) return val.seconds * 1000 + (val.nanoseconds ? val.nanoseconds / 1000000 : 0);
          if (val instanceof Date) return val.getTime();
          if (typeof val === 'string') return new Date(val).getTime();
          return 0;
        };
        return getMs(b.createdAt) - getMs(a.createdAt);
      });
      setPartnerListings(sorted);
    }, (error) => {
      console.error("Firestore loading error for partners:", error);
      handleFirestoreError(error, OperationType.LIST, "partners");
    });
    
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    const pingBackend = async () => {
      try {
        const res = await axios.get('/api/ping');
        console.log("Backend connection verified:", res.data);
      } catch (err) {
        console.error("Backend ping failed:", err);
      }
    };
    pingBackend();

    const loadCachedMarketplace = async () => {
      try {
        const cachedServices = await Preferences.get({ key: 'tera_marketplace_services' });
        if (cachedServices.value) {
          try {
            setServices(JSON.parse(cachedServices.value));
          } catch (e) {
            console.error("Failed to parse cached services", e);
          }
        } else {
          await Preferences.set({
            key: 'tera_marketplace_services',
            value: JSON.stringify(SERVICES)
          });
        }
      } catch (err) {
        console.error("Failed to load cached services", err);
      }

      try {
        const cachedConfig = await Preferences.get({ key: 'tera_marketplace_config' });
        if (cachedConfig.value) {
          try {
            setMarketplaceConfig(JSON.parse(cachedConfig.value));
          } catch (e) {
            console.error("Failed to parse cached config", e);
          }
        }
      } catch (err) {
        console.error("Failed to load cached marketplace config", err);
      }

      try {
        const cachedDynamicPrices = await Preferences.get({ key: 'tera_marketplace_dynamic_prices' });
        if (cachedDynamicPrices.value) {
          try {
            setDynamicPricing(JSON.parse(cachedDynamicPrices.value));
          } catch (e) {
            console.error("Failed to parse cached dynamic prices", e);
          }
        }
      } catch (err) {
        console.error("Failed to load cached dynamic prices", err);
      }
    };
    loadCachedMarketplace();

    const fetchConfig = async () => {
      try {
        const res = await axios.get('/api/marketplace/config');
        setMarketplaceConfig(res.data);
        await Preferences.set({
          key: 'tera_marketplace_config',
          value: JSON.stringify(res.data)
        });
      } catch (err) {
        console.error("Failed to fetch marketplace config");
      }
    };
    
    const fetchDynamicPrices = async () => {
      try {
        const res = await axios.get(`/api/marketplace/dynamic-prices?t=${Date.now()}`, { timeout: 5000 });
        setDynamicPricing(res.data);
        await Preferences.set({
          key: 'tera_marketplace_dynamic_prices',
          value: JSON.stringify(res.data)
        });
      } catch (err: any) {
        if (err.code === 'ERR_NETWORK' || err.code === 'ECONNABORTED' || (err.message && err.message.includes('timeout'))) {
          console.warn("Network Error or timeout fetching dynamic prices. Using base prices.");
        } else {
          console.error("Failed to fetch dynamic prices:", err.message || err);
        }
      }
    };

    fetchConfig();
    fetchDynamicPrices();
    
    // Refresh prices every 30 seconds
    const interval = setInterval(fetchDynamicPrices, 30000);
    return () => clearInterval(interval);
  }, []);

  const startSpeechRecognition = async (lang: string, onResult: (text: string) => void) => {
    try {
      // 1. Request microphone permission explicitly for better reliability
      await navigator.mediaDevices.getUserMedia({ audio: true });

      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
        setResponse("เบราว์เซอร์นี้ไม่รองรับระบบเสียงครับ / Your browser does not support speech recognition.");
        return;
      }

      const recognition = new SpeechRecognition();
      recognition.lang = lang;
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);

      recognition.onresult = (event: any) => {
        const text = event.results[0][0].transcript;
        setIsListening(false);
        onResult(text);
      };

      recognition.onerror = (event: any) => {
        // Ignore 'no-speech' and 'aborted' as they aren't critical failures
        if (event.error !== 'no-speech' && event.error !== 'aborted') {
          console.error("Speech recognition error:", event.error);
          
          if (event.error === 'not-allowed' || event.error === 'audio-capture') {
            setResponse("ไม่สามารถเข้าถึงไมโครโฟนได้ กรุณาตรวจสอบการตั้งค่าเบราว์เซอร์ของคุณ (Permission denied or no microphone found).");
          } else {
            setResponse(`เกิดข้อผิดพลาดในการฟัง: ${event.error} (Speech recognition error).`);
          }
        }
        setIsListening(false);
      };

      recognition.start();

    } catch (err) {
      console.error("Mic access error:", err);
      setResponse("ไม่พบไมโครโฟนหรือถูกปฏิเสธการเข้าถึง (Microphone not found or permission denied).");
      setIsListening(false);
    }
  };

  const handleInteraVoice = () => {
    startSpeechRecognition(language.code, (userText) => {
      setTranscript(userText);
      handleQuery(userText);
    });
  };

  const handleVoiceRecord = () => {
    startSpeechRecognition(language.code, (text) => {
      setTranscript(text);
      console.log("บันทึกความสุข:", text);
    });
  };

  const getPriceForService = (serviceId: string, defaultPrice: string) => {
    if (!dynamicPricing) return defaultPrice;
    const dynamic = dynamicPricing.services.find((s: any) => s.id === serviceId);
    return dynamic ? `$${dynamic.currentPrice}/hr` : defaultPrice;
  };

  const toggleLang = (e: React.MouseEvent) => {
    e.preventDefault();
    const currentIndex = LANGUAGES.findIndex(lang => lang.code === language.code);
    const nextIndex = (currentIndex + 1) % LANGUAGES.length;
    setLanguage(LANGUAGES[nextIndex]);
  };

  const startListening = () => {
    if (isListening) {
      setIsListening(false);
      return;
    }
    setResponse("กำลังฟัง... (Listening...)");
    startSpeechRecognition(language.code, handleQuery);
  };

  const handleQuery = async (query: string) => {
    setIsProcessing(true);
    try {
      // Migrated to Server-side Vertex AI for better security and scalability
      const res = await axios.post<{ text: string }>('/api/ai/query', { 
        query,
        highThinking: isHighThinking,
        contextService: selectedService
      });
      const aiText = res.data.text || "I'm sorry, I couldn't process that.";
      setResponse(aiText);
      setAiResponse(aiText);

      // Voice feedback
      const utterance = new SpeechSynthesisUtterance(aiText);
      // Auto-detect language
      utterance.lang = language.code;
      utterance.rate = speakingSpeed;
      
      const voices = window.speechSynthesis.getVoices();
      let selectedVoice: SpeechSynthesisVoice | undefined = undefined;

      if (voiceProfile !== 'default') {
        selectedVoice = voices.find(v => v.name === voiceProfile);
      }

      // Explicitly select a localized SpeechSynthesisVoice matching the interface language code
      if (!selectedVoice && voices.length > 0) {
        // 1. Try to find an exact match for the language code (e.g., 'th-TH')
        selectedVoice = voices.find(v => v.lang.toLowerCase() === language.code.toLowerCase());

        // 2. If not found, try matching the exact same language code but substituting hyphens with underscores
        if (!selectedVoice) {
          const formattedCode = language.code.replace('-', '_').toLowerCase();
          selectedVoice = voices.find(v => v.lang.replace('-', '_').toLowerCase() === formattedCode);
        }

        // 3. If not found, try a prefix match (e.g., 'th' or 'en')
        if (!selectedVoice) {
          const langPrefix = language.code.split('-')[0].toLowerCase();
          selectedVoice = voices.find(v => v.lang.toLowerCase().startsWith(langPrefix));
        }
      }

      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }

      window.speechSynthesis.speak(utterance);

      // Parse for booking intent: [BOOK: ServiceName]
      const bookMatch = aiText.match(/\[BOOK:\s*([^\]]+)\]/i);
      if (bookMatch && bookMatch[1]) {
        const serviceName = bookMatch[1].trim();
        const service = services.find(s => s.name.toLowerCase() === serviceName.toLowerCase()) || 
                        PROPERTIES.find(p => p.name.toLowerCase() === serviceName.toLowerCase());
        
        if (service) {
          setResponse(`กำลังดำเนินการจอง ${service.name} ให้คุณครับ... (Booking ${service.name} for you...)`);
          await handleCheckout(service.id);
        } else {
          setResponse(`ไม่พบบริการหรือที่พักชื่อ ${serviceName} ครับ (Service or property ${serviceName} not found.)`);
        }
      }

    } catch (error: any) {
      console.error("Gemini Error:", error);
      if (error.response && error.response.data && error.response.data.error) {
        const errorMsg = error.response.data.error;
        const details = error.response.data.details || "";
        const help = error.response.data.help || "";
        
        if (errorMsg === "Invalid API Key" || details.includes("API key not valid")) {
          setResponse("API Key ของคุณไม่ถูกต้อง กรุณาแวะไปที่ Settings และตั้งค่า GEMINI_API_KEY ให้ถูกต้องครับ (Your API Key is invalid).");
        } else {
          setResponse(`${errorMsg}: ${details}${help ? ` (${help})` : ""}`);
        }
      } else {
        setResponse("เกิดข้อผิดพลาดในการเชื่อมต่อกับ AI กรุณาลองใหม่อีกครั้ง (Connection error).");
      }
      setAiResponse("เกิดข้อผิดพลาดในการเชื่อมต่อกับ AI กรุณาลองใหม่อีกครั้ง.");
    } finally {
      setIsProcessing(false);
      setIsListening(false);
    }
  };

  const handleRefine = async (type: 'shorter' | 'details' | 'explain') => {
    let refinementPrompt = "";
    if (type === 'shorter') refinementPrompt = "Make the previous answer shorter and more concise.";
    if (type === 'details') refinementPrompt = "Provide more details based on the previous answer.";
    if (type === 'explain') refinementPrompt = "Explain the previous answer further.";

    await handleQuery(refinementPrompt + "\n\nPrevious answer: " + aiResponse);
  };

  const handleSyncAll = async (icalUrlParam?: string, calendarIdParam?: string, icalUrlsParam?: { name: string; url: string }[]) => {
    const url = icalUrlParam || icalUrl || "https://ical.your.rentals/export/ical/d3eM12k4KxjbRmGxVqyY8ZQl9pLBGNo5/en.ics";
    const calId = calendarIdParam || calendarId;
    const activePartnerId = user?.uid || 'user_npsx28';
    const scopedPropertyId = `${activePartnerId.replace(/[^a-zA-Z0-9_-]/g, '_')}_cal_01`;
    
    setSyncStatus('syncing');
    try {
      const headers = await getApiAuthHeaders();
      const res = await axios.post<{ data: any[], conflicts: any[], skippedChannels?: string[] }>(
        '/api/calendar/sync-all',
        {
          partnerId: activePartnerId,
          icalUrl: url,
          icalUrls: icalUrlsParam,
          propertyId: scopedPropertyId,
          calendarId: calId
        },
        { headers }
      );
      // Update state for consistency if new values provided
      if (icalUrlParam) setIcalUrl(icalUrlParam);
      if (calendarIdParam) setCalendarId(calendarIdParam);
      
      setEvents(res.data.data);
      setConflicts(res.data.conflicts);
      setSyncedEventsCount(res.data.data.length);
      setLastSyncTime(new Date().toLocaleTimeString());
      if (Array.isArray(res.data.skippedChannels) && res.data.skippedChannels.length > 0) {
        setSyncError(`ระบบข้ามลิงก์ปฏิทินที่ไม่ปลอดภัย (${res.data.skippedChannels.join(', ')}) กรุณาใช้ลิงก์ https:// จากเว็บไซต์ภายนอกเท่านั้น`);
      } else {
        setSyncError(null);
      }
      setSyncStatus('success');
      setTimeout(() => setSyncStatus('idle'), 3000);
    } catch (err: any) {
      const friendlyMsg =
        err?.response?.data?.error ||
        err?.message ||
        'ไม่สามารถซิงค์ปฏิทินได้ชั่วคราว กรุณาลองกดซิงค์ใหม่อีกครั้ง';
      setSyncError(friendlyMsg);
      setSyncStatus('idle');
    }
  };

  const handleCheckout = async (serviceId: string, method: 'card' | 'paypal' | 'crypto' | 'promptpay' | 'wise' = 'card', cryptoCurrency?: 'BTC' | 'ETH' | 'USDT') => {
    if (!user) {
      alert("Please login to book a service.");
      return;
    }

    if (method === 'paypal') {
      alert("PayPal Checkout is under maintenance for this region. Please use Credit Card for instant booking.");
      return;
    }

    const service = services.find(s => s.id === serviceId) || PROPERTIES.find(p => p.id === serviceId);
    if (!service) return;

    // Use property-specific price or service basic package price
    const price = (service as any).price || (service as any).packages?.basic?.price || '$0';
    const amount = parseFloat(price.replace('$', ''));
    
    const startDate = new Date().toISOString();
    const endDate = new Date(new Date().getTime() + 3600000).toISOString(); // 1 hour later

    // Handle Wise Payment (International Transfer / Wise App)
    if (method === 'wise') {
      try {
        const resData = {
          serviceId,
          serviceName: service.name,
          guestEmail: user.email,
          amount,
          status: 'pending',
          paymentStatus: 'awaiting_wise_transfer',
          paymentMethod: 'wise',
          startDate,
          endDate,
          priority: 1,
          commissionSplit: {
            owner: amount * 0.7,
            coHost: amount * 0.2,
            agent: amount * 0.1
          },
          createdAt: serverTimestamp(),
          uid: user.uid
        };
        const docRef = await addDoc(collection(db, "reservations"), resData);
        const reservationWithId = { id: docRef.id, ...resData };
        setConfirmedReservation(reservationWithId);
        setShowConfirmation(true);
        triggerSimulatedSMS(`🌐 Wise Booking Created for ${service.name}. Complete transfer via Wise App to finalize.`, 'TERA Booking Desk');
        return;
      } catch (err) {
        console.error("Wise booking initialization failed:", err);
        return;
      }
    }

    // Handle PromptPay Payment (Simulated direct booking)
    if (method === 'promptpay') {
      try {
        const resData = {
          serviceId,
          serviceName: service.name,
          guestEmail: user.email,
          amount,
          status: 'confirmed',
          paymentMethod: 'promptpay',
          startDate,
          endDate,
          priority: 1,
          commissionSplit: {
            owner: amount * 0.7,
            coHost: amount * 0.2,
            agent: amount * 0.1
          },
          createdAt: serverTimestamp(),
          uid: user.uid
        };
        const docRef = await addDoc(collection(db, "reservations"), resData);
        const reservationWithId = { id: docRef.id, ...resData };
        setConfirmedReservation(reservationWithId);
        setShowConfirmation(true);
        triggerSimulatedSMS(`🎉 PromptPay Booking Confirmed: ${service.name}.`, 'TERA Booking Desk');
        return;
      } catch (err) {
        console.error("PromptPay booking failed:", err);
        return;
      }
    }

    // Handle Crypto Payment
    if (method === 'crypto') {
      try {
        const response = await axios.post("/api/payments/create-charge", {
          name: service.name,
          description: `Booking for ${service.name}`,
          amount: amount.toFixed(2),
          currency: 'USD',
          cryptoCurrency: cryptoCurrency // Pass the selected currency to server
        });
        
        if (response.data?.data?.hosted_url) {
          const chargeId = response.data.data.id;
          // Create reservation AND save charge status
          const resData = {
            serviceId,
            serviceName: service.name,
            guestEmail: user.email,
            amount,
            status: 'pending',
            paymentMethod: 'crypto',
            cryptoChargeId: chargeId,
            cryptoCurrency: cryptoCurrency, // Save currency used
            startDate,
            endDate,
            createdAt: serverTimestamp(),
            uid: user.uid
          };
          await addDoc(collection(db, "reservations"), resData);
          window.location.href = response.data.data.hosted_url;
          return;
        }
      } catch (err) {
        console.error("Crypto payment failed:", err);
        alert("Crypto payment initialization failed. Please try again.");
        return;
      }
    }

    try {
      // 1. Create a pending reservation in Firestore
      const resData = {
        serviceId,
        serviceName: service.name,
        guestEmail: user.email,
        amount,
        status: 'pending',
        startDate,
        endDate,
        priority: 1, // Direct booking priority
        commissionSplit: {
          owner: amount * 0.7,
          coHost: amount * 0.2,
          agent: amount * 0.1
        },
        createdAt: serverTimestamp(),
        uid: user.uid
      };
      
      const docRef = await addDoc(collection(db, "reservations"), resData);

      // 2. Create Stripe Checkout Session
      const res = await axios.post<{ id: string; url: string; hangoutLink: string }>('/api/create-checkout-session', {
        serviceId,
        serviceName: service.name,
        price,
        guestEmail: user.email,
        startDate,
        endDate,
        successUrl: `${window.location.origin}/?status=success&rid=${docRef.id}`,
        cancelUrl: `${window.location.origin}/?status=cancel`,
      });

      // Update reservation with Meet link
      if (res.data.hangoutLink) {
        await updateDoc(doc(db, "reservations", docRef.id), { hangoutLink: res.data.hangoutLink });
      }

      if (res.data.url) {
        window.location.href = res.data.url;
      }
    } catch (error) {
      console.error("Checkout failed:", error);
      alert("Failed to initiate booking. Please ensure Stripe is configured and try again.");
    }
  };

  const handleSetAlert = async (serviceId: string, targetPrice: number, crypto: string) => {
    if (!user) {
      alert("Please login to set a price alert.");
      return;
    }
    
    if (targetPrice <= 0) {
      alert("Please enter a valid target price.");
      return;
    }

    try {
      await addDoc(collection(db, "priceAlerts"), {
        serviceId,
        targetPrice,
        crypto,
        uid: user.uid,
        status: 'active',
        createdAt: serverTimestamp()
      });
      alert(`Alert set for ${targetPrice} USD in ${crypto}!`);
    } catch (err) {
      console.error("Alert setting failed:", err);
      alert("Failed to set alert.");
    }
  };

  const handlePartnerSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) {
      alert("Please login to submit a partner listing.");
      return;
    }

    const formData = new FormData(e.currentTarget);
    const partnerData = {
      propertyName: formData.get('propertyName') as string,
      category: formData.get('category') as string,
      ownerSplit: Number(formData.get('ownerSplit')),
      coHostSplit: Number(formData.get('coHostSplit')),
      agentSplit: Number(formData.get('agentSplit')),
      icalUrl: formData.get('icalUrl') as string,
      description: formData.get('description') as string,
      status: 'pending',
      submittedBy: user.uid,
      createdAt: serverTimestamp(),
    };

    try {
      await addDoc(collection(db, "partners"), partnerData);
      alert("Listing submitted successfully! Our team will verify it shortly.");
      e.currentTarget.reset();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, "partners");
      alert("Failed to submit listing. Please try again.");
    }
  };

  return (
    <>
      <IncomingSmsNotification
        notifications={smsNotifications}
        onDismiss={handleDismissSMS}
        onReply={handleReplySMS}
        onClearAll={handleClearAllSMS}
      />

      <main className="min-h-screen bg-bg flex flex-col items-center p-0 font-sans overflow-x-hidden selection:bg-accent/10 text-ink">
      <OfflineIndicator />
      {/* Navbar Integration */}
      {/* Google Maps Platform Demo Key Client-Side Quota Defense Top Banner */}
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm w-full">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Navbar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        theme={theme} 
        setTheme={setTheme} 
        user={user} 
        logout={logout} 
        role={userRole}
        setRole={handleRoleChange}
        onLoginClick={() => setIsLoginModalOpen(true)}
        onOpenSubscription={() => setIsSubscriptionOpen(true)}
        onOpenCustomerShare={() => setIsCustomerShareOpen(true)}
        isCustomerOnly={isCustomerOnly}
        onSimulateSMS={triggerSimulatedSMS}
        smsCount={smsNotifications.length}
        onOpenSplash={() => setIsSplashOpen(true)}
      />

      <div className="w-full border-b border-border/60 bg-white/40 dark:bg-black/25 backdrop-blur-[12px]">
        <div
          className={`max-w-6xl mx-auto px-4 sm:px-8 py-3 grid gap-2.5 ${
            !isCustomerOnly ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 max-w-md'
          }`}
        >
          <AiVoiceWidget
            isListening={isListening}
            isVoiceActive={isVoiceActive}
            isAssistantActive={activeTab === 'assistant'}
            toggleVoiceChat={toggleVoiceChat}
            toggleLang={toggleLang}
            onOpenAssistant={() => {
              handleRoleChange('customer');
              setActiveTab('assistant');
            }}
          />

          {!isCustomerOnly &&
            [
              {
                id: 'customer' as const,
                title: 'โหมดลูกค้า · Customer',
                desc: 'จองที่พัก/บริการ และแผนที่ 3 มิติ',
                defaultTab: 'marketplace',
              },
              {
                id: 'partner' as const,
                title: 'โหมดพาร์ทเนอร์ · Partner',
                desc: 'เชื่อมต่อ OTA จัดการที่พัก และส่วนแบ่ง 70%',
                defaultTab: 'partner',
              },
              {
                id: 'provider' as const,
                title: 'โหมดผู้ให้บริการ · Provider',
                desc: 'กระดานรับงานภาคสนาม และค่าตอบแทน',
                defaultTab: 'provider',
              },
            ].map((mode) => {
              const isSelected = userRole === mode.id && activeTab !== 'assistant';
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => {
                    handleRoleChange(mode.id);
                    setActiveTab(mode.defaultTab);
                  }}
                  className={`text-left px-4 py-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 min-w-0 ${
                    isSelected
                      ? 'glass-card border-accent'
                      : 'bg-white/45 dark:bg-white/5 backdrop-blur-[12px] border-border/70 hover:border-border hover:bg-white/70 dark:hover:bg-white/10'
                  }`}
                >
                  <div className="min-w-0">
                    <div className={`text-xs font-bold truncate ${isSelected ? 'text-accent' : 'text-ink'}`}>
                      {mode.title}
                    </div>
                    <div className="text-[11px] text-muted truncate">{mode.desc}</div>
                  </div>
                  <span
                    className={`text-[11px] font-semibold shrink-0 ${
                      isSelected ? 'text-accent' : 'text-muted'
                    }`}
                  >
                    {isSelected ? 'กำลังใช้งาน' : 'สลับโหมด'}
                  </span>
                </button>
              );
            })}
        </div>

        {voiceError && (
          <div className="max-w-6xl mx-auto px-4 sm:px-8 pb-3">
            <div className="glass-card border border-rose-300 dark:border-rose-800/60 bg-rose-50/80 dark:bg-rose-950/30 px-4 py-2.5 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-rose-700 dark:text-rose-300">
              <span>{voiceError}</span>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noreferrer"
                  className="bg-rose-600 hover:bg-rose-700 text-white font-semibold py-1 px-2.5 rounded-lg transition-colors whitespace-nowrap"
                >
                  เปิดในแท็บใหม่
                </a>
                <button
                  type="button"
                  onClick={() => setVoiceError(null)}
                  className="border border-rose-300 dark:border-rose-800 font-semibold py-1 px-2.5 rounded-lg hover:bg-rose-100/50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  ปิด
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 w-full max-w-6xl mx-auto flex flex-col items-center px-4 sm:px-8 gap-8 py-8 overflow-y-auto">
        
        {activeTab === 'provider' && (
          <ProviderPortal user={user} reservations={reservations} />
        )}

        {activeTab === 'assistant' && (
          <Assistant 
            response={response}
            isListening={isListening}
            isProcessing={isProcessing}
            isHighThinking={isHighThinking}
            setIsHighThinking={setIsHighThinking}
            language={language}
            startListening={startListening}
            toggleVoiceChat={toggleVoiceChat}
            isVoiceActive={isVoiceActive}
            toggleLang={toggleLang}
            onRefine={handleRefine}
            onSubmitQuery={handleQuery}
            onClearResponse={() => setResponse('')}
            voiceError={voiceError}
            setVoiceError={setVoiceError}
          />
        )}

        {activeTab === 'dashboard' && (
          <Dashboard 
            user={user}
            reservations={reservations}
            events={events}
            conflicts={conflicts}
            syncStatus={syncStatus}
            syncedEventsCount={syncedEventsCount}
            lastSyncTime={lastSyncTime}
            syncError={syncError}
            calendarId={calendarId}
            setCalendarId={setCalendarId}
            icalUrl={icalUrl}
            setIcalUrl={setIcalUrl}
            logout={logout}
            loginWithGoogle={loginWithGoogle}
            handleSyncAll={handleSyncAll}
            voiceProfile={voiceProfile}
            setVoiceProfile={setVoiceProfile}
            speakingSpeed={speakingSpeed}
            setSpeakingSpeed={setSpeakingSpeed}
            onSimulateSMS={triggerSimulatedSMS}
          />
        )}

        {activeTab === 'marketplace' && (
          <Catalog 
            services={services}
            dynamicPricing={dynamicPricing}
            marketplaceConfig={marketplaceConfig}
            setSelectedService={setSelectedService}
            getPriceForService={getPriceForService}
            setSelectedProperty={setSelectedProperty}
            isOffline={isOffline}
          />
        )}

        {activeTab === 'partner' && (
          <Partner
            handlePartnerSubmit={handlePartnerSubmit}
            listings={partnerListings}
            reservations={reservations}
            partnerId={user?.uid || 'user_npsx28'}
            partnerEmail={user?.email || 'npsx28@gmail.com'}
            isFirebaseAuthenticated={!!auth?.currentUser}
            onSwitchDemoPartner={(nextPartnerId, nextEmail) => {
              setUser({
                uid: nextPartnerId,
                email: nextEmail,
                displayName: nextEmail,
                emailVerified: true,
              } as User);
            }}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarTab 
            syncStatus={syncStatus} 
            handleSyncAll={handleSyncAll} 
            icalUrl={icalUrl} 
            setIcalUrl={setIcalUrl} 
            calendarId={calendarId} 
            setCalendarId={setCalendarId} 
            reservations={reservations}
            events={events}
            conflicts={conflicts}
            lastSyncTime={lastSyncTime}
            syncedEventsCount={syncedEventsCount}
            syncError={syncError}
            partnerId={user?.uid || 'user_npsx28'}
            partnerEmail={user?.email || 'npsx28@gmail.com'}
            listings={partnerListings}
          />
        )}

        {activeTab === 'locations' && (
          <LocationsTab paymentLink={(import.meta as any).env.VITE_TIB_PAYMENT_LINK} onSelectProperty={setSelectedProperty} />
        )}

        {activeTab === 'profile' && (
          <UserProfile 
            user={user} 
            setUser={setUser} 
            reservations={reservations} 
            userPhoneNumber={userPhoneNumber}
            setUserPhoneNumber={setUserPhoneNumber}
            onNavigateToMarketplace={() => setActiveTab('marketplace')}
          />
        )}
      </div>

      <Footer onOpenPolicies={() => setIsPoliciesOpen(true)} />
    </main>

      <AnimatePresence>
        <LoginModal 
          key="login-modal"
          isOpen={isLoginModalOpen}
          onClose={() => {
            setIsLoginModalOpen(false);
            if (auth?.currentUser || user) {
              setActiveTab('dashboard');
            }
          }}
          role={userRole}
          onLoginSuccess={(userData) => {
            setUser({
              uid: `qr_${Date.now()}`,
              displayName: userData.name,
              email: userData.email,
            } as any);
            setIsLoginModalOpen(false);
            setActiveTab(userRole === 'provider' ? 'provider' : userRole === 'partner' ? 'partner' : 'dashboard');
          }}
        />
        <PoliciesModal 
          key="policies-modal"
          isOpen={isPoliciesOpen}
          onClose={() => setIsPoliciesOpen(false)}
        />
        <SubscriptionModal
          key="subscription-modal"
          isOpen={isSubscriptionOpen}
          onClose={() => setIsSubscriptionOpen(false)}
          userRole={userRole}
        />
        <CustomerShareModal
          key="customer-share-modal"
          isOpen={isCustomerShareOpen}
          onClose={() => setIsCustomerShareOpen(false)}
        />
        <PropertyDetailsModal 
          key="property-modal"
          property={selectedProperty}
          onClose={() => setSelectedProperty(null)}
          onBook={handleCheckout}
        />

        <ServiceModal 
          key="service-modal"
          selectedService={selectedService}
          setSelectedService={setSelectedService}
          getPriceForService={getPriceForService}
          handleInteraVoice={handleInteraVoice}
          isListening={isListening}
          aiResponse={aiResponse}
          handleCheckout={handleCheckout}
          handleSetAlert={handleSetAlert}
        />

        <ConfirmationModal 
          key="confirmation-modal"
          showConfirmation={showConfirmation}
          setShowConfirmation={setShowConfirmation}
          confirmedReservation={confirmedReservation}
          handleVoiceRecord={handleVoiceRecord}
          isListening={isListening}
          transcript={transcript}
        />

        <SplashScreen 
          key="splash-screen"
          isOpen={isSplashOpen}
          onClose={() => setIsSplashOpen(false)}
        />
      </AnimatePresence>
    </>
  );
}
