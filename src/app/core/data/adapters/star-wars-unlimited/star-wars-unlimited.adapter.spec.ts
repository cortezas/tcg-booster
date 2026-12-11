import { swuLandscape } from './star-wars-unlimited.adapter';

describe('Star Wars: Unlimited apaisadas', () => {
  it('Líderes y Bases en horizontal, salvo las que vienen en vertical', () => {
    expect(swuLandscape({ id: 'swu-1', supertype: 'Leader' })).toBeTrue();
    expect(swuLandscape({ id: 'swu-2', supertype: 'Base' })).toBeTrue();
    expect(swuLandscape({ id: 'swu-3', supertype: 'Unit' })).toBeFalse();
    expect(swuLandscape({ id: 'swu-688997', supertype: 'Leader' })).toBeFalse();
  });
});
