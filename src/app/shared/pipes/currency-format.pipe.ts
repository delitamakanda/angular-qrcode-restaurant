import { Pipe, PipeTransform, inject } from '@angular/core';
import { LanguageStore } from '@app/state/language.store';

/** Impure: it reads the active locale, so amounts are recomputed when the language changes. */
@Pipe({
  name: 'currencyFormat',
  pure: false,
})
export class CurrencyFormatPipe implements PipeTransform {
  private readonly languageStore = inject(LanguageStore);

  transform(value: number, currencyCode?: string, locale?: string): string {
    return new Intl.NumberFormat(locale ?? this.languageStore.locale(), {
      style: 'currency',
      currency: currencyCode ?? 'USD',
      minimumFractionDigits: 2,
    }).format(value);
  }
}
