import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TuiButton } from '@taiga-ui/core';
import { orderStatusKey } from '@app/core/constants/order.constants';
import { I18nService } from '@app/core/i18n/i18n.service';
import { LanguageStore } from '@app/state/language.store';
import { OrderStatus } from '@app/core/models/order.model';
import { OrderLiveBanner } from '@app/features/order-tracking/components/order-live-banner/order-live-banner';
import { OrderStatusTimeline } from '@app/features/order-tracking/components/order-status-timeline/order-status-timeline';
import { computeEta, formatMinutesLeft } from '@app/core/utils/order-eta';
import { OrderTrackingStore } from '@app/state/order-tracking.store';
import { ShopStore } from '@app/state/shop.store';
import { CurrencyFormatPipe } from '@shared/pipes/currency-format.pipe';
import { EmptyState } from '@shared/ui/layout/empty-state/empty-state';
import { TranslocoPipe } from '@jsverse/transloco';

const ETA_REFRESH_MS = 30_000;

/** Orders created through checkout may lack a status in the mock data. */
function orderStatus(order: { status?: OrderStatus }): OrderStatus {
  return order.status ?? 'pending';
}

@Component({
  selector: 'app-order-tracking-page',
  imports: [
    TranslocoPipe,
    RouterLink,
    TuiButton,
    DatePipe,
    CurrencyFormatPipe,
    EmptyState,
    OrderStatusTimeline,
    OrderLiveBanner,
  ],
  templateUrl: './order-tracking-page.html',
  styleUrl: './order-tracking-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderTrackingPage {
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(OrderTrackingStore);
  private readonly shop = inject(ShopStore);
  private readonly i18n = inject(I18nService);
  protected readonly locale = inject(LanguageStore).locale;

  private readonly orderId = signal<string | null>(null);

  protected readonly order = this.store.order;
  protected readonly loading = this.store.loading;
  protected readonly failed = computed(() => !this.loading() && !this.order());

  protected readonly displayNumber = computed(() => {
    const order = this.order();
    return order ? order.order_number || order.id : '';
  });
  protected readonly statusLabel = computed(() => {
    // Orders created through checkout may lack a status in the mock data.
    const status: OrderStatus | undefined = this.order()?.status;
    return this.i18n.t(orderStatusKey(status ?? 'pending'));
  });

  private readonly now = signal(Date.now());
  private clock: ReturnType<typeof setInterval> | null = null;

  /** Countdown line: hidden without a source or when cancelled, text-only once ready/completed. */
  protected readonly etaView = computed(() => {
    const order = this.order();
    if (!order) return null;
    const status = orderStatus(order);
    if (status === 'cancelled') return null;
    if (status === 'ready' || status === 'completed') {
      return { target: null, text: this.i18n.t(orderStatusKey(status)), late: false };
    }
    const eta = computeEta(order, this.shop.estimatedWaitTime(), this.now());
    if (!eta) return null;
    return {
      target: eta.target,
      text: formatMinutesLeft(eta.minutesLeft, (key, params) => this.i18n.t(key, params)),
      late: eta.minutesLeft <= -1,
    };
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => {
      this.stopClock();
      this.store.stop();
    });
    effect(() => {
      const order = this.order();
      const status = order ? orderStatus(order) : 'pending';
      const running = status === 'pending' || status === 'accepted' || status === 'preparing';
      untracked(() => {
        if (!running) {
          this.stopClock();
        } else if (!this.clock) {
          this.now.set(Date.now());
          this.clock = setInterval(() => {
            this.now.set(Date.now());
          }, ETA_REFRESH_MS);
        }
      });
    });
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const orderId = params.get('orderId');
      this.orderId.set(orderId);
      if (orderId) this.store.load(orderId);
    });
  }

  private stopClock(): void {
    if (this.clock) clearInterval(this.clock);
    this.clock = null;
  }

  protected retry(): void {
    const orderId = this.orderId();
    if (orderId) this.store.load(orderId);
  }
}
