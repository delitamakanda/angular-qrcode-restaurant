import { Injectable, computed, inject, signal } from '@angular/core';
import { MenuApiService } from '@app/core/api/menu-api.service';
import { I18nService, TranslateFn } from '@app/core/i18n/i18n.service';
import { MenuCategory, MenuItem } from '@app/core/models/menu-item.model';
import { forkJoin } from 'rxjs';

export interface MenuAvailabilityGroup {
  readonly category: MenuCategory;
  readonly items: readonly MenuItem[];
}

/** Distinct messages for a refused write (401/403) and the other failures. */
function updateErrorMessage(itemName: string, error: unknown, t: TranslateFn): string {
  const httpStatus = (error as { status?: unknown } | null)?.status;
  if (httpStatus === 401 || httpStatus === 403) {
    return t('admin.itemReadOnly', { name: itemName });
  }
  return t('admin.itemUpdateFailed', { name: itemName });
}

@Injectable({ providedIn: 'root' })
export class AdminMenuStore {
  private readonly menuApi = inject(MenuApiService);
  private readonly i18n = inject(I18nService);

  private readonly _categories = signal<readonly MenuCategory[]>([]);
  private readonly _items = signal<readonly MenuItem[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);
  private readonly _updatingIds = signal<ReadonlySet<string>>(new Set());
  private readonly _updateError = signal<string | null>(null);
  private readonly _announcement = signal('');
  private requestId = 0;

  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  /** Ids of the items whose update is in flight. */
  readonly updatingIds = this._updatingIds.asReadonly();
  readonly updateError = this._updateError.asReadonly();
  /** Screen-reader message describing the last successful change. */
  readonly announcement = this._announcement.asReadonly();

  /** Items grouped by category (sorted by `sort_order`); empty categories are skipped. */
  readonly groups = computed<readonly MenuAvailabilityGroup[]>(() => {
    const items = this._items();
    return [...this._categories()]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((category) => ({
        category,
        items: items.filter((item) => item.category_id === category.id),
      }))
      .filter((group) => group.items.length > 0);
  });

  readonly itemCount = computed(() => this._items().length);

  setSoldOut(itemId: string, isSoldOut: boolean): void {
    const item = this._items().find((entry) => entry.id === itemId);
    if (!item || this._updatingIds().has(itemId)) return;
    const currentRequest = this.requestId;
    this._updateError.set(null);
    this._updatingIds.update((ids) => new Set(ids).add(itemId));
    const done = () => {
      this._updatingIds.update((ids) => {
        const next = new Set(ids);
        next.delete(itemId);
        return next;
      });
    };
    this.menuApi.setItemSoldOut(itemId, isSoldOut).subscribe({
      next: (updated) => {
        // A `load()` for another store may have replaced the list meanwhile.
        if (currentRequest !== this.requestId) return;
        // The server answer is the source of truth for the switch.
        this._items.update((items) =>
          items.map((entry) =>
            entry.id === itemId ? { ...entry, is_sold_out: updated.is_sold_out } : entry,
          ),
        );
        this._announcement.set(
          this.i18n.t(
            updated.is_sold_out ? 'admin.itemSoldOutAnnouncement' : 'admin.itemOnSaleAnnouncement',
            { name: item.name },
          ),
        );
        done();
      },
      error: (error: unknown) => {
        if (currentRequest !== this.requestId) return;
        // The list is only updated on success, so the previous state is kept.
        this._updateError.set(
          updateErrorMessage(item.name, error, (key, params) => this.i18n.t(key, params)),
        );
        done();
      },
    });
  }

  load(storeId: string): void {
    const currentRequest = ++this.requestId;
    this._updatingIds.set(new Set());
    this._updateError.set(null);
    this._announcement.set('');
    this._error.set(null);
    this._loading.set(true);
    forkJoin({
      categories: this.menuApi.getCategories(storeId),
      items: this.menuApi.getItems(storeId),
    }).subscribe({
      next: ({ categories, items }) => {
        if (currentRequest !== this.requestId) return;
        this._categories.set(categories);
        this._items.set(items);
        this._loading.set(false);
      },
      error: () => {
        if (currentRequest !== this.requestId) return;
        this._categories.set([]);
        this._items.set([]);
        this._error.set(this.i18n.t('admin.menuLoadFailed'));
        this._loading.set(false);
      },
    });
  }
}
