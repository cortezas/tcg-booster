import { MarketListing, historyEntry } from './extras.service';

describe('historyEntry (historial del mercadillo)', () => {
  const listing = { id: 1, price: 300 } as MarketListing;
  const row = (seller: string, buyer: string) => ({
    seller,
    buyer,
    resolved_at: '2026-12-11T10:00:00Z',
    created_at: '2026-12-10T10:00:00Z',
    s: { username: 'vende' },
    b: [{ username: 'compra' }],
  });

  it('si la vendí yo, la otra parte es quien la compró', () => {
    const h = historyEntry(row('yo', 'otro'), listing, 'yo');
    expect(h.side).toBe('sold');
    expect(h.other).toBe('compra');
    expect(h.at).toBe(Date.parse('2026-12-11T10:00:00Z'));
  });

  it('si la compré yo, la otra parte es quien la vendía', () => {
    const h = historyEntry(row('otro', 'yo'), listing, 'yo');
    expect(h.side).toBe('bought');
    expect(h.other).toBe('vende');
  });
});
