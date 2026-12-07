import { Component, computed, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertController, IonicModule, ToastController } from '@ionic/angular/lazy';
import { AuthService } from '../../services/auth.service';
import { Apartado, ApartadosService, EstadoApartado } from '../../services/apartados.service';
import { QrService } from '../../services/externas/qr.service';
import { mensajeError } from '../../utils/errores';
import { etiquetaEstado } from '../../utils/estados';

@Component({
  selector: 'app-ticket',
  templateUrl: './ticket.page.html',
  standalone: true,
  imports: [IonicModule, CurrencyPipe],
})
export class TicketPage {
  apartado = signal<Apartado | null>(null);
  sinConexion = signal(false);
  error = signal('');
  cargando = signal(true);
  procesando = signal(false);
  esEmpleado = signal(false);

  /** Imagen del QR generada en el celular (funciona sin internet) */
  qr = signal('');

  /** Siguiente estado que puede poner el empleado */
  siguiente = computed<EstadoApartado | null>(() => {
    const e = this.apartado()?.estado;
    if (e === 'Pendiente') return 'Listo para recoger';
    if (e === 'Listo para recoger') return 'Entregado';
    return null;
  });

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private servicio: ApartadosService,
    private auth: AuthService,
    private qrSrv: QrService,
    private alertCtrl: AlertController,
    private toast: ToastController
  ) {}

  async ionViewWillEnter() {
    this.esEmpleado.set((await this.auth.usuarioActual())?.rol === 'empleado');
    await this.cargar();
  }

  async cargar() {
    const folio = this.route.snapshot.paramMap.get('folio') ?? '';
    this.cargando.set(true);
    this.error.set('');
    try {
      const r = await this.servicio.obtener(folio);
      this.apartado.set(r.apartado);
      this.qr.set(await this.qrSrv.imagen(r.apartado.folio));
      this.sinConexion.set(r.sinConexion);
    } catch (e: any) {
      if (e?.status === 401) {
        await this.auth.olvidarSesion();
        this.router.navigateByUrl('/login', { replaceUrl: true });
        return;
      }
      this.error.set(mensajeError(e));
    } finally {
      this.cargando.set(false);
    }
  }

  async cambiar(estado: EstadoApartado) {
    const a = this.apartado();
    if (!a) return;

    const alerta = await this.alertCtrl.create({
      header: estado === 'Cancelado' ? 'Cancelar apartado' : 'Cambiar estado',
      message:
        estado === 'Cancelado'
          ? 'Las piezas regresarán al inventario. ¿Continuar?'
          : `¿Marcar el apartado ${a.folio} como "${estado}"?`,
      buttons: [
        { text: 'No', role: 'cancel' },
        { text: 'Sí', role: 'confirm' },
      ],
    });
    await alerta.present();
    if ((await alerta.onDidDismiss()).role !== 'confirm') return;

    this.procesando.set(true);
    try {
      this.apartado.set(await this.servicio.cambiarEstado(a.folio, estado));
      const t = await this.toast.create({ message: `Estado: ${estado}`, duration: 2000, color: 'success', position: 'top' });
      await t.present();
    } catch (e: any) {
      this.error.set(mensajeError(e));
    } finally {
      this.procesando.set(false);
    }
  }

  etiqueta(estado: string): string {
    return etiquetaEstado(estado, this.esEmpleado());
  }

  claseEstado(estado: string): string {
    return 'estado estado-' + estado.toLowerCase().replace(/\s+/g, '-');
  }
}
