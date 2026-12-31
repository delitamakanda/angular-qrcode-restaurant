import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import localeZhHant from '@angular/common/locales/zh-Hant';

export const SUPPORTED_LANGUAGES = ['en', 'fr', 'zh-TW'] as const;
export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: AppLanguage = 'en';

/** Language → `Intl` / Angular locale used for amounts and dates. */
export const LANGUAGE_LOCALES: Record<AppLanguage, string> = {
  en: 'en-US',
  fr: 'fr-FR',
  'zh-TW': 'zh-TW',
};

/** Switcher options: short visible label, explicit accessible name (written in its own language). */
export const LANGUAGE_OPTIONS: readonly {
  readonly code: AppLanguage;
  readonly label: string;
  readonly name: string;
}[] = [
  { code: 'fr', label: 'FR', name: 'Français' },
  { code: 'en', label: 'EN', name: 'English' },
  { code: 'zh-TW', label: '繁體中文', name: '繁體中文' },
];

export function isSupportedLanguage(value: unknown): value is AppLanguage {
  return typeof value === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

/** Maps a BCP-47 tag (`fr-FR`, `zh-Hant-TW`, `en-GB`…) to a supported language, or `null`. */
export function matchLanguage(tag: string): AppLanguage | null {
  const lower = tag.toLowerCase();
  if (lower.startsWith('fr')) return 'fr';
  if (lower === 'zh-tw' || lower.startsWith('zh-hant')) return 'zh-TW';
  if (lower.startsWith('en')) return 'en';
  return null;
}

registerLocaleData(localeFr, 'fr-FR');
registerLocaleData(localeZhHant, 'zh-TW');
