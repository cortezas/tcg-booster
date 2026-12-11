import { DAILY_TRADE_LIMIT, tradesDoneToday } from './trade-limit';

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
});
