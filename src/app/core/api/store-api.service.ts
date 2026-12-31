import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { SKIP_ERROR_NOTIFICATION } from '@app/core/interceptors/error.interceptor';
import { Observable } from 'rxjs';
import { Store } from '@app/core/models/store.model';

@Injectable({
  providedIn: 'root',
})
export class StoreApiService {
  private readonly http = inject(HttpClient);

  getStores(): Observable<Store[]> {
    return this.http.get<Store[]>('/stores');
  }

  getStore(storeId: string): Observable<Store> {
    // An unknown store is handled silently by `storeLoadedGuard` (redirect), no error toast.
    const context = new HttpContext().set(SKIP_ERROR_NOTIFICATION, true);
    return this.http.get<Store>(`/stores/${storeId}`, { context });
  }
}
