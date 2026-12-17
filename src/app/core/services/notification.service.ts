import { Injectable, inject } from '@angular/core';
import {
  DEFAULT_NOTIFICATION_DURATION_MS,
  ERROR_NOTIFICATION_DURATION_MS,
} from '@app/core/constants/timing.constants';
import { TuiNotificationService } from '@taiga-ui/core';

@Injectable({
  providedIn: 'root',
})
export class NotificationService {
  private readonly notifications = inject(TuiNotificationService);

  success(message: string): void {
    this.show(message, 'positive', DEFAULT_NOTIFICATION_DURATION_MS);
  }

  error(message: string): void {
    this.show(message, 'negative', ERROR_NOTIFICATION_DURATION_MS);
  }

  info(message: string): void {
    this.show(message, 'info', DEFAULT_NOTIFICATION_DURATION_MS);
  }

  warning(message: string): void {
    this.show(message, 'warning', DEFAULT_NOTIFICATION_DURATION_MS);
  }

  private show(
    message: string,
    appearance: 'positive' | 'negative' | 'info' | 'warning',
    autoClose: number,
  ): void {
    this.notifications.open(message, { appearance, autoClose, closable: true }).subscribe();
  }
}
