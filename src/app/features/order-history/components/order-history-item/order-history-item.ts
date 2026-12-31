import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IN_PROGRESS_ORDER_STATUSES } from '@app/core/constants/order.constants';
import { LanguageStore } from '@app/state/language.store';
import { Order } from '@app/core/models/order.model';
import { CurrencyFormatPipe } from '@shared/pipes/currency-format.pipe';
import { OrderStatusLabelPipe } from '@shared/pipes/order-status-label.pipe';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-order-history-item',
  imports: [TranslocoPipe, RouterLink, DatePipe, CurrencyFormatPipe, OrderStatusLabelPipe],
  templateUrl: './order-history-item.html',
  styleUrl: './order-history-item.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderHistoryItem {
  readonly order = input.required<Order>();

  protected readonly locale = inject(LanguageStore).locale;
  protected readonly itemCount = computed(() =>
    this.order().items.reduce((sum, item) => sum + item.quantity, 0),
  );
  protected readonly link = computed(() => [
    IN_PROGRESS_ORDER_STATUSES.includes(this.order().status) ? '../tracking' : '../confirmation',
    this.order().id,
  ]);
}
