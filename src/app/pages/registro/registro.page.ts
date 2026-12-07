import { ChangeDetectorRef, Component } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import {
  personOutline,
  mailOutline,
  callOutline,
  lockClosedOutline,
  shieldCheckmarkOutline,
  checkmarkCircle,
  ellipseOutline,
} from 'ionicons/icons';
import { AuthService } from '../../services/auth.service';
import { ConsentimientoService } from '../../services/consentimiento.service';
import { evaluarRequisitos, validarPassword, Requisito } from '../../utils/password';
import {
  normalizarTelefono,
  validarCorreo,
  validarNombre,
  validarTelefono,
} from '../../utils/validaciones';

@Component({
  selector: 'app-registro',
  templateUrl: './registro.page.html',
  standalone: false,
})
export class RegistroPage {
  nombre = '';
  correo = '';
  telefono = '';
  contrasena = '';
  confirmar = '';
  acepto = false;
  error = '';
  cargando = false;
  tocadoCorreo = false;
  tocadoTelefono = false;

  constructor(
    private auth: AuthService,
    private router: Router,
    private toast: ToastController,
    private consentimiento: ConsentimientoService,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({
      personOutline,
      mailOutline,
      callOutline,
      lockClosedOutline,
      shieldCheckmarkOutline,
      checkmarkCircle,
      ellipseOutline,
    });
  }

  ionViewWillEnter() {
    const respuesta = this.consentimiento.respuesta;
    if (respuesta === null) return;

    this.acepto = respuesta;
    this.error = respuesta ? '' : 'Para crear tu cuenta necesitas aceptar el aviso de privacidad';
    this.consentimiento.respuesta = null;
    this.cdr.markForCheck();
  }

  get errorCorreo(): string {
    return this.correo.trim() ? validarCorreo(this.correo) : '';
  }

  get errorTelefono(): string {
    return this.telefono.trim() ? validarTelefono(this.telefono) : '';
  }

  get reqs(): Requisito[] {
    return evaluarRequisitos(this.contrasena, this.nombre, this.correo);
  }

  get fuerza(): number {
    if (!this.contrasena) return 0;
    const reqs = this.reqs;
    const cumplidos = reqs.filter(r => r.ok).length;
    if (cumplidos === reqs.length) return 4;
    if (cumplidos >= reqs.length - 2) return 3;
    if (cumplidos >= reqs.length - 4) return 2;
    return 1;
  }

  get fuerzaTexto(): string {
    return ['', 'Débil', 'Regular', 'Buena', 'Fuerte'][this.fuerza];
  }

  private validar(): string {
    if (
      !this.nombre.trim() ||
      !this.correo.trim() ||
      !this.telefono.trim() ||
      !this.contrasena ||
      !this.confirmar
    ) {
      return 'Completa todos los campos';
    }

    const errorDatos =
      validarNombre(this.nombre) || validarCorreo(this.correo) || validarTelefono(this.telefono);
    if (errorDatos) return errorDatos;

    const errorPass = validarPassword(this.contrasena, this.nombre.trim(), this.correo.trim());
    if (errorPass) return errorPass;

    if (this.contrasena !== this.confirmar) return 'Las contraseñas no coinciden';
    if (!this.acepto) return 'Debes aceptar el aviso de privacidad para registrarte';
    return '';
  }

  private mensajeError(e: any): string {
    if (e?.name === 'TimeoutError') return 'El servidor tardó demasiado en responder. Intenta de nuevo.';
    if (e?.status === 0) return 'No se pudo conectar con el servidor';
    return e?.error?.mensaje ?? 'Ocurrió un error. Intenta de nuevo.';
  }

  async registrarse() {
    this.error = this.validar();
    if (this.error) return;

    this.cargando = true;
    try {
      await this.auth.registrar({
        nombre: this.nombre.trim(),
        correo: this.correo.trim(),
        telefono: normalizarTelefono(this.telefono),
        contrasena: this.contrasena,
        acepto_aviso: this.acepto,
      });

      const t = await this.toast.create({
        message: 'Registro exitoso. Ya puedes iniciar sesión.',
        duration: 2500,
        color: 'success',
        position: 'top',
      });
      await t.present();
      this.router.navigateByUrl('/login', { replaceUrl: true });
    } catch (e: any) {
      this.error = this.mensajeError(e);
    } finally {
      this.cargando = false;
      this.cdr.markForCheck();
    }
  }
}