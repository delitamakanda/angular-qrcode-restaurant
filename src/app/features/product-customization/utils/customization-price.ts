import { TranslateFn } from '@app/core/i18n/i18n.service';
import { CartItem, CartSelectedOption } from '@app/core/models/cart.model';
import { MenuItem } from '@app/core/models/menu-item.model';
import { ModifierGroup } from '@app/core/models/modifier.model';

/** Selected option ids, keyed by modifier group id. */
export type Selection = Partial<Record<string, string[]>>;

const formatAmount = (value: number, locale: string): string =>
  new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(value);

/** Signed delta for display ("+$1.50", "−$1.00" with U+2212); empty when there is no delta. */
export function deltaLabel(delta: number, locale = 'en-US'): string {
  if (!delta) return '';
  return `${delta > 0 ? '+' : '\u2212'}${formatAmount(Math.abs(delta), locale)}`;
}

/** Delta spelled out for assistive technology ("plus $1.50", "minus $1.00"). */
export function deltaSpokenLabel(delta: number, t: TranslateFn, locale = 'en-US'): string {
  if (!delta) return '';
  return t(delta > 0 ? 'customization.deltaPlus' : 'customization.deltaMinus', {
    amount: formatAmount(Math.abs(delta), locale),
  });
}

export function maxSelect(group: ModifierGroup): number {
  return Math.max(group.max_select ?? group.options.length, 1);
}

/**
 * Effective minimum: `required: false` takes precedence over `min_select`, and the
 * value is capped by `maxSelect` and by the available options so the group can always be satisfied.
 */
export function minSelect(group: ModifierGroup): number {
  if (!group.required) return 0;
  const available = group.options.filter((option) => option.is_available).length;
  return Math.min(Math.max(group.min_select ?? 1, 1), maxSelect(group), available);
}

export function isSingleChoice(group: ModifierGroup): boolean {
  return maxSelect(group) === 1;
}

/** Instruction shown for multi-choice groups ("Choose up to 3", "Choose exactly 2", "Choose 2 to 3"). */
export function selectionRule(group: ModifierGroup, t: TranslateFn): string {
  if (isSingleChoice(group)) return '';
  const min = minSelect(group);
  const max = maxSelect(group);
  if (min === 0) return t('customization.ruleUpTo', { max });
  if (min === max) return t('customization.ruleExactly', { max });
  return t('customization.ruleRange', { min, max });
}

export function missingGroups(groups: ModifierGroup[], selection: Selection): ModifierGroup[] {
  return groups.filter((group) => (selection[group.id]?.length ?? 0) < minSelect(group));
}

/** Toggles an option without ever exceeding `max_select` (single choice replaces the value). */
export function toggleOption(group: ModifierGroup, current: string[], optionId: string): string[] {
  if (isSingleChoice(group)) {
    return [optionId];
  }
  if (current.includes(optionId)) {
    return current.filter((id) => id !== optionId);
  }
  return current.length >= maxSelect(group) ? current : [...current, optionId];
}

export function toSelectedOptions(
  groups: ModifierGroup[],
  selection: Selection,
): CartSelectedOption[] {
  return groups.flatMap((group) =>
    group.options
      .filter((option) => option.is_available && selection[group.id]?.includes(option.id))
      .map((option) => ({
        group_id: group.id,
        option_id: option.id,
        label: option.name,
        price_delta: option.price_delta,
      })),
  );
}

/** Rounds a monetary amount to the nearest cent (avoids floating-point drift). */
export function roundToCents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Base price plus option deltas, rounded to the cent and never below 0. */
export function unitPrice(basePrice: number, options: CartSelectedOption[]): number {
  const sum = options.reduce((total, option) => total + option.price_delta, basePrice);
  return Math.max(0, roundToCents(sum));
}

export function totalPrice(
  basePrice: number,
  options: CartSelectedOption[],
  quantity: number,
): number {
  return roundToCents(unitPrice(basePrice, options) * quantity);
}

/** Builds a complete cart line (unique id, options, note, quantity and total). */
export function buildCartItem(
  product: MenuItem,
  options: CartSelectedOption[],
  quantity: number,
  note = '',
): CartItem {
  return {
    id: crypto.randomUUID(),
    menu_item_id: product.id,
    quantity,
    name: product.name,
    note: note.trim(),
    unit_base_price: product.base_price,
    selected_options: options,
    total_price: totalPrice(product.base_price, options, quantity),
  };
}
