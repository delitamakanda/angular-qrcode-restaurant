import { Injectable } from '@angular/core';
import { Translation, TranslocoLoader } from '@jsverse/transloco';

/**
 * Loads `assets/i18n/<lang>.json` with `fetch`, on purpose bypassing `HttpClient`: the base URL
 * interceptor would send it to the API, and the loading/error interceptors would flash the
 * global overlay or raise a toast for a static asset.
 */
@Injectable({ providedIn: 'root' })
export class TranslocoHttpLoader implements TranslocoLoader {
  async getTranslation(lang: string): Promise<Translation> {
    const response = await fetch(`/assets/i18n/${lang}.json`);
    if (!response.ok) {
      throw new Error(
        `Could not load translations for "${lang}" (HTTP ${String(response.status)})`,
      );
    }
    return (await response.json()) as Translation;
  }
}
