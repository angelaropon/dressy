import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/** Solo deja pasar al personal de tienda (rol "empleado"). */
export const empleadoGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const usuario = await auth.usuarioActual();
  if (!usuario) return router.createUrlTree(['/login']);
  return usuario.rol === 'empleado' ? true : router.createUrlTree(['/home']);
};
