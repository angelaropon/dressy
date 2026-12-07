import { Injectable, NgZone } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { PushNotifications } from '@capacitor/push-notifications';
import { ToastController } from '@ionic/angular/lazy';
import { firstValueFrom, timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { PermisosService } from './permisos.service';

const CLAVE_TOKEN = 'push_token';

/**
 * API DE TERCEROS: Firebase Cloud Messaging (FCM)
 * Registra el celular para recibir notificaciones push. El token se guarda en la API
 * y el servidor avisa al cliente cuando su apartado está listo para recoger.
 * Solo funciona en la app instalada (Android); en el navegador no hace nada.
 */
@Injectable({ providedIn: 'root' })
export class PushService {
  private escuchando = false;

  constructor(
    private http: HttpClient,
    private auth: AuthService,
    private router: Router,
    private toast: ToastController,
    private zone: NgZone,
    private permisos: PermisosService
  ) {}

  get disponible(): boolean {
    return Capacitor.isNativePlatform();
  }

  async iniciar() {
    if (!this.disponible) return;

    try {
      if (!this.escuchando) {
        this.escuchando = true;

        await PushNotifications.addListener('registration', async ({ value }) => {
          await Preferences.set({ key: CLAVE_TOKEN, value });
          await this.guardarEnApi(value);
        });

        await PushNotifications.addListener('registrationError', (e) => {
          console.error('FCM: error al registrar', e);
        });

        // App abierta: la notificación no aparece en la barra, así que se muestra un aviso
        await PushNotifications.addListener('pushNotificationReceived', (n) => {
          this.zone.run(async () => {
            const t = await this.toast.create({
              header: n.title,
              message: n.body,
              duration: 4000,
              position: 'top',
              color: 'dark',
              buttons: n.data?.folio ? [{ text: 'Ver', handler: () => this.abrirTicket(n.data.folio) }] : [],
            });
            await t.present();
          });
        });

        // El usuario tocó la notificación: abre el ticket
        await PushNotifications.addListener('pushNotificationActionPerformed', (a) => {
          const folio = a.notification.data?.folio;
          if (folio) this.zone.run(() => this.abrirTicket(folio));
        });
      }

      if (!(await this.permisos.asegurarNotificaciones())) return;

      await PushNotifications.register();
    } catch (e) {
      console.error('FCM: no se pudo iniciar', e);
    }
  }

  private abrirTicket(folio: string) {
    this.router.navigate(['/ticket', folio]);
  }

  private async guardarEnApi(token: string) {
    try {
      await firstValueFrom(
        this.http
          .post<any>(
            `${environment.apiUrl}/dispositivos.php`,
            { token, plataforma: Capacitor.getPlatform() },
            await this.auth.opciones()
          )
          .pipe(timeout(10000))
      );
    } catch (e) {
      console.error('FCM: no se pudo guardar el token en la API', e);
    }
  }

  /** Al cerrar sesión, el celular deja de recibir notificaciones de esa cuenta. */
  async quitar() {
    if (!this.disponible) return;
    const { value } = await Preferences.get({ key: CLAVE_TOKEN });
    if (!value) return;
    try {
      await firstValueFrom(
        this.http
          .request<any>('DELETE', `${environment.apiUrl}/dispositivos.php`, {
            body: { token: value },
            ...(await this.auth.opciones()),
          })
          .pipe(timeout(8000))
      );
    } catch {
      // si no hay conexión, el servidor lo limpiará cuando FCM marque el token como inválido
    }
  }
}
