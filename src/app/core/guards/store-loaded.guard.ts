import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { DEFAULT_STORE_ID } from '@app/core/constants/store.constants';
import { ShopStore } from '@app/state/shop.store';

export const storeLoadedGuard: CanActivateFn = async (route) => {
  const shopStore = inject(ShopStore);
  const router = inject(Router);
  const storeId = route.paramMap.get('storeId');

  if (!storeId) {
    return false;
  }
  if (shopStore.store()?.id !== storeId) {
    try {
      await shopStore.loadStore(storeId);
    } catch (error) {
      // Unknown store: fall back to the default one, unless it is the one failing.
      if (storeId === DEFAULT_STORE_ID) {
        throw error;
      }
      return router.parseUrl(`/store/${DEFAULT_STORE_ID}/welcome`);
    }
  }
  return true;
};
