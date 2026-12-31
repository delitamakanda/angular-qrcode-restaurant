import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { PhoneInput } from '@shared/ui/forms/phone-input/phone-input';
import { TuiError, TuiInput, TuiLabel, TuiTextfield } from '@taiga-ui/core';
import { map, switchMap } from 'rxjs';
import { I18nService } from '@app/core/i18n/i18n.service';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-checkout-customer-form',
  imports: [
    TranslocoPipe,
    ReactiveFormsModule,
    PhoneInput,
    TuiTextfield,
    TuiLabel,
    TuiError,
    TuiInput,
  ],
  templateUrl: './checkout-customer-form.html',
  styleUrl: './checkout-customer-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckoutCustomerForm {
  readonly nameControl = input.required<FormControl<string>>();
  readonly phoneControl = input.required<FormControl<string>>();

  private readonly i18n = inject(I18nService);

  private readonly phoneErrorState = toSignal(
    toObservable(this.phoneControl).pipe(
      switchMap((control) => control.events.pipe(map(() => this.getPhoneErrorState(control)))),
    ),
    { initialValue: null },
  );

  /** Translated at read time, so the message follows a language change. */
  protected readonly phoneError = computed(() => {
    const state = this.phoneErrorState();
    return state === null ? null : 'key' in state ? this.i18n.t(state.key) : state.text;
  });

  private getPhoneErrorState(
    control: FormControl<string>,
  ): { key: string } | { text: string } | null {
    if (!control.touched) {
      return null;
    }
    if (control.hasError('required')) {
      return { key: 'checkout.errors.phoneRequired' };
    }
    if (control.hasError('server')) {
      return { text: String((control.errors as { server: unknown }).server) };
    }
    return control.hasError('invalidPhone') ? { key: 'checkout.errors.phoneInvalid' } : null;
  }
}
