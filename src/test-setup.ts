import { inject, provideEnvironmentInitializer } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTransloco, TRANSLOCO_LOADER, TranslocoService } from '@jsverse/transloco';
import { of } from 'rxjs';
import { beforeEach } from 'vitest';
import { LANGUAGE_STORAGE_KEY } from './app/core/constants/storage.constants';
import en from './assets/i18n/en.json';
import fr from './assets/i18n/fr.json';
import zhTW from './assets/i18n/zh-TW.json';

// Mock window.matchMedia for jsdom environment (not implemented by jsdom)
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    addListener: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    removeListener: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    addEventListener: () => {},
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
});

// Transloco for every spec: the three languages are preloaded so components render real
// text (English by default) synchronously, with no HTTP loader.

const TRANSLATIONS: Record<string, object> = { en, fr, 'zh-TW': zhTW };

function provideI18nForTests(): void {
  TestBed.configureTestingModule({
    providers: [
      provideTransloco({
        config: {
          availableLangs: ['en', 'fr', 'zh-TW'],
          defaultLang: 'en',
          fallbackLang: 'en',
          reRenderOnLangChange: true,
        },
      }),
      {
        provide: TRANSLOCO_LOADER,
        useValue: { getTranslation: (lang: string) => of(TRANSLATIONS[lang]) },
      },
      provideEnvironmentInitializer(() => {
        const transloco = inject(TranslocoService);
        for (const [lang, translation] of Object.entries(TRANSLATIONS)) {
          transloco.setTranslation(translation, lang);
        }
      }),
    ],
  });
}

// Specs calling `TestBed.resetTestingModule()` must keep the i18n providers.
const resetTestingModule = TestBed.resetTestingModule.bind(TestBed);
TestBed.resetTestingModule = () => {
  const result = resetTestingModule();
  provideI18nForTests();
  return result;
};

beforeEach(() => {
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  provideI18nForTests();
});
