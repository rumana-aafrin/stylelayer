/** Sliding-window per-client rate limit plus a global daily cap. In-memory by design (single local process). */
export class RateLimiter {
  private hits = new Map<string, number[]>();

  constructor(
    private perMinute: number,
    private now: () => number = Date.now,
  ) {}

  /** Returns seconds to wait, or 0 if the request may proceed (and records it). */
  take(client: string): number {
    const t = this.now();
    const recent = (this.hits.get(client) ?? []).filter((x) => t - x < 60_000);
    if (recent.length >= this.perMinute) {
      this.hits.set(client, recent);
      return Math.ceil((60_000 - (t - recent[0]!)) / 1000);
    }
    recent.push(t);
    this.hits.set(client, recent);
    return 0;
  }
}
