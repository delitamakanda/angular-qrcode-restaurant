import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LANGUAGE_STORAGE_KEY } from '@app/core/constants/storage.constants';
import { LanguageStore } from '@app/state/language.store';
import { LanguageSwitcher } from './language-switcher';

describe('LanguageSwitcher', () => {
  let fixture: ComponentFixture<LanguageSwitcher>;
  let el: HTMLElement;

  const radios = () => Array.from(el.querySelectorAll<HTMLInputElement>('input[type="radio"]'));

  beforeEach(() => {
    fixture = TestBed.createComponent(LanguageSwitcher);
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  it('renders a labelled radio group with the 3 languages', () => {
    const group = el.querySelector('[role="radiogroup"]');
    expect(group?.getAttribute('aria-label')).toBe('Language');
    expect(radios().map((radio) => radio.getAttribute('aria-label'))).toEqual([
      'Français',
      'English',
      '繁體中文',
    ]);
  });

  it('gives each option its own lang attribute', () => {
    const langs = Array.from(el.querySelectorAll('label')).map((label) =>
      label.getAttribute('lang'),
    );
    expect(langs).toEqual(['fr', 'en', 'zh-TW']);
  });

  it('checks the active language only', () => {
    expect(radios().map((radio) => radio.checked)).toEqual([false, true, false]);
  });

  it('changes and persists the language, keeping the focus on the option', () => {
    const french = radios()[0];
    french.focus();
    french.click();
    fixture.detectChanges();

    expect(TestBed.inject(LanguageStore).language()).toBe('fr');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('fr');
    expect(document.documentElement.lang).toBe('fr');
    expect(radios().map((radio) => radio.checked)).toEqual([true, false, false]);
    expect(document.activeElement).toBe(french);
    expect(el.querySelector('[role="radiogroup"]')?.getAttribute('aria-label')).toBe('Langue');
  });

  it('shares one radio name per instance (keyboard navigation inside the group)', () => {
    const names = new Set(radios().map((radio) => radio.name));
    expect(names.size).toBe(1);
  });
});
