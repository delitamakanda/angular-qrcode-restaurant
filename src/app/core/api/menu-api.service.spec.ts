import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MenuApiService } from './menu-api.service';

describe('MenuApiService.setItemSoldOut', () => {
  it('PATCHes is_sold_out on the menu item', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    let result: unknown;
    TestBed.inject(MenuApiService)
      .setItemSoldOut('item-1', true)
      .subscribe((item) => (result = item));
    const req = http.expectOne('/menus/item-1');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ is_sold_out: true });
    req.flush({ id: 'item-1', is_sold_out: true });
    expect(result).toEqual({ id: 'item-1', is_sold_out: true });
    http.verify();
  });
});
