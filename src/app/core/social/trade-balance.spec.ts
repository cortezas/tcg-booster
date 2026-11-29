import { tradeBalance } from './trade-balance';

describe('cambio justo', () => {
  it('no deja pedir una carta buena a cambio de una normal', () => {
    expect(tradeBalance(['common'], ['special']).ok).toBeFalse();
    expect(tradeBalance(['uncommon', 'common'], ['hyper']).ok).toBeFalse();
  });

  it('deja cambiar cartas de nivel parecido y regalar', () => {
    expect(tradeBalance(['special'], ['hyper']).ok).toBeTrue();
    expect(tradeBalance(['ultra'], ['illustration']).ok).toBeTrue();
    expect(tradeBalance(['hyper'], ['common']).ok).toBeTrue();
    expect(tradeBalance(['rare'], []).ok).toBeTrue();
  });

  it('pedir sin dar nada no vale', () => {
    expect(tradeBalance([], ['common']).ok).toBeFalse();
  });
});
