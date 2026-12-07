export function validarNombre(nombre: string): string {
  const n = nombre.trim();
  if (n.length < 2 || n.length > 100) return 'El nombre debe tener entre 2 y 100 caracteres';
  if (!/^[\p{L}\p{M}\s'.-]+$/u.test(n)) {
    return 'El nombre solo puede contener letras, espacios, punto, apóstrofo y guion';
  }
  return '';
}

export function validarCorreo(correo: string): string {
  const c = correo.trim();
  const formato = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
  if (c.length > 150 || !formato.test(c)) {
    return 'El correo no es válido (ejemplo: nombre@correo.com)';
  }
  return '';
}

export function normalizarTelefono(telefono: string): string {
  return telefono.replace(/[\s\-().]/g, '');
}

export function validarTelefono(telefono: string): string {
  return /^\d{10}$/.test(normalizarTelefono(telefono)) ? '' : 'El teléfono debe tener 10 dígitos';
}