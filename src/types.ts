
export interface NotificationPreferences {
  bookingUpdates: boolean;
  serviceReminders: boolean;
  incomingTextSMS: boolean;
}

export interface SMSNotification {
  id: string;
  sender: string;
  phoneNumber?: string;
  message: string;
  timestamp: string;
  read: boolean;
  actionUrl?: string;
}

export interface EmailNotificationPreferences {
  bookingUpdates: boolean;
  lifestyleOffers: boolean;
}

export interface UserProfileData {
  uid: string;
  displayName: string;
  email: string;
  phoneNumber: string;
  photoURL?: string;
  address?: string;
  city?: string;
  country?: string;
  preferredLanguage?: string;
  emergencyContact?: string;
  role?: 'customer' | 'partner' | 'provider';
  thaiIdVerified?: boolean;
  emailNotifications?: EmailNotificationPreferences;
  createdAt?: string;
  updatedAt?: string;
}

export interface BookingReservation {
  id: string;
  serviceId?: string;
  serviceName: string;
  guestEmail: string;
  amount?: number;
  status: 'pending' | 'confirmed' | 'cancelled';
  startDate: string;
  endDate: string;
  priority?: number;
  uid?: string;
  paymentMethod?: string;
  hangoutLink?: string;
  createdAt?: any;
  category?: string;
  notes?: string;
}
