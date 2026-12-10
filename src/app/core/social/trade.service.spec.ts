import { toTrade, tradeErrorMessage } from './trade.service';

describe('intercambios', () => {
  it('convierte la fila del servidor (con perfiles embebidos)', () => {
    const t = toTrade({
      id: 7,
      from_user: 'a',
      to_user: 'b',
      status: 'pending',
      offer: [{ card_id: 'c1', qty: 1, name: 'Pikachu', rarity: 'Common', tier: 'common', image_small: 'p.webp' }],
      request: [],
      created_at: '2026-11-28T10:00:00Z',
      resolved_at: null,
      from_profile: { id: 'a', username: 'raul' },
      to_profile: null,
    });
    expect(t.from.username).toBe('raul');
    expect(t.to.username).toBe('?');
    expect(t.offer[0]).toEqual({ cardId: 'c1', qty: 1, name: 'Pikachu', rarity: 'Common', tier: 'common', imageSmall: 'p.webp' });
    expect(t.resolvedAt).toBeNull();
  });

  it('traduce los errores del servidor', () => {
    expect(tradeErrorMessage({ message: 'Ya no tiene repetida x', hint: 'stale' })).toContain('ya no tiene esas repetidas');
    expect(tradeErrorMessage({ message: 'Este intercambio ya no está pendiente', hint: 'not_pending' })).toContain('ya no está pendiente');
    expect(tradeErrorMessage({ message: 'Solo puedes ofrecer cartas repetidas', hint: 'not_duplicates' })).toBe(
      'Solo puedes ofrecer cartas repetidas',
    );
    expect(tradeErrorMessage({ message: 'Polvo insuficiente', hint: 'insufficient_dust' })).toBe('No hay polvo suficiente para este cambio.');
    expect(tradeErrorMessage(new Error('boom'))).toBe('No se pudo completar. Inténtalo otra vez.');
  });

  it('lee el polvo del cambio (y 0 si el servidor aún no lo tiene)', () => {
    const base = {
      id: 8, from_user: 'a', to_user: 'b', status: 'pending' as const, offer: [], request: [],
      created_at: '2026-12-10T10:00:00Z', resolved_at: null, from_profile: null, to_profile: null,
    };
    expect(toTrade({ ...base, offer_dust: 1500, request_dust: 0 }).offerDust).toBe(1500);
    const old = toTrade(base);
    expect(old.offerDust).toBe(0);
    expect(old.requestDust).toBe(0);
  });
});
