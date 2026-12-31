import { TranslateFn } from '@app/core/i18n/i18n.service';
import { Order } from '@app/core/models/order.model';

export interface OrderEta {
  target: Date;
  /** Whole minutes until the target, truncated toward zero (negative once late). */
  minutesLeft: number;
}

const MS_PER_MINUTE = 60_000;

function parseDate(value: string | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Target time of an order: the server value when present, otherwise
 * `created_at` + the shop wait time. Returns null when no source is usable.
 */
export function computeEta(
  order: Pick<Order, 'estimated_delivery_time' | 'created_at'>,
  waitMinutes: number | undefined,
  now: number,
): OrderEta | null {
  let target = parseDate(order.estimated_delivery_time);
  if (!target && waitMinutes && waitMinutes > 0) {
    const createdAt = parseDate(order.created_at);
    if (createdAt) target = new Date(createdAt.getTime() + waitMinutes * MS_PER_MINUTE);
  }
  if (!target) return null;
  return { target, minutesLeft: Math.trunc((target.getTime() - now) / MS_PER_MINUTE) };
}

export function formatMinutesLeft(minutesLeft: number, t: TranslateFn): string {
  if (minutesLeft >= 1) return t('tracking.etaIn', { minutes: minutesLeft });
  if (minutesLeft <= -1) return t('tracking.etaLate', { minutes: -minutesLeft });
  return t('tracking.etaSoon');
}
