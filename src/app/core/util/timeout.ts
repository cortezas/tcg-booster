/** Marca de "se ha agotado el tiempo" de `withTimeout` (sin valor de respaldo). */
export class TimeoutError extends Error {
  constructor(ms: number) {
    super(`Sin respuesta en ${Math.round(ms / 1000)} s`);
    this.name = 'TimeoutError';
  }
}

/**
 * La promesa o, si tarda más de `ms`, el valor de respaldo (o un `TimeoutError` si no se da). La promesa original sigue
 * su curso: solo deja de esperarse. Para que una llamada atascada (mala cobertura, servidor lento) no deje la pantalla
 * parada para siempre.
 */
export function withTimeout<T>(p: Promise<T>, ms: number, ...fallback: [] | [T]): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<T>((resolve, reject) => {
    timer = setTimeout(() => (fallback.length ? resolve(fallback[0] as T) : reject(new TimeoutError(ms))), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}
