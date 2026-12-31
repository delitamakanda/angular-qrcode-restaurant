import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { IN_PROGRESS_ORDER_STATUSES, orderStatusKey } from '@app/core/constants/order.constants';
import { I18nService } from '@app/core/i18n/i18n.service';
import { OrderStatus } from '@app/core/models/order.model';

@Component({
  selector: 'app-order-live-banner',
  templateUrl: './order-live-banner.html',
  styleUrl: './order-live-banner.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderLiveBanner {
  /** Orders created through checkout may lack a status: treated as `pending`. */
  readonly status = input<OrderStatus | undefined>();

  private readonly effectiveStatus = computed(() => this.status() ?? 'pending');

  protected readonly isLive = computed(() =>
    IN_PROGRESS_ORDER_STATUSES.includes(this.effectiveStatus()),
  );
  private readonly i18n = inject(I18nService);
  protected readonly label = computed(() =>
    this.i18n.t(this.isLive() ? 'tracking.live' : orderStatusKey(this.effectiveStatus())),
  );
}
