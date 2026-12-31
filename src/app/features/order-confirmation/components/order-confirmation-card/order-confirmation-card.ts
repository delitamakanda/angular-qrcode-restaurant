import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { LanguageStore } from '@app/state/language.store';
import { CartItem } from '@app/core/models/cart.model';
import { Order } from '@app/core/models/order.model';
import { CurrencyFormatPipe } from '@shared/pipes/currency-format.pipe';
import { OrderStatusLabelPipe } from '@shared/pipes/order-status-label.pipe';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-order-confirmation-card',
  imports: [TranslocoPipe, CurrencyFormatPipe, OrderStatusLabelPipe, DatePipe],
  templateUrl: './order-confirmation-card.html',
  styleUrl: './order-confirmation-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderConfirmationCard {
  readonly order = input.required<Order>();

  protected readonly locale = inject(LanguageStore).locale;

  protected optionsLabel(item: CartItem): string {
    return (item.selected_options ?? []).map((option) => option.label).join(', ');
  }
}
