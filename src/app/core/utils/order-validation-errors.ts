import { HttpErrorResponse } from '@angular/common/http';
import { OrderValidationError } from '@app/core/models/order-validation-error.model';

/** Checkout form control names, keyed by the server `field` they display. */
const FIELD_TO_CONTROL: Record<string, string> = {
  'customer.name': 'name',
  'customer.phone': 'phone',
  payment_mode: 'paymentMethod',
};

/** Extracts `errors[]` from a 422 response, or `null` for any other failure. */
export function parseOrderValidationErrors(error: unknown): OrderValidationError[] | null {
  if (!(error instanceof HttpErrorResponse) || error.status !== 422) {
    return null;
  }
  const body: unknown = error.error;
  const list =
    typeof body === 'object' && body !== null ? (body as { errors?: unknown }).errors : null;
  if (!Array.isArray(list)) {
    return [];
  }
  return list.filter(
    (entry): entry is OrderValidationError =>
      typeof entry === 'object' &&
      entry !== null &&
      typeof (entry as OrderValidationError).field === 'string' &&
      typeof (entry as OrderValidationError).message === 'string',
  );
}

/** Name of the checkout form control showing this server field, if any. */
export function controlNameForField(field: string): string | null {
  return FIELD_TO_CONTROL[field] ?? null;
}

/**
 * Readable text for an error. `items[i]…` is prefixed with the product name found at that
 * index in the cart.
 */
export function describeOrderError(error: OrderValidationError, itemNames: string[]): string {
  const match = /^items\[(\d+)\]/.exec(error.field);
  const name = match ? itemNames[Number(match[1])] : undefined;
  return name ? `${name}: ${error.message}` : error.message;
}
