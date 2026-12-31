import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { LANGUAGE_STORAGE_KEY } from '@app/core/constants/storage.constants';
import {
  AppLanguage,
  DEFAULT_LANGUAGE,
  LANGUAGE_LOCALES,
  isSupportedLanguage,
  matchLanguage,
} from '@app/core/i18n/i18n.config';

@Injectable({ providedIn: 'root' })
export class LanguageStore {
  private readonly document = inject(DOCUMENT);
  private readonly transloco = inject(TranslocoService);

  readonly language = signal<AppLanguage>(this.detectLanguage());
  /** `Intl` locale of the active language (`en-US`, `fr-FR`, `zh-TW`). */
  readonly locale = computed(() => LANGUAGE_LOCALES[this.language()]);

  constructor() {
    this.apply(this.language());
  }

  setLanguage(language: AppLanguage): void {
    if (!isSupportedLanguage(language)) {
      return;
    }
    this.language.set(language);
    this.apply(language);
    this.persist(language);
  }

  private apply(language: AppLanguage): void {
    this.document.documentElement.lang = language;
    this.transloco.setActiveLang(language);
  }

  /** Persisted value, then browser language, then `en`. An invalid persisted value is ignored. */
  private detectLanguage(): AppLanguage {
    try {
      const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (isSupportedLanguage(stored)) {
        return stored;
      }
    } catch {
      // Storage unavailable: fall through to the browser language.
    }
    const candidates = navigator.languages.length > 0 ? navigator.languages : [navigator.language];
    for (const tag of candidates) {
      const match = matchLanguage(tag);
      if (match) {
        return match;
      }
    }
    return DEFAULT_LANGUAGE;
  }

  private persist(language: AppLanguage): void {
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Storage unavailable or quota exceeded: the choice only lasts for this session.
    }
  }
}
