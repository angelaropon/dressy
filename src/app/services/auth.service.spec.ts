import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { CatalogoService } from './catalogo.service';
import { environment } from '../../environments/environment';

describe('Integración AuthService + CatalogoService con la API', () => {
  let auth: AuthService;
  let catalogo: CatalogoService;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(AuthService);
    catalogo = TestBed.inject(CatalogoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function iniciarSesion() {
    const p = auth.login('ana@dressy.com', 'Vxr!93Kq#');
    const req = http.expectOne(`${environment.apiUrl}/login.php`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ correo: 'ana@dressy.com', contrasena: 'Vxr!93Kq#' });
    req.flush({ ok: true, token: 'a'.repeat(64), usuario: { id_usuario: 1, nombre: 'Ana', correo: 'ana@dressy.com', rol: 'cliente' } });
    await p;
  }

  it('el login guarda la sesión en el almacenamiento local con caducidad', async () => {
    await iniciarSesion();
    const u = await auth.usuarioActual();
    expect(u?.nombre).toBe('Ana');
    expect(u!.expira).toBeGreaterThan(Date.now());
  });

  it('una sesión caducada se elimina sola', async () => {
    await iniciarSesion();
    const guardado = JSON.parse(localStorage.getItem('CapacitorStorage.usuario')!);
    guardado.expira = Date.now() - 1000;
    localStorage.setItem('CapacitorStorage.usuario', JSON.stringify(guardado));
    expect(await auth.usuarioActual()).toBeNull();
  });

  it('el catálogo envía el token Bearer y los filtros a la API', async () => {
    await iniciarSesion();
    const p = catalogo.productos({ categoria: 3, q: 'jeans' });
    await new Promise((r) => setTimeout(r));
    const req = http.expectOne((r) => r.url === `${environment.apiUrl}/productos.php`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer ' + 'a'.repeat(64));
    expect(req.request.params.get('categoria')).toBe('3');
    expect(req.request.params.get('q')).toBe('jeans');
    req.flush({ ok: true, productos: [{ id_producto: 7, nombre: 'Jeans', precio: 599 }] });
    expect((await p)[0].nombre).toBe('Jeans');
  });

  it('cerrar sesión borra la sesión y los tickets guardados', async () => {
    await iniciarSesion();
    localStorage.setItem('CapacitorStorage.tickets', '[]');
    await auth.olvidarSesion();
    expect(await auth.usuarioActual()).toBeNull();
    expect(localStorage.getItem('CapacitorStorage.tickets')).toBeNull();
  });
});
