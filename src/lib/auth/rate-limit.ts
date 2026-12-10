export const MAX_FAILURES = 5;
export const WINDOW_MS = 15 * 60_000;

type Entry = { failures: number; resetAt: number };

export class LoginRateLimiter {
  private readonly entries = new Map<string, Entry>();

  constructor(
    private readonly max = MAX_FAILURES,
    private readonly windowMs = WINDOW_MS,
    private readonly now: () => number = Date.now,
  ) {}

  lockedFor(key: string): number | null {
    const e = this.entries.get(key);
    if (!e) return null;
    if (e.resetAt <= this.now()) {
      this.entries.delete(key);
      return null;
    }
    return e.failures >= this.max ? Math.ceil((e.resetAt - this.now()) / 1000) : null;
  }

  recordFailure(key: string): number {
    const now = this.now();
    const e = this.entries.get(key);
    if (!e || e.resetAt <= now) {
      this.entries.set(key, { failures: 1, resetAt: now + this.windowMs });
      this.prune(now);
      return 1;
    }
    e.failures++;
    return e.failures;
  }

  reset(key: string) {
    this.entries.delete(key);
  }

  remaining(key: string): number {
    const e = this.entries.get(key);
    return e && e.resetAt > this.now() ? Math.max(0, this.max - e.failures) : this.max;
  }

  private prune(now: number) {
    if (this.entries.size < 10_000) return;
    for (const [k, e] of this.entries) if (e.resetAt <= now) this.entries.delete(k);
  }
}

const g = globalThis as unknown as { __zsLoginLimiter?: LoginRateLimiter };
export const loginLimiter = (g.__zsLoginLimiter ??= new LoginRateLimiter());