import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Camera } from '@capacitor/camera';
import { PushNotifications } from '@capacitor/push-notifications';
import { AlertController } from '@ionic/angular/lazy';

export type EstadoPermiso = 'concedido' | 'pendiente' | 'denegado' | 'no-aplica' | 'en-app';

export interface PermisoApp {
  id: string;
  nombre: string;
  icono: string;
  uso: string;
  estado: EstadoPermiso;
  solicitable: boolean;
}

/**
 * Política de permisos de DRESSY (principio de mínimo privilegio):
 * - Solo se piden los permisos que una función necesita, y en el momento en que se usa.
 * - Antes de la ventana del sistema se explica para qué se usa el permiso.
 * - Si la persona lo niega, la app sigue funcionando y explica cómo activarlo en Ajustes.
 * - Micrófono, ubicación (GPS), contactos, SMS y llamadas NO se solicitan porque la app no los usa.
 */
@Injectable({ providedIn: 'root' })
export class PermisosService {
  constructor(private alertCtrl: AlertController) {}

  get nativa(): boolean {
    return Capacitor.isNativePlatform();
  }

  /** Cámara: fotos de productos y escaneo de tickets QR. */
  async asegurarCamara(motivo: string): Promise<boolean> {
    if (!this.nativa) return true; // en el navegador lo pide el propio navegador
    let p = await Camera.checkPermissions();
    if (p.camera === 'granted') return true;
    if (p.camera === 'denied') {
      await this.avisarDenegado('Cámara', 'cámara');
      return false;
    }
    if (!(await this.explicar('Usar la cámara', motivo))) return false;
    p = await Camera.requestPermissions({ permissions: ['camera'] });
    if (p.camera !== 'granted') {
      await this.avisarDenegado('Cámara', 'cámara');
      return false;
    }
    return true;
  }

  /** Notificaciones: avisos de cambio de estado del apartado. */
  async asegurarNotificaciones(): Promise<boolean> {
    if (!this.nativa) return false;
    let p = await PushNotifications.checkPermissions();
    if (p.receive === 'granted') return true;
    if (p.receive === 'denied') return false; // no se insiste: es opcional
    const ok = await this.explicar(
      'Recibir avisos',
      'DRESSY te avisará cuando tu apartado esté listo para recoger o cambie de estado. Puedes desactivarlo cuando quieras.'
    );
    if (!ok) return false;
    p = await PushNotifications.requestPermissions();
    return p.receive === 'granted';
  }

  /** Estado actual de cada permiso, para la pantalla "Permisos de la app". */
  async estados(): Promise<PermisoApp[]> {
    // En el navegador no hay permisos nativos: se indica que se administran en la app instalada
    let camara: EstadoPermiso = 'en-app';
    let galeria: EstadoPermiso = 'en-app';
    let notificaciones: EstadoPermiso = 'en-app';
    if (this.nativa) {
      try {
        const c = await Camera.checkPermissions();
        camara = this.traducir(c.camera);
        galeria = this.traducir(c.photos);
      } catch {
        camara = 'pendiente';
      }
      try {
        notificaciones = this.traducir((await PushNotifications.checkPermissions()).receive);
      } catch {
        notificaciones = 'pendiente';
      }
    }
    return [
      { id: 'camara', nombre: 'Cámara', icono: 'camera-outline', uso: 'Tomar fotos de prendas y escanear tickets QR (personal de tienda).', estado: camara, solicitable: true },
      { id: 'notificaciones', nombre: 'Notificaciones', icono: 'notifications-outline', uso: 'Avisarte cuando tu apartado cambie de estado.', estado: notificaciones, solicitable: true },
      { id: 'galeria', nombre: 'Fotos y almacenamiento', icono: 'images-outline', uso: 'Elegir una foto con el selector de Android. Solo se lee la foto que eliges.', estado: galeria, solicitable: false },
      { id: 'local', nombre: 'Almacenamiento interno de la app', icono: 'folder-outline', uso: 'Guardar tu sesión, tickets y favoritos para verlos sin internet. No requiere permiso.', estado: 'concedido', solicitable: false },
      { id: 'microfono', nombre: 'Micrófono', icono: 'mic-off-outline', uso: 'No se usa.', estado: 'no-aplica', solicitable: false },
      { id: 'ubicacion', nombre: 'Ubicación (GPS)', icono: 'location-outline', uso: 'No se usa. El clima es de la ubicación fija de la tienda.', estado: 'no-aplica', solicitable: false },
      { id: 'contactos', nombre: 'Contactos', icono: 'people-outline', uso: 'No se usa.', estado: 'no-aplica', solicitable: false },
      { id: 'sms', nombre: 'SMS y llamadas', icono: 'call-outline', uso: 'No se usa.', estado: 'no-aplica', solicitable: false },
    ];
  }

  async solicitar(id: string): Promise<void> {
    if (id === 'camara') await this.asegurarCamara('Se usa para tomar fotos de prendas y escanear tickets.');
    if (id === 'notificaciones') await this.asegurarNotificaciones();
  }

  private traducir(e: string | undefined): EstadoPermiso {
    if (e === 'granted' || e === 'limited') return 'concedido';
    if (e === 'denied') return 'denegado';
    return 'pendiente';
  }

  private async explicar(titulo: string, mensaje: string): Promise<boolean> {
    const a = await this.alertCtrl.create({
      header: titulo,
      message: mensaje,
      buttons: [
        { text: 'Ahora no', role: 'cancel' },
        { text: 'Continuar', role: 'confirm' },
      ],
    });
    await a.present();
    return (await a.onDidDismiss()).role === 'confirm';
  }

  private async avisarDenegado(nombre: string, permiso: string) {
    const a = await this.alertCtrl.create({
      header: `${nombre} desactivada`,
      message: `Para usar esta función activa el permiso de ${permiso} en Ajustes > Apps > DRESSY > Permisos.`,
      buttons: ['Entendido'],
    });
    await a.present();
    await a.onDidDismiss();
  }
}
