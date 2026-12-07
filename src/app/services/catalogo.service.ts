import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

export interface Categoria {
  id_categoria: number;
  nombre: string;
}

export interface Variante {
  id_variante?: number;
  talla: string;
  color: string;
  stock: number;
}

export interface Producto {
  id_producto: number;
  id_categoria: number;
  categoria: string;
  nombre: string;
  descripcion?: string;
  precio: number;
  imagen_url: string | null;
  stock_total?: number;
  variantes?: Variante[];
}

export interface ProductoForm {
  nombre: string;
  descripcion: string;
  precio: number;
  id_categoria: number;
  imagen_url: string;
  variantes: Variante[];
}

const ESPERA_MAXIMA_MS = 10000;

/** Patrón Repository: único punto de acceso a los datos del catálogo en la API REST. */
@Injectable({ providedIn: 'root' })
export class CatalogoService {
  private api = `${environment.apiUrl}`;

  constructor(private http: HttpClient, private auth: AuthService) {}

  async categorias(): Promise<Categoria[]> {
    const r = await firstValueFrom(
      this.http.get<any>(`${this.api}/categorias.php`, await this.auth.opciones()).pipe(timeout(ESPERA_MAXIMA_MS))
    );
    return r.categorias;
  }

  async productos(filtros: { categoria?: number; q?: string } = {}): Promise<Producto[]> {
    let params = new HttpParams();
    if (filtros.categoria) params = params.set('categoria', filtros.categoria);
    if (filtros.q?.trim()) params = params.set('q', filtros.q.trim());

    const r = await firstValueFrom(
      this.http
        .get<any>(`${this.api}/productos.php`, { ...(await this.auth.opciones()), params })
        .pipe(timeout(ESPERA_MAXIMA_MS))
    );
    return r.productos;
  }

  async producto(id: number): Promise<Producto> {
    const r = await firstValueFrom(
      this.http
        .get<any>(`${this.api}/productos.php`, { ...(await this.auth.opciones()), params: { id } })
        .pipe(timeout(ESPERA_MAXIMA_MS))
    );
    return r.producto;
  }

  async crear(datos: ProductoForm) {
    return firstValueFrom(
      this.http.post<any>(`${this.api}/productos.php`, datos, await this.auth.opciones()).pipe(timeout(ESPERA_MAXIMA_MS))
    );
  }

  async actualizar(id: number, datos: ProductoForm) {
    return firstValueFrom(
      this.http
        .put<any>(`${this.api}/productos.php`, datos, { ...(await this.auth.opciones()), params: { id } })
        .pipe(timeout(ESPERA_MAXIMA_MS))
    );
  }

  async eliminar(id: number) {
    return firstValueFrom(
      this.http
        .delete<any>(`${this.api}/productos.php`, { ...(await this.auth.opciones()), params: { id } })
        .pipe(timeout(ESPERA_MAXIMA_MS))
    );
  }
}
