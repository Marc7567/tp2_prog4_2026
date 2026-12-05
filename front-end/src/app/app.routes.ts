import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard.js';
import { authAdminGuard } from './core/guards/auth-admin.guard.js';

export const routes: Routes = [
    {
        path: '', redirectTo: '/home', pathMatch: 'full'
    },

    // Rutas de usuario autenticado (genreral)
    {
        path: 'home',
        canActivate: [authGuard],
        loadComponent: () => import('./features/home/home').then(c => c.Home)
    },
    {
        path: 'publicacion/:id',
        canActivate: [authGuard],
        loadComponent: () => import('./features/publicacion-page/publicacion-page').then(c => c.PublicacionPage)
    },
    {
        path: 'perfil',
        canActivate: [authGuard],
        loadComponent: () => import('./features/mi-perfil/perfil.js').then(c => c.Perfil)
    },
    {
        path: 'perfil-publico/:id',
        canActivate: [authGuard],
        loadComponent: () => import('./features/perfil-publico/perfil-publico.js').then(c => c.PerfilPublicoComponent)
    },
    {
        path: 'editar-perfil',
        canActivate: [authGuard],
        loadComponent: () => import('./features/editar-perfil/editar-perfil').then(c => c.EditarPerfil)
    },
    {
        path: 'guardados',
        canActivate: [authGuard],
        loadComponent: () => import('./features/publicaciones-guardadas/publicaciones-guardadas.js').then(c => c.PublicacionesGuardadas)
    },
    {
        path: 'compartidos',
        canActivate: [authGuard],
        loadComponent: () => import('./features/publicaciones-compartidas/publicaciones-compartidas').then(c => c.PublicacionesCompartidas)
    },

    // Rutas de administrador
    {
        path: 'dashboard/usuarios',
        canActivate: [authGuard, authAdminGuard],
        loadComponent: () => import('./features/dashboard/usuarios/usuarios').then(c => c.Usuarios)
    },
    {
        path: 'dashboard/estadisticas',
        canActivate: [authGuard, authAdminGuard],
        loadComponent: () => import('./features/dashboard/estadisticas/estadisticas.js').then(c => c.Estadisticas)
    },
    {
        path: 'dashboard/estadisticas-dia',
        canActivate: [authGuard, authAdminGuard],
        loadComponent: () => import('./features/dashboard/estadisticas-dia/estadisticas-dia.js').then(c => c.EstadisticasDia)
    },

    // rutas de Login y Registro
    {
        path: 'login',
        loadComponent: () => import('./features/auth/login/login').then(c => c.Login)
    },
    {
        path: 'register',
        loadComponent: () => import('./features/auth/register/register').then(c => c.Register)
    },
    {
        path: '**',
        redirectTo: '/home'
    }
];
