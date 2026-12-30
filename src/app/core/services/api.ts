import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { io, Socket } from 'socket.io-client';

import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ApiService {

  private api = environment.apiUrl;
  private socket!: Socket;

  constructor(private http: HttpClient) {}

  private headers() {
    return new HttpHeaders({
      Authorization: `Bearer ${localStorage.getItem('token')}`
    });
  }

  login(email: string, password: string) {
    return this.http.post<any>(
      `${this.api}/auth/login`,
      { email, password }
    );
  }

  getStatus() {
    return this.http.get<any>(
      `${this.api}/whatsapp/status`,
      { headers: this.headers() }
    );
  }

  getChats() {
    return this.http.get<any[]>(
      `${this.api}/chats`,
      { headers: this.headers() }
    );
  }

  getMessages(chatId: string) {
    return this.http.get<any[]>(
      `${this.api}/chats/${encodeURIComponent(chatId)}/messages`,
      { headers: this.headers() }
    );
  }

  sendMessage(chatId: string, body: string) {
    return this.http.post<any>(
      `${this.api}/chats/${encodeURIComponent(chatId)}/messages`,
      { body },
      { headers: this.headers() }
    );
  }

  connectSocket() {
    if (this.socket?.connected) return;

    this.socket = io(environment.socketUrl, {
      auth: {
        token: localStorage.getItem('token')
      }
    });
  }

  on(event: string, callback: (data: any) => void) {
    this.socket.on(event, callback);
  }

  disconnectSocket() {
    this.socket?.disconnect();
  }
}