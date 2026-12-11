import { sameKey } from './push.service';

describe('avisos: clave de la suscripción', () => {
  it('compara la clave pública guardada con la de la app (base64url)', () => {
    const bytes = new Uint8Array([251, 255, 0, 62, 63]);
    const key = '-_8APj8';
    const sub = (b: Uint8Array | null) => ({ options: { applicationServerKey: b ? (b.buffer as ArrayBuffer) : null } });
    expect(sameKey(sub(bytes), key)).toBeTrue();
    expect(sameKey(sub(bytes), key + '=')).toBeTrue();
    expect(sameKey(sub(new Uint8Array([1, 2, 3])), key)).toBeFalse();
    expect(sameKey(sub(null), key)).toBeTrue();
  });
});
