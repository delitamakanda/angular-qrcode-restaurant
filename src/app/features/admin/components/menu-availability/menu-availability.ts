import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MenuItem } from '@app/core/models/menu-item.model';
import { MenuAvailabilityGroup } from '@app/state/admin-menu.store';
import { CurrencyFormatPipe } from '@shared/pipes/currency-format.pipe';
import { TranslocoPipe } from '@jsverse/transloco';

export interface SoldOutChange {
  readonly itemId: string;
  readonly isSoldOut: boolean;
}

@Component({
  selector: 'app-menu-availability',
  imports: [TranslocoPipe, CurrencyFormatPipe],
  templateUrl: './menu-availability.html',
  styleUrl: './menu-availability.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MenuAvailability {
  readonly groups = input.required<readonly MenuAvailabilityGroup[]>();
  /** Ids of the items whose update is in flight (their switch is disabled). */
  readonly busyIds = input<ReadonlySet<string>>(new Set());
  readonly soldOutChange = output<SoldOutChange>();

  protected toggle(item: MenuItem, event: Event): void {
    const checkbox = event.target as HTMLInputElement;
    // The switch only follows the server answer: restore it until the store updates the item.
    checkbox.checked = item.is_sold_out;
    this.soldOutChange.emit({ itemId: item.id, isSoldOut: !item.is_sold_out });
  }
}
