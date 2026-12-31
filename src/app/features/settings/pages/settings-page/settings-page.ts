import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ShopStore } from '@app/state/shop.store';
import { ThemePreference, ThemeStore } from '@app/state/theme.store';
import { APP_VERSION } from '@environments/version';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageSwitcher } from '@shared/ui/forms/language-switcher/language-switcher';

@Component({
  selector: 'app-settings-page',
  imports: [LanguageSwitcher, TranslocoPipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.css',
})
export class SettingsPage {
  readonly store = inject(ShopStore).store;
  readonly theme = inject(ThemeStore);
  readonly themeOptions: { value: ThemePreference; labelKey: string }[] = [
    { value: 'system', labelKey: 'settings.themeSystem' },
    { value: 'light', labelKey: 'settings.themeLight' },
    { value: 'dark', labelKey: 'settings.themeDark' },
  ];
  readonly appVersion = APP_VERSION;
}
