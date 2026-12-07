import { evaluarRequisitos, validarPassword } from './password';

describe('Política de contraseñas', () => {
  it('acepta una contraseña segura', () => {
    expect(validarPassword('Vxr!93Kq#', 'Ana Ruiz', 'ana@correo.com')).toBe('');
  });

  it.each([
    ['corta', 'Ab1!'],
    ['sin mayúscula', 'vxr!93kq#'],
    ['sin minúscula', 'VXR!93KQ#'],
    ['sin número', 'Vxr!abKq#'],
    ['sin símbolo', 'Vxr93Kqzz'],
    ['con espacios', 'Vxr! 93Kq#'],
    ['con secuencia 1234', 'Ab!1234xyz'],
    ['con 4 repetidos', 'Vxxxx!93K'],
    ['palabra común', 'Password!93'],
  ])('rechaza una contraseña %s', (_caso, p) => {
    expect(validarPassword(p)).not.toBe('');
  });

  it('rechaza contraseñas que contienen el nombre o el correo', () => {
    expect(validarPassword('Fernanda!93X', 'Fernanda López', 'x@correo.com')).not.toBe('');
    expect(validarPassword('Mimail!93X', 'Ana', 'mimail@correo.com')).not.toBe('');
  });

  it('marca cada requisito cumplido', () => {
    const r = evaluarRequisitos('Vxr!93Kq#');
    expect(r.every((x) => x.ok)).toBe(true);
    expect(r.length).toBe(8);
  });
});
