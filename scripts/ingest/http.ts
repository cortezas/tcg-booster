/**
 * Cliente HTTP mínimo con rate limit (intervalo mínimo entre peticiones)
 * y reintentos con backoff exponencial para 429 / 5xx / errores de red.
 */
export interface RateLimitedClientOptions {
  minIntervalMs: number;
  maxRetries: number;
  headers?: Record<string, string>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class RateLimitedClient {
  private lastRequestAt = 0;

  constructor(private readonly opts: RateLimitedClientOptions) {}

  async getJson<T>(url: string): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      const wait = this.lastRequestAt + this.opts.minIntervalMs - Date.now();
      if (wait > 0) await sleep(wait);
      this.lastRequestAt = Date.now();

      let res: Response;
      try {
        res = await fetch(url, { headers: this.opts.headers });
      } catch (err) {
        if (attempt >= this.opts.maxRetries) throw err;
        const backoff = this.backoff(attempt);
        console.warn(`  ⚠ error de red (${(err as Error).message}); reintento en ${backoff} ms`);
        await sleep(backoff);
        continue;
      }

      if (res.ok) return (await res.json()) as T;

      const retryable = res.status === 429 || res.status >= 500;
      if (!retryable || attempt >= this.opts.maxRetries) {
        throw new Error(`HTTP ${res.status} ${res.statusText} en ${url}`);
      }
      const retryAfter = Number(res.headers.get('retry-after'));
      const backoff = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : this.backoff(attempt);
      console.warn(`  ⚠ HTTP ${res.status}; reintento en ${backoff} ms`);
      await sleep(backoff);
    }
  }

  private backoff(attempt: number): number {
    return Math.min(60_000, 1000 * 2 ** attempt) + Math.floor(Math.random() * 500);
  }
}
