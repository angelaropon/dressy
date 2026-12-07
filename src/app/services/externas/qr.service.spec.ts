import { QrService } from './qr.service';
import { folioDeQr } from '../escaner.service';

describe('QrService (QR local)', () => {
  it('el contenido del QR lo puede leer el escáner del empleado', () => {
    const qr = new QrService();
    expect(folioDeQr(qr.contenido('DR-0A1B2C3D'))).toBe('DR-0A1B2C3D');
  });
});
