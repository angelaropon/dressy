export const PASS_MIN = 8;
export const PASS_MAX_BYTES = 72;

const COMUNES = [
  'password', 'contrasena', 'contraseña', 'qwerty', 'admin',
  'letmein', 'welcome', 'dressy', 'abc123', 'iloveyou',
];

export interface Requisito {
  texto: string;
  ok: boolean;
}

function bytes(p: string): number {
  return new TextEncoder().encode(p).length;
}

function tieneSecuencia(p: string, largo = 4): boolean {
  const s = p.toLowerCase();
  for (let i = 0; i <= s.length - largo; i++) {
    let asc = true;
    let desc = true;
    for (let j = 1; j < largo; j++) {
      const dif = s.charCodeAt(i + j) - s.charCodeAt(i + j - 1);
      if (dif !== 1) asc = false;
      if (dif !== -1) desc = false;
    }
    if (asc || desc) return true;
  }
  return false;
}

export function evaluarRequisitos(p: string, nombre = '', correo = ''): Requisito[] {
  const minus = p.toLowerCase();
  const local = correo.split('@')[0].trim().toLowerCase();
  const partes = nombre.toLowerCase().split(/\s+/).filter(x => x.length >= 3);

  const sinDatosPersonales =
    !(local.length >= 3 && minus.includes(local)) &&
    !partes.some(x => minus.includes(x));

  return [
    {
      texto: `Entre ${PASS_MIN} y ${PASS_MAX_BYTES} caracteres`,
      ok: p.length >= PASS_MIN && bytes(p) <= PASS_MAX_BYTES,
    },
    { texto: 'Una letra minúscula', ok: /\p{Ll}/u.test(p) },
    { texto: 'Una letra mayúscula', ok: /\p{Lu}/u.test(p) },
    { texto: 'Un número', ok: /\d/.test(p) },
    { texto: 'Un símbolo (por ejemplo ! ? # $ %)', ok: /[^\p{L}\d\s]/u.test(p) },
    { texto: 'Sin espacios', ok: p.length > 0 && !/\s/.test(p) },
    {
      texto: 'Sin repetir un carácter 4 veces ni secuencias (1234, abcd)',
      ok: p.length > 0 && !/(.)\1{3,}/u.test(p) && !tieneSecuencia(p),
    },
    {
      texto: 'Sin palabras comunes, tu nombre ni tu correo',
      ok: p.length > 0 && !COMUNES.some(c => minus.includes(c)) && sinDatosPersonales,
    },
  ];
}

export function validarPassword(p: string, nombre = '', correo = ''): string {
  const falta = evaluarRequisitos(p, nombre, correo).find(r => !r.ok);
  if (!falta) return '';
  return `La contraseña debe cumplir: ${falta.texto.charAt(0).toLowerCase()}${falta.texto.slice(1)}`;
}