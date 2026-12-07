import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

const MAX_BYTES = 8 * 1024 * 1024;

/**
 * SERVICIO EN LA NUBE 1: Cloudinary
 * Guarda las fotos de las prendas en la nube y las entrega optimizadas por su CDN.
 * La app sube la foto directo a Cloudinary con un "upload preset" sin firma
 * y guarda en MySQL solo la URL https que regresa Cloudinary.
 */
@Injectable({ providedIn: 'root' })
export class CloudinaryService {
  private cfg = environment.cloudinary;

  get configurado(): boolean {
    return !!this.cfg.cloudName && !this.cfg.cloudName.startsWith('TU_') && !this.cfg.uploadPreset.startsWith('TU_');
  }

  async subirImagen(archivo: File): Promise<string> {
    if (!this.configurado) {
      throw new Error('Cloudinary no está configurado. Revisa environment.ts');
    }
    if (!archivo.type.startsWith('image/')) {
      throw new Error('El archivo debe ser una imagen');
    }
    if (archivo.size > MAX_BYTES) {
      throw new Error('La imagen no puede pesar más de 8 MB');
    }

    const datos = new FormData();
    datos.append('file', archivo);
    datos.append('upload_preset', this.cfg.uploadPreset);
    datos.append('folder', 'dressy/productos');

    const r = await fetch(`https://api.cloudinary.com/v1_1/${this.cfg.cloudName}/image/upload`, {
      method: 'POST',
      body: datos,
    });
    const json = await r.json();
    if (!r.ok || !json.secure_url) {
      throw new Error(json?.error?.message ?? 'No se pudo subir la imagen a Cloudinary');
    }
    return json.secure_url as string;
  }

  /**
   * Pide a la CDN de Cloudinary una versión ligera de la foto (ancho fijo, formato y calidad automáticos).
   * Las imágenes que no son de Cloudinary se regresan igual.
   */
  optimizar(url: string | null | undefined, ancho = 500): string {
    if (!url) return 'assets/sin-foto.svg';
    if (!url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url;
    return url.replace('/upload/', `/upload/w_${ancho},c_fill,f_auto,q_auto/`);
  }
}
