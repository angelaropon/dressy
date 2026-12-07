/**
 * Nombre del estado según quién lo ve.
 * En la base de datos se guarda "Entregado"; el cliente lo ve como "Recogido".
 */
export function etiquetaEstado(estado: string, esEmpleado: boolean): string {
  if (!esEmpleado && estado === 'Entregado') return 'Recogido';
  return estado;
}
