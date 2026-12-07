import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CartItem } from '@app/core/models/cart.model';
import { CartItemRow } from '../cart-item-row/cart-item-row';

export interface CartItemQuantityChange {
  item: CartItem;
  quantity: number;
}

@Component({
  selector: 'app-cart-item-list',
  imports: [CartItemRow],
  templateUrl: './cart-item-list.html',
  styleUrl: './cart-item-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CartItemList {
  readonly items = input.required<readonly CartItem[]>();
  readonly quantityChange = output<CartItemQuantityChange>();
  readonly remove = output<CartItem>();
}
