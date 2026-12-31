import { HttpContextToken, HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { I18nService } from '@app/core/i18n/i18n.service';
import { NotificationService } from '@app/core/services/notification.service';
import { catchError, throwError } from 'rxjs';

/** Set to `true` on a request whose caller handles failures itself and must not raise an error toast (401/403/409 keep their `HttpErrorResponse`). */
export const SKIP_ERROR_NOTIFICATION = new HttpContextToken<boolean>(() => false);

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notifications = inject(NotificationService);
  const i18n = inject(I18nService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // Validation failures carry `errors[]` the caller turns into field/summary messages.
      if (error.status === 422) {
        return throwError(() => error);
      }
      const silent = req.context.get(SKIP_ERROR_NOTIFICATION);
      // Refused (401/403) or conflicting (409) writes: a silent caller needs the HTTP status.
      if (silent && [401, 403, 409].includes(error.status)) {
        return throwError(() => error);
      }
      console.error(`HTTP ${String(error.status)} on ${req.method} ${req.url}`, error);
      if (!silent) {
        notifications.error(i18n.t(error.status === 404 ? 'errors.notFound' : 'errors.generic'));
      }

      if (error.status === 404) {
        return throwError(() => 'Page not found');
      } else if (error.status === 500) {
        return throwError(() => 'Internal server error');
      } else {
        return throwError(() => 'An error occurred' + error.message);
      }
    }),
  );
};
