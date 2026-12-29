import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TuiButton } from '@taiga-ui/core';
import { ORDER_STATUS_LABELS, nextStatuses } from '@app/core/constants/order.constants';
import { Order, OrderStatus } from '@app/core/models/order.model';
import { OrderMode } from '@app/core/models/store.model';
import { CurrencyFormatPipe } from '@shared/pipes/currency-format.pipe';
import { OrderStatusLabelPipe } from '@shared/pipes/order-status-label.pipe';

export interface OrderStatusChange {
  readonly orderId: string;
  readonly status: OrderStatus;
}

@Component({
  selector: 'app-recent-orders',
  imports: [DatePipe, TuiButton, CurrencyFormatPipe, OrderStatusLabelPipe],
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
  protected readonly statusLabels = ORDER_STATUS_LABELS;
  protected readonly modeLabels: Record<OrderMode, string> = {
    dine_in: 'Dine in',
    take_away: 'Take away',
    delivery: 'Delivery',
  };

  protected actionLabel(order: Order, status: OrderStatus): string {
    return status === 'cancelled'
      ? `Order ${order.order_number}: cancel`
      : `Order ${order.order_number}: mark as ${ORDER_STATUS_LABELS[status].toLowerCase()}`;
  }

  protected buttonText(status: OrderStatus): string {
    return status === 'cancelled'
      ? 'Cancel'
      : `Mark as ${ORDER_STATUS_LABELS[status].toLowerCase()}`;
  }
}
