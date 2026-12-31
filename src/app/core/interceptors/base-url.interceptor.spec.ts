import {
  HttpContext,
  HttpContextToken,
  HttpHandlerFn,
  HttpHeaders,
  HttpParams,
  HttpRequest,
} from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { APP_TOKEN_CONFIG } from '@app/core/config/app.token';
import { of } from 'rxjs';
import { baseUrlInterceptor } from './base-url.interceptor';

describe('baseUrlInterceptor', () => {
  function run(base: string, request: HttpRequest<unknown>): HttpRequest<unknown> {
    TestBed.configureTestingModule({
      providers: [{ provide: APP_TOKEN_CONFIG, useValue: { BASE_API_URL: base } }],
    });
    let forwarded!: HttpRequest<unknown>;
    const next: HttpHandlerFn = (r) => {
      forwarded = r;
      return of();
    };
    TestBed.runInInjectionContext(() => baseUrlInterceptor(request, next));
    return forwarded;
  }

  it.each([
    ['/api', '/stores', '/api/stores'],
    ['http://localhost:3000', '/stores', 'http://localhost:3000/stores'],
    ['/api/', '/stores', '/api/stores'],
    ['/api', 'stores', '/api/stores'],
    ['/api/', 'stores/demo', '/api/stores/demo'],
  ])('with base %s rewrites %s to %s', (base, url, expected) => {
    expect(run(base, new HttpRequest('GET', url)).url).toBe(expected);
  });

  it.each(['https://example.com/x', 'http://example.com/x', '//example.com/x'])(
    'leaves absolute url %s unchanged',
    (url) => {
      expect(run('/api', new HttpRequest('GET', url)).url).toBe(url);
    },
  );

  it('preserves params, context, headers and body', () => {
    const token = new HttpContextToken<boolean>(() => false);
    const request = new HttpRequest(
      'POST',
      '/orders',
      { a: 1 },
      {
        params: new HttpParams().set('q', '1'),
        context: new HttpContext().set(token, true),
        headers: new HttpHeaders({ 'X-Test': 'yes' }),
      },
    );

    const out = run('/api', request);

    expect(out.url).toBe('/api/orders');
    expect(out.params.get('q')).toBe('1');
    expect(out.context.get(token)).toBe(true);
    expect(out.headers.get('X-Test')).toBe('yes');
    expect(out.body).toEqual({ a: 1 });
  });
});
