import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { TuiIcon } from '@taiga-ui/core';
import { ORDER_STATUS_FLOW, orderStatusKey } from '@app/core/constants/order.constants';
import { I18nService } from '@app/core/i18n/i18n.service';
import { OrderStatus } from '@app/core/models/order.model';
import { TranslocoPipe } from '@jsverse/transloco';

type StepState = 'done' | 'current' | 'upcoming' | 'error';

interface TimelineStep {
  status: OrderStatus;
  label: string;
  state: StepState;
  stateLabel: string;
}

const STATE_LABEL_KEYS: Record<StepState, string> = {
  done: 'tracking.stateDone',
  current: 'tracking.stateCurrent',
  upcoming: 'tracking.stateUpcoming',
  error: 'tracking.stateError',
};

@Component({
  selector: 'app-order-status-timeline',
  imports: [TranslocoPipe, TuiIcon],
  templateUrl: './order-status-timeline.html',
  styleUrl: './order-status-timeline.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderStatusTimeline {
  private readonly i18n = inject(I18nService);
  readonly status = input<OrderStatus | undefined>();

  // Enabled once the first render is done so the initial state is shown without
  // replaying any transition; only later status changes are animated.
  protected readonly animated = signal(false);

  constructor() {
    afterNextRender(() => {
      this.animated.set(true);
    });
  }

  protected readonly steps = computed<TimelineStep[]>(() => {
    // Orders created through checkout may lack a status: treat them as pending.
    const status = this.status() ?? 'pending';
    if (status === 'cancelled') {
      return [this.step('cancelled', 'error')];
    }
    const currentIndex = ORDER_STATUS_FLOW.indexOf(status);
    return ORDER_STATUS_FLOW.map((step, index) =>
      this.step(
        step,
        index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'upcoming',
      ),
    );
  });

  private step(status: OrderStatus, state: StepState): TimelineStep {
    return {
      status,
      label: this.i18n.t(orderStatusKey(status)),
      state,
      stateLabel: this.i18n.t(STATE_LABEL_KEYS[state]),
    };
  }
}
