import { Routes } from '@angular/router';
import { DEFAULT_STORE_ID } from '@app/core/constants/store.constants';
import { storeLoadedGuard } from '@app/core/guards/store-loaded.guard';
import { checkoutAccessGuard } from '@app/core/guards/checkout-access.guard';

const DEFAULT_WELCOME_PATH = `store/${DEFAULT_STORE_ID}/welcome`;

export const routes: Routes = [
  {
    path: '',
    redirectTo: DEFAULT_WELCOME_PATH,
    pathMatch: 'full',
  },
  {
    path: 'store/:storeId',
    canActivate: [storeLoadedGuard],
    loadComponent: () => import('./features/shop-shell/shop-shell').then((m) => m.ShopShell),
    children: [
      {
        path: 'welcome',
        loadComponent: () =>
          import('./features/welcome/pages/welcome-page/welcome-page').then((m) => m.WelcomePage),
      },
      {
        path: 'menu',
        loadComponent: () =>
          import('./features/menu/pages/menu-page/menu-page').then((m) => m.MenuPage),
      },
      {
        path: 'cart',
        loadComponent: () =>
          import('./features/cart/pages/cart-page/cart-page').then((m) => m.CartPage),
      },
      {
        path: 'checkout',
        canActivate: [checkoutAccessGuard],
        loadComponent: () =>
          import('./features/checkout/pages/checkout-page/checkout-page').then(
            (m) => m.CheckoutPage,
          ),
      },
      {
        path: 'confirmation/:orderId',
        loadComponent: () =>
          import('./features/order-confirmation/pages/order-confirmation-page/order-confirmation-page').then(
            (m) => m.OrderConfirmationPage,
          ),
      },
      {
        path: 'tracking/:orderId',
        loadComponent: () =>
          import('./features/order-tracking/pages/order-tracking-page/order-tracking-page').then(
            (m) => m.OrderTrackingPage,
          ),
      },
      {
        path: 'orders',
        loadComponent: () =>
          import('./features/order-history/pages/order-history-page/order-history-page').then(
            (m) => m.OrderHistoryPage,
          ),
      },
      {
        path: 'admin',
        loadComponent: () =>
          import('./features/admin/pages/admin-dashboard-page/admin-dashboard-page').then(
            (m) => m.AdminDashboardPage,
          ),
      },
      {
        path: 'admin/menu',
        loadComponent: () =>
          import('./features/admin/pages/admin-menu-page/admin-menu-page').then(
            (m) => m.AdminMenuPage,
          ),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/settings/pages/settings-page/settings-page').then(
            (m) => m.SettingsPage,
          ),
      },
    ],
  },
  {
    path: '**',
    redirectTo: DEFAULT_WELCOME_PATH,
  },
];
