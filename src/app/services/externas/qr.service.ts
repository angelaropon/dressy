import { Injectable } from '@angular/core';
import QRCode from 'qrcode';

/**
 * Generación LOCAL del código QR del ticket (librería qrcode).
 * Se crea dentro del celular, sin internet, para que el ticket guardado
 * se pueda mostrar en tienda aunque no haya conexión.
 * Contenido: "DRESSY:<folio>" (el escáner del empleado solo acepta ese formato).
 */
@Injectable({ providedIn: 'root' })
export class QrService {
  private cache = new Map<string, string>();

  contenido(folio: string): string {
    return `DRESSY:${folio}`;
  }

  async imagen(folio: string, tamano = 260): Promise<string> {
    const clave = `${folio}|${tamano}`;
    const guardada = this.cache.get(clave);
    if (guardada) return guardada;
    const url = await QRCode.toDataURL(this.contenido(folio), {
      width: tamano,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#1f1b1a', light: '#ffffff' },
    });
    this.cache.set(clave, url);
    return url;
  }
}
