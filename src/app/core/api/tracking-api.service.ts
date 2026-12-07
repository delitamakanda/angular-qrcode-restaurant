import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, takeWhile } from 'rxjs';
import { OrderApiService } from '@app/core/api/order-api.service';
import { APP_TOKEN_CONFIG } from '@app/core/config/app.token';
import { MAX_POLL_BACKOFF_MS, POLL_INTERVAL_MS } from '@app/core/constants/timing.constants';
import { Order } from '@app/core/models/order.model';

const isTerminal = (order: Order): boolean =>
  order.status === 'completed' || order.status === 'cancelled';

@Injectable({
  providedIn: 'root',
})
export class TrackingApiService {
  private readonly orderApi = inject(OrderApiService);
  private readonly config = inject(APP_TOKEN_CONFIG);
  private readonly document = inject(DOCUMENT);

  /**
   * Streams an order until it reaches a terminal status (`completed` / `cancelled`).
   * Tries a WebSocket first (pushed by the Cloudflare `OrderRoom` Durable Object) and falls
   * back to HTTP polling when `WebSocket` is unavailable, the connection fails or closes
   * early, or a message is malformed, and polls directly when `ORDER_SOCKET_ENABLED` is `false`. Transient network errors never reach the consumer:
   * polling retries with a capped exponential backoff.
   * With `immediate: false` the first poll waits one interval (the caller already has the order).
   */
  watchOrder(orderId: string, options: { immediate?: boolean } = {}): Observable<Order> {
    const polling$ = this.poll(orderId, options.immediate ?? true);
    const source$ =
      typeof WebSocket === 'undefined' || this.config.ORDER_SOCKET_ENABLED === false
        ? polling$
        : this.socket(orderId).pipe(catchError(() => polling$));
    return source$.pipe(takeWhile((order) => !isTerminal(order), true));
  }

  private socketUrl(orderId: string): string {
    const url = new URL(
      `${this.config.BASE_API_URL}/orders/${orderId}/ws`,
      this.document.location.href,
    );
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    return url.href;
  }

  private socket(orderId: string): Observable<Order> {
    return new Observable<Order>((subscriber) => {
      let socket: WebSocket;
      try {
        socket = new WebSocket(this.socketUrl(orderId));
      } catch (error) {
        subscriber.error(error);
        return undefined;
      }
      socket.onmessage = (event: MessageEvent<string>) => {
        try {
          subscriber.next(JSON.parse(event.data) as Order);
        } catch (error) {
          subscriber.error(error);
        }
      };
      socket.onerror = () => {
        subscriber.error(new Error('Order socket unavailable'));
      };
      socket.onclose = () => {
        subscriber.error(new Error('Order socket closed'));
      };
      return () => {
        socket.close();
      };
    });
  }

  private poll(orderId: string, immediate: boolean): Observable<Order> {
    return new Observable<Order>((subscriber) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let request: { unsubscribe(): void } | undefined;
      let failures = 0;
      let paused = false;

      const schedule = (delay: number): void => {
        timer = setTimeout(tick, delay);
      };

      const tick = (): void => {
        timer = undefined;
        if (this.document.visibilityState === 'hidden') {
          paused = true;
          return;
        }
        request = this.orderApi.getOrder(orderId, { silent: true }).subscribe({
          next: (order) => {
            failures = 0;
            subscriber.next(order);
            if (!isTerminal(order)) schedule(POLL_INTERVAL_MS);
          },
          error: () => {
            failures++;
            schedule(Math.min(POLL_INTERVAL_MS * 2 ** failures, MAX_POLL_BACKOFF_MS));
          },
        });
      };

      const onVisibilityChange = (): void => {
        if (!paused || this.document.visibilityState === 'hidden') return;
        paused = false;
        tick();
      };

      this.document.addEventListener('visibilitychange', onVisibilityChange);
      if (immediate) tick();
      else schedule(POLL_INTERVAL_MS);

      return () => {
        this.document.removeEventListener('visibilitychange', onVisibilityChange);
        if (timer !== undefined) clearTimeout(timer);
        request?.unsubscribe();
      };
    });
  }
}
