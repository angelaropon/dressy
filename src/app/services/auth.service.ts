import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Preferences } from '@capacitor/preferences';
import { firstValueFrom, timeout } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Usuario {
  id_usuario: number;
  nombre: string;
  correo: string;
  rol: string;
  token: string;
  expira: number;
}

export interface Perfil {
  id_usuario: number;
  nombre: string;
  correo: string;
  telefono: string | null;
  rol: string;
  fecha_registro: string;
  fecha_aceptacion: string | null;
  version_aviso: string | null;
}

const DURACION_SESION_MS = 30 * 60 * 1000;
const ESPERA_MAXIMA_MS = 10000;

@Injectable({ providedIn: 'root' })
export class AuthService {
  private api = environment.apiUrl;

  constructor(private http: HttpClient) {}

  registrar(datos: {
    nombre: string;
    correo: string;
    telefono: string;
    contrasena: string;
    acepto_aviso: boolean;
  }) {
    return firstValueFrom(
      this.http.post<any>(`${this.api}/registro.php`, datos).pipe(timeout(ESPERA_MAXIMA_MS))
    );
  }

  async login(correo: string, contrasena: string) {
    const r = await firstValueFrom(
      this.http.post<any>(`${this.api}/login.php`, { correo, contrasena }).pipe(timeout(ESPERA_MAXIMA_MS))
    );
    const usuario: Usuario = {
      ...r.usuario,
      token: r.token,
      expira: Date.now() + DURACION_SESION_MS,
    };
    await Preferences.set({ key: 'usuario', value: JSON.stringify(usuario) });
    return r;
  }

  async usuarioActual(): Promise<Usuario | null> {
    const { value } = await Preferences.get({ key: 'usuario' });
    if (!value) return null;

    try {
      const u = JSON.parse(value) as Usuario;
      if (!u.token || !u.expira || Date.now() > u.expira) {
        await this.olvidarSesion();
        return null;
      }
      return u;
    } catch {
      await this.olvidarSesion();
      return null;
    }
  }

  /** Encabezado con el token de sesión; lo usan todos los servicios que llaman a la API. */
  async opciones() {
    const u = await this.usuarioActual();
    return { headers: { Authorization: `Bearer ${u?.token ?? ''}` } };
  }

  async perfil(): Promise<Perfil> {
    const r = await firstValueFrom(
      this.http.get<any>(`${this.api}/perfil.php`, await this.opciones()).pipe(timeout(ESPERA_MAXIMA_MS))
    );
    return r.perfil;
  }

  async actualizarPerfil(datos: { nombre: string; telefono: string }): Promise<Perfil> {
    const r = await firstValueFrom(
      this.http.post<any>(`${this.api}/perfil.php`, datos, await this.opciones()).pipe(timeout(ESPERA_MAXIMA_MS))
    );
    const u = await this.usuarioActual();
    if (u) {
      await Preferences.set({ key: 'usuario', value: JSON.stringify({ ...u, nombre: r.perfil.nombre }) });
    }
    return r.perfil;
  }

  async eliminarCuenta(contrasena: string) {
    await firstValueFrom(
      this.http
        .post<any>(`${this.api}/eliminar_cuenta.php`, { contrasena }, await this.opciones())
        .pipe(timeout(ESPERA_MAXIMA_MS))
    );
    await this.olvidarSesion();
  }

  async cerrarSesion() {
    try {
      const { value } = await Preferences.get({ key: 'usuario' });
      const token = value ? JSON.parse(value).token : null;
      if (token) {
        await firstValueFrom(
          this.http
            .post<any>(`${this.api}/logout.php`, {}, { headers: { Authorization: `Bearer ${token}` } })
            .pipe(timeout(ESPERA_MAXIMA_MS))
        );
      }
    } catch {
      // si el servidor no responde, la sesión se cierra igual en el celular
    }
    await this.olvidarSesion();
  }

  async olvidarSesion() {
    await Preferences.remove({ key: 'usuario' });
    await Preferences.remove({ key: 'tickets' });
  }
}