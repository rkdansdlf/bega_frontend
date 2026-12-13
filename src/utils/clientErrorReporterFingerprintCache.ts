export class ClientErrorFingerprintCache {
  private readonly timestamps = new Map<string, number>();

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries: number,
  ) {
    if (!Number.isFinite(ttlMs) || ttlMs < 0) {
      throw new RangeError('ttlMs must be a non-negative finite number');
    }
    if (!Number.isInteger(maxEntries) || maxEntries < 1) {
      throw new RangeError('maxEntries must be a positive integer');
    }
  }

  shouldReport(fingerprint: string, now = Date.now()): boolean {
    this.purgeExpired(now);

    const previousTimestamp = this.timestamps.get(fingerprint);
    if (previousTimestamp !== undefined && now - previousTimestamp <= this.ttlMs) {
      return false;
    }

    if (previousTimestamp !== undefined) {
      this.timestamps.delete(fingerprint);
    }
    if (this.timestamps.size >= this.maxEntries) {
      const oldestFingerprint = this.timestamps.keys().next().value;
      if (oldestFingerprint !== undefined) {
        this.timestamps.delete(oldestFingerprint);
      }
    }

    this.timestamps.set(fingerprint, now);
    return true;
  }

  private purgeExpired(now: number): void {
    this.timestamps.forEach((timestamp, fingerprint) => {
      if (now - timestamp > this.ttlMs) {
        this.timestamps.delete(fingerprint);
      }
    });
  }
}
