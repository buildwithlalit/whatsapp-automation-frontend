import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import { environment } from '../../../environments/environment';

import {
  Chat,
  AnnouncementCampaign,
  AnnouncementOverview,
  AnnouncementPreview,
  Member,
  Message,
  WhatsAppStatus
} from '../models/whatsapp.model';

@Injectable({
  providedIn: 'root'
})
export class WhatsAppService {

  private http = inject(HttpClient);

  private apiUrl = environment.apiUrl;

  getStatus() {
    return this.http.get<WhatsAppStatus>(
      `${this.apiUrl}/whatsapp/status`
    );
  }

  connect() {
    return this.http.post<{ success: boolean } & WhatsAppStatus>(
      `${this.apiUrl}/whatsapp/connect`,
      {}
    );
  }

  getQR() {
    return this.http.get<{ qrCode: string | null }>(
      `${this.apiUrl}/whatsapp/qr`
    );
  }

  getChats() {
    return this.http.get<Chat[]>(
      `${this.apiUrl}/chats`
    );
  }

  getMessages(chatId: string) {
    return this.http.get<Message[]>(
      `${this.apiUrl}/chats/${encodeURIComponent(chatId)}/messages`
    );
  }

  sendMessage(chatId: string, body: string) {
    return this.http.post<Message>(
      `${this.apiUrl}/chats/${encodeURIComponent(chatId)}/messages`,
      { body }
    );
  }

  getMembers() {
    return this.http.get<Member[]>(
      `${this.apiUrl}/members`
    );
  }

  retryWelcome(memberId: string) {
    return this.http.post<{ success: boolean; member: Member }>(
      `${this.apiUrl}/members/${encodeURIComponent(memberId)}/retry-welcome`,
      {}
    );
  }

  deleteMember(memberId: string) {
    return this.http.delete<{ success: boolean; _id: string }>(
      `${this.apiUrl}/members/${encodeURIComponent(memberId)}`
    );
  }

  sendUpi(
    memberId: string,
    payload: { amount?: number; upiId?: string; note?: string }
  ) {
    return this.http.post<{ success: boolean; member: Member }>(
      `${this.apiUrl}/members/${encodeURIComponent(memberId)}/send-upi`,
      payload
    );
  }

  updatePayment(
    memberId: string,
    payload: {
      paymentMode?: 'pending' | 'cash' | 'online';
      paymentStatus?: 'unpaid' | 'link_sent' | 'paid';
      paymentAmount?: number;
    }
  ) {
    return this.http.patch<{ success: boolean; member: Member }>(
      `${this.apiUrl}/members/${encodeURIComponent(memberId)}/payment`,
      payload
    );
  }

  updateMembershipExpiry(memberId: string, membershipExpiresOn: string | null) {
    return this.http.patch<{ success: boolean; member: Member }>(
      `${this.apiUrl}/members/${encodeURIComponent(memberId)}/expiry`,
      { membershipExpiresOn }
    );
  }

  retryOwnerNotification(memberId: string) {
    return this.http.post<{ success: boolean; member: Member }>(
      `${this.apiUrl}/members/${encodeURIComponent(memberId)}/retry-owner-notification`,
      {}
    );
  }

  scheduleReminder(
    memberId: string,
    payload: { reminderAt: string; reminderMessage?: string }
  ) {
    return this.http.post<{ success: boolean; member: Member }>(
      `${this.apiUrl}/members/${encodeURIComponent(memberId)}/reminder`,
      payload
    );
  }

  cancelReminder(memberId: string) {
    return this.http.delete<{ success: boolean; member: Member }>(
      `${this.apiUrl}/members/${encodeURIComponent(memberId)}/reminder`
    );
  }

  previewAnnouncement(message: string) {
    return this.http.post<AnnouncementPreview>(
      `${this.apiUrl}/announcements/preview`,
      { message }
    );
  }

  listAnnouncements() {
    return this.http.get<AnnouncementOverview>(
      `${this.apiUrl}/announcements`
    );
  }

  createAnnouncement(payload: {
    message: string;
    previewCount: number;
    confirmed: true;
    confirmedOver50: boolean;
  }) {
    return this.http.post<{
      success: boolean;
      announcement: AnnouncementCampaign;
    }>(`${this.apiUrl}/announcements`, payload);
  }

  cancelAnnouncement(announcementId: string) {
    return this.http.delete<{
      success: boolean;
      announcement: { id: string; status: 'cancelled' };
    }>(`${this.apiUrl}/announcements/${encodeURIComponent(announcementId)}`);
  }
}