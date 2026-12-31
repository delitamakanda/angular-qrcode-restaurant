import { TestBed } from '@angular/core/testing';
import { LanguageStore } from '@app/state/language.store';
import { CurrencyFormatPipe } from './currency-format.pipe';

describe('CurrencyFormatPipe', () => {
  const normalize = (value: string) => value.replaceAll('\u00a0', ' ').replaceAll('\u202f', ' ');

  function setup(): { pipe: CurrencyFormatPipe; language: LanguageStore } {
    return TestBed.runInInjectionContext(() => ({
      pipe: new CurrencyFormatPipe(),
      language: TestBed.inject(LanguageStore),
    }));
  }

  it('is impure so it follows the active language', () => {
    expect((CurrencyFormatPipe as unknown as { ɵpipe: { pure: boolean } }).ɵpipe.pure).toBe(false);
  });

  it('formats with the active locale and recomputes after a language change', () => {
    const { pipe, language } = setup();

    expect(pipe.transform(1234.5)).toBe('$1,234.50');

    language.setLanguage('fr');
    expect(normalize(pipe.transform(1234.5))).toBe('1 234,50 $US');

    language.setLanguage('zh-TW');
    expect(pipe.transform(1234.5)).toBe('US$1,234.50');

    language.setLanguage('en');
    expect(pipe.transform(1234.5)).toBe('$1,234.50');
  });

  it('formats in the given currency', () => {
    const { pipe, language } = setup();

    language.setLanguage('fr');
    expect(normalize(pipe.transform(5, 'EUR'))).toBe('5,00 €');

    language.setLanguage('zh-TW');
    expect(pipe.transform(5, 'TWD')).toMatch(/^\$5\.00$|^NT\$5\.00$/);
  });

  it('lets an explicit locale win over the active language', () => {
    const { pipe, language } = setup();
    language.setLanguage('fr');

    expect(pipe.transform(5, 'USD', 'en-US')).toBe('$5.00');
  });
});
