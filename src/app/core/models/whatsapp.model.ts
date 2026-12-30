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
  planType: string;
  welcomeStatus: 'pending' | 'sent' | 'failed';
  welcomeError: string;
  welcomeSentAt?: string;
  source: string;
  submittedAt: string;
}