import { Routes } from '@angular/router'
import { TabsPage } from './tabs.page'

export const routes: Routes = [
    {
        path: 'tabs',
        component: TabsPage,
        children: [
            {
                path: 'tracking',
                loadComponent: () => import('../pages/tracking/tracking.page').then((m) => m.TrackingPage),
            },
            {
                path: 'events',
                loadComponent: () => import('../pages/events/events.page').then((m) => m.EventsPage),
            },
            {
                path: 'settings',
                loadComponent: () => import('../pages/settings/settings.page').then((m) => m.SettingsPage),
            },
            {
                path: '',
                redirectTo: '/tabs/settings',
                pathMatch: 'full',
            },
        ],
    },
    {
        path: '',
        redirectTo: '/tabs/settings',
        pathMatch: 'full',
    },
]
