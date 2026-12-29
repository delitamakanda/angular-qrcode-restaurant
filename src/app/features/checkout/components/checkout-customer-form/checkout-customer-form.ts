import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { PhoneInput } from '@shared/ui/forms/phone-input/phone-input';
import { TuiError, TuiInput, TuiLabel, TuiTextfield } from '@taiga-ui/core';
import { map, switchMap } from 'rxjs';

@Component({
  selector: 'app-checkout-customer-form',
  imports: [ReactiveFormsModule, PhoneInput, TuiTextfield, TuiLabel, TuiError, TuiInput],
  templateUrl: './checkout-customer-form.html',
  styleUrl: './checkout-customer-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckoutCustomerForm {
  readonly nameControl = input.required<FormControl<string>>();
  readonly phoneControl = input.required<FormControl<string>>();

  protected readonly phoneError = toSignal(
    toObservable(this.phoneControl).pipe(
      switchMap((control) => control.events.pipe(map(() => this.getPhoneError(control)))),
    ),
    { initialValue: null },
  );

  private getPhoneError(control: FormControl<string>): string | null {
    if (!control.touched) {
      return null;
    }
    if (control.hasError('required')) {
      return 'Phone number is required';
    }
    if (control.hasError('server')) {
      return String((control.errors as { server: unknown }).server);
    }
    return control.hasError('invalidPhone')
      ? 'Enter a valid phone number, e.g. +33606787045'
      : null;
  }
}
