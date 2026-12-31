import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageSwitcher } from '@shared/ui/forms/language-switcher/language-switcher';

@Component({
  selector: 'app-profile-page',
  imports: [TranslocoPipe, LanguageSwitcher],
  templateUrl: './profile-page.html',
  styleUrl: './profile-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePage {}
