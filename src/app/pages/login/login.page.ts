import { ChangeDetectorRef, Component } from '@angular/core';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import { mailOutline, lockClosedOutline } from 'ionicons/icons';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  standalone: false,
})
export class LoginPage {
  correo = '';
  contrasena = '';
  error = '';
  cargando = false;

  constructor(
    private auth: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({ mailOutline, lockClosedOutline });
  }

  private mensajeError(e: any): string {
    if (e?.name === 'TimeoutError') return 'El servidor tardó demasiado en responder. Intenta de nuevo.';
    if (e?.status === 0) return 'No se pudo conectar con el servidor';
    return e?.error?.mensaje ?? 'Ocurrió un error. Intenta de nuevo.';
  }

  async iniciarSesion() {
    this.error = '';

    if (!this.correo.trim() || !this.contrasena) {
      this.error = 'Ingresa tu correo y contraseña';
      return;
    }

    this.cargando = true;
    try {
      await this.auth.login(this.correo.trim(), this.contrasena);
      this.contrasena = '';
      this.router.navigateByUrl('/home', { replaceUrl: true });
    } catch (e: any) {
      this.error = this.mensajeError(e);
    } finally {
      this.cargando = false;
      this.cdr.markForCheck();
    }
  }
}