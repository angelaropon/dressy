/** Convierte cualquier error de red o de la API en un mensaje entendible para el usuario. */
export function mensajeError(e: any): string {
  if (e?.name === 'TimeoutError') return 'El servidor tardó demasiado en responder. Intenta de nuevo.';
  if (e?.status === 0) return 'No se pudo conectar con el servidor';
  return e?.error?.mensaje ?? e?.message ?? 'Ocurrió un error. Intenta de nuevo.';
}
