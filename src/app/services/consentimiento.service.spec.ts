import { ConsentimientoService } from './consentimiento.service';

describe('ConsentimientoService', () => {
  it('inicia sin respuesta y guarda la aceptación del aviso', () => {
    const s = new ConsentimientoService();
    expect(s.respuesta).toBeNull();
    s.respuesta = true;
    expect(s.respuesta).toBe(true);
  });
});
