import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { TuiButton } from '@taiga-ui/core';
import { nextStatuses, orderStatusKey } from '@app/core/constants/order.constants';
import { I18nService } from '@app/core/i18n/i18n.service';
import { LanguageStore } from '@app/state/language.store';
import { Order, OrderStatus } from '@app/core/models/order.model';
import { CurrencyFormatPipe } from '@shared/pipes/currency-format.pipe';
import { OrderStatusLabelPipe } from '@shared/pipes/order-status-label.pipe';
import { TranslocoPipe } from '@jsverse/transloco';

export interface OrderStatusChange {
  readonly orderId: string;
  readonly status: OrderStatus;
}

@Component({
  selector: 'app-recent-orders',
  imports: [TranslocoPipe, DatePipe, TuiButton, CurrencyFormatPipe, OrderStatusLabelPipe],
  templateUrl: './recent-orders.html',
  styleUrl: './recent-orders.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecentOrders {
  readonly orders = input.required<readonly Order[]>();
  /** Ids of the orders whose update is in flight (their actions are disabled). */
  readonly busyIds = input<ReadonlySet<string>>(new Set());
  readonly statusChange = output<OrderStatusChange>();

  protected readonly nextStatuses = nextStatuses;
  protected readonly locale = inject(LanguageStore).locale;
  private readonly i18n = inject(I18nService);

  private statusText(status: OrderStatus): string {
    return this.i18n.t(orderStatusKey(status)).toLowerCase();
  }

  protected actionLabel(order: Order, status: OrderStatus): string {
    return status === 'cancelled'
      ? this.i18n.t('admin.cancelOrderAria', { number: order.order_number })
      : this.i18n.t('admin.markOrderAria', {
          number: order.order_number,
          status: this.statusText(status),
        });
  }

  protected buttonText(status: OrderStatus): string {
    return status === 'cancelled'
      ? this.i18n.t('common.cancel')
      : this.i18n.t('admin.markOrder', { status: this.statusText(status) });
  }
}
