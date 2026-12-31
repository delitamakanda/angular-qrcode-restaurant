import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { APP_TOKEN_CONFIG } from '@app/core/config/app.token';

const ABSOLUTE_URL = /^([a-z][a-z\d+\-.]*:)?\/\//i;

/** Prefixes API-relative request URLs (`/stores`) with `BASE_API_URL`; absolute URLs pass through. */
export const baseUrlInterceptor: HttpInterceptorFn = (req, next) => {
  if (ABSOLUTE_URL.test(req.url)) {
    return next(req);
  }
  const base = inject(APP_TOKEN_CONFIG).BASE_API_URL.replace(/\/+$/, '');
  const path = req.url.replace(/^\/+/, '');
  return next(req.clone({ url: `${base}/${path}` }));
};
