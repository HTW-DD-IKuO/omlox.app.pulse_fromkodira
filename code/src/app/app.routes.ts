import { Routes } from '@angular/router'

export const routes: Routes = [
    {
        path: '',
        loadChildren: () => import('./tabs/tabs.routes').then((m) => m.routes),
    },
    {
        path: 'subscriptions',
        loadComponent: () =>
            import('./pages/manage-subscriptions/manage-subscriptions.page').then(
                (m) => m.ManageSubscriptionsPage,
            ),
    },
    {
        path: 'event-detail',
        loadComponent: () => import('./pages/event-detail/event-detail.page').then((m) => m.EventDetailPage),
    },
    {
        path: 'about',
        loadComponent: () => import('./pages/about/about.page').then((m) => m.AboutPage),
    },
]
