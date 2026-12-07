import { normalizarTelefono, validarCorreo, validarNombre, validarTelefono } from './validaciones';

describe('Validaciones de formularios', () => {
  it('acepta nombres con acentos y apóstrofo', () => {
    expect(validarNombre('María José O\'Neil')).toBe('');
  });

  it('rechaza nombres con HTML o código (XSS)', () => {
    expect(validarNombre('<script>alert(1)</script>')).not.toBe('');
    expect(validarNombre("Robert'); DROP TABLE usuarios;--")).not.toBe('');
  });

  it('valida correos', () => {
    expect(validarCorreo('cliente@dressy.com')).toBe('');
    expect(validarCorreo('sin-arroba.com')).not.toBe('');
    expect(validarCorreo("a' OR '1'='1@x.com")).not.toBe('');
  });

  it('normaliza y valida teléfonos de 10 dígitos', () => {
    expect(normalizarTelefono('(449) 123-45 67')).toBe('4491234567');
    expect(validarTelefono('449 123 4567')).toBe('');
    expect(validarTelefono('12345')).not.toBe('');
  });
});
