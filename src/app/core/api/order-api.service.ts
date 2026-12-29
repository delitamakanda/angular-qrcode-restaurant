import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { SKIP_ERROR_NOTIFICATION } from '@app/core/interceptors/error.interceptor';
import { CheckoutPayload } from '@app/core/models/checkout.model';
import { Observable } from 'rxjs';
import { Order, OrderStatus } from '@app/core/models/order.model';
import { APP_TOKEN_CONFIG } from '@app/core/config/app.token';

@Injectable({
  providedIn: 'root',
})
export class OrderApiService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(APP_TOKEN_CONFIG);

  createOrder(payload: CheckoutPayload): Observable<Order> {
    // A 422 (validation errors) is shown by the checkout, not as a generic toast.
    const context = new HttpContext().set(SKIP_ERROR_NOTIFICATION, true);
    return this.http.post<Order>(`${this.config.BASE_API_URL}/orders`, payload, { context });
  }

  /** With `silent`, a failure does not raise the global error toast (the caller handles it). */
  getOrder(orderId: string, options: { silent?: boolean } = {}): Observable<Order> {
    const context = new HttpContext().set(SKIP_ERROR_NOTIFICATION, options.silent === true);
    return this.http.get<Order>(`${this.config.BASE_API_URL}/orders/${orderId}`, { context });
  }

  getOrders(storeId: string): Observable<Order[]> {
    const params = new HttpParams().set('store_id', storeId);
    return this.http.get<Order[]>(`${this.config.BASE_API_URL}/orders`, { params });
  }

  updateOrderStatus(orderId: string, status: OrderStatus): Observable<Order> {
    // 401/403/409 are explained by the dashboard, not by a generic toast.
    const context = new HttpContext().set(SKIP_ERROR_NOTIFICATION, true);
    return this.http.patch<Order>(
      `${this.config.BASE_API_URL}/orders/${orderId}`,
      { status },
      { context },
    );
  }
}
