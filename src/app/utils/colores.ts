const COLORES: Record<string, string> = {
  rosa: '#d6517a', rojo: '#c62828', vino: '#7b1d3a', guinda: '#7b1d3a', coral: '#f27b6b',
  naranja: '#ef8a2e', amarillo: '#f2c94c', mostaza: '#d4a017', verde: '#4c9a6a', olivo: '#7a7f3c',
  menta: '#a8dcc3', azul: '#2f5f9e', marino: '#1f2f55', celeste: '#8ec5ea', turquesa: '#2cb5b0',
  morado: '#7e57c2', lila: '#c3a6e0', negro: '#1d1d1d', blanco: '#ffffff', gris: '#9e9e9e',
  beige: '#f1e3cf', natural: '#efe2c8', crema: '#f6ead7', cafe: '#7a4e2d', café: '#7a4e2d',
  camel: '#c19a6b', dorado: '#d4af37', plateado: '#c0c0c0', mezclilla: '#4a6d96',
};

/** Convierte el nombre de un color ("Rosa", "Azul marino") en un tono para la muestra circular. */
export function colorHex(nombre: string): string {
  const n = nombre.trim().toLowerCase();
  if (COLORES[n]) return COLORES[n];
  const palabra = n.split(/\s+/).find((p) => COLORES[p]);
  return palabra ? COLORES[palabra] : '#d9d2cc';
}
