import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Clima {
  temperatura: number;
  descripcion: string;
  emoji: string;
  sugerencia: string;
  ciudad: string;
}

/**
 * API DE TERCEROS: Open-Meteo (https://open-meteo.com)
 * Clima actual en la ciudad de la tienda, sin API key.
 * Con la temperatura, DRESSY sugiere qué tipo de prenda buscar en el catálogo.
 */
@Injectable({ providedIn: 'root' })
export class ClimaService {
  constructor(private http: HttpClient) {}

  async actual(): Promise<Clima> {
    const t = environment.tienda;
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${t.latitud}&longitude=${t.longitud}` +
      `&current=temperature_2m,weather_code&timezone=auto`;

    const r = await firstValueFrom(this.http.get<any>(url).pipe(timeout(8000)));
    const temperatura = Math.round(r.current.temperature_2m);
    const { descripcion, emoji } = this.describir(r.current.weather_code);

    return { temperatura, descripcion, emoji, sugerencia: this.sugerir(temperatura, r.current.weather_code), ciudad: t.nombre };
  }

  describir(codigo: number): { descripcion: string; emoji: string } {
    if (codigo === 0) return { descripcion: 'Despejado', emoji: '☀️' };
    if (codigo <= 3) return { descripcion: 'Parcialmente nublado', emoji: '⛅' };
    if (codigo <= 48) return { descripcion: 'Neblina', emoji: '🌫️' };
    if (codigo <= 67 || (codigo >= 80 && codigo <= 82)) return { descripcion: 'Lluvia', emoji: '🌧️' };
    if (codigo <= 77 || codigo === 85 || codigo === 86) return { descripcion: 'Nieve', emoji: '❄️' };
    return { descripcion: 'Tormenta', emoji: '⛈️' };
  }

  sugerir(temp: number, codigo: number): string {
    const lluvia = (codigo >= 51 && codigo <= 67) || codigo >= 80;
    if (lluvia) return 'Hoy llueve: una chamarra es buena idea.';
    if (temp < 14) return 'Hace frío: busca chamarras y pantalones.';
    if (temp < 24) return 'Clima templado: una blusa de manga larga va perfecto.';
    return 'Hace calor: vestidos y prendas ligeras.';
  }
}
