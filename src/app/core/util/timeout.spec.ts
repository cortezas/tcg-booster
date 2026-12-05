import { TimeoutError, withTimeout } from './timeout';

describe('withTimeout', () => {
  it('devuelve la promesa si llega a tiempo', async () => {
    expect(await withTimeout(Promise.resolve(1), 50, 2)).toBe(1);
  });
  it('devuelve el respaldo si tarda', async () => {
    expect(await withTimeout(new Promise<number>(() => undefined), 10, 2)).toBe(2);
  });
  it('sin respaldo, falla con TimeoutError', async () => {
    await expectAsync(withTimeout(new Promise<number>(() => undefined), 10)).toBeRejectedWithError(TimeoutError);
  });
});
