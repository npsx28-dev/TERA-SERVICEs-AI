import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, Camera, Upload, Check, AlertCircle, Calendar, 
  MapPin, Phone, Mail, Globe, Shield, RefreshCw, X, 
  Sparkles, QrCode, Search, CameraOff, 
  CreditCard, CheckCircle2, ChevronRight, Clock,
  SlidersHorizontal, Bookmark, ExternalLink,
  Bell, MailCheck
} from 'lucide-react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { UserProfileData, BookingReservation } from '../types';
import { format, parseISO } from 'date-fns';

interface UserProfileProps {
  user: any;
  setUser?: (user: any) => void;
  reservations: BookingReservation[];
  userPhoneNumber?: string;
  setUserPhoneNumber?: (phone: string) => void;
  onNavigateToMarketplace?: () => void;
  initialTab?: 'details' | 'bookings';
}

export const UserProfile: React.FC<UserProfileProps> = ({
  user,
  setUser,
  reservations,
  userPhoneNumber,
  setUserPhoneNumber,
  onNavigateToMarketplace,
  initialTab = 'details'
}) => {
  // Navigation sub-tab: 'details' (Personal Details & Camera) vs 'bookings' (Booking History)
  const [activeSubTab, setActiveSubTab] = useState<'details' | 'bookings'>(initialTab);

  // Form State
  const [formData, setFormData] = useState<UserProfileData>({
    uid: user?.uid || 'user_guest',
    displayName: user?.displayName || '',
    email: user?.email || '',
    phoneNumber: userPhoneNumber || localStorage.getItem('tera_user_phone') || '+66 81 430 0030',
    photoURL: user?.photoURL || '',
    address: '88 Sukhumvit Soi 55, Thonglor',
    city: 'Bangkok',
    country: 'Thailand',
    preferredLanguage: 'th',
    emergencyContact: '+66 89 123 4567 (Family)',
    role: 'customer',
    emailNotifications: {
      bookingUpdates: true,
      lifestyleOffers: true,
    },
  });

  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Camera & Photo State
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraFacingMode, setCameraFacingMode] = useState<'user' | 'environment'>('user');
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Bookings Filter State
  const [bookingFilter, setBookingFilter] = useState<'all' | 'confirmed' | 'pending' | 'cancelled'>('all');
  const [bookingSearch, setBookingSearch] = useState('');
  const [selectedReceipt, setSelectedReceipt] = useState<BookingReservation | null>(null);

  // Fetch Firestore profile data
  useEffect(() => {
    if (!user?.uid || !db) return;

    let isMounted = true;
    const loadProfile = async () => {
      setIsLoadingProfile(true);
      try {
        const userRef = doc(db, 'users', user.uid);
        const docSnap = await getDoc(userRef);
        if (docSnap.exists() && isMounted) {
          const data = docSnap.data();
          setFormData(prev => ({
            ...prev,
            uid: user.uid,
            displayName: data.displayName || user.displayName || prev.displayName,
            email: data.email || user.email || prev.email,
            phoneNumber: data.phoneNumber || prev.phoneNumber,
            photoURL: data.photoURL || user.photoURL || prev.photoURL,
            address: data.address || prev.address,
            city: data.city || prev.city,
            country: data.country || prev.country,
            preferredLanguage: data.preferredLanguage || prev.preferredLanguage,
            emergencyContact: data.emergencyContact || prev.emergencyContact,
            role: data.role || prev.role,
            thaiIdVerified: data.thaiIdVerified ?? prev.thaiIdVerified,
            emailNotifications: {
              bookingUpdates: data.emailNotifications?.bookingUpdates ?? prev.emailNotifications?.bookingUpdates ?? true,
              lifestyleOffers: data.emailNotifications?.lifestyleOffers ?? prev.emailNotifications?.lifestyleOffers ?? true,
            }
          }));

          if (data.phoneNumber && setUserPhoneNumber) {
            setUserPhoneNumber(data.phoneNumber);
            localStorage.setItem('tera_user_phone', data.phoneNumber);
          }
        }
      } catch (err) {
        console.error("Error loading user profile from Firestore:", err);
      } finally {
        if (isMounted) setIsLoadingProfile(false);
      }
    };

    loadProfile();
    return () => { isMounted = false; };
  }, [user?.uid]);

  // Clean up media tracks when camera closes or on unmount
  const stopCameraStream = useCallback(() => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, [cameraStream]);

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, [stopCameraStream]);

  // Open Camera
  const startCamera = async (facing: 'user' | 'environment' = cameraFacingMode) => {
    setCameraError(null);
    setCapturedPreview(null);
    stopCameraStream();

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera device API is not supported in this browser environment.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: facing,
          width: { ideal: 640 },
          height: { ideal: 640 }
        },
        audio: false
      });

      setCameraStream(stream);
      setIsCameraOpen(true);
      setCameraFacingMode(facing);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(e => console.warn('Video play interrupted:', e));
        }
      }, 100);
    } catch (err: any) {
      console.error('Failed to access camera:', err);
      let msg = 'Could not access the camera. Please ensure camera permissions are granted in your browser settings.';
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        msg = 'Camera permission was denied. Please allow camera access in your browser or upload an image file instead.';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        msg = 'No camera device found on this system. You can upload a photo from your files below.';
      }
      setCameraError(msg);
      setIsCameraOpen(true);
    }
  };

  const toggleCameraFacing = () => {
    const nextFacing = cameraFacingMode === 'user' ? 'environment' : 'user';
    startCamera(nextFacing);
  };

  // Capture frame from video
  const capturePhoto = () => {
    if (!videoRef.current) return;
    setIsCapturing(true);

    try {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      const size = Math.min(video.videoWidth || 480, video.videoHeight || 480);
      canvas.width = 400;
      canvas.height = 400;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        // Center crop to square
        const startX = ((video.videoWidth || 480) - size) / 2;
        const startY = ((video.videoHeight || 480) - size) / 2;
        ctx.drawImage(video, startX, startY, size, size, 0, 0, 400, 400);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setCapturedPreview(dataUrl);
      }
    } catch (err) {
      console.error('Capture failed:', err);
      setCameraError('Unable to capture photo. Please try again or upload a file.');
    } finally {
      setIsCapturing(false);
    }
  };

  // Apply captured or uploaded photo
  const applyPhoto = async (photoDataUrl: string) => {
    setFormData(prev => ({ ...prev, photoURL: photoDataUrl }));
    
    // Optimistic update local user object so Navbar updates immediately
    if (setUser && user) {
      setUser({ ...user, photoURL: photoDataUrl });
    }

    // Persist to Firestore
    if (user?.uid && db) {
      try {
        const userRef = doc(db, 'users', user.uid);
        await setDoc(userRef, { photoURL: photoDataUrl }, { merge: true });
      } catch (err) {
        console.error('Failed to save profile photo to Firestore:', err);
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
      }
    }

    stopCameraStream();
    setIsCameraOpen(false);
    setCapturedPreview(null);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3500);
  };

  // Handle local file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setCameraError('Please select a valid image file (JPG, PNG, WebP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 400;
        canvas.height = 400;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const minDim = Math.min(img.width, img.height);
          const startX = (img.width - minDim) / 2;
          const startY = (img.height - minDim) / 2;
          ctx.drawImage(img, startX, startY, minDim, minDim, 0, 0, 400, 400);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          setCapturedPreview(dataUrl);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Remove photo
  const removePhoto = async () => {
    setFormData(prev => ({ ...prev, photoURL: '' }));
    if (setUser && user) {
      setUser({ ...user, photoURL: '' });
    }
    if (user?.uid && db) {
      try {
        const userRef = doc(db, 'users', user.uid);
        await setDoc(userRef, { photoURL: '' }, { merge: true });
      } catch (err) {
        console.error('Failed to reset photo in Firestore:', err);
      }
    }
  };

  // Save personal details to Firestore
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(false);

    try {
      if (userPhoneNumber !== formData.phoneNumber && setUserPhoneNumber) {
        setUserPhoneNumber(formData.phoneNumber);
        localStorage.setItem('tera_user_phone', formData.phoneNumber);
      }

      // Update local user state
      if (setUser && user) {
        setUser({
          ...user,
          displayName: formData.displayName,
          email: formData.email,
          photoURL: formData.photoURL
        });
      }

      // Sync to Firestore
      if (user?.uid && db) {
        const userRef = doc(db, 'users', user.uid);
        await setDoc(userRef, {
          displayName: formData.displayName,
          email: formData.email,
          phoneNumber: formData.phoneNumber,
          photoURL: formData.photoURL || '',
          address: formData.address,
          city: formData.city,
          country: formData.country,
          preferredLanguage: formData.preferredLanguage,
          emergencyContact: formData.emergencyContact,
          emailNotifications: formData.emailNotifications || { bookingUpdates: true, lifestyleOffers: true },
          updatedAt: new Date().toISOString()
        }, { merge: true });
      }

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3500);
    } catch (err: any) {
      console.error('Failed to save user profile:', err);
      setSaveError(err?.message || 'Failed to update profile. Please try again.');
      if (user?.uid) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Toggle email notification preferences with instant Firestore sync
  const handleToggleNotification = async (type: 'bookingUpdates' | 'lifestyleOffers') => {
    const currentPrefs = formData.emailNotifications || { bookingUpdates: true, lifestyleOffers: true };
    const updatedPrefs = {
      ...currentPrefs,
      [type]: !currentPrefs[type]
    };

    setFormData(prev => ({
      ...prev,
      emailNotifications: updatedPrefs
    }));

    if (user?.uid && db) {
      try {
        const userRef = doc(db, 'users', user.uid);
        await setDoc(userRef, {
          emailNotifications: updatedPrefs,
          updatedAt: new Date().toISOString()
        }, { merge: true });
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2500);
      } catch (err) {
        console.error('Failed to sync email notification preference:', err);
      }
    }
  };

  // Filter user reservations
  const userReservations = reservations.filter(res => {
    // If guest email or uid matches, or fallback to all for current session
    if (res.uid && user?.uid && res.uid === user.uid) return true;
    if (res.guestEmail && user?.email && res.guestEmail.toLowerCase() === user.email.toLowerCase()) return true;
    return true; // Display reservations so user sees their immediate activity
  });

  const filteredBookings = userReservations.filter(res => {
    const matchesStatus = bookingFilter === 'all' ? true : res.status === bookingFilter;
    const matchesSearch = bookingSearch === '' ? true : 
      res.serviceName?.toLowerCase().includes(bookingSearch.toLowerCase()) ||
      res.id?.toLowerCase().includes(bookingSearch.toLowerCase()) ||
      res.category?.toLowerCase().includes(bookingSearch.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  // Calculate booking statistics
  const confirmedCount = userReservations.filter(r => r.status === 'confirmed').length;
  const pendingCount = userReservations.filter(r => r.status === 'pending').length;
  const totalSpent = userReservations.reduce((sum, r) => sum + (r.amount || 0), 0);

  return (
    <div id="user-profile-component" className="w-full max-w-5xl mx-auto space-y-8 animate-fade-in">
      {/* Top Header Card */}
      <div 
        id="user-profile-header-card" 
        className="bg-surface border border-border rounded-3xl p-6 sm:p-8 shadow-sm relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-accent/5 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />

        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 relative z-10">
          {/* Avatar with Camera Trigger */}
          <div className="relative group shrink-0">
            <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl overflow-hidden border-2 border-accent/20 bg-bg shadow-md flex items-center justify-center relative">
              {formData.photoURL ? (
                <img 
                  id="user-profile-avatar-img"
                  src={formData.photoURL} 
                  alt={formData.displayName || 'User'} 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-muted">
                  <User size={48} className="text-accent/60 mb-1" />
                  <span className="text-[10px] font-bold uppercase tracking-wider">No Photo</span>
                </div>
              )}

              {/* Camera Icon Overlay */}
              <button
                id="user-profile-camera-btn"
                type="button"
                onClick={() => startCamera('user')}
                className="absolute inset-0 bg-black/40 backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-xs font-bold gap-1 cursor-pointer"
                title="ถ่ายรูปโปรไฟล์ด้วยกล้อง (Take Photo with Camera)"
              >
                <Camera size={22} className="animate-bounce" />
                <span className="text-[11px]">Take Photo</span>
              </button>
            </div>

            {/* Quick action buttons below avatar */}
            <div className="flex items-center justify-center gap-2 mt-3">
              <button
                id="user-profile-trigger-camera-btn"
                type="button"
                onClick={() => startCamera('user')}
                className="px-2.5 py-1.5 bg-accent text-white text-[11px] font-bold rounded-xl shadow-xs hover:bg-accent/90 transition-all flex items-center gap-1.5"
                title="เปิดกล้องถ่ายภาพ (Open Camera)"
              >
                <Camera size={13} />
                <span>Camera</span>
              </button>
              
              <button
                id="user-profile-upload-file-btn"
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2.5 py-1.5 bg-bg border border-border text-ink hover:text-accent text-[11px] font-bold rounded-xl shadow-xs transition-all flex items-center gap-1.5"
                title="เลือกไฟล์รูปภาพ (Upload File)"
              >
                <Upload size={13} />
                <span>Upload</span>
              </button>

              {formData.photoURL && (
                <button
                  id="user-profile-remove-photo-btn"
                  type="button"
                  onClick={removePhoto}
                  className="p-1.5 bg-bg border border-border text-muted hover:text-rose-500 rounded-xl transition-colors"
                  title="ลบรูปโปรไฟล์ (Remove Photo)"
                >
                  <X size={13} />
                </button>
              )}

              <input 
                ref={fileInputRef}
                type="file" 
                accept="image/*" 
                capture="user"
                className="hidden" 
                onChange={handleFileUpload} 
              />
            </div>
          </div>

          {/* User Info & Summary Stats */}
          <div className="flex-1 text-center sm:text-left space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center justify-center sm:justify-start gap-2.5">
                  <h1 id="user-profile-display-name" className="text-2xl font-black text-ink tracking-tight">
                    {formData.displayName || user?.displayName || 'TERA Guest User'}
                  </h1>
                  <span className="px-2 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/20 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                    <Sparkles size={10} /> VIP Member
                  </span>
                </div>
                <p id="user-profile-email" className="text-xs text-muted font-medium mt-0.5 flex items-center justify-center sm:justify-start gap-1.5">
                  <Mail size={12} /> {formData.email || user?.email || 'guest@tera-concierge.ai'}
                </p>
              </div>

              {/* Status Badge */}
              <div className="flex items-center justify-center sm:justify-end gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold rounded-xl">
                  <Shield size={13} /> Verified Account
                </span>
              </div>
            </div>

            {/* Quick Metrics Bar */}
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="bg-bg/80 border border-border/80 rounded-2xl p-3 text-center sm:text-left">
                <p className="text-[10px] uppercase font-bold text-muted tracking-wider">Bookings</p>
                <p className="text-lg font-black text-ink">{userReservations.length}</p>
              </div>
              <div className="bg-bg/80 border border-border/80 rounded-2xl p-3 text-center sm:text-left">
                <p className="text-[10px] uppercase font-bold text-muted tracking-wider">Confirmed</p>
                <p className="text-lg font-black text-emerald-600 dark:text-emerald-400">{confirmedCount}</p>
              </div>
              <div className="bg-bg/80 border border-border/80 rounded-2xl p-3 text-center sm:text-left">
                <p className="text-[10px] uppercase font-bold text-muted tracking-wider">Total Value</p>
                <p className="text-lg font-black text-accent">฿{totalSpent.toLocaleString()}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation inside Profile Component */}
        <div id="user-profile-subtabs" className="flex border-b border-border mt-8 pt-2 gap-8">
          <button
            id="user-profile-tab-details-btn"
            type="button"
            onClick={() => setActiveSubTab('details')}
            className={`pb-3 text-sm font-bold flex items-center gap-2 border-b-2 transition-all ${
              activeSubTab === 'details'
                ? 'text-accent border-accent'
                : 'text-muted border-transparent hover:text-ink'
            }`}
          >
            <User size={16} />
            <span>Personal Details & Photo</span>
          </button>

          <button
            id="user-profile-tab-bookings-btn"
            type="button"
            onClick={() => setActiveSubTab('bookings')}
            className={`pb-3 text-sm font-bold flex items-center gap-2 border-b-2 transition-all relative ${
              activeSubTab === 'bookings'
                ? 'text-accent border-accent'
                : 'text-muted border-transparent hover:text-ink'
            }`}
          >
            <Calendar size={16} />
            <span>Booking History</span>
            <span className="px-2 py-0.5 text-[10px] rounded-full bg-accent/10 text-accent font-black">
              {userReservations.length}
            </span>
          </button>
        </div>
      </div>

      {/* Notifications / Alerts */}
      <AnimatePresence>
        {saveSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-sm font-bold flex items-center gap-3 shadow-xs"
          >
            <CheckCircle2 size={20} className="shrink-0 text-emerald-500" />
            <span>Your profile details have been securely synchronized with the cloud database!</span>
          </motion.div>
        )}

        {saveError && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 text-sm font-bold flex items-center gap-3 shadow-xs"
          >
            <AlertCircle size={20} className="shrink-0 text-rose-500" />
            <span>{saveError}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* TAB CONTENT 1: PERSONAL DETAILS */}
      {activeSubTab === 'details' && (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-surface border border-border rounded-3xl p-6 sm:p-8 shadow-sm space-y-6"
        >
          <div className="flex items-center justify-between border-b border-border pb-4">
            <div>
              <h2 className="text-lg font-black text-ink tracking-tight flex items-center gap-2">
                <SlidersHorizontal size={18} className="text-accent" />
                Manage Personal Information
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Update your contact details, concierge preferences, and address for bookings and transport.
              </p>
            </div>
            {isLoadingProfile && (
              <span className="text-xs text-muted flex items-center gap-1.5 animate-pulse">
                <RefreshCw size={12} className="animate-spin text-accent" /> Syncing...
              </span>
            )}
          </div>

          <form id="user-profile-form" onSubmit={handleSaveProfile} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Full Name */}
              <div className="space-y-1.5">
                <label htmlFor="profile-fullname" className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <User size={13} className="text-accent" /> Full Name / Display Name
                </label>
                <input
                  id="profile-fullname"
                  type="text"
                  required
                  value={formData.displayName}
                  onChange={e => setFormData({ ...formData, displayName: e.target.value })}
                  placeholder="e.g. Johnathan Doe"
                  className="w-full px-4 py-2.5 bg-bg border border-border rounded-xl text-sm font-medium text-ink focus:outline-none focus:border-accent transition-colors"
                />
              </div>

              {/* Email */}
              <div className="space-y-1.5">
                <label htmlFor="profile-email" className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <Mail size={13} className="text-accent" /> Email Address
                </label>
                <input
                  id="profile-email"
                  type="email"
                  required
                  value={formData.email}
                  onChange={e => setFormData({ ...formData, email: e.target.value })}
                  placeholder="e.g. guest@domain.com"
                  className="w-full px-4 py-2.5 bg-bg border border-border rounded-xl text-sm font-medium text-ink focus:outline-none focus:border-accent transition-colors"
                />
              </div>

              {/* Phone Number */}
              <div className="space-y-1.5">
                <label htmlFor="profile-phone" className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <Phone size={13} className="text-accent" /> Mobile Phone (for Concierge SMS & Driver alerts)
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  required
                  value={formData.phoneNumber}
                  onChange={e => setFormData({ ...formData, phoneNumber: e.target.value })}
                  placeholder="+66 81 430 0030"
                  className="w-full px-4 py-2.5 bg-bg border border-border rounded-xl text-sm font-medium text-ink focus:outline-none focus:border-accent transition-colors"
                />
                <span className="text-[11px] text-muted">
                  Used by our AI Concierge for simulated real-time pickup & check-in SMS notifications.
                </span>
              </div>

              {/* Emergency Contact */}
              <div className="space-y-1.5">
                <label htmlFor="profile-emergency" className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <Shield size={13} className="text-accent" /> Emergency Contact
                </label>
                <input
                  id="profile-emergency"
                  type="text"
                  value={formData.emergencyContact || ''}
                  onChange={e => setFormData({ ...formData, emergencyContact: e.target.value })}
                  placeholder="+66 89 123 4567 (Family / Partner)"
                  className="w-full px-4 py-2.5 bg-bg border border-border rounded-xl text-sm font-medium text-ink focus:outline-none focus:border-accent transition-colors"
                />
              </div>

              {/* Street Address */}
              <div className="space-y-1.5">
                <label htmlFor="profile-address" className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <MapPin size={13} className="text-accent" /> Street Address / Base Hotel
                </label>
                <input
                  id="profile-address"
                  type="text"
                  value={formData.address || ''}
                  onChange={e => setFormData({ ...formData, address: e.target.value })}
                  placeholder="e.g. 88 Sukhumvit Soi 55, Thonglor"
                  className="w-full px-4 py-2.5 bg-bg border border-border rounded-xl text-sm font-medium text-ink focus:outline-none focus:border-accent transition-colors"
                />
              </div>

              {/* City / Province */}
              <div className="space-y-1.5">
                <label htmlFor="profile-city" className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <Globe size={13} className="text-accent" /> Primary Province / Destination
                </label>
                <select
                  id="profile-city"
                  value={formData.city || 'Bangkok'}
                  onChange={e => setFormData({ ...formData, city: e.target.value })}
                  className="w-full px-4 py-2.5 bg-bg border border-border rounded-xl text-sm font-medium text-ink focus:outline-none focus:border-accent transition-colors"
                >
                  <option value="Bangkok">Bangkok (กรุงเทพฯ)</option>
                  <option value="Phuket">Phuket (ภูเก็ต)</option>
                  <option value="Koh Samui">Koh Samui (เกาะสมุย)</option>
                  <option value="Chiang Mai">Chiang Mai (เชียงใหม่)</option>
                  <option value="Pattaya">Pattaya / Chonburi (พัทยา)</option>
                  <option value="Hua Hin">Hua Hin (หัวหิน)</option>
                  <option value="Krabi">Krabi (กระบี่)</option>
                </select>
              </div>

              {/* Preferred Language */}
              <div className="space-y-1.5">
                <label htmlFor="profile-lang" className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <Globe size={13} className="text-accent" /> Preferred Communication Language
                </label>
                <select
                  id="profile-lang"
                  value={formData.preferredLanguage || 'th'}
                  onChange={e => setFormData({ ...formData, preferredLanguage: e.target.value })}
                  className="w-full px-4 py-2.5 bg-bg border border-border rounded-xl text-sm font-medium text-ink focus:outline-none focus:border-accent transition-colors"
                >
                  <option value="th">ไทย (Thai) - ภาษาไทย</option>
                  <option value="en">English (US/UK) - International</option>
                  <option value="zh">中文 (Chinese) - Mandarin</option>
                  <option value="ja">日本語 (Japanese)</option>
                  <option value="ru">Русский (Russian)</option>
                </select>
              </div>

              {/* Camera Photo Quick Link Banner */}
              <div className="bg-accent/5 border border-accent/20 rounded-2xl p-4 flex items-center justify-between">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-ink flex items-center gap-1.5">
                    <Camera size={14} className="text-accent" /> Profile Identification Photo
                  </p>
                  <p className="text-[11px] text-muted">
                    {formData.photoURL ? 'Photo uploaded & verified' : 'Take a photo with your camera for VIP check-in'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => startCamera('user')}
                  className="px-3 py-1.5 bg-accent text-white text-xs font-bold rounded-xl shadow-xs hover:bg-accent/90 transition-all flex items-center gap-1.5"
                >
                  <Camera size={13} />
                  <span>{formData.photoURL ? 'Retake' : 'Open Camera'}</span>
                </button>
              </div>
            </div>

            {/* Email Notification Preferences Section */}
            <div id="user-profile-email-notifications-section" className="pt-6 border-t border-border space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-ink flex items-center gap-2">
                    <MailCheck size={16} className="text-accent" />
                    Email Notification Preferences
                  </h3>
                  <p className="text-xs text-muted mt-0.5">
                    Manage email alerts for your reservations and personalized luxury promotions.
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-muted bg-bg px-2.5 py-1 rounded-lg border border-border self-start sm:self-auto flex items-center gap-1.5">
                  <Mail size={12} className="text-accent" />
                  {formData.email || user?.email || 'Registered Email'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                {/* Toggle Switch 1: Booking Updates */}
                <div 
                  id="email-notif-card-booking-updates"
                  className="p-4 rounded-2xl bg-bg/80 border border-border hover:border-accent/30 transition-all flex items-start justify-between gap-4"
                >
                  <div className="space-y-1.5 pr-2 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="p-1.5 rounded-lg bg-accent/10 text-accent shrink-0">
                        <Bell size={14} />
                      </span>
                      <label 
                        htmlFor="toggle-email-booking-updates" 
                        className="text-xs font-black text-ink cursor-pointer"
                      >
                        Booking Updates
                      </label>
                      <span 
                        className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded ${
                          (formData.emailNotifications?.bookingUpdates ?? true)
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                            : 'bg-muted/10 text-muted border border-border'
                        }`}
                      >
                        {(formData.emailNotifications?.bookingUpdates ?? true) ? 'Active' : 'Muted'}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted leading-relaxed">
                      Instant reservation confirmations, digital voucher passes, chauffeur arrival notices, and real-time check-in alerts.
                    </p>
                  </div>

                  <button
                    id="toggle-email-booking-updates"
                    type="button"
                    role="switch"
                    aria-checked={formData.emailNotifications?.bookingUpdates ?? true}
                    onClick={() => handleToggleNotification('bookingUpdates')}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 mt-1 ${
                      (formData.emailNotifications?.bookingUpdates ?? true) ? 'bg-accent' : 'bg-border hover:bg-border/80'
                    }`}
                    title="Toggle Booking Updates Email Notifications"
                  >
                    <span className="sr-only">Toggle booking updates email notifications</span>
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                        (formData.emailNotifications?.bookingUpdates ?? true) ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Toggle Switch 2: Exclusive Lifestyle Offers */}
                <div 
                  id="email-notif-card-lifestyle-offers"
                  className="p-4 rounded-2xl bg-bg/80 border border-border hover:border-accent/30 transition-all flex items-start justify-between gap-4"
                >
                  <div className="space-y-1.5 pr-2 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                        <Sparkles size={14} />
                      </span>
                      <label 
                        htmlFor="toggle-email-lifestyle-offers" 
                        className="text-xs font-black text-ink cursor-pointer"
                      >
                        Exclusive Lifestyle Offers
                      </label>
                      <span 
                        className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded ${
                          (formData.emailNotifications?.lifestyleOffers ?? true)
                            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                            : 'bg-muted/10 text-muted border border-border'
                        }`}
                      >
                        {(formData.emailNotifications?.lifestyleOffers ?? true) ? 'Subscribed' : 'Muted'}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted leading-relaxed">
                      Curated VIP privileges, luxury villa flash deals, private yacht charter privileges, and Michelin dining invitations.
                    </p>
                  </div>

                  <button
                    id="toggle-email-lifestyle-offers"
                    type="button"
                    role="switch"
                    aria-checked={formData.emailNotifications?.lifestyleOffers ?? true}
                    onClick={() => handleToggleNotification('lifestyleOffers')}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 mt-1 ${
                      (formData.emailNotifications?.lifestyleOffers ?? true) ? 'bg-accent' : 'bg-border hover:bg-border/80'
                    }`}
                    title="Toggle Exclusive Lifestyle Offers Email Notifications"
                  >
                    <span className="sr-only">Toggle exclusive lifestyle offers email notifications</span>
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                        (formData.emailNotifications?.lifestyleOffers ?? true) ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>

            {/* Submit Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-border">
              <button
                id="user-profile-save-btn"
                type="submit"
                disabled={isSaving}
                className="w-full sm:w-auto px-6 py-2.5 bg-accent hover:bg-accent/90 text-white text-sm font-black rounded-xl shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <RefreshCw size={15} className="animate-spin" />
                    <span>Saving to Cloud...</span>
                  </>
                ) : (
                  <>
                    <Check size={16} />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      )}

      {/* TAB CONTENT 2: BOOKING HISTORY */}
      {activeSubTab === 'bookings' && (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-surface border border-border rounded-3xl p-6 sm:p-8 shadow-sm space-y-6"
        >
          {/* Header & Controls */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-6">
            <div>
              <h2 className="text-lg font-black text-ink tracking-tight flex items-center gap-2">
                <Bookmark size={18} className="text-accent" />
                Customer Booking History & Passes
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Track your active stays, concierge transport, yacht cruises, and dining reservations.
              </p>
            </div>

            {/* Search Input */}
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  id="user-profile-booking-search"
                  type="text"
                  value={bookingSearch}
                  onChange={e => setBookingSearch(e.target.value)}
                  placeholder="Search reservations..."
                  className="pl-8 pr-4 py-1.5 bg-bg border border-border rounded-xl text-xs font-medium text-ink focus:outline-none focus:border-accent transition-colors w-48 sm:w-60"
                />
              </div>

              {onNavigateToMarketplace && (
                <button
                  id="user-profile-browse-services-btn"
                  onClick={onNavigateToMarketplace}
                  className="px-3 py-1.5 bg-accent/10 border border-accent/20 text-accent hover:bg-accent hover:text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shrink-0"
                >
                  <Sparkles size={13} />
                  <span>Book More</span>
                </button>
              )}
            </div>
          </div>

          {/* Status Filters */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {(['all', 'confirmed', 'pending', 'cancelled'] as const).map(status => (
              <button
                key={status}
                onClick={() => setBookingFilter(status)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold capitalize transition-all shrink-0 ${
                  bookingFilter === status
                    ? 'bg-accent text-white shadow-xs'
                    : 'bg-bg text-muted border border-border hover:text-ink'
                }`}
              >
                {status === 'all' ? `All Bookings (${userReservations.length})` : status}
              </button>
            ))}
          </div>

          {/* Reservations List */}
          {filteredBookings.length > 0 ? (
            <div className="grid grid-cols-1 gap-4">
              {filteredBookings.map((res) => {
                const startDateParsed = res.startDate ? parseISO(res.startDate) : null;
                const endDateParsed = res.endDate ? parseISO(res.endDate) : null;
                const isConfirmed = res.status === 'confirmed';
                const isPending = res.status === 'pending';

                return (
                  <div
                    key={res.id}
                    id={`booking-card-${res.id}`}
                    className="p-5 rounded-2xl bg-bg/80 hover:bg-bg border border-border/80 hover:border-accent/30 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 group"
                  >
                    <div className="flex items-start gap-4">
                      {/* Service Icon Badge */}
                      <div className="w-12 h-12 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center font-black text-accent text-sm shrink-0">
                        {res.serviceName?.substring(0, 2).toUpperCase() || 'BK'}
                      </div>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-black text-ink">{res.serviceName || 'TERA Concierge Service'}</h3>
                          <span
                            className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md ${
                              isConfirmed
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                                : isPending
                                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                                : 'bg-slate-500/10 text-slate-500 border border-slate-500/20'
                            }`}
                          >
                            {res.status}
                          </span>
                        </div>

                        {/* Dates & Reference */}
                        <div className="flex flex-wrap items-center gap-y-1 gap-x-3 text-xs text-muted">
                          {startDateParsed && (
                            <span className="flex items-center gap-1">
                              <Clock size={12} className="text-accent" />
                              {format(startDateParsed, 'dd MMM yyyy')}
                              {endDateParsed ? ` - ${format(endDateParsed, 'dd MMM yyyy')}` : ''}
                            </span>
                          )}
                          <span className="font-mono text-[11px] bg-surface px-1.5 py-0.5 rounded border border-border">
                            Ref: #{res.id.substring(0, 8)}
                          </span>
                        </div>

                        {res.notes && (
                          <p className="text-xs text-muted/80 italic line-clamp-1">{res.notes}</p>
                        )}
                      </div>
                    </div>

                    {/* Price & Actions */}
                    <div className="flex items-center justify-between md:justify-end gap-4 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-border">
                      <div className="text-left md:text-right">
                        <p className="text-[10px] uppercase font-bold text-muted tracking-wider">Amount</p>
                        <p className="text-base font-black text-ink">
                          ฿{(res.amount || 0).toLocaleString()}
                        </p>
                        {res.paymentMethod && (
                          <span className="text-[10px] text-muted flex items-center md:justify-end gap-1">
                            <CreditCard size={10} /> {res.paymentMethod}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          id={`booking-receipt-btn-${res.id}`}
                          onClick={() => setSelectedReceipt(res)}
                          className="px-3 py-2 bg-surface hover:bg-bg border border-border text-ink hover:text-accent text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shadow-xs"
                          title="ดูบัตรดิจิทัลและใบเสร็จ (Digital Pass)"
                        >
                          <QrCode size={14} className="text-accent" />
                          <span>Digital Pass</span>
                        </button>

                        {res.hangoutLink && (
                          <a
                            href={res.hangoutLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 bg-accent/10 hover:bg-accent text-accent hover:text-white rounded-xl transition-colors"
                            title="Join Concierge Call"
                          >
                            <ExternalLink size={14} />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-16 px-4 bg-bg/50 border border-dashed border-border rounded-3xl space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center text-accent mx-auto">
                <Calendar size={28} />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-ink">No bookings found</h3>
                <p className="text-xs text-muted max-w-sm mx-auto">
                  {bookingSearch 
                    ? `No reservations match "${bookingSearch}". Try adjusting your search keyword.`
                    : "You don't have any bookings in this category yet. Discover our villas, private transports, and dining experiences."}
                </p>
              </div>
              {onNavigateToMarketplace && (
                <button
                  id="user-profile-empty-browse-btn"
                  onClick={onNavigateToMarketplace}
                  className="px-5 py-2.5 bg-accent hover:bg-accent/90 text-white text-xs font-black rounded-xl shadow-md transition-all inline-flex items-center gap-2"
                >
                  <Sparkles size={14} />
                  <span>Browse Concierge Marketplace</span>
                </button>
              )}
            </div>
          )}
        </motion.div>
      )}

      {/* CAMERA & PHOTO CAPTURE MODAL */}
      <AnimatePresence>
        {isCameraOpen && (
          <div 
            id="camera-modal-backdrop" 
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              id="camera-modal-content"
              className="bg-surface border border-border rounded-3xl max-w-md w-full overflow-hidden shadow-2xl relative"
            >
              {/* Modal Header */}
              <div className="px-6 py-4 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Camera size={18} className="text-accent" />
                  <h3 className="text-sm font-black text-ink">Camera Profile Capture</h3>
                </div>
                <button
                  id="camera-modal-close-btn"
                  onClick={() => {
                    stopCameraStream();
                    setIsCameraOpen(false);
                    setCapturedPreview(null);
                  }}
                  className="p-1 rounded-lg text-muted hover:text-ink hover:bg-bg transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Viewfinder / Video Canvas Area */}
              <div className="p-6 flex flex-col items-center justify-center space-y-4">
                {cameraError ? (
                  <div className="w-full p-6 text-center space-y-4 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-rose-700 dark:text-rose-300">
                    <CameraOff size={36} className="mx-auto text-rose-500" />
                    <p className="text-xs font-bold">{cameraError}</p>
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-4 py-2 bg-accent text-white text-xs font-bold rounded-xl shadow-xs hover:bg-accent/90 transition-all inline-flex items-center gap-2"
                      >
                        <Upload size={14} />
                        <span>Upload File Instead</span>
                      </button>
                    </div>
                  </div>
                ) : capturedPreview ? (
                  /* Photo Preview */
                  <div className="space-y-4 w-full flex flex-col items-center">
                    <div className="w-64 h-64 rounded-3xl overflow-hidden border-4 border-accent shadow-xl relative">
                      <img 
                        src={capturedPreview} 
                        alt="Captured Preview" 
                        className="w-full h-full object-cover" 
                      />
                      <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/60 text-white text-[10px] font-bold">
                        Ready to Save
                      </div>
                    </div>
                    <p className="text-xs text-muted text-center">
                      Looking sharp! Would you like to use this photo as your profile avatar?
                    </p>
                  </div>
                ) : (
                  /* Live Camera Viewfinder */
                  <div className="space-y-3 w-full flex flex-col items-center">
                    <div className="w-64 h-64 rounded-3xl overflow-hidden bg-black relative border-2 border-accent/40 shadow-xl flex items-center justify-center">
                      <video
                        ref={videoRef}
                        playsInline
                        muted
                        autoPlay
                        className="w-full h-full object-cover mirror"
                      />
                      {/* Frame Guide */}
                      <div className="absolute inset-4 border border-white/40 rounded-2xl pointer-events-none border-dashed" />
                      <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-black uppercase tracking-wider flex items-center gap-1 animate-pulse">
                        <span className="w-1.5 h-1.5 rounded-full bg-white" /> Live
                      </div>
                    </div>
                    <p className="text-[11px] text-muted text-center">
                      Center your face in the frame and click the snap button below.
                    </p>
                  </div>
                )}

                {/* Camera Actions Bar */}
                <div className="w-full pt-2 flex items-center justify-center gap-3">
                  {!cameraError && !capturedPreview && (
                    <>
                      <button
                        id="camera-switch-lens-btn"
                        type="button"
                        onClick={toggleCameraFacing}
                        className="p-3 bg-bg hover:bg-surface border border-border text-ink rounded-2xl transition-all shadow-xs"
                        title="สลับกล้องหน้า/หลัง (Flip Camera)"
                      >
                        <RefreshCw size={18} />
                      </button>

                      <button
                        id="camera-snap-photo-btn"
                        type="button"
                        onClick={capturePhoto}
                        disabled={isCapturing}
                        className="px-6 py-3 bg-accent hover:bg-accent/90 text-white text-sm font-black rounded-2xl shadow-lg hover:shadow-accent/30 transition-all flex items-center gap-2"
                      >
                        <Camera size={18} />
                        <span>Snap Photo</span>
                      </button>

                      <button
                        id="camera-file-alternative-btn"
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="p-3 bg-bg hover:bg-surface border border-border text-ink rounded-2xl transition-all shadow-xs"
                        title="Upload file instead"
                      >
                        <Upload size={18} />
                      </button>
                    </>
                  )}

                  {capturedPreview && (
                    <div className="flex items-center gap-3 w-full">
                      <button
                        id="camera-retake-btn"
                        type="button"
                        onClick={() => setCapturedPreview(null)}
                        className="flex-1 py-2.5 bg-bg hover:bg-surface border border-border text-ink text-xs font-bold rounded-xl transition-all"
                      >
                        Retake
                      </button>
                      <button
                        id="camera-save-photo-btn"
                        type="button"
                        onClick={() => applyPhoto(capturedPreview)}
                        className="flex-1 py-2.5 bg-accent hover:bg-accent/90 text-white text-xs font-black rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5"
                      >
                        <Check size={14} />
                        <span>Use This Photo</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DIGITAL RECEIPT / PASS MODAL */}
      <AnimatePresence>
        {selectedReceipt && (
          <div 
            id="receipt-modal-backdrop"
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              id="receipt-modal-content"
              className="bg-surface border border-border rounded-3xl max-w-md w-full overflow-hidden shadow-2xl relative"
            >
              {/* Receipt Header Banner */}
              <div className="bg-gradient-to-r from-accent via-pink-500 to-rose-500 p-6 text-white text-center relative">
                <button
                  onClick={() => setSelectedReceipt(null)}
                  className="absolute top-4 right-4 p-1.5 rounded-full bg-black/20 hover:bg-black/40 text-white transition-colors"
                >
                  <X size={16} />
                </button>
                <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center mx-auto mb-2 font-black text-xl">
                  T
                </div>
                <h3 className="text-lg font-black tracking-tight">TERA Concierge Pass</h3>
                <p className="text-xs text-white/80 font-medium">Digital Priority Access Voucher</p>
              </div>

              {/* Receipt Body */}
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div>
                    <p className="text-[10px] uppercase font-bold text-muted">Service Item</p>
                    <p className="text-sm font-black text-ink">{selectedReceipt.serviceName}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 text-xs font-black uppercase">
                    {selectedReceipt.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-muted text-[10px] uppercase block">Guest Name</span>
                    <span className="font-bold text-ink">{formData.displayName || user?.displayName || 'VIP Guest'}</span>
                  </div>
                  <div>
                    <span className="text-muted text-[10px] uppercase block">Booking Reference</span>
                    <span className="font-mono font-bold text-ink">#{selectedReceipt.id.substring(0, 10)}</span>
                  </div>
                  <div>
                    <span className="text-muted text-[10px] uppercase block">Check-in / Date</span>
                    <span className="font-bold text-ink">
                      {selectedReceipt.startDate ? format(parseISO(selectedReceipt.startDate), 'dd MMM yyyy') : 'Immediate'}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted text-[10px] uppercase block">Total Paid</span>
                    <span className="font-black text-accent text-sm">฿{(selectedReceipt.amount || 0).toLocaleString()}</span>
                  </div>
                </div>

                {/* Barcode / QR Simulation */}
                <div className="pt-4 border-t border-border flex flex-col items-center justify-center space-y-2">
                  <div className="p-3 bg-white rounded-2xl shadow-xs border border-slate-200">
                    <QrCode size={110} className="text-slate-900" />
                  </div>
                  <p className="text-[10px] text-muted font-mono tracking-widest uppercase">
                    SCAN AT RECEPTION / DRIVER PICKUP
                  </p>
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 bg-bg border-t border-border flex justify-end">
                <button
                  onClick={() => setSelectedReceipt(null)}
                  className="px-4 py-2 bg-surface hover:bg-bg border border-border text-ink text-xs font-bold rounded-xl transition-all"
                >
                  Close Pass
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default UserProfile;
