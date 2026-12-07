import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormBuilder, Validators } from '@angular/forms';
import { phoneValidator } from '@shared/validators/phone.validator';
import { provideTaiga } from '@taiga-ui/core';
import { CheckoutCustomerForm } from './checkout-customer-form';

@Component({
  imports: [CheckoutCustomerForm],
  template: `<app-checkout-customer-form
    [nameControl]="form.controls.name"
    [phoneControl]="form.controls.phone"
  />`,
})
class Host {
  readonly form = new FormBuilder().nonNullable.group({
    name: ['', [Validators.required]],
    phone: ['', [Validators.required, phoneValidator()]],
  });
}

describe('CheckoutCustomerForm', () => {
  function render() {
    TestBed.configureTestingModule({ providers: [provideTaiga()] });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return fixture;
  }

  it('renders the name and phone fields', () => {
    const el = render().nativeElement as HTMLElement;
    expect(el.querySelector('input#name')?.getAttribute('autocomplete')).toBe('name');
    expect(el.querySelector('input#phone')?.getAttribute('autocomplete')).toBe('tel-national');
  });

  it('shows no error before the fields are touched', () => {
    const el = render().nativeElement as HTMLElement;
    expect(el.querySelector('#phone-error')).toBeNull();
    expect(el.querySelector('input#phone')?.getAttribute('aria-invalid')).toBe('false');
  });

  it('shows the phone error and a11y attributes once touched', async () => {
    const fixture = render();
    fixture.componentInstance.form.markAllAsTouched();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const error = el.querySelector('#phone-error');
    expect(error?.textContent).toContain('Phone number is required');
    expect(error?.getAttribute('role')).toBe('alert');
    const input = el.querySelector('input#phone');
    expect(input?.getAttribute('aria-invalid')).toBe('true');
    expect(input?.getAttribute('aria-describedby')).toBe('phone-error');
  });
});
