import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { UiStore } from '../../../../state/ui.store';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-loading-overlay',
  imports: [TranslocoPipe],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './loading-overlay.html',
  styleUrl: './loading-overlay.css',
})
export class LoadingOverlay {
  readonly uiStore = inject(UiStore);
}
