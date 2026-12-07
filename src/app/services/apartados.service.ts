import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Preferences } from '@capacitor/preferences';
import { firstValueFrom, timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

export type EstadoApartado = 'Pendiente' | 'Listo para recoger' | 'Entregado' | 'Cancelado';

export interface Apartado {
  id_usuario?: number;
  id_apartado: number;
  folio: string;
  cantidad: number;
  precio_unitario: number;
  total: number;
  estado: EstadoApartado;
  fecha_apartado: string;
  fecha_limite: string;
  talla: string;
  color: string;
  id_producto: number;
  producto: string;
  imagen_url: string | null;
  cliente: string;
}

const ESPERA_MAXIMA_MS = 10000;
const CLAVE_TICKETS = 'tickets';

@Injectable({ providedIn: 'root' })
export class ApartadosService {
  private api = `${environment.apiUrl}/apartados.php`;

  constructor(private http: HttpClient, private auth: AuthService) {}

  async crear(id_variante: number, cantidad: number): Promise<Apartado> {
    const r = await firstValueFrom(
      this.http.post<any>(this.api, { id_variante, cantidad }, await this.auth.opciones()).pipe(timeout(ESPERA_MAXIMA_MS))
    );
    await this.guardarTicketLocal(r.apartado);
    return r.apartado;
  }

  async listar(): Promise<Apartado[]> {
    const r = await firstValueFrom(
      this.http.get<any>(this.api, await this.auth.opciones()).pipe(timeout(ESPERA_MAXIMA_MS))
    );
    return r.apartados;
  }

  /** Busca el ticket en la API; si no hay conexión, usa la copia guardada en el celular. */
  async obtener(folio: string): Promise<{ apartado: Apartado; sinConexion: boolean }> {
    try {
      const r = await firstValueFrom(
        this.http.get<any>(this.api, { ...(await this.auth.opciones()), params: { folio } }).pipe(timeout(ESPERA_MAXIMA_MS))
      );
      await this.guardarTicketLocal(r.apartado);
      return { apartado: r.apartado, sinConexion: false };
    } catch (e: any) {
      const local = (await this.ticketsLocales()).find((t) => t.folio === folio);
      if (local && (e?.status === 0 || e?.name === 'TimeoutError')) {
        return { apartado: local, sinConexion: true };
      }
      throw e;
    }
  }

  async cambiarEstado(folio: string, estado: EstadoApartado): Promise<Apartado> {
    const r = await firstValueFrom(
      this.http
        .put<any>(this.api, { estado }, { ...(await this.auth.opciones()), params: { folio } })
        .pipe(timeout(ESPERA_MAXIMA_MS))
    );
    await this.guardarTicketLocal(r.apartado);
    return r.apartado;
  }

  // ----- Almacenamiento local de tickets (Capacitor Preferences) -----
  async ticketsLocales(): Promise<Apartado[]> {
    const { value } = await Preferences.get({ key: CLAVE_TICKETS });
    try {
      return value ? (JSON.parse(value) as Apartado[]) : [];
    } catch {
      return [];
    }
  }

  private async guardarTicketLocal(a: Apartado) {
    const lista = (await this.ticketsLocales()).filter((t) => t.folio !== a.folio);
    lista.unshift(a);
    await Preferences.set({ key: CLAVE_TICKETS, value: JSON.stringify(lista.slice(0, 30)) });
  }
}
