import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { authGuard } from './auth-guard';
import { empleadoGuard } from './empleado-guard';

describe('Guards de rutas', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideRouter([])] });
  });

  const correr = (g: any) => TestBed.runInInjectionContext(() => g({} as any, {} as any));

  function sesion(rol: string) {
    localStorage.setItem('CapacitorStorage.usuario', JSON.stringify({ id_usuario: 1, nombre: 'A', correo: 'a@a.com', rol, token: 'a'.repeat(64), expira: Date.now() + 60000 }));
  }

  it('sin sesión manda al login', async () => {
    const r = await correr(authGuard);
    expect(r instanceof UrlTree ? TestBed.inject(Router).serializeUrl(r) : r).toBe('/login');
  });

  it('con sesión deja pasar', async () => {
    sesion('cliente');
    expect(await correr(authGuard)).toBe(true);
  });

  it('un cliente no puede entrar a la administración del catálogo', async () => {
    sesion('cliente');
    const r = await correr(empleadoGuard);
    expect(TestBed.inject(Router).serializeUrl(r as UrlTree)).toBe('/home');
  });

  it('un empleado sí puede entrar', async () => {
    sesion('empleado');
    expect(await correr(empleadoGuard)).toBe(true);
  });
});
