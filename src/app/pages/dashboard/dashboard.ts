import {
  Component,
  inject,
  signal,
  OnInit,
  OnDestroy
} from '@angular/core';

import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';

import { AuthService } from '../../core/services/auth.service';
import { WhatsAppService } from '../../core/services/whatsapp.service';
import { SocketService } from '../../core/services/socket.service';

import {
  Member,
  WhatsAppStatus
} from '../../core/models/whatsapp.model';

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class DashboardComponent implements OnInit, OnDestroy {

  private auth = inject(AuthService);
  private whatsapp = inject(WhatsAppService);
  private socket = inject(SocketService);
  private router = inject(Router);
  private statusPollTimer: ReturnType<typeof setInterval> | null = null;

  status = signal('DISCONNECTED');

  members = signal<Member[]>([]);
  selectedMember = signal<Member | null>(null);

  qrCode = signal<string | null>(null);
  loading = signal(false);
  connected = signal(false);
  error = signal('');
  memberError = signal('');
  retryingMemberId = signal<string | null>(null);
  deletingMemberId = signal<string | null>(null);
  qrDialogOpen = signal(false);

  ngOnInit(): void {
    this.loadStatus();
    this.loadMembers();

    this.socket.connect();

    this.socket.on<string | null>('whatsapp:qr', qr => {
      this.qrCode.set(qr);
      if (qr) {
        this.status.set('SCAN_QR');
        this.loading.set(false);
        this.error.set('');
      }
    });

    this.socket.on<string>('whatsapp:status', status => {
      this.status.set(status);
      this.connected.set(status === 'CONNECTED');

      if (status === 'CONNECTED') {
        this.qrCode.set(null);
        this.loading.set(false);
        this.error.set('');
        this.stopStatusPolling();
        this.loadMembers();
      } else if (status === 'DISCONNECTED' || status === 'AUTH_FAILURE') {
        this.loading.set(false);
        this.stopStatusPolling();
      } else if (status === 'AUTHENTICATED') {
        this.qrCode.set(null);
        this.loading.set(false);
      }
    });

    this.socket.on<string>('whatsapp:error', message => {
      this.loading.set(false);
      this.stopStatusPolling();
      this.error.set(message || 'Unable to connect WhatsApp.');
    });

    this.socket.on<Member>('member:new', member => {
      this.upsertMember(member);
    });

    this.socket.on<Member>('member:update', member => {
      this.upsertMember(member);
    });

    this.socket.on<{ _id: string }>('member:delete', payload => {
      this.removeMemberFromState(payload._id);
    });
  }

  private removeMemberFromState(memberId: string): void {
    this.members.update(current => current.filter(item => item._id !== memberId));
    if (this.selectedMember()?._id === memberId) {
      this.selectedMember.set(null);
    }
  }

  private upsertMember(member: Member): void {
    this.members.update(current => {
      const exists = current.some(item => item._id === member._id);
      if (!exists) {
        return [member, ...current];
      }
      return current.map(item => (item._id === member._id ? member : item));
    });

    if (this.selectedMember()?._id === member._id) {
      this.selectedMember.set(member);
    }
  }

  loadStatus(): void {
    this.whatsapp.getStatus().subscribe({
      next: (response: WhatsAppStatus) => {
        const wasConnected = this.connected();
        this.status.set(response.status);
        this.connected.set(response.status === 'CONNECTED');
        this.qrCode.set(response.qrCode);

        if (response.status === 'CONNECTED') {
          this.loading.set(false);
          this.error.set('');
          this.stopStatusPolling();
          if (!wasConnected) {
            this.loadMembers();
          }
        } else if (response.status === 'SCAN_QR' && response.qrCode) {
          this.loading.set(false);
        } else if (response.status === 'AUTHENTICATED') {
          this.qrCode.set(null);
          this.loading.set(false);
        }
      },
      error: error => console.error('Status error', error)
    });
  }

  private startStatusPolling(): void {
    this.stopStatusPolling();
    this.statusPollTimer = setInterval(() => {
      this.loadStatus();
    }, 3000);
  }

  private stopStatusPolling(): void {
    if (this.statusPollTimer !== null) {
      clearInterval(this.statusPollTimer);
      this.statusPollTimer = null;
    }
  }

  loadMembers(): void {
    this.whatsapp.getMembers().subscribe({
      next: members => this.members.set(members),
      error: error => console.error('Members loading error', error)
    });
  }

  openMember(member: Member): void {
    this.selectedMember.set(member);
    this.memberError.set('');
  }

  retryWelcome(member: Member): void {
    this.retryingMemberId.set(member._id);
    this.memberError.set('');

    this.whatsapp.retryWelcome(member._id).subscribe({
      next: response => {
        this.upsertMember(response.member);
        this.retryingMemberId.set(null);
      },
      error: error => {
        this.memberError.set(
          error?.error?.message || 'Unable to retry welcome message.'
        );
        this.retryingMemberId.set(null);
      }
    });
  }

  deleteMember(member: Member): void {
    const confirmed = window.confirm(
      `Delete member "${member.name}" (${member.phone})?`
    );
    if (!confirmed) {
      return;
    }

    this.deletingMemberId.set(member._id);
    this.memberError.set('');

    this.whatsapp.deleteMember(member._id).subscribe({
      next: () => {
        this.removeMemberFromState(member._id);
        this.deletingMemberId.set(null);
      },
      error: error => {
        this.memberError.set(
          error?.error?.message || 'Unable to delete member.'
        );
        this.deletingMemberId.set(null);
      }
    });
  }

  logout(): void {
    this.auth.logout();
    this.stopStatusPolling();
    this.socket.disconnect();
    this.router.navigate(['/login']);
  }

  ngOnDestroy(): void {
    this.stopStatusPolling();
    this.socket.disconnect();
  }

  generateQR(): void {
    this.qrDialogOpen.set(true);
    this.loading.set(true);
    this.error.set('');
    this.qrCode.set(null);
    this.startStatusPolling();

    this.whatsapp.connect().subscribe({
      next: (response) => {
        this.status.set(response.status);
        if (response.connected) {
          this.connected.set(true);
          this.qrCode.set(null);
          this.loading.set(false);
          this.stopStatusPolling();
        } else if (response.qrCode) {
          this.connected.set(false);
          this.qrCode.set(response.qrCode);
          this.loading.set(false);
        }
      },
      error: (err) => {
        this.error.set(
          err?.error?.message || 'Unable to generate QR. Check your backend.'
        );
        this.loading.set(false);
        this.stopStatusPolling();
      }
    });
  }

  closeQrDialog(): void {
    this.stopStatusPolling();
    this.qrDialogOpen.set(false);
  }
}
