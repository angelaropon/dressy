import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Camera, MediaTypeSelection } from '@capacitor/camera';
import { PermisosService } from './permisos.service';

/**
 * Cámara y galería del celular (plugin nativo @capacitor/camera).
 * Antes de abrir la cámara se pide el permiso a la persona.
 * Regresa la foto como File para subirla a Cloudinary.
 */
@Injectable({ providedIn: 'root' })
export class CamaraService {
  constructor(private permisos: PermisosService) {}

  get nativa(): boolean {
    return Capacitor.isNativePlatform();
  }

  /** Abre la cámara. Regresa null si la persona cancela. */
  async tomarFoto(): Promise<File | null> {
    const ok = await this.permisos.asegurarCamara('La cámara se usa para tomar la foto de la prenda que se subirá al catálogo.');
    if (!ok) return null;
    try {
      const r = await Camera.takePhoto({ quality: 80, targetWidth: 1200, targetHeight: 1200, correctOrientation: true });
      return await this.aArchivo(r.webPath, 'foto');
    } catch (e) {
      if (this.esCancelacion(e)) return null;
      throw new Error('No se pudo usar la cámara. Intenta de nuevo.');
    }
  }

  /** Abre la galería (selector de fotos de Android). Regresa null si la persona cancela. */
  async elegirDeGaleria(): Promise<File | null> {
    try {
      const { results } = await Camera.chooseFromGallery({
        mediaType: MediaTypeSelection.Photo,
        allowMultipleSelection: false,
        quality: 80,
        targetWidth: 1200,
        targetHeight: 1200,
      });
      return results[0] ? await this.aArchivo(results[0].webPath, 'galeria') : null;
    } catch (e) {
      if (this.esCancelacion(e)) return null;
      throw new Error('No se pudo abrir la galería. Intenta de nuevo.');
    }
  }

  private async aArchivo(webPath: string | undefined, nombre: string): Promise<File> {
    if (!webPath) throw new Error('No se recibió la foto');
    const blob = await (await fetch(webPath)).blob();
    const tipo = blob.type || 'image/jpeg';
    return new File([blob], `${nombre}-${Date.now()}.${tipo.includes('png') ? 'png' : 'jpg'}`, { type: tipo });
  }

  private esCancelacion(e: any): boolean {
    const texto = `${e?.message ?? ''} ${e?.code ?? ''}`.toLowerCase();
    // El plugin responde "cancelled" o "no picture taken" cuando la persona cierra la cámara o la galería
    return ['cancel', 'no picture', 'not taken', 'no image', 'no media'].some((t) => texto.includes(t));
  }
}
