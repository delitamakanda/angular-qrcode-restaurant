import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TuiButton } from '@taiga-ui/core';
import { AdminMenuStore } from '@app/state/admin-menu.store';
import { EmptyState } from '@shared/ui/layout/empty-state/empty-state';
import { MenuAvailability } from '../../components/menu-availability/menu-availability';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-admin-menu-page',
  imports: [TranslocoPipe, RouterLink, TuiButton, EmptyState, MenuAvailability],
  templateUrl: './admin-menu-page.html',
  styleUrl: './admin-menu-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminMenuPage {
  private readonly route = inject(ActivatedRoute);
  protected readonly store = inject(AdminMenuStore);

  protected readonly loaded = computed(() => !this.store.loading() && !this.store.error());

  constructor() {
    this.load();
  }

  protected load(): void {
    const storeId = this.route.snapshot.paramMap.get('storeId') ?? 'demo';
    this.store.load(storeId);
  }
}
