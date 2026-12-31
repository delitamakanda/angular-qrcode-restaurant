import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { baseUrlInterceptor } from '@app/core/interceptors/base-url.interceptor';
import { APP_TOKEN_CONFIG } from '@app/core/config/app.token';
import { OrderApiService } from './order-api.service';

describe('OrderApiService.getOrders', () => {
  it('requests the orders of a store', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([baseUrlInterceptor])),
        provideHttpClientTesting(),
        { provide: APP_TOKEN_CONFIG, useValue: { BASE_API_URL: '/api' } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    let result: unknown;
    TestBed.inject(OrderApiService)
      .getOrders('demo')
      .subscribe((orders) => (result = orders));
    const req = http.expectOne('/api/orders?store_id=demo');
    expect(req.request.method).toBe('GET');
    req.flush([]);
    expect(result).toEqual([]);
    http.verify();
  });
});

describe('OrderApiService.updateOrderStatus', () => {
  it('PATCHes the status of the order', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([baseUrlInterceptor])),
        provideHttpClientTesting(),
        { provide: APP_TOKEN_CONFIG, useValue: { BASE_API_URL: '/api' } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    TestBed.inject(OrderApiService).updateOrderStatus('o1', 'accepted').subscribe();
    const req = http.expectOne('/api/orders/o1');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ status: 'accepted' });
    req.flush({});
    http.verify();
  });
});
