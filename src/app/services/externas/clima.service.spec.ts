import { ClimaService } from './clima.service';

describe('ClimaService (API Open-Meteo)', () => {
  const s = new ClimaService({} as any);

  it('describe los códigos de clima', () => {
    expect(s.describir(0).descripcion).toBe('Despejado');
    expect(s.describir(61).descripcion).toBe('Lluvia');
    expect(s.describir(95).descripcion).toBe('Tormenta');
  });

  it('sugiere prendas según la temperatura', () => {
    expect(s.sugerir(10, 0)).toContain('chamarras');
    expect(s.sugerir(30, 0)).toContain('vestidos');
    expect(s.sugerir(20, 63)).toContain('llueve');
  });
});
