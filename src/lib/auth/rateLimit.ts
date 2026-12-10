/**
 * Counts failed sign-ins per key in memory. Good enough for one server; move
 * to the database or Redis before running more than one instance.
 */
export class FailureLimiter {
  private hits = new Map<string, number[]>();
  constructor(
    private readonly max: number,
    private readonly windowMs: number,
  ) {}

  private recent(key: string, now: number) {
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (list.length) this.hits.set(key, list);
    else this.hits.delete(key);
    return list;
  }

  blocked(key: string, now = Date.now()) {
    return this.recent(key, now).length >= this.max;
  }

  fail(key: string, now = Date.now()) {
    this.hits.set(key, [...this.recent(key, now), now]);
  }

  reset(key: string) {
    this.hits.delete(key);
  }
}
