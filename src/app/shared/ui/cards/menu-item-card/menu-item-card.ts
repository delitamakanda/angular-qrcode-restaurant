import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MenuItem, ProductBadgeType } from '@app/core/models/menu-item.model';
import { CurrencyFormatPipe } from '@app/shared/pipes/currency-format.pipe';
import { ImgFallbackDirective } from '@shared/directives/img-fallback.directive';
import { ProductBadge } from '@shared/ui/chips/product-badge/product-badge';
import { I18nService } from '@app/core/i18n/i18n.service';
import { NotificationService } from '@app/core/services/notification.service';
import { FavoritesStore } from '@app/state/favorites.store';
import { TuiButton, TuiIcon } from '@taiga-ui/core';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-menu-item-card',
  imports: [
    TranslocoPipe,
    CurrencyFormatPipe,
    ImgFallbackDirective,
    ProductBadge,
    TuiButton,
    TuiIcon,
  ],
  templateUrl: './menu-item-card.html',
  styleUrls: ['./menu-item-card.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MenuItemCard {
  private readonly favorites = inject(FavoritesStore);
  private readonly notifications = inject(NotificationService);
  private readonly i18n = inject(I18nService);
  readonly item = input.required<MenuItem>();
  /** Above-the-fold card: its image loads eagerly instead of lazily. */
  readonly priority = input(false);
  protected readonly placeholder = '/images/placeholder-food.svg';
  protected readonly badge = computed<ProductBadgeType | null>(() => {
    const product = this.item();

    if (product.is_sold_out) {
      return 'sold-out';
    }
    if (product.tags?.includes('new')) {
      return 'new';
    }
    return product.tags?.includes('popular') ? 'popular' : null;
  });
  protected readonly isFavorite = computed(() => this.favorites.ids().includes(this.item().id));
  /** Emitted when the customer wants to add the product; the parent opens the customization flow. */
  readonly customize = output<MenuItem>();
  /** Set by the parent once the product was really added to the cart: shows the "Added" state. */
  readonly added = input(false);

  toggleFavorite(): void {
    const id = this.item().id;
    this.favorites.toggle(id);
    if (this.favorites.isFavorite(id)) {
      this.notifications.success(this.i18n.t('menu.card.favoriteAdded'));
    } else {
      this.notifications.info(this.i18n.t('menu.card.favoriteRemoved'));
    }
  }

  addToCart(): void {
    const product = this.item();

    if (!product.is_sold_out) {
      this.customize.emit(product);
    }
  }
}
