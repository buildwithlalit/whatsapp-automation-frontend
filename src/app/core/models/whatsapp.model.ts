export interface LoginResponse {
  token: string;
}

export interface WhatsAppStatus {
  status:
    | 'CONNECTED'
    | 'DISCONNECTED'
    | 'INITIALIZING'
    | 'SCAN_QR'
    | 'AUTHENTICATED'
    | 'AUTH_FAILURE';
  qrCode: string | null;
  connected: boolean;
}

export interface Chat {
  _id: string;
  chatId: string;
  name: string;
  phone: string;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
}

export interface Message {
  _id: string;
  messageId: string;
  chatId: string;
  body: string;
  fromMe: boolean;
  timestamp: string;
  status: string;
}

export interface Member {
  _id: string;
  name: string;
  phone: string;
  chatId: string;
  email: string;
  address: string;
  age?: number;
  dateOfBirth?: string;
  planType: string;
  preferredTrialSlot?: 'Morning 6-10 AM' | 'Afternoon' | 'Evening 5-9 PM';
  referralCode?: string;
  referralCodeUsed?: string;
  referralQualified?: boolean;
  successfulReferralCount?: number;
  referralNumber?: number;
  referralNoticeStatus?: 'none' | 'pending' | 'sent' | 'failed';
  referralNoticeError?: string;
  welcomeStatus: 'pending' | 'sent' | 'failed';
  welcomeError: string;
  welcomeSentAt?: string;
  birthdayLastSentOn?: string;
  birthdayError?: string;
  source: string;
  submittedAt: string;
  paymentMode?: 'pending' | 'cash' | 'online';
  paymentStatus?: 'unpaid' | 'link_sent' | 'paid';
  paymentAmount?: number;
  paymentSentAt?: string;
  paymentPaidAt?: string;
  paymentError?: string;
  membershipExpiresOn?: string;
  expiryReminderLastSentFor?: string;
  expiryReminderError?: string;
  leadFollowUpStatus?: 'none' | 'scheduled' | 'sending' | 'completed' | 'converted' | 'failed';
  leadFollowUpStep?: number;
  leadFollowUpNextAt?: string;
  leadFollowUpLastSentAt?: string;
  leadFollowUpError?: string;
  leadOwnerNotificationStatus?: 'not_needed' | 'pending' | 'sending' | 'sent' | 'failed' | 'cancelled';
  leadOwnerNotificationSentAt?: string;
  leadOwnerNotificationError?: string;
  reminderEnabled?: boolean;
  reminderAt?: string;
  reminderMessage?: string;
  reminderStatus?: 'none' | 'scheduled' | 'sent' | 'failed';
  reminderError?: string;
  reminderSentAt?: string;
}

export interface AnnouncementPreview {
  message: string;
  recipientCount: number;
  dailyLimit: number;
  attemptsToday: number;
  remainingToday: number;
  requiresMultiDayConfirmation: boolean;
  estimatedDays: number;
}

export interface AnnouncementCampaign {
  id: string;
  message: string;
  status: 'queued' | 'completed' | 'cancelled';
  totalRecipients: number;
  multiDayConfirmed: boolean;
  createdAt: string;
  counts: Partial<Record<'pending' | 'sending' | 'sent' | 'failed' | 'skipped' | 'cancelled', number>>;
}

export interface AnnouncementOverview {
  dailyLimit: number;
  attemptsToday: number;
  remainingToday: number;
  timezone: string;
  announcements: AnnouncementCampaign[];
}