import { provideTaiga } from '@taiga-ui/core';
import { TUI_LANGUAGE } from '@taiga-ui/i18n/tokens';
import {
  TUI_ENGLISH_LANGUAGE,
  TUI_FRENCH_LANGUAGE,
  TUI_CHINESE_LANGUAGE,
} from '@taiga-ui/i18n/languages';
import { provideTransloco, TranslocoService } from '@jsverse/transloco';
import {
  ApplicationConfig,
  computed,
  provideZonelessChangeDetection,
  provideBrowserGlobalErrorListeners,
  isDevMode,
  inject,
  provideAppInitializer,
} from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withPreloading,
  PreloadAllModules,
  withViewTransitions,
} from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { loadingInterceptor } from './core/interceptors/loading.interceptor';
import { baseUrlInterceptor } from './core/interceptors/base-url.interceptor';
import { errorInterceptor } from './core/interceptors/error.interceptor';
import { localeInterceptor } from './core/interceptors/locale.interceptor';
import { APP_TOKEN_CONFIG } from './core/config/app.token';

import { routes } from './app.routes';
import { provideServiceWorker } from '@angular/service-worker';
import { NetworkAwarePreloadingStrategy } from './core/preload/network-aware-preloading-strategy';
import { API_CONFIG } from './core/config/env.config';
import { TranslocoHttpLoader } from './core/i18n/transloco-loader';
import { type TuiLanguage } from '@taiga-ui/i18n/types';
import { AppLanguage, DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from './core/i18n/i18n.config';
import { LanguageStore } from './state/language.store';

const TUI_LANGUAGES: Record<AppLanguage, TuiLanguage> = {
  en: TUI_ENGLISH_LANGUAGE,
  fr: TUI_FRENCH_LANGUAGE,
  'zh-TW': TUI_CHINESE_LANGUAGE,
};

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(
      withInterceptors([
        baseUrlInterceptor,
        loadingInterceptor,
        errorInterceptor,
        localeInterceptor,
      ]),
      withFetch(),
    ),
    {
      provide: APP_TOKEN_CONFIG,
      useValue: API_CONFIG,
    },
    provideRouter(
      routes,
      withViewTransitions(),
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
      withPreloading(PreloadAllModules),
      withPreloading(NetworkAwarePreloadingStrategy),
    ),
    provideTaiga(),
    // Texts built into Taiga UI components follow the active language (`zh-TW` uses the Chinese pack).
    {
      provide: TUI_LANGUAGE,
      useFactory: () => {
        const language = inject(LanguageStore).language;
        return computed(() => TUI_LANGUAGES[language()]);
      },
    },
    provideTransloco({
      config: {
        availableLangs: [...SUPPORTED_LANGUAGES],
        defaultLang: DEFAULT_LANGUAGE,
        fallbackLang: DEFAULT_LANGUAGE,
        reRenderOnLangChange: true,
        prodMode: !isDevMode(),
      },
      loader: TranslocoHttpLoader,
    }),
    // The active language file must be loaded before the first render (no raw keys).
    provideAppInitializer(() => {
      const language = inject(LanguageStore).language();
      return firstValueFrom(inject(TranslocoService).load(language));
    }),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
