import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';
import { authGuard } from './guards/auth-guard';
import { empleadoGuard } from './guards/empleado-guard';

const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  },
  {
    path: 'login',
    loadChildren: () => import('./pages/login/login.module').then(m => m.LoginPageModule)
  },
  {
    path: 'registro',
    loadChildren: () => import('./pages/registro/registro.module').then(m => m.RegistroPageModule)
  },
  {
    path: 'aviso',
    loadChildren: () => import('./pages/aviso/aviso.module').then(m => m.AvisoPageModule)
  },
  {
    path: 'home',
    canActivate: [authGuard],
    loadChildren: () => import('./home/home.module').then(m => m.HomePageModule)
  },
  {
    path: 'perfil',
    canActivate: [authGuard],
    loadChildren: () => import('./pages/perfil/perfil.module').then(m => m.PerfilPageModule)
  },
  // ----- Entrega 8: catálogo, apartados y tickets -----
  {
    path: 'catalogo',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/catalogo/catalogo.page').then(m => m.CatalogoPage)
  },
  {
    path: 'producto/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/producto/producto.page').then(m => m.ProductoPage)
  },
  {
    path: 'apartados',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/apartados/apartados.page').then(m => m.ApartadosPage)
  },
  {
    path: 'ticket/:folio',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/ticket/ticket.page').then(m => m.TicketPage)
  },
  {
    path: 'admin/producto/:id',
    canActivate: [empleadoGuard],
    loadComponent: () => import('./pages/producto-form/producto-form.page').then(m => m.ProductoFormPage)
  },
  { path: '**', redirectTo: 'home' },
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })
  ],
  exports: [RouterModule]
})
export class AppRoutingModule { }