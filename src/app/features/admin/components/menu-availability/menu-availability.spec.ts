import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MenuAvailability, SoldOutChange } from './menu-availability';

const groups = [
  {
    category: { id: 'c1', name: 'Drinks', sort_order: 1 },
    items: [
      { id: 'a', name: 'Tea', category_id: 'c1', base_price: 4, is_sold_out: false },
      { id: 'b', name: 'Coffee', category_id: 'c1', base_price: 3, is_sold_out: true },
    ],
  },
  {
    category: { id: 'c2', name: 'Food', sort_order: 2 },
    items: [{ id: 'c', name: 'Cake', category_id: 'c2', base_price: 6, is_sold_out: false }],
  },
];

describe('MenuAvailability', () => {
  let fixture: ComponentFixture<MenuAvailability>;
  let el: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [MenuAvailability] });
    fixture = TestBed.createComponent(MenuAvailability);
    fixture.componentRef.setInput('groups', groups);
    fixture.detectChanges();
    el = fixture.nativeElement as HTMLElement;
  });

  const switches = () => [...el.querySelectorAll<HTMLInputElement>('input[role="switch"]')];

  it('renders items grouped by category with their state and an accessible name', () => {
    expect(el.querySelectorAll('h3').length).toBe(2);
    expect(switches().map((s) => s.getAttribute('aria-label'))).toEqual([
      'Tea en rupture',
      'Coffee en rupture',
      'Cake en rupture',
    ]);
    expect(switches().map((s) => s.checked)).toEqual([false, true, false]);
  });

  it('emits the requested change and keeps the switch on the current value', () => {
    const events: SoldOutChange[] = [];
    fixture.componentInstance.soldOutChange.subscribe((e) => events.push(e));
    const first = switches()[0];
    first.click();
    expect(events).toEqual([{ itemId: 'a', isSoldOut: true }]);
    expect(first.checked).toBe(false);
  });

  it('disables the switch of an item being updated', () => {
    fixture.componentRef.setInput('busyIds', new Set(['b']));
    fixture.detectChanges();
    expect(switches().map((s) => s.disabled)).toEqual([false, true, false]);
  });
});
