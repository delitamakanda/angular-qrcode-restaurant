import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { LanguageStore } from '@app/state/language.store';
import { OrderHistoryEntry } from '@app/state/order-history.store';
import { TranslocoPipe } from '@jsverse/transloco';

/** History row for an order the API no longer knows: only the local entry is shown. */
@Component({
  selector: 'app-order-history-unavailable-item',
  imports: [TranslocoPipe, DatePipe],
  templateUrl: './order-history-unavailable-item.html',
  styleUrl: './order-history-unavailable-item.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderHistoryUnavailableItem {
  protected readonly locale = inject(LanguageStore).locale;
  readonly entry = input.required<OrderHistoryEntry>();
  readonly removed = output<string>();

  protected readonly shortId = computed(() => this.entry().id.slice(-8));
}
