import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { LANGUAGE_STORAGE_KEY } from '@app/core/constants/storage.constants';
import { LanguageStore } from './language.store';

function setBrowserLanguages(languages: string[]): void {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages);
}

function createStore(): LanguageStore {
  return TestBed.inject(LanguageStore);
}

describe('LanguageStore', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.lang = 'en';
  });

  it.each([
    [['fr-FR'], 'fr'],
    [['fr'], 'fr'],
    [['zh-Hant-TW'], 'zh-TW'],
    [['zh-TW'], 'zh-TW'],
    [['en-GB'], 'en'],
    [['de-DE'], 'en'],
    [['zh-CN'], 'en'],
    [[], 'en'],
  ])('detects the browser language %j as %s', (languages, expected) => {
    setBrowserLanguages(languages);

    expect(createStore().language()).toBe(expected);
  });

  it('skips unsupported browser languages and uses the next supported one', () => {
    setBrowserLanguages(['de-DE', 'fr-CA']);

    expect(createStore().language()).toBe('fr');
  });

  it('prefers the persisted language to the browser language', () => {
    setBrowserLanguages(['fr-FR']);
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'zh-TW');

    expect(createStore().language()).toBe('zh-TW');
  });

  it('ignores an invalid persisted value', () => {
    setBrowserLanguages(['fr-FR']);
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'klingon');

    expect(createStore().language()).toBe('fr');
  });

  it('persists the choice, updates <html lang>, the locale and the active Transloco language', () => {
    const store = createStore();

    store.setLanguage('zh-TW');

    expect(store.language()).toBe('zh-TW');
    expect(store.locale()).toBe('zh-TW');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('zh-TW');
    expect(document.documentElement.lang).toBe('zh-TW');
    expect(TestBed.inject(TranslocoService).getActiveLang()).toBe('zh-TW');

    store.setLanguage('fr');
    expect(store.locale()).toBe('fr-FR');
    expect(document.documentElement.lang).toBe('fr');
  });

  it('sets <html lang> on creation', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'fr');
    createStore();

    expect(document.documentElement.lang).toBe('fr');
  });

  it('ignores an unsupported language passed to setLanguage', () => {
    const store = createStore();

    store.setLanguage('es' as never);

    expect(store.language()).toBe('en');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBeNull();
  });

  it('keeps working when localStorage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    const store = createStore();

    expect(store.language()).toBe('en');
    expect(() => {
      store.setLanguage('fr');
    }).not.toThrow();
    expect(store.language()).toBe('fr');
  });
});
