import { ChangeDetectorRef, Component } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController, ToastController } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import {
  arrowBack,
  bagHandleOutline,
  callOutline,
  cameraOutline,
  chevronForward,
  folderOutline,
  imagesOutline,
  keyOutline,
  locationOutline,
  micOffOutline,
  notificationsOutline,
  peopleOutline,
  lockClosedOutline,
  mailOutline,
  personOutline,
  shieldCheckmarkOutline,
} from 'ionicons/icons';
import { PushService } from '../../services/push.service';
import { EstadoPermiso, PermisoApp, PermisosService } from '../../services/permisos.service';
import { AuthService, Perfil } from '../../services/auth.service';
import { normalizarTelefono, validarNombre, validarTelefono } from '../../utils/validaciones';

@Component({
  selector: 'app-perfil',
  templateUrl: './perfil.page.html',
  standalone: false,
})
export class PerfilPage {
  perfil: Perfil | null = null;
  vista: 'menu' | 'datos' | 'arco' | 'permisos' = 'menu';
  permisos: PermisoApp[] = [];
  editando = false;
  nombreEdit = '';
  telefonoEdit = '';
  tocadoTelefono = false;
  error = '';
  cargando = true;
  guardando = false;

  constructor(
    private auth: AuthService,
    private router: Router,
    private alertCtrl: AlertController,
    private toast: ToastController,
    private cdr: ChangeDetectorRef,
    private push: PushService,
    private permisosSrv: PermisosService
  ) {
    addIcons({
      arrowBack,
      bagHandleOutline,
      callOutline,
      cameraOutline,
      chevronForward,
      folderOutline,
      imagesOutline,
      keyOutline,
      locationOutline,
      micOffOutline,
      notificationsOutline,
      peopleOutline,
      lockClosedOutline,
      mailOutline,
      personOutline,
      shieldCheckmarkOutline,
    });
  }

  get inicial(): string {
    return (this.perfil?.nombre ?? '?').charAt(0).toUpperCase();
  }

  get errorTelefono(): string {
    return this.telefonoEdit.trim() ? validarTelefono(this.telefonoEdit) : '';
  }

  ionViewWillEnter() {
    this.editando = false;
    this.vista = 'menu';
    this.cargar();
  }

  get titulo(): string {
    return { menu: 'Mi perfil', datos: 'Mis datos', arco: 'Mis derechos', permisos: 'Permisos' }[this.vista];
  }

  get permisosNativos(): boolean {
    return this.permisosSrv.nativa;
  }

  async cargarPermisos() {
    this.permisos = await this.permisosSrv.estados();
    this.cdr.markForCheck();
  }

  async solicitarPermiso(id: string) {
    await this.permisosSrv.solicitar(id);
    await this.cargarPermisos();
  }

  textoEstado(e: EstadoPermiso): string {
    return { concedido: 'Permitido', pendiente: 'Sin pedir', denegado: 'Negado', 'no-aplica': 'No se usa', 'en-app': 'En la app' }[e];
  }

  irA(vista: 'menu' | 'datos' | 'arco' | 'permisos') {
    this.vista = vista;
    if (vista === 'permisos') this.cargarPermisos();
    this.editando = false;
    this.error = '';
  }

  async cerrarSesion() {
    await this.push.quitar();
    await this.auth.cerrarSesion();
    this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  private async sesionExpirada() {
    await this.auth.olvidarSesion();
    this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  private mensajeError(e: any): string {
    if (e?.name === 'TimeoutError') return 'El servidor tardó demasiado en responder. Intenta de nuevo.';
    if (e?.status === 0) return 'No se pudo conectar con el servidor';
    return e?.error?.mensaje ?? 'Ocurrió un error. Intenta de nuevo.';
  }

  private async avisar(mensaje: string, color: 'success' | 'danger' = 'success') {
    const t = await this.toast.create({ message: mensaje, duration: 2500, color, position: 'top' });
    await t.present();
  }

  async cargar() {
    this.cargando = true;
    this.error = '';
    try {
      this.perfil = await this.auth.perfil();
    } catch (e: any) {
      if (e?.status === 401) {
        await this.sesionExpirada();
        return;
      }
      this.error = this.mensajeError(e);
    } finally {
      this.cargando = false;
      this.cdr.markForCheck();
    }
  }

  empezarEdicion() {
    this.nombreEdit = this.perfil?.nombre ?? '';
    this.telefonoEdit = this.perfil?.telefono ?? '';
    this.tocadoTelefono = false;
    this.error = '';
    this.editando = true;
  }

  cancelarEdicion() {
    this.editando = false;
    this.error = '';
  }

  async guardar() {
    this.error = validarNombre(this.nombreEdit) || validarTelefono(this.telefonoEdit);
    if (this.error) return;

    this.guardando = true;
    try {
      this.perfil = await this.auth.actualizarPerfil({
        nombre: this.nombreEdit.trim(),
        telefono: normalizarTelefono(this.telefonoEdit),
      });
      this.editando = false;
      await this.avisar('Datos actualizados');
    } catch (e: any) {
      if (e?.status === 401) {
        await this.sesionExpirada();
        return;
      }
      this.error = this.mensajeError(e);
    } finally {
      this.guardando = false;
      this.cdr.markForCheck();
    }
  }

  async confirmarEliminacion() {
    this.error = '';
    const alerta = await this.alertCtrl.create({
      header: 'Eliminar mi cuenta',
      message: 'Se borrarán tu cuenta y tus datos de forma permanente. Escribe tu contraseña para confirmar.',
      inputs: [
        {
          name: 'contrasena',
          type: 'password',
          placeholder: 'Tu contraseña',
          attributes: { maxlength: 72 },
        },
      ],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Eliminar', role: 'confirm', cssClass: 'alert-peligro' },
      ],
    });
    await alerta.present();

    const { role, data } = await alerta.onDidDismiss();
    if (role !== 'confirm') return;

    const contrasena: string = data?.values?.contrasena ?? '';
    if (!contrasena) {
      this.error = 'Escribe tu contraseña para eliminar tu cuenta';
      this.cdr.markForCheck();
      return;
    }

    try {
      await this.auth.eliminarCuenta(contrasena);
      await this.avisar('Tu cuenta fue eliminada');
      this.router.navigateByUrl('/login', { replaceUrl: true });
    } catch (e: any) {
      if (e?.status === 401) {
        await this.sesionExpirada();
        return;
      }
      this.error = this.mensajeError(e);
      this.cdr.markForCheck();
    }
  }
}