import { Pipe, PipeTransform, inject } from '@angular/core';
import { orderStatusKey } from '@app/core/constants/order.constants';
import { I18nService } from '@app/core/i18n/i18n.service';
import { OrderStatus } from '@app/core/models/order.model';

/** Impure: the label follows the active language. */
@Pipe({
  name: 'orderStatusLabel',
  pure: false,
})
export class OrderStatusLabelPipe implements PipeTransform {
  private readonly i18n = inject(I18nService);

  transform(status: OrderStatus): string {
    return this.i18n.t(orderStatusKey(status));
  }
}
