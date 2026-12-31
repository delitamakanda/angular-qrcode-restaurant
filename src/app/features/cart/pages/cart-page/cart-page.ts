import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { CartStore } from '@app/state/cart.store';
import { ActivatedRoute, Router } from '@angular/router';
import { TuiButton } from '@taiga-ui/core';
import { EmptyState } from '@shared/ui/layout/empty-state/empty-state';
import { CartItemList } from '../../components/cart-item-list/cart-item-list';
import { CartSummary } from '../../components/cart-summary/cart-summary';
import { focusAfterRemoval } from '../../utils/focus-after-removal';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-cart-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cart-page.html',
  styleUrl: './cart-page.css',
  imports: [TranslocoPipe, TuiButton, EmptyState, CartSummary, CartItemList],
})
export class CartPage {
  protected readonly cartStore = inject(CartStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly announcement = signal('');

  /** Single removal path (Remove button, swipe, stepper at 1 then "−"). */
  protected onRemove(itemId: string, name: string): void {
    const index = this.cartStore.items().findIndex((item) => item.id === itemId);
    this.cartStore.removeFromCart(itemId);
    this.announcement.set(`${name} retiré du panier`);
    afterNextRender(
      () => {
        focusAfterRemoval(this.host.nativeElement, index);
      },
      { injector: this.injector },
    );
  }

  protected onQuantityChange(itemId: string, name: string, quantity: number): void {
    if (quantity <= 0) {
      this.onRemove(itemId, name);
      return;
    }
    this.cartStore.updateQuantity(itemId, quantity);
  }

  goToMenu(): void {
    void this.router.navigate(['../menu'], { relativeTo: this.route });
  }

  goToCheckout(): void {
    void this.router.navigate(['../checkout'], { relativeTo: this.route });
  }
}
