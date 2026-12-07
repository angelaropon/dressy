import { etiquetaEstado } from './estados';
import { colorHex } from './colores';
import { mensajeError } from './errores';

describe('Utilidades de presentación', () => {
  it('el cliente ve "Recogido" y el empleado "Entregado"', () => {
    expect(etiquetaEstado('Entregado', false)).toBe('Recogido');
    expect(etiquetaEstado('Entregado', true)).toBe('Entregado');
    expect(etiquetaEstado('Pendiente', false)).toBe('Pendiente');
  });

  it('convierte nombres de color a muestras', () => {
    expect(colorHex('Rosa')).toBe('#d6517a');
    expect(colorHex('Azul claro')).toBe('#2f5f9e');
    expect(colorHex('Color inventado')).toBe('#d9d2cc');
  });

  it('traduce errores técnicos a mensajes claros', () => {
    expect(mensajeError({ status: 0 })).toBe('No se pudo conectar con el servidor');
    expect(mensajeError({ name: 'TimeoutError' })).toContain('tardó demasiado');
    expect(mensajeError({ error: { mensaje: 'Solo quedan 2 piezas' } })).toBe('Solo quedan 2 piezas');
  });
});
