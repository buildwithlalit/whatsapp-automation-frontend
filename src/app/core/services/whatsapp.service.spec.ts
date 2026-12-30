import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { WhatsAppService } from './whatsapp.service';

describe('WhatsAppService', () => {
  let service: WhatsAppService;
  let httpTestingController: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(WhatsAppService);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('starts WhatsApp connection at the backend connect endpoint', () => {
    service.connect().subscribe();

    const request = httpTestingController.expectOne(
      'http://localhost:3000/api/whatsapp/connect'
    );

    expect(request.request.method).toBe('POST');
    request.flush({
      success: true,
      status: 'INITIALIZING',
      qrCode: null,
      connected: false
    });
  });
});
