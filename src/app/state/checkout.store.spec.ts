import { TestBed } from '@angular/core/testing';
import { Promotion } from '@app/core/models/promotion.model';
import { CartStore } from './cart.store';
import { CheckoutStore } from './checkout.store';

const promo: Promotion = {
  id: 'p1',
  store_id: 'demo',
  code: 'WELCOME10',
  type: 'fixed',
  value: 3,
  is_active: true,
};

describe('CheckoutStore', () => {
  let checkout: CheckoutStore;
  let cart: CartStore;

  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    checkout = TestBed.inject(CheckoutStore);
    cart = TestBed.inject(CartStore);
  });

  it('has sensible initial values', () => {
    expect(checkout.customer()).toBeNull();
    expect(checkout.paymentMethod()).toBe('cash');
    expect(checkout.submitting()).toBe(false);
    expect(checkout.hasPhone()).toBe(false);
    expect(checkout.couponCode()).toBeNull();
  });

  it('setCustomer stores the customer', () => {
    checkout.setCustomer({ name: 'Ada', phone: '0600000000' });

    expect(checkout.customer()).toEqual({ name: 'Ada', phone: '0600000000' });

    checkout.setCustomer(null);

    expect(checkout.customer()).toBeNull();
  });

  it('setPaymentMethod stores the method', () => {
    checkout.setPaymentMethod('card');

    expect(checkout.paymentMethod()).toBe('card');
  });

  it('setSubmitting toggles the flag', () => {
    checkout.setSubmitting(true);
    expect(checkout.submitting()).toBe(true);

    checkout.setSubmitting(false);
    expect(checkout.submitting()).toBe(false);
  });

  it('hasPhone is true only for a non-empty phone', () => {
    checkout.setCustomer({ name: 'Ada' });
    expect(checkout.hasPhone()).toBe(false);

    checkout.setCustomer({ name: 'Ada', phone: '' });
    expect(checkout.hasPhone()).toBe(false);

    checkout.setCustomer({ phone: '0600000000' });
    expect(checkout.hasPhone()).toBe(true);
  });

  it('couponCode follows the promotion applied to the cart', () => {
    cart.applyPromotion(promo);
    expect(checkout.couponCode()).toBe('WELCOME10');

    cart.applyPromotion(null);
    expect(checkout.couponCode()).toBeNull();
  });

  it('resetForm clears the form and the promotion held by the cart', () => {
    checkout.setCustomer({ name: 'Ada', phone: '0600000000' });
    checkout.setPaymentMethod('card');
    checkout.setSubmitting(true);
    cart.applyPromotion(promo);

    checkout.resetForm();

    expect(checkout.customer()).toBeNull();
    expect(checkout.paymentMethod()).toBe('cash');
    expect(checkout.submitting()).toBe(false);
    expect(checkout.hasPhone()).toBe(false);
    expect(checkout.couponCode()).toBeNull();
    expect(cart.appliedPromotion()).toBeNull();
  });
});
