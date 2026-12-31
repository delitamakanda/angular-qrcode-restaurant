import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { I18nService, TranslateFn } from '@app/core/i18n/i18n.service';
import { LanguageStore } from '@app/state/language.store';
import { ModifierGroup as ModifierGroupModel } from '@app/core/models/modifier.model';
import {
  deltaLabel,
  deltaSpokenLabel,
  isSingleChoice,
  maxSelect,
  minSelect,
  selectionRule,
} from '../../utils/customization-price';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  imports: [TranslocoPipe],
  selector: 'app-modifier-group',
  templateUrl: './modifier-group.html',
  styleUrl: './modifier-group.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModifierGroup {
  private readonly i18n = inject(I18nService);
  protected readonly translate: TranslateFn = (key, params) => this.i18n.t(key, params);
  protected readonly locale = inject(LanguageStore).locale;

  readonly group = input.required<ModifierGroupModel>();
  /** Ids of the options currently selected in this group. */
  readonly selected = input<string[]>([]);
  readonly invalid = input(false);
  readonly optionToggled = output<string>();
  readonly cleared = output();

  protected readonly single = computed(() => isSingleChoice(this.group()));
  protected readonly isRequired = computed(() => minSelect(this.group()) > 0);
  protected readonly atMax = computed(() => this.selected().length >= maxSelect(this.group()));
  protected readonly max = computed(() => maxSelect(this.group()));
  protected readonly hint = computed(() => selectionRule(this.group(), this.translate));
  protected readonly maxReachedMessage = computed(() =>
    !this.single() && this.atMax()
      ? this.i18n.t('customization.maxReached', { max: this.max() })
      : '',
  );

  protected readonly deltaLabel = deltaLabel;
  protected readonly deltaSpokenLabel = deltaSpokenLabel;

  protected isChecked(optionId: string): boolean {
    return this.selected().includes(optionId);
  }

  protected isDisabled(optionId: string, available: boolean): boolean {
    return !available || (!this.single() && this.atMax() && !this.isChecked(optionId));
  }
}
