import { CRAFT_COST } from '../../core/economy/dust';
import { TradeLine } from '../../core/social/trade.service';
import { linesValue, spreadOf } from './trades-inbox.component';

const line = (id: string, tier: TradeLine['tier'], qty = 1): TradeLine => ({
  cardId: id,
  qty,
  name: id,
  rarity: 'x',
  tier,
  imageSmall: '',
});

describe('mesa de cambio', () => {
  it('el valor cuenta las copias (en polvo)', () => {
    expect(linesValue([line('a', 'ultra'), line('b', 'common', 3)])).toBe(CRAFT_COST.ultra + 3 * CRAFT_COST.common);
    expect(linesValue([])).toBe(0);
  });

  it('abanico de 1, 3 o 5 con las copias repetidas', () => {
    expect(spreadOf([line('a', 'rare')]).length).toBe(1);
    expect(spreadOf([line('a', 'rare', 2), line('b', 'holo')]).map((c) => c.key)).toEqual(['a#0', 'a#1', 'b#0']);
    expect(spreadOf([line('a', 'rare', 4)]).length).toBe(3);
    expect(spreadOf([line('a', 'rare', 7)]).length).toBe(5);
  });
});
