import { HttpContext, HttpErrorResponse, HttpRequest, HttpHandlerFn } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { NotificationService } from '@app/core/services/notification.service';
import { firstValueFrom, throwError } from 'rxjs';
import { SKIP_ERROR_NOTIFICATION, errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  const error = vi.fn();
  const req = new HttpRequest('GET', '/api/test');

  beforeEach(() => {
    error.mockClear();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [{ provide: NotificationService, useValue: { error } }],
    });
  });

  function run(status: number, request = req, body: unknown = null): Promise<unknown> {
    const next: HttpHandlerFn = () =>
      throwError(() => new HttpErrorResponse({ status, statusText: 'x', error: body }));
    return TestBed.runInInjectionContext(() =>
      firstValueFrom(errorInterceptor(request, next)).catch((e: unknown) => e),
    );
  }

  it('does not notify when the request opts out, but still propagates the error', async () => {
    const silent = req.clone({ context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true) });

    expect(await run(404, silent)).toBe('Page not found');
    expect(error).not.toHaveBeenCalled();
  });

  it.each([401, 403, 409])('keeps the HTTP error of a silent request for %i', async (status) => {
    const silent = req.clone({ context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true) });

    expect(await run(status, silent)).toMatchObject({ status });
    expect(error).not.toHaveBeenCalled();
  });

  it.each([
    [404, 'Page not found'],
    [500, 'Internal server error'],
  ])('notifies and propagates the error for %i', async (status, message) => {
    expect(await run(status)).toBe(message);
    expect(error).toHaveBeenCalledTimes(1);
  });

  it('notifies and propagates other errors', async () => {
    expect(await run(503)).toEqual(expect.stringContaining('An error occurred'));
    expect(error).toHaveBeenCalledTimes(1);
  });

  it('propagates a 422 response with its errors, without notifying', async () => {
    const body = { message: 'Validation failed', errors: [{ field: 'mode', message: 'Invalid' }] };

    const result = await run(422, req, body);

    expect(result).toBeInstanceOf(HttpErrorResponse);
    expect((result as HttpErrorResponse).error).toEqual(body);
    expect(error).not.toHaveBeenCalled();
  });
});
