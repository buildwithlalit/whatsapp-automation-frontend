import {
  Component,
  PLATFORM_ID,
  inject,
  signal,
  OnInit,
  OnDestroy
} from '@angular/core';

import { DatePipe, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { AuthService } from '../../core/services/auth.service';
import { WhatsAppService } from '../../core/services/whatsapp.service';
import { SocketService } from '../../core/services/socket.service';

import {
  AnnouncementOverview,
  AnnouncementPreview,
  Member,
  WhatsAppStatus
} from '../../core/models/whatsapp.model';

const UPI_STORAGE_KEY = 'gym_default_upi_id';

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, FormsModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class DashboardComponent implements OnInit, OnDestroy {

  private auth = inject(AuthService);
  private whatsapp = inject(WhatsAppService);
  private socket = inject(SocketService);
  private router = inject(Router);
  private platformId = inject(PLATFORM_ID);
  private statusPollTimer: ReturnType<typeof setInterval> | null = null;
  private announcementPollTimer: ReturnType<typeof setInterval> | null = null;

  status = signal('DISCONNECTED');

  members = signal<Member[]>([]);
  selectedMember = signal<Member | null>(null);

  qrCode = signal<string | null>(null);
  loading = signal(false);
  connected = signal(false);
  error = signal('');
  memberError = signal('');
  memberSuccess = signal('');
  retryingMemberId = signal<string | null>(null);
  deletingMemberId = signal<string | null>(null);
  sendingUpi = signal(false);
  updatingPayment = signal(false);
  savingReminder = signal(false);
  savingExpiry = signal(false);
  retryingOwnerNotification = signal(false);
  qrDialogOpen = signal(false);
  announcementDialogOpen = signal(false);
  announcementMessage = signal('');
  announcementPreview = signal<AnnouncementPreview | null>(null);
  announcementOverview = signal<AnnouncementOverview | null>(null);
  announcementBusy = signal(false);
  announcementError = signal('');
  announcementSuccess = signal('');
  cancellingAnnouncementId = signal<string | null>(null);

  // Payment form state
  upiId = signal(this.loadStoredUpiId());
  paymentAmount = signal('');
  paymentNote = signal('');

  // Reminder form state
  reminderAt = signal('');
  reminderMessage = signal('');
  membershipExpiresOn = signal('');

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

  private loadStoredUpiId(): string {
    return isPlatformBrowser(this.platformId)
      ? localStorage.getItem(UPI_STORAGE_KEY) || ''
      : '';
  }

  private persistUpiId(value: string): void {
    if (isPlatformBrowser(this.platformId)) {
      const trimmed = value.trim();
      if (trimmed) {
        localStorage.setItem(UPI_STORAGE_KEY, trimmed);
      }
    }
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

  private toLocalDateTimeInput(iso?: string): string {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const offsetMs = date.getTimezoneOffset() * 60_000;
    return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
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
    this.memberSuccess.set('');
    this.paymentAmount.set(
      member.paymentAmount !== undefined ? String(member.paymentAmount) : ''
    );
    this.paymentNote.set('');
    this.reminderAt.set(this.toLocalDateTimeInput(member.reminderAt));
    this.reminderMessage.set(member.reminderMessage || '');
    this.membershipExpiresOn.set(member.membershipExpiresOn || '');
  }

  retryWelcome(member: Member): void {
    this.retryingMemberId.set(member._id);
    this.memberError.set('');
    this.memberSuccess.set('');

    this.whatsapp.retryWelcome(member._id).subscribe({
      next: response => {
        this.upsertMember(response.member);
        if (response.member.welcomeStatus === 'sent') {
          this.memberSuccess.set('Welcome message sent on WhatsApp.');
        }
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

  sendUpiPayment(member: Member): void {
    this.memberError.set('');
    this.memberSuccess.set('');

    const trimmedUpi = this.upiId().trim();
    const rawAmount = this.paymentAmount().trim();
    const parsedAmount = rawAmount ? Number(rawAmount) : undefined;

    if (rawAmount && (!Number.isFinite(parsedAmount) || (parsedAmount ?? 0) <= 0)) {
      this.memberError.set('Enter a valid amount greater than 0.');
      return;
    }

    this.persistUpiId(trimmedUpi);
    this.sendingUpi.set(true);

    const payload: { amount?: number; upiId?: string; note?: string } = {};
    if (parsedAmount !== undefined) payload.amount = parsedAmount;
    if (trimmedUpi) payload.upiId = trimmedUpi;
    if (this.paymentNote().trim()) payload.note = this.paymentNote().trim();

    this.whatsapp.sendUpi(member._id, payload).subscribe({
      next: response => {
        this.upsertMember(response.member);
        this.memberSuccess.set('UPI payment details sent on WhatsApp.');
        this.sendingUpi.set(false);
      },
      error: error => {
        this.memberError.set(
          error?.error?.message || 'Unable to send UPI details.'
        );
        this.sendingUpi.set(false);
      }
    });
  }

  markPayment(member: Member, mode: 'cash' | 'online', status: 'paid' | 'unpaid'): void {
    this.memberError.set('');
    this.memberSuccess.set('');
    this.updatingPayment.set(true);

    const rawAmount = this.paymentAmount().trim();
    const parsedAmount = rawAmount ? Number(rawAmount) : undefined;

    const payload: {
      paymentMode: 'cash' | 'online';
      paymentStatus: 'paid' | 'unpaid';
      paymentAmount?: number;
    } = {
      paymentMode: mode,
      paymentStatus: status
    };
    if (parsedAmount !== undefined && Number.isFinite(parsedAmount) && parsedAmount > 0) {
      payload.paymentAmount = parsedAmount;
    }

    this.whatsapp.updatePayment(member._id, payload).subscribe({
      next: response => {
        this.upsertMember(response.member);
        this.memberSuccess.set(
          status === 'paid' ? `Marked paid (${mode}).` : 'Marked unpaid.'
        );
        this.updatingPayment.set(false);
      },
      error: error => {
        this.memberError.set(
          error?.error?.message || 'Unable to update payment status.'
        );
        this.updatingPayment.set(false);
      }
    });
  }

  saveReminder(member: Member): void {
    this.memberError.set('');
    this.memberSuccess.set('');

    const raw = this.reminderAt().trim();
    if (!raw) {
      this.memberError.set('Pick a date and time for the reminder.');
      return;
    }

    const iso = new Date(raw).toISOString();
    this.savingReminder.set(true);

    this.whatsapp.scheduleReminder(member._id, {
      reminderAt: iso,
      reminderMessage: this.reminderMessage().trim()
    }).subscribe({
      next: response => {
        this.upsertMember(response.member);
        this.memberSuccess.set('WhatsApp reminder scheduled.');
        this.savingReminder.set(false);
      },
      error: error => {
        this.memberError.set(
          error?.error?.message || 'Unable to schedule reminder.'
        );
        this.savingReminder.set(false);
      }
    });
  }

  clearReminder(member: Member): void {
    this.memberError.set('');
    this.memberSuccess.set('');
    this.savingReminder.set(true);

    this.whatsapp.cancelReminder(member._id).subscribe({
      next: response => {
        this.upsertMember(response.member);
        this.reminderAt.set('');
        this.memberSuccess.set('Reminder cancelled.');
        this.savingReminder.set(false);
      },
      error: error => {
        this.memberError.set(
          error?.error?.message || 'Unable to cancel reminder.'
        );
        this.savingReminder.set(false);
      }
    });
  }

  saveMembershipExpiry(member: Member): void {
    this.memberError.set('');
    this.memberSuccess.set('');
    this.savingExpiry.set(true);
    this.whatsapp.updateMembershipExpiry(
      member._id,
      this.membershipExpiresOn() || null
    ).subscribe({
      next: response => {
        this.upsertMember(response.member);
        this.memberSuccess.set(
          response.member.membershipExpiresOn
            ? 'Membership expiry date saved. A WhatsApp reminder is scheduled 7 days before expiry.'
            : 'Membership expiry date cleared.'
        );
        this.savingExpiry.set(false);
      },
      error: error => {
        this.memberError.set(
          error?.error?.message || 'Unable to save membership expiry.'
        );
        this.savingExpiry.set(false);
      }
    });
  }

  retryOwnerAlert(member: Member): void {
    this.memberError.set('');
    this.memberSuccess.set('');
    this.retryingOwnerNotification.set(true);
    this.whatsapp.retryOwnerNotification(member._id).subscribe({
      next: response => {
        this.upsertMember(response.member);
        this.memberSuccess.set('Owner notification queued for retry.');
        this.retryingOwnerNotification.set(false);
      },
      error: error => {
        this.memberError.set(
          error?.error?.message || 'Unable to retry the owner notification.'
        );
        this.retryingOwnerNotification.set(false);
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
    this.stopAnnouncementPolling();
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

  openAnnouncementDialog(): void {
    this.announcementDialogOpen.set(true);
    this.announcementError.set('');
    this.announcementSuccess.set('');
    this.loadAnnouncementOverview();
    this.stopAnnouncementPolling();
    this.announcementPollTimer = setInterval(
      () => this.loadAnnouncementOverview(),
      5000
    );
  }

  closeAnnouncementDialog(): void {
    this.stopAnnouncementPolling();
    this.announcementDialogOpen.set(false);
    this.announcementPreview.set(null);
  }

  updateAnnouncementMessage(message: string): void {
    this.announcementMessage.set(message);
    this.announcementPreview.set(null);
    this.announcementError.set('');
  }

  loadAnnouncementOverview(): void {
    this.whatsapp.listAnnouncements().subscribe({
      next: overview => this.announcementOverview.set(overview),
      error: error => {
        this.announcementError.set(
          error?.error?.message || 'Unable to load the announcement queue.'
        );
      }
    });
  }

  previewAnnouncement(): void {
    this.announcementError.set('');
    this.announcementSuccess.set('');
    this.announcementBusy.set(true);
    this.whatsapp.previewAnnouncement(this.announcementMessage()).subscribe({
      next: preview => {
        this.announcementPreview.set(preview);
        this.announcementBusy.set(false);
      },
      error: error => {
        this.announcementError.set(
          error?.error?.message || 'Unable to preview this announcement.'
        );
        this.announcementBusy.set(false);
      }
    });
  }

  queueAnnouncement(): void {
    const preview = this.announcementPreview();
    if (!preview) {
      return;
    }

    const exceedsLimit = preview.recipientCount > preview.dailyLimit;
    if (
      exceedsLimit &&
      !window.confirm(
        `This announcement targets ${preview.recipientCount} active members, above the daily cap of ${preview.dailyLimit}. It will be sent over approximately ${preview.estimatedDays} days, with no more than ${preview.dailyLimit} attempts per day. Queue it?`
      )
    ) {
      return;
    }

    this.announcementBusy.set(true);
    this.announcementError.set('');
    this.whatsapp.createAnnouncement({
      message: preview.message,
      previewCount: preview.recipientCount,
      confirmed: true,
      confirmedOver50: exceedsLimit
    }).subscribe({
      next: response => {
        this.announcementSuccess.set(
          `Queued for ${response.announcement.totalRecipients} active members.`
        );
        this.announcementMessage.set('');
        this.announcementPreview.set(null);
        this.announcementBusy.set(false);
        this.loadAnnouncementOverview();
      },
      error: error => {
        this.announcementError.set(
          error?.error?.message || 'Unable to queue this announcement.'
        );
        if (error?.status === 409) {
          this.announcementPreview.set(null);
        }
        this.announcementBusy.set(false);
      }
    });
  }

  cancelAnnouncement(announcementId: string): void {
    if (
      !window.confirm(
        'Cancel this queued announcement? Messages already sent cannot be recalled.'
      )
    ) {
      return;
    }

    this.cancellingAnnouncementId.set(announcementId);
    this.whatsapp.cancelAnnouncement(announcementId).subscribe({
      next: () => {
        this.cancellingAnnouncementId.set(null);
        this.loadAnnouncementOverview();
      },
      error: error => {
        this.announcementError.set(
          error?.error?.message || 'Unable to cancel this announcement.'
        );
        this.cancellingAnnouncementId.set(null);
      }
    });
  }

  private stopAnnouncementPolling(): void {
    if (this.announcementPollTimer !== null) {
      clearInterval(this.announcementPollTimer);
      this.announcementPollTimer = null;
    }
  }
}
