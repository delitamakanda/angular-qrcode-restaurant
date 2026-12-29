import { computed, signal } from '@angular/core';
import { Promotion } from '@app/core/models/promotion.model';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { provideTaiga } from '@taiga-ui/core';
import { NotificationService } from '@app/core/services/notification.service';
import { OrderApiService } from '@app/core/api/order-api.service';
import { PromotionApiService } from '@app/core/api/promotion-api.service';
import { CartStore } from '@app/state/cart.store';
import { CheckoutStore } from '@app/state/checkout.store';
import { OrderHistoryStore } from '@app/state/order-history.store';
import { ShopStore } from '@app/state/shop.store';
import { CheckoutPage } from './checkout-page';

describe('CheckoutPage', () => {
  const createOrder = vi.fn();
  const navigate = vi.fn();
  const getActivePromotion = vi.fn();
  const success = vi.fn();
  const info = vi.fn();

  function render() {
    getActivePromotion.mockReset().mockReturnValue(of(null));
    createOrder.mockReset().mockReturnValue(of({ id: 'order-1' }));
    navigate.mockReset().mockResolvedValue(true);
    success.mockReset();
    info.mockReset();
    const appliedPromotion = signal<Promotion | null>(null);
    TestBed.configureTestingModule({
      imports: [CheckoutPage],
      providers: [
        provideTaiga(),
        { provide: OrderApiService, useValue: { createOrder } },
        { provide: PromotionApiService, useValue: { getActivePromotion } },
        { provide: Router, useValue: { navigate } },
        { provide: NotificationService, useValue: { success, info } },
        { provide: ActivatedRoute, useValue: {} },
        {
          provide: ShopStore,
          useValue: { store: signal({ id: 'demo' }), selectedMode: signal('dine_in') },
        },
        {
          provide: CartStore,
          useValue: {
            items: signal([]),
            count: signal(3),
            subtotal: signal(10),
            appliedPromotion,
            applyPromotion: (promotion: Promotion | null) => {
              appliedPromotion.set(promotion);
            },
            discount: computed(() => (appliedPromotion() ? 10 : 1)),
            fees: signal(3.5),
            total: signal(12.5),
            clearCart: vi.fn(),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(CheckoutPage);
    fixture.detectChanges();
    return fixture;
  }

  function setValue(el: HTMLElement, selector: string, value: string): void {
    const input = el.querySelector<HTMLInputElement>(selector);
    if (!input) {
      throw new Error(`Missing input ${selector}`);
    }
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function submitButton(el: HTMLElement): HTMLButtonElement | null {
    return el.querySelector<HTMLButtonElement>('button[type="submit"]');
  }

  it('uses a Taiga submit button and disables it while submitting', () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;
    const button = submitButton(el);
    setValue(el, '#name', 'Jane');
    setValue(el, '#phone', '+33612345678');
    fixture.detectChanges();

    expect(button?.hasAttribute('tuiButton')).toBe(true);
    expect(button?.disabled).toBe(false);

    TestBed.inject(CheckoutStore).setSubmitting(true);
    fixture.detectChanges();

    expect(button?.disabled).toBe(true);
  });

  it('disables the submit button on load', () => {
    expect(submitButton(render().nativeElement as HTMLElement)?.disabled).toBe(true);
  });

  it('enables the submit button once valid and disables it again when invalid', () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;
    const button = submitButton(el);

    setValue(el, '#name', 'Jane');
    setValue(el, '#phone', '+33612345678');
    fixture.detectChanges();
    expect(button?.disabled).toBe(false);

    setValue(el, '#phone', '06123');
    fixture.detectChanges();
    expect(button?.disabled).toBe(true);

    setValue(el, '#phone', '+33612345678');
    setValue(el, '#name', '');
    fixture.detectChanges();
    expect(button?.disabled).toBe(true);
  });

  it('shows the cart total and item count in the summary bar', () => {
    const el = render().nativeElement as HTMLElement;
    const summary = el.querySelector('app-cart-summary');

    expect(summary?.textContent).toContain('3 items');
    expect(summary?.textContent).toContain('$12.50');
    expect(summary?.querySelector('button[type="submit"]')?.getAttribute('form')).toBe(
      'checkout-form',
    );
  });

  it('wires the summary bar button to the form and disables it while invalid', () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;
    const button = el.querySelector<HTMLButtonElement>('app-cart-summary button[type="submit"]');

    expect(el.querySelector('form')?.id).toBe('checkout-form');
    expect(button?.getAttribute('form')).toBe('checkout-form');
    expect(button?.disabled).toBe(true);
    expect(createOrder).not.toHaveBeenCalled();
  });

  it('uses Taiga textfields with the expected autocomplete attributes', () => {
    const el = render().nativeElement as HTMLElement;

    expect(el.querySelectorAll('tui-textfield').length).toBe(3);
    expect(el.querySelectorAll('select').length).toBe(1);
    expect(el.querySelectorAll('app-checkout-payment-methods input[type="radio"]').length).toBe(2);
    expect(el.querySelector('#name')?.getAttribute('autocomplete')).toBe('name');
    expect(el.querySelector('#phone')?.getAttribute('autocomplete')).toBe('tel-national');
    expect(el.querySelector('#phone')?.getAttribute('inputmode')).toBe('tel');
  });

  it('shows errors and does not call createOrder when submitting an empty form', async () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;

    await fixture.componentInstance.submitForm();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(createOrder).not.toHaveBeenCalled();
    expect(el.querySelectorAll('tui-error').length).toBe(1);
    expect(el.textContent).toContain('Required field');
    expect(el.querySelector('#phone-error')?.textContent).toContain('Phone number is required');
    expect(el.querySelector('#phone')?.getAttribute('aria-invalid')).toBe('true');
    expect(el.querySelector('#phone')?.getAttribute('aria-describedby')).toBe('phone-error');
  });

  it('shows no phone error before the field is touched', () => {
    const el = render().nativeElement as HTMLElement;

    expect(el.querySelector('#phone-error')).toBeNull();
    expect(el.querySelector('#phone')?.getAttribute('aria-invalid')).toBe('false');
  });

  it('shows the phone error once the field is touched', () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;
    setValue(el, '#phone', '06 06');
    fixture.componentInstance.checkoutForm.controls.phone.markAsTouched();
    fixture.detectChanges();

    expect(el.querySelector('#phone-error')?.textContent).toContain(
      'Enter a valid phone number, e.g. +33606787045',
    );
  });

  it('sends the normalized phone number', async () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;
    setValue(el, '#name', 'Jane');
    setValue(el, '#phone', '+33 6 06 78 70 45');

    await fixture.componentInstance.submitForm();

    expect(createOrder).toHaveBeenCalledWith(
      expect.objectContaining({ customer: { name: 'Jane', phone: '+33606787045' } }),
    );
  });

  it('shows a format error for an invalid phone number', async () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;
    setValue(el, '#name', 'Jane');
    setValue(el, '#phone', '06123');

    await fixture.componentInstance.submitForm();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(createOrder).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Enter a valid phone number, e.g. +33606787045');
  });

  it('calls createOrder with the expected payload for valid values', async () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;
    setValue(el, '#name', 'Jane');
    setValue(el, '#phone', '+33612345678');

    await fixture.componentInstance.submitForm();

    expect(createOrder).toHaveBeenCalledWith({
      store_id: 'demo',
      mode: 'dine_in',
      customer: { name: 'Jane', phone: '+33612345678' },
      coupon_code: undefined,
      payment_mode: 'cash',
      items: [],
    });
    expect(navigate).toHaveBeenCalled();
  });

  it('sends the trimmed order note', async () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;
    setValue(el, '#name', 'Jane');
    setValue(el, '#phone', '+33612345678');
    setValue(el, '#order-note', '  Ring the bell  ');

    await fixture.componentInstance.submitForm();

    expect(createOrder).toHaveBeenCalledWith(expect.objectContaining({ note: 'Ring the bell' }));
  });

  it('omits the note when empty or blank, and stays valid without it', async () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;
    setValue(el, '#name', 'Jane');
    setValue(el, '#phone', '+33612345678');
    setValue(el, '#order-note', '   ');

    expect(fixture.componentInstance.checkoutForm.valid).toBe(true);
    await fixture.componentInstance.submitForm();

    expect(createOrder).toHaveBeenCalledTimes(1);
    expect(createOrder.mock.calls[0][0]).not.toHaveProperty('note');
  });

  it('labels the note field, caps it at 200 characters and counts them', () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;
    const textarea = el.querySelector<HTMLTextAreaElement>('#order-note');

    expect(el.querySelector('label[for="order-note"]')?.textContent).toContain(
      'Order note (optional)',
    );
    expect(textarea?.getAttribute('maxlength')).toBe('200');
    expect(textarea?.getAttribute('aria-describedby')).toBe('order-note-count');

    setValue(el, '#order-note', 'abc');
    fixture.detectChanges();
    expect(el.querySelector('#order-note-count')?.textContent).toContain('3/200');
    expect(el.querySelector('[aria-live]')).toBeNull();

    fixture.componentInstance.checkoutForm.controls.note.setValue('a'.repeat(201));
    expect(fixture.componentInstance.checkoutForm.controls.note.invalid).toBe(true);
  });

  it('keeps a local copy of the created order in the history', async () => {
    localStorage.clear();
    const created = { id: 'order-1', total: 12.5, items: [] };
    const fixture = render();
    createOrder.mockReturnValue(of(created));
    const el = fixture.nativeElement as HTMLElement;
    setValue(el, '#name', 'Jane');
    setValue(el, '#phone', '+33612345678');

    await fixture.componentInstance.submitForm();

    expect(TestBed.inject(OrderHistoryStore).entries()[0].order).toEqual(created);
  });

  it('shows a success toast with the order number once the order is created', async () => {
    const fixture = render();
    createOrder.mockReturnValue(of({ id: 'order-1', order_number: 'A007' }));
    const el = fixture.nativeElement as HTMLElement;
    setValue(el, '#name', 'Jane');
    setValue(el, '#phone', '+33612345678');

    await fixture.componentInstance.submitForm();

    expect(success).toHaveBeenCalledExactlyOnceWith('Order A007 placed');
  });

  describe('on a 422 validation response', () => {
    const reject = (errors: { field: string; message: string }[]) =>
      createOrder.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 422,
              error: { message: 'Validation failed', errors },
            }),
        ),
      );

    it('shows cart errors in an alert, keeps the cart and resets submitting', async () => {
      const fixture = render();
      const el = fixture.nativeElement as HTMLElement;
      const clearCart = vi.spyOn(TestBed.inject(CartStore), 'clearCart');
      setValue(el, '#name', 'Jane');
      setValue(el, '#phone', '+33612345678');
      reject([{ field: 'coupon_code', message: 'Unknown or expired coupon' }]);

      await fixture.componentInstance.submitForm();
      fixture.detectChanges();

      const alert = el.querySelector('.checkout-page__errors');
      expect(alert?.getAttribute('role')).toBe('alert');
      expect(alert?.textContent).toContain('Unknown or expired coupon');
      expect(clearCart).not.toHaveBeenCalled();
      expect(navigate).not.toHaveBeenCalled();
      expect(success).not.toHaveBeenCalled();
      expect(TestBed.inject(CheckoutStore).submitting()).toBe(false);
    });

    it('attaches customer and payment errors to their controls', async () => {
      const fixture = render();
      const el = fixture.nativeElement as HTMLElement;
      setValue(el, '#name', 'Jane');
      setValue(el, '#phone', '+33612345678');
      reject([
        { field: 'customer.phone', message: 'Invalid phone number' },
        { field: 'payment_mode', message: 'Unsupported payment mode' },
      ]);

      await fixture.componentInstance.submitForm();
      fixture.detectChanges();

      const { controls } = fixture.componentInstance.checkoutForm;
      expect(controls.phone.hasError('server')).toBe(true);
      expect(controls.paymentMethod.hasError('server')).toBe(true);
      expect(el.querySelector('#phone-error')?.textContent).toContain('Invalid phone number');
      expect(el.querySelector('.checkout-page__errors')).toBeNull();
    });
  });

  it('shows no success toast when createOrder fails', async () => {
    const fixture = render();
    createOrder.mockReturnValue(throwError(() => new Error('boom')));
    const el = fixture.nativeElement as HTMLElement;
    setValue(el, '#name', 'Jane');
    setValue(el, '#phone', '+33612345678');

    await expect(fixture.componentInstance.submitForm()).rejects.toThrow('boom');

    expect(success).not.toHaveBeenCalled();
  });

  it('records the created order in the order history', async () => {
    localStorage.clear();
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;
    const history = TestBed.inject(OrderHistoryStore);
    const add = vi.spyOn(history, 'add');
    setValue(el, '#name', 'Jane');
    setValue(el, '#phone', '+33612345678');

    await fixture.componentInstance.submitForm();

    expect(add).toHaveBeenCalledWith(expect.objectContaining({ id: 'order-1', store_id: 'demo' }));
  });

  const welcome: Promotion = {
    id: 'promo-welcome',
    store_id: 'demo',
    code: 'WELCOME10',
    type: 'fixed',
    value: 10,
    is_active: true,
  };

  function couponButton(el: HTMLElement, label: string): HTMLButtonElement | undefined {
    return [...el.querySelectorAll<HTMLButtonElement>('app-checkout-coupon button')].find(
      (b) => b.textContent.trim() === label,
    );
  }

  async function applyCode(fixture: ReturnType<typeof render>, value: string): Promise<void> {
    const el = fixture.nativeElement as HTMLElement;
    setValue(el, '#coupon-code', value);
    couponButton(el, 'Apply')?.click();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('applies a valid coupon, normalized, and sends it with the order', async () => {
    getActivePromotion.mockReset().mockReturnValue(of(welcome));
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;
    getActivePromotion.mockReturnValue(of(welcome));

    await applyCode(fixture, ' welcome10 ');

    expect(getActivePromotion).toHaveBeenCalledWith('demo', 'WELCOME10');
    expect(el.querySelector('#coupon-success')?.textContent).toContain(
      'WELCOME10 applied: −$10.00',
    );
    expect(TestBed.inject(CheckoutStore).couponCode()).toBe('WELCOME10');
    expect(success).toHaveBeenCalledExactlyOnceWith('Coupon WELCOME10 applied');

    setValue(el, '#name', 'Jane');
    setValue(el, '#phone', '+33612345678');
    await fixture.componentInstance.submitForm();

    expect(createOrder).toHaveBeenCalledWith(expect.objectContaining({ coupon_code: 'WELCOME10' }));
  });

  it('shows an error for an invalid coupon and does not send a coupon_code', async () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;

    await applyCode(fixture, 'NOPE');

    expect(el.querySelector('#coupon-error')?.textContent).toContain(
      'Invalid or expired coupon code',
    );
    expect(el.querySelector('#coupon-code')?.getAttribute('aria-invalid')).toBe('true');
    expect(success).not.toHaveBeenCalled();

    setValue(el, '#name', 'Jane');
    setValue(el, '#phone', '+33612345678');
    await fixture.componentInstance.submitForm();

    expect(createOrder).toHaveBeenCalledWith(expect.objectContaining({ coupon_code: undefined }));
  });

  it('removes the applied coupon', async () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;
    getActivePromotion.mockReturnValue(of(welcome));
    await applyCode(fixture, 'WELCOME10');

    couponButton(el, 'Remove')?.click();
    fixture.detectChanges();

    expect(TestBed.inject(CheckoutStore).couponCode()).toBeNull();
    expect(el.querySelector('#coupon-success')).toBeNull();
    expect(info).toHaveBeenCalledExactlyOnceWith('Coupon removed');
  });

  it('defaults the payment method to cash and displays its label', () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;

    expect(fixture.componentInstance.checkoutForm.controls.paymentMethod.value).toBe('cash');
    expect(el.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.value).toBe('cash');
    expect(el.querySelector('.payment-methods__option')?.textContent).toContain('Cash');
  });

  it('sends payment_mode card when card is selected', async () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;
    setValue(el, '#name', 'Jane');
    setValue(el, '#phone', '+33612345678');
    const card = el.querySelector<HTMLInputElement>('input[type="radio"][value="card"]');
    card?.click();
    fixture.detectChanges();

    await fixture.componentInstance.submitForm();

    expect(createOrder).toHaveBeenCalledWith(expect.objectContaining({ payment_mode: 'card' }));
  });
});
