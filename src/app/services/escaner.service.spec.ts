import { folioDeQr, folioValido } from './escaner.service';

describe('Lectura segura de QR de tickets', () => {
  it('extrae el folio de un QR válido de DRESSY', () => {
    expect(folioDeQr('DRESSY:DR-1A2B3C4D')).toBe('DR-1A2B3C4D');
    expect(folioDeQr('  dressy:dr-1a2b3c4d ')).toBe('DR-1A2B3C4D');
  });

  it.each([
    'https://sitio-malicioso.com',
    'javascript:alert(1)',
    "DRESSY:DR-1' OR '1'='1",
    'DRESSY:DR-1234',
    'DRESSY:DR-1A2B3C4D;DROP TABLE apartados',
    '',
  ])('rechaza un QR que no es de DRESSY: %s', (texto) => {
    expect(() => folioDeQr(texto)).toThrow('no es un ticket de DRESSY');
  });

  it('valida folios escritos a mano', () => {
    expect(folioValido('dr-00ff00ff')).toBe(true);
    expect(folioValido('DR-XYZ')).toBe(false);
  });
});
