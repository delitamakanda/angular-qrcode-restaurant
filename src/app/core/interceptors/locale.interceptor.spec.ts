import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LanguageStore } from '@app/state/language.store';
import { localeInterceptor } from './locale.interceptor';

describe('localeInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([localeInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
  });

  function acceptLanguage(): string | null {
    http.get('/api/ping').subscribe();
    const request = controller.expectOne('/api/ping');
    request.flush({});
    return request.request.headers.get('Accept-Language');
  }

  it('sends en-US by default', () => {
    expect(acceptLanguage()).toBe('en-US');
  });

  it.each([
    ['fr', 'fr-FR'],
    ['zh-TW', 'zh-TW'],
    ['en', 'en-US'],
  ] as const)('follows the active language (%s)', (language, header) => {
    TestBed.inject(LanguageStore).setLanguage(language);

    expect(acceptLanguage()).toBe(header);
  });
});
