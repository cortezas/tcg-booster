import { RARITY_TIER_ORDER } from '../../../core/models';
import { FX_CHARGE_MS, fxSpec, omenHint } from './rarity-fx';
import { CHARGE_MS } from './reveal-item';

describe('rarity-fx', () => {
  it('cada rareza tiene su firma al revelar y es determinista', () => {
    for (const tier of RARITY_TIER_ORDER) {
      const a = fxSpec(tier, 'reveal');
      expect(a.back.length + a.inner.length + a.front.length + (a.trace ? 1 : 0)).toBeGreaterThan(0);
      expect(JSON.stringify(fxSpec(tier, 'reveal'))).toBe(JSON.stringify(a));
    }
  });

  it('sin confeti de colores al azar: la hiper llueve oro y perla', () => {
    const coins = fxSpec('hyper', 'reveal').front.filter((l) => l.c === 'coin');
    expect(coins.length).toBeGreaterThan(20);
    expect(new Set(coins.map((l) => l.s['--c']))).toEqual(new Set(['var(--tier-hyper)', 'var(--accent)']));
    expect(fxSpec('hyper', 'reveal').crownFront).toBeTrue();
    expect(fxSpec('special', 'reveal').front.filter((l) => l.c === 'shard').length).toBe(18);
  });

  it('común y poco común no avisan; la hiper dibuja la corona y se agrieta al cargar', () => {
    const quiet = fxSpec('common', 'omen');
    expect(quiet.back.length + quiet.front.length + quiet.inner.length).toBe(0);
    expect(fxSpec('hyper', 'omen').crownBack).toBeTrue();
    expect(fxSpec('hyper', 'charge').fissures).toBeTrue();
    expect(fxSpec('ultra', 'pack').front.filter((l) => l.c === 'ring').length).toBe(2);
  });

  it('la carga dura lo mismo en la pila y en la firma', () => {
    expect(CHARGE_MS).toEqual(FX_CHARGE_MS);
    expect(CHARGE_MS.hyper).toBe(2200);
  });

  it('el aviso de debajo es escalonado y nunca nombra la rareza', () => {
    expect(omenHint('holo')).toBeNull();
    expect(omenHint('ultra')).toBe('Algo brilla debajo…');
    expect(omenHint('illustration')).toBe('Algo brilla debajo…');
    expect(omenHint('special')).toBe('Algo brilla mucho debajo…');
    expect(omenHint('hyper')).toBe('Algo brilla mucho debajo…');
  });
});
