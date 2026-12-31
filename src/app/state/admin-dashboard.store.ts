import { Injectable, computed, inject, signal } from '@angular/core';
import { OrderApiService } from '@app/core/api/order-api.service';
import { I18nService, TranslateFn } from '@app/core/i18n/i18n.service';
import {
  IN_PROGRESS_ORDER_STATUSES,
  ORDER_STATUS_LIST,
  orderStatusKey,
  nextStatuses,
  RECENT_ORDERS_LIMIT,
} from '@app/core/constants/order.constants';
import { Order, OrderStatus } from '@app/core/models/order.model';

export interface DashboardKpis {
  readonly orderCount: number;
  readonly revenue: number;
  readonly averageBasket: number;
  readonly inProgressCount: number;
}

/** Demo data may lack `status` / `created_at`: they are defaulted, never trusted. */
function statusOf(order: { readonly status?: OrderStatus }): OrderStatus {
  return order.status ?? 'pending';
}

/**
 * Orders created through checkout may have no `total`: fall back to `subtotal`,
 * then to the sum of the item lines, so the KPIs never become NaN.
 */
function totalOf(order: {
  readonly total?: number;
  readonly subtotal?: number;
  readonly items?: readonly { readonly total_price?: number }[];
}): number {
  if (Number.isFinite(order.total)) return order.total ?? 0;
  if (Number.isFinite(order.subtotal)) return order.subtotal ?? 0;
  return (order.items ?? []).reduce(
    (sum, item) => sum + (Number.isFinite(item.total_price ?? 0) ? (item.total_price ?? 0) : 0),
    0,
  );
}

/** Distinct messages for a refused write (401/403), a refused transition (409) and the rest. */
function updateErrorMessage(orderNumber: string, error: unknown, t: TranslateFn): string {
  const httpStatus = (error as { status?: unknown } | null)?.status;
  if (httpStatus === 401 || httpStatus === 403) {
    return t('admin.orderReadOnly', { number: orderNumber });
  }
  if (httpStatus === 409) {
    return t('admin.orderConflict', { number: orderNumber });
  }
  return t('admin.orderUpdateFailed', { number: orderNumber });
}

@Injectable({ providedIn: 'root' })
export class AdminDashboardStore {
  private readonly orderApi = inject(OrderApiService);
  private readonly i18n = inject(I18nService);

  private readonly _orders = signal<readonly Order[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);
  private readonly _updatingIds = signal<ReadonlySet<string>>(new Set());
  private readonly _updateError = signal<string | null>(null);
  private readonly _announcement = signal('');
  private requestId = 0;

  readonly orders = this._orders.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  /** Ids of the orders whose status update is in flight. */
  readonly updatingIds = this._updatingIds.asReadonly();
  readonly updateError = this._updateError.asReadonly();
  /** Screen-reader message describing the last successful status change. */
  readonly announcement = this._announcement.asReadonly();

  readonly kpis = computed<DashboardKpis>(() => {
    const orders = this._orders();
    const billable = orders.filter((order) => statusOf(order) !== 'cancelled');
    const revenue = billable.reduce((sum, order) => sum + totalOf(order), 0);
    return {
      orderCount: orders.length,
      revenue,
      averageBasket: billable.length === 0 ? 0 : revenue / billable.length,
      inProgressCount: orders.filter((order) =>
        IN_PROGRESS_ORDER_STATUSES.includes(statusOf(order)),
      ).length,
    };
  });

  readonly statusCounts = computed(() => {
    const counts = Object.fromEntries(ORDER_STATUS_LIST.map((status) => [status, 0])) as Record<
      OrderStatus,
      number
    >;
    for (const order of this._orders()) counts[statusOf(order)]++;
    return (Object.keys(counts) as OrderStatus[]).map((status) => ({
      status,
      count: counts[status],
    }));
  });

  /** Most recent first; orders without a date come last. */
  readonly recentOrders = computed(() =>
    [...this._orders()]
      .sort((a, b) => {
        const left: string | undefined = a.created_at;
        const right: string | undefined = b.created_at;
        if (!left || !right) return left ? -1 : right ? 1 : 0;
        return right.localeCompare(left);
      })
      .slice(0, RECENT_ORDERS_LIMIT)
      .map((order) => ({ ...order, status: statusOf(order) })),
  );

  updateStatus(orderId: string, status: OrderStatus): void {
    const order = this._orders().find((entry) => entry.id === orderId);
    if (!order || this._updatingIds().has(orderId)) return;
    if (!nextStatuses(statusOf(order)).includes(status)) return;
    const currentRequest = this.requestId;
    this._updateError.set(null);
    this._updatingIds.update((ids) => new Set(ids).add(orderId));
    const done = () => {
      this._updatingIds.update((ids) => {
        const next = new Set(ids);
        next.delete(orderId);
        return next;
      });
    };
    this.orderApi.updateOrderStatus(orderId, status).subscribe({
      next: (updated) => {
        // A `load()` for another store may have replaced the list meanwhile.
        if (currentRequest !== this.requestId) return;
        this._orders.update((orders) =>
          orders.map((entry) =>
            entry.id === orderId ? { ...entry, status: updated.status } : entry,
          ),
        );
        this._announcement.set(
          this.i18n.t('admin.orderStatusAnnouncement', {
            number: order.order_number,
            status: this.i18n.t(orderStatusKey(updated.status)),
          }),
        );
        done();
      },
      error: (error: unknown) => {
        if (currentRequest !== this.requestId) return;
        this._updateError.set(
          updateErrorMessage(order.order_number, error, (key, params) => this.i18n.t(key, params)),
        );
        done();
      },
    });
  }

  load(storeId: string): void {
    const currentRequest = ++this.requestId;
    this._updatingIds.set(new Set());
    this._updateError.set(null);
    this._announcement.set('');
    this._error.set(null);
    this._loading.set(true);
    this.orderApi.getOrders(storeId).subscribe({
      next: (orders) => {
        if (currentRequest !== this.requestId) return;
        // Defensive: only count the orders of the requested store.
        this._orders.set(orders.filter((order) => order.store_id === storeId));
        this._loading.set(false);
      },
      error: () => {
        if (currentRequest !== this.requestId) return;
        this._orders.set([]);
        this._error.set(this.i18n.t('admin.ordersLoadFailed'));
        this._loading.set(false);
      },
    });
  }
}
