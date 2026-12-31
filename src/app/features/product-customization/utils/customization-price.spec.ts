import { TestBed } from '@angular/core/testing';
import { I18nService, TranslateFn } from '@app/core/i18n/i18n.service';
import { ModifierGroup } from '@app/core/models/modifier.model';
import {
  buildCartItem,
  deltaLabel,
  deltaSpokenLabel,
  maxSelect,
  minSelect,
  missingGroups,
  selectionRule,
  toggleOption,
  toSelectedOptions,
  totalPrice,
  unitPrice,
} from './customization-price';

const option = (id: string, price_delta = 0, is_available = true) => ({
  id,
  group_id: 'g',
  name: id.toUpperCase(),
  price_delta,
  is_available,
});

const single: ModifierGroup = {
  id: 'size',
  name: 'Size',
  required: true,
  min_select: 1,
  max_select: 1,
  options: [option('m'), option('l', 10), option('xl', 20, false)],
};

const multi: ModifierGroup = {
  id: 'top',
  name: 'Toppings',
  required: false,
  min_select: 1,
  max_select: 2,
  options: [option('a', 5), option('b', 5), option('c', 5)],
};

const t: TranslateFn = (key, params) => TestBed.inject(I18nService).t(key, params);

describe('customization-price', () => {
  it('ignores min_select for optional groups', () => {
    expect(minSelect(multi)).toBe(0);
    expect(minSelect(single)).toBe(1);
    expect(minSelect({ ...single, min_select: undefined })).toBe(1);
  });

  it('caps the minimum by max_select and by available options', () => {
    const group: ModifierGroup = { ...multi, required: true, min_select: 5, max_select: 2 };
    expect(minSelect(group)).toBe(2);
    expect(
      minSelect({ ...group, max_select: 3, options: [option('a'), option('b', 0, false)] }),
    ).toBe(1);
    expect(minSelect({ ...group, options: [option('a', 0, false)] })).toBe(0);
    expect(missingGroups([group], { top: ['a', 'b'] })).toEqual([]);
  });

  it('describes the selection rule', () => {
    const base: ModifierGroup = { ...multi, required: true };
    expect(selectionRule(single, t)).toBe('');
    expect(selectionRule(multi, t)).toBe('Choose up to 2');
    expect(selectionRule({ ...base, min_select: 2, max_select: 3 }, t)).toBe('Choose 2 to 3');
    expect(selectionRule({ ...base, min_select: 2, max_select: 2 }, t)).toBe('Choose exactly 2');
  });

  it('defaults max_select to the number of options', () => {
    expect(maxSelect({ ...multi, max_select: undefined })).toBe(3);
  });

  it('lists the groups below their minimum', () => {
    expect(missingGroups([single, multi], {})).toEqual([single]);
    expect(missingGroups([single, multi], { size: ['m'] })).toEqual([]);
  });

  it('replaces the value of a single-choice group', () => {
    expect(toggleOption(single, ['m'], 'l')).toEqual(['l']);
  });

  it('never exceeds max_select and allows unchecking', () => {
    expect(toggleOption(multi, ['a', 'b'], 'c')).toEqual(['a', 'b']);
    expect(toggleOption(multi, ['a', 'b'], 'a')).toEqual(['b']);
    expect(toggleOption(multi, ['a'], 'b')).toEqual(['a', 'b']);
  });

  it('maps selections to cart options, skipping unavailable ones', () => {
    expect(toSelectedOptions([single, multi], { size: ['xl'], top: ['a'] })).toEqual([
      { group_id: 'top', option_id: 'a', label: 'A', price_delta: 5 },
    ]);
  });

  it('computes (base + deltas) × quantity', () => {
    const options = toSelectedOptions([single, multi], { size: ['l'], top: ['a', 'b'] });

    expect(unitPrice(55, options)).toBe(75);
    expect(totalPrice(55, options, 3)).toBe(225);
  });
});

describe('deltaLabel', () => {
  it('formats positive, negative and zero deltas', () => {
    expect(deltaLabel(1.5)).toBe('+$1.50');
    expect(deltaLabel(-1)).toBe('−$1.00');
    expect(deltaLabel(0)).toBe('');
  });

  it('spells deltas out for screen readers', () => {
    expect(deltaSpokenLabel(1.5, t)).toBe('plus $1.50');
    expect(deltaSpokenLabel(-1, t)).toBe('minus $1.00');
    expect(deltaSpokenLabel(0, t)).toBe('');
  });
});

describe('price rounding and bounds', () => {
  const sel = (price_delta: number) => ({
    group_id: 'g',
    option_id: String(price_delta),
    label: 'x',
    price_delta,
  });

  it('rounds to the cent', () => {
    expect(unitPrice(0, [sel(0.1), sel(0.2)])).toBe(0.3);
    expect(totalPrice(9.99, [sel(0.1), sel(0.2)], 3)).toBe(30.87);
  });

  it('applies negative deltas and never goes below 0', () => {
    expect(unitPrice(10, [sel(-2.5)])).toBe(7.5);
    expect(unitPrice(1, [sel(-5)])).toBe(0);
    expect(totalPrice(1, [sel(-5)], 3)).toBe(0);
  });

  it('ignores unavailable and unselected options', () => {
    const options = toSelectedOptions([single, multi], { size: ['xl', 'l'], top: [] });
    expect(totalPrice(50, options, 2)).toBe(120);
  });

  it('builds a cart item whose total matches totalPrice', () => {
    const product = { id: 'p', name: 'P', base_price: 9.99 } as Parameters<typeof buildCartItem>[0];
    const options = [sel(0.1), sel(0.2)];
    expect(buildCartItem(product, options, 3).total_price).toBe(totalPrice(9.99, options, 3));
  });
});
