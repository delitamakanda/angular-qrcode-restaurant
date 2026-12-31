import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { CurrencyFormatPipe } from '@shared/pipes/currency-format.pipe';
import { I18nService } from '@app/core/i18n/i18n.service';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-cart-summary',
  imports: [TranslocoPipe, CurrencyFormatPipe],
  templateUrl: './cart-summary.html',
  styleUrl: './cart-summary.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.aria-label]': 'label()', role: 'region' },
})
export class CartSummary {
  private readonly i18n = inject(I18nService);
  protected readonly label = () => this.i18n.t('cart.summaryLabel');
  readonly count = input.required<number>();
  readonly total = input.required<number>();
}
