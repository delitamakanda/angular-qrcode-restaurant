import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18nService } from '@app/core/i18n/i18n.service';
import { ProductBadgeType } from '@app/core/models/menu-item.model';

const LABEL_KEYS: Record<ProductBadgeType, string> = {
  popular: 'menu.badge.popular',
  new: 'menu.badge.new',
  'sold-out': 'menu.badge.soldOut',
};

@Component({
  selector: 'app-product-badge',
  templateUrl: './product-badge.html',
  styleUrl: './product-badge.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductBadge {
  readonly type = input.required<ProductBadgeType>();
  private readonly i18n = inject(I18nService);
  protected readonly label = computed(() => this.i18n.t(LABEL_KEYS[this.type()]));
}
