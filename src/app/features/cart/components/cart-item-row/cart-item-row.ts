import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TuiButton } from '@taiga-ui/core';
import { CartItem } from '@app/core/models/cart.model';
import { SwipeActionDirective } from '@shared/directives/swipe-action.directive';
import { CurrencyFormatPipe } from '@shared/pipes/currency-format.pipe';
import { QuantityStepper } from '@shared/ui/forms/quantity-stepper/quantity-stepper';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-cart-item-row',
  imports: [TranslocoPipe, CurrencyFormatPipe, SwipeActionDirective, TuiButton, QuantityStepper],
  templateUrl: './cart-item-row.html',
  styleUrl: './cart-item-row.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CartItemRow {
  readonly item = input.required<CartItem>();
  readonly quantityChange = output<number>();
  readonly remove = output();
}
