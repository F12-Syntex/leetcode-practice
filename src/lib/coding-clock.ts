/** A pause this long is still part of writing. After it the clock waits for the next key. */
export const PAUSE_MS = 30_000;

/** Counts only the time spent writing code: from one key to the next, unless the wait between them is long. */
export class CodingClock {
  total = 0;
  private last = 0;
  private until = 0;

  /** Brings the count up to now. */
  advance(now: number) {
    this.total += Math.max(0, Math.min(now, this.until) - this.last);
    this.last = Math.max(this.last, now);
  }
  typed(now: number) {
    this.advance(now);
    this.until = now + PAUSE_MS;
  }
  /** You turned to something else. */
  stop(now: number) {
    this.advance(now);
    this.until = 0;
  }
  reset() {
    this.total = 0;
    this.until = 0;
  }
  going = (now: number) => now < this.until;
}
