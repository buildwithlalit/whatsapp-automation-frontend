import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import { environment } from '../../../environments/environment';

import {
  Chat,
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
}