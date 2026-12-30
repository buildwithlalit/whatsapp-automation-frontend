import { Injectable, inject } from '@angular/core';
import { io, Socket } from 'socket.io-client';

import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class SocketService {

  private authService = inject(AuthService);

  private socket?: Socket;

  connect(): void {

    const token = this.authService.token();

    if (!token) return;

    if (this.socket?.connected) return;

    this.socket = io(environment.socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling']
    });
  }

  on<T>(event: string, callback: (data: T) => void): void {
    this.socket?.on(event, callback);
  }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket = undefined;
  }
}