import { TestBed } from '@angular/core/testing';
import { UiStore } from '@app/state/ui.store';
import { LoadingOverlay } from './loading-overlay';

describe('LoadingOverlay', () => {
  function render() {
    const fixture = TestBed.createComponent(LoadingOverlay);
    fixture.detectChanges();
    const store = TestBed.inject(UiStore);
    const overlay = () => (fixture.nativeElement as HTMLElement).querySelector('.loading-overlay');
    return { fixture, store, overlay };
  }

  it('is hidden while nothing is loading', () => {
    expect(render().overlay()).toBeNull();
  });

  it('is shown while loading and hidden again once every request is done', () => {
    const { fixture, store, overlay } = render();

    store.startLoading();
    store.startLoading();
    fixture.detectChanges();
    expect(overlay()).not.toBeNull();

    store.stopLoading();
    fixture.detectChanges();
    expect(overlay()).not.toBeNull();

    store.stopLoading();
    fixture.detectChanges();
    expect(overlay()).toBeNull();
  });

  it('is announced to assistive technologies as a status', () => {
    const { fixture, store, overlay } = render();

    store.startLoading();
    fixture.detectChanges();

    expect(overlay()?.getAttribute('role')).toBe('status');
    expect(overlay()?.textContent).toContain('Loading');
  });
});
