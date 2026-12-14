import { Routes } from '@angular/router';
import { adminGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'panchang',
    pathMatch: 'full'
  },
  {
    path: 'panchang',
    data: { titleKey: 'panchang.nav.home' },
    loadComponent: () => import('./features/daily-panchang/daily-panchang.component').then(m => m.DailyPanchangComponent)
  },
  {
    path: 'rashifal',
    data: { titleKey: 'panchang.nav.rashifal' },
    loadComponent: () => import('./features/rashifal/rashifal.component').then(m => m.RashifalComponent)
  },
  {
    path: 'videos',
    data: { titleKey: 'panchang.nav.videoHub' },
    loadComponent: () => import('./features/video-hub/video-hub.component').then(m => m.VideoHubComponent)
  },
  {
    path: 'itihaas',
    data: { titleKey: 'panchang.nav.itihaas' },
    loadComponent: () => import('./features/aaj-ka-itihaas/aaj-ka-itihaas.component').then(m => m.AajKaItihaasComponent)
  },
  {
    path: 'festivals',
    data: { titleKey: 'panchang.nav.vrat' },
    loadComponent: () => import('./features/festivals/festivals.component').then(m => m.FestivalsComponent)
  },
  {
    path: 'admin',
    data: { titleKey: 'panchang.nav.admin' },
    canActivate: [adminGuard],
    loadComponent: () => import('./features/admin/panchang-admin.component').then(m => m.PanchangAdminComponent)
  },
  {
    path: 'manage',
    redirectTo: 'admin',
    pathMatch: 'full'
  },
  {
    path: '**',
    redirectTo: 'panchang'
  }
];
