import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LANGUAGE_OPTIONS, AppLanguage } from '@app/core/i18n/i18n.config';
import { LanguageStore } from '@app/state/language.store';

let nextId = 0;

/** Language picker (radio group): native radios give arrow-key navigation and keep the focus. */
@Component({
  selector: 'app-language-switcher',
  imports: [TranslocoPipe],
  templateUrl: './language-switcher.html',
  styleUrl: './language-switcher.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LanguageSwitcher {
  protected readonly languageStore = inject(LanguageStore);
  protected readonly options = LANGUAGE_OPTIONS;
  protected readonly groupName = `language-${String(nextId++)}`;

  protected select(language: AppLanguage): void {
    this.languageStore.setLanguage(language);
  }
}
