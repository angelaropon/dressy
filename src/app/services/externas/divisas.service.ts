import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Preferences } from '@capacitor/preferences';
import { firstValueFrom, timeout } from 'rxjs';

const CLAVE = 'tipo_cambio_usd';
const VIGENCIA_MS = 12 * 60 * 60 * 1000;

/**
 * API DE TERCEROS: ExchangeRate-API (https://www.exchangerate-api.com)
 * Tipo de cambio MXN -> USD sin API key, para mostrar el precio aproximado en dólares.
 * El resultado se guarda 12 horas en el celular para no repetir la consulta.
 */
@Injectable({ providedIn: 'root' })
export class DivisasService {
  constructor(private http: HttpClient) {}

  async tasaUsd(): Promise<number> {
    const { value } = await Preferences.get({ key: CLAVE });
    if (value) {
      try {
        const g = JSON.parse(value);
        if (Date.now() - g.guardado < VIGENCIA_MS && g.tasa > 0) return g.tasa;
      } catch {
        // si la copia local está dañada, se consulta de nuevo
      }
    }

    const r = await firstValueFrom(this.http.get<any>('https://open.er-api.com/v6/latest/MXN').pipe(timeout(8000)));
    const tasa = r?.rates?.USD;
    if (r?.result !== 'success' || typeof tasa !== 'number') {
      throw new Error('No se pudo obtener el tipo de cambio');
    }
    await Preferences.set({ key: CLAVE, value: JSON.stringify({ tasa, guardado: Date.now() }) });
    return tasa;
  }
}
