import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoService } from '@jsverse/transloco';
import { map, switchMap } from 'rxjs';

/** Translation function handed to pure helpers (`I18nService.t` bound). */
export type TranslateFn = (key: string, params?: Record<string, unknown>) => string;

/**
 * Signal-friendly translation for `.ts` code. `t()` re-evaluates inside `computed()` /
 * templates when the language changes, once its file is loaded (no raw keys).
 */
@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly transloco = inject(TranslocoService);

  private readonly loadedLang = toSignal(
    this.transloco.langChanges$.pipe(
      switchMap((lang) => this.transloco.load(lang).pipe(map(() => lang))),
    ),
    { initialValue: this.transloco.getActiveLang() },
  );

  t(key: string, params?: Record<string, unknown>): string {
    this.loadedLang();
    return this.transloco.translate(key, params);
  }
}
