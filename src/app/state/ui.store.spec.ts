import { TestBed } from '@angular/core/testing';
import { UiStore } from './ui.store';

describe('UiStore', () => {
  let ui: UiStore;

  beforeEach(() => {
    TestBed.resetTestingModule();
    ui = TestBed.inject(UiStore);
  });

  it('starts idle and ready', () => {
    expect(ui.isGlobalLoading()).toBe(false);
    expect(ui.hasGlobalLoading()).toBe(false);
    expect(ui.isAppReady()).toBe(true);
  });

  it('tracks loading without a task id', () => {
    ui.startLoading();

    expect(ui.isGlobalLoading()).toBe(true);
    expect(ui.hasGlobalLoading()).toBe(false);
    expect(ui.isAppReady()).toBe(false);

    ui.stopLoading();

    expect(ui.isGlobalLoading()).toBe(false);
    expect(ui.isAppReady()).toBe(true);
  });

  it('tracks loading with a task id', () => {
    ui.startLoading('menu');

    expect(ui.isGlobalLoading()).toBe(true);
    expect(ui.hasGlobalLoading()).toBe(true);
    expect(ui.isAppReady()).toBe(false);

    ui.stopLoading('menu');

    expect(ui.isGlobalLoading()).toBe(false);
    expect(ui.hasGlobalLoading()).toBe(false);
    expect(ui.isAppReady()).toBe(true);
  });

  it('keeps loading until every nested start is stopped', () => {
    ui.startLoading();
    ui.startLoading();
    ui.startLoading();

    ui.stopLoading();
    ui.stopLoading();
    expect(ui.isGlobalLoading()).toBe(true);

    ui.stopLoading();
    expect(ui.isGlobalLoading()).toBe(false);
  });

  it('keeps the other tasks pending when one task stops', () => {
    ui.startLoading('a');
    ui.startLoading('b');

    ui.stopLoading('a');

    expect(ui.hasGlobalLoading()).toBe(true);
    expect(ui.isGlobalLoading()).toBe(true);

    ui.stopLoading('b');

    expect(ui.hasGlobalLoading()).toBe(false);
    expect(ui.isAppReady()).toBe(true);
  });

  it('never lets the counter go below zero', () => {
    ui.stopLoading();
    ui.stopLoading('unknown');
    expect(ui.isGlobalLoading()).toBe(false);

    // A negative counter would swallow this start.
    ui.startLoading();
    expect(ui.isGlobalLoading()).toBe(true);

    ui.stopLoading();
    expect(ui.isGlobalLoading()).toBe(false);
  });
});
