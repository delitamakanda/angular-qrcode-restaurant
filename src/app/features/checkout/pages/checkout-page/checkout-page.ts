import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  afterNextRender,
  signal,
  viewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NOTE_MAX_LENGTH } from '@app/core/constants/order.constants';
import { CartStore } from '../../../../state/cart.store';
import { CheckoutStore } from '../../../../state/checkout.store';
import { ShopStore } from '../../../../state/shop.store';
import { OrderHistoryStore } from '../../../../state/order-history.store';
import { I18nService } from '@app/core/i18n/i18n.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { OrderApiService } from '../../../../core/api/order-api.service';
import { PromotionApiService } from '../../../../core/api/promotion-api.service';
import { CheckoutCoupon } from '../../components/checkout-coupon/checkout-coupon';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { firstValueFrom, map } from 'rxjs';
import { normalizePhone, phoneValidator } from '@shared/validators/phone.validator';
import { TuiButton, tuiValidationErrorsProvider } from '@taiga-ui/core';
import { CartSummary } from '../../../cart/components/cart-summary/cart-summary';
import {
  controlNameForField,
  describeOrderError,
  parseOrderValidationErrors,
} from '../../../../core/utils/order-validation-errors';
import { CheckoutCustomerForm } from '../../components/checkout-customer-form/checkout-customer-form';
import { OrderValidationError } from '../../../../core/models/order-validation-error.model';
import { PaymentMode } from '../../../../core/models/checkout.model';
import { CheckoutPaymentMethods } from '../../components/checkout-payment-methods/checkout-payment-methods';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-checkout-page',
  imports: [
    TranslocoPipe,
    ReactiveFormsModule,
    CheckoutCustomerForm,
    CartSummary,
    CheckoutCoupon,
    CheckoutPaymentMethods,
    TuiButton,
  ],
  templateUrl: './checkout-page.html',
  styleUrl: './checkout-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    tuiValidationErrorsProvider(() => {
      const i18n = inject(I18nService);
      return {
        required: computed(() => i18n.t('checkout.errors.required')),
        server: (message: unknown) => String(message),
      };
    }),
  ],
})
export class CheckoutPage {
  private readonly fb = inject(FormBuilder);
  private readonly injector = inject(Injector);
  protected readonly cartStore = inject(CartStore);
  protected readonly checkoutStore = inject(CheckoutStore);
  private readonly shopStore = inject(ShopStore);
  private readonly orderHistoryStore = inject(OrderHistoryStore);
  private readonly orderApiService = inject(OrderApiService);
  private readonly promotionApiService = inject(PromotionApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly notifications = inject(NotificationService);
  private readonly i18n = inject(I18nService);

  readonly checkoutForm = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    phone: ['', [Validators.required, phoneValidator()]],
    paymentMethod: ['cash' as PaymentMode, [Validators.required]],
    note: ['', [Validators.maxLength(NOTE_MAX_LENGTH)]],
  });

  protected readonly noteMaxLength = NOTE_MAX_LENGTH;
  protected readonly noteLength = toSignal(
    this.checkoutForm.controls.note.valueChanges.pipe(map((note) => note.length)),
    { initialValue: 0 },
  );

  private readonly formInvalid = toSignal(
    this.checkoutForm.statusChanges.pipe(map(() => this.checkoutForm.invalid)),
    { initialValue: this.checkoutForm.invalid },
  );
  protected readonly canSubmit = computed(
    () => !this.formInvalid() && !this.checkoutStore.submitting(),
  );

  /** Messages of the last 422 response that are not attached to a form control. */
  protected readonly serverErrors = signal<string[]>([]);
  private readonly errorSummary = viewChild<ElementRef<HTMLElement>>('errorSummary');

  protected readonly couponError = signal<string | null>(null);
  protected readonly couponPending = signal(false);

  protected async applyCoupon(code: string): Promise<void> {
    const store = this.shopStore.store();
    if (!store) {
      return;
    }
    if (!code) {
      this.couponError.set(this.i18n.t('checkout.errors.couponEmpty'));
      return;
    }
    this.couponError.set(null);
    this.couponPending.set(true);
    try {
      const promotion = await firstValueFrom(
        this.promotionApiService.getActivePromotion(store.id, code),
      );
      if (promotion) {
        this.cartStore.applyPromotion(promotion);
        this.notifications.success(
          this.i18n.t('checkout.toast.couponApplied', { code: promotion.code }),
        );
      } else {
        this.couponError.set(this.i18n.t('checkout.errors.couponInvalid'));
      }
    } catch {
      this.couponError.set(this.i18n.t('checkout.errors.couponCheck'));
    } finally {
      this.couponPending.set(false);
    }
  }

  protected removeCoupon(): void {
    this.cartStore.applyPromotion(null);
    this.couponError.set(null);
    this.notifications.info(this.i18n.t('checkout.toast.couponRemoved'));
  }

  async submitForm(): Promise<void> {
    if (this.checkoutForm.invalid) {
      this.checkoutForm.markAllAsTouched();
      return;
    }

    const store = this.shopStore.store();
    const mode = this.shopStore.selectedMode();
    if (!store || !mode) {
      return;
    }
    this.checkoutStore.setSubmitting(true);
    this.serverErrors.set([]);

    try {
      const value = this.checkoutForm.getRawValue();
      const note = value.note.trim();
      const order = await firstValueFrom(
        this.orderApiService.createOrder({
          store_id: store.id,
          mode,
          customer: {
            name: value.name,
            phone: normalizePhone(value.phone),
          },
          coupon_code: this.checkoutStore.couponCode() ?? undefined,
          ...(note ? { note } : {}),
          payment_mode: value.paymentMethod,
          items: this.cartStore.items(),
        }),
      );
      this.orderHistoryStore.add({
        id: order.id,
        store_id: store.id,
        created_at: order.created_at,
        order,
      });
      this.cartStore.clearCart();
      this.checkoutStore.resetForm();
      this.notifications.success(
        this.i18n.t('checkout.toast.orderPlaced', { number: order.order_number }),
      );

      await this.router.navigate(['../confirmation', order.id], {
        relativeTo: this.route,
      });
    } catch (error) {
      const validationErrors = parseOrderValidationErrors(error);
      if (validationErrors === null) {
        throw error;
      }
      this.showServerErrors(validationErrors);
    } finally {
      this.checkoutStore.setSubmitting(false);
    }
  }

  private showServerErrors(errors: OrderValidationError[]): void {
    const itemNames = this.cartStore.items().map((item) => item.name);
    const summary: string[] = [];
    for (const error of errors) {
      const controlName = controlNameForField(error.field);
      const control = controlName ? this.checkoutForm.get(controlName) : null;
      if (control) {
        control.setErrors({ server: error.message });
        control.markAsTouched();
      } else {
        summary.push(describeOrderError(error, itemNames));
      }
    }
    if (errors.length === 0) {
      summary.push(this.i18n.t('checkout.errors.validation'));
    }
    this.serverErrors.set(summary);
    // The summary is rendered on the next change detection pass.
    afterNextRender(() => this.errorSummary()?.nativeElement.focus(), {
      injector: this.injector,
    });
  }
}
