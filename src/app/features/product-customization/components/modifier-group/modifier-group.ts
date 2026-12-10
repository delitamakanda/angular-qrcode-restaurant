import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ModifierGroup as ModifierGroupModel } from '@app/core/models/modifier.model';
import {
  deltaLabel,
  deltaSpokenLabel,
  isSingleChoice,
  maxSelect,
  minSelect,
  selectionRule,
} from '../../utils/customization-price';

@Component({
  selector: 'app-modifier-group',
  templateUrl: './modifier-group.html',
  styleUrl: './modifier-group.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModifierGroup {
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
  protected readonly hint = computed(() => selectionRule(this.group()));
  protected readonly maxReachedMessage = computed(() =>
    !this.single() && this.atMax() ? `Maximum of ${String(this.max())} reached` : '',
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
