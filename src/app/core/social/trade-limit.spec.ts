import { DAILY_GOLDEN_LIMIT, DAILY_TRADE_LIMIT, goldenIn, goldenSidesOk, goldenToday, tradesDoneToday } from './trade-limit';

describe('límite diario de cambios', () => {
  const me = 'yo';
  const t = (status: string, resolvedAt: string | null, from = me, to = 'otro') => ({
    status,
    resolvedAt: resolvedAt ? Date.parse(resolvedAt) : null,
    from: { id: from },
    to: { id: to },
  });

  it('cuenta solo los aceptados de hoy (día de Madrid) en los que participo', () => {
    const now = new Date('2026-12-11T10:00:00Z');
    const trades = [
      t('accepted', '2026-12-11T09:00:00Z'), // propuesto por mí
      t('accepted', '2026-12-11T08:00:00Z', 'otro', me), // aceptado por mí
      t('accepted', '2026-12-10T23:30:00Z'), // 00:30 en Madrid: ya es hoy
      t('accepted', '2026-12-10T22:30:00Z'), // 23:30 en Madrid: ayer
      t('pending', null),
      t('rejected', '2026-12-11T09:00:00Z'),
      t('accepted', '2026-12-11T09:00:00Z', 'a', 'b'), // de otros
    ];
    expect(tradesDoneToday(trades, me, now)).toBe(3);
    expect(tradesDoneToday(trades, null, now)).toBe(0);
    expect(DAILY_TRADE_LIMIT).toBe(3);
  });

  it('cuenta las doradas (híper) cambiadas hoy, dadas o recibidas', () => {
    const now = new Date('2026-12-11T10:00:00Z');
    const g = (tier: string, qty = 1) => ({ tier, qty });
    const tr = (status: string, at: string | null, offer: { tier: string; qty: number }[], request: { tier: string; qty: number }[], from = me, to = 'otro') => ({
      ...t(status, at, from, to),
      offer,
      request,
    });
    expect(goldenIn([g('hyper'), g('special'), g('hyper', 2)])).toBe(3);
    expect(goldenIn([])).toBe(0);
    const trades = [
      tr('accepted', '2026-12-11T09:00:00Z', [g('rare')], [g('hyper')]), // recibida
      tr('accepted', '2026-12-10T20:00:00Z', [g('hyper')], []), // ayer
      tr('pending', null, [g('hyper')], []),
      tr('accepted', '2026-12-11T09:30:00Z', [g('hyper')], [], 'a', 'b'), // de otros
      tr('accepted', '2026-12-11T09:40:00Z', [g('rare')], [g('rare')]), // sin doradas
    ];
    expect(goldenToday(trades, me, now)).toBe(1);
    // Híper por híper es UN cambio con dorada, no dos.
    expect(goldenToday([tr('accepted', '2026-12-11T09:00:00Z', [g('hyper')], [g('hyper')])], me, now)).toBe(1);
    expect(goldenSidesOk([g('hyper')], [g('hyper')])).toBeTrue();
    expect(goldenSidesOk([g('hyper'), g('hyper')], [])).toBeFalse();
    expect(goldenSidesOk([g('rare')], [g('hyper', 2)])).toBeFalse();
    expect(DAILY_GOLDEN_LIMIT).toBe(1);
  });
});
