import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { LanguageStore } from '@app/state/language.store';

export const localeInterceptor: HttpInterceptorFn = (req, next) => {
  const locale = inject(LanguageStore).locale();
  const clonedReq = req.clone({
    headers: req.headers.set('Accept-Language', locale),
  });
  return next(clonedReq);
};
