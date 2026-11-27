/**
 * Brute-force protection for the login endpoints.
 *
 * Each key (a normalized login identifier or a client IP) keeps its own
 * counter of consecutive failures. Once a key reaches the limit it is locked
 * for the configured duration and all further attempts are rejected until the
 * lock expires. A successful login clears the counters for its keys.
 *
 * Values can be tuned with environment variables:
 *   LOGIN_MAX_ATTEMPTS (default 5)
 *   LOGIN_LOCK_MINUTES (default 15)
 */

const MAX_ATTEMPTS = Math.max(1, Number(process.env.LOGIN_MAX_ATTEMPTS) || 5);
const LOCK_MINUTES = Math.max(1, Number(process.env.LOGIN_LOCK_MINUTES) || 15);
const LOCK_MS = LOCK_MINUTES * 60_000;
/** Failures older than this window no longer count towards the limit. */
const WINDOW_MS = LOCK_MS;

interface AttemptRecord {
  failures: number;
  firstFailureAt: number;
  lastFailureAt: number;
  lockedUntil: number;
}

const records = new Map<string, AttemptRecord>();

export interface LockStatus {
  locked: boolean;
  retryAfterSeconds: number;
}

export interface FailureStatus extends LockStatus {
  attemptsRemaining: number;
}

export const LOGIN_MAX_ATTEMPTS = MAX_ATTEMPTS;
export const LOGIN_LOCK_MINUTES = LOCK_MINUTES;

/** Drop expired records so the in-memory map cannot grow without bound. */
const sweepTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, record] of records) {
    const expiredLock = record.lockedUntil > 0 && record.lockedUntil <= now;
    const staleCounter = record.lockedUntil === 0 && now - record.lastFailureAt >= WINDOW_MS;
    if (expiredLock || staleCounter) records.delete(key);
  }
}, 60_000);
sweepTimer.unref?.();

/** Whether any of the given keys is currently locked. */
export function getLockStatus(keys: string[]): LockStatus {
  const now = Date.now();
  let retryAfterSeconds = 0;

  for (const key of keys) {
    const record = records.get(key);
    if (!record) continue;
    if (record.lockedUntil > now) {
      retryAfterSeconds = Math.max(
        retryAfterSeconds,
        Math.ceil((record.lockedUntil - now) / 1000),
      );
    } else if (record.lockedUntil > 0) {
      records.delete(key);
    }
  }

  return { locked: retryAfterSeconds > 0, retryAfterSeconds };
}

/** Record one failed attempt for every key and report the new lock state. */
export function registerFailure(keys: string[]): FailureStatus {
  const now = Date.now();
  let retryAfterSeconds = 0;
  let attemptsRemaining = MAX_ATTEMPTS;

  for (const key of keys) {
    let record = records.get(key);
    if (!record) {
      record = { failures: 0, firstFailureAt: now, lastFailureAt: now, lockedUntil: 0 };
      records.set(key, record);
    }

    // A key that is already locked keeps counting down, not up.
    if (record.lockedUntil > now) {
      retryAfterSeconds = Math.max(
        retryAfterSeconds,
        Math.ceil((record.lockedUntil - now) / 1000),
      );
      continue;
    }
    if (record.lockedUntil > 0) {
      records.delete(key);
      record = { failures: 0, firstFailureAt: now, lastFailureAt: now, lockedUntil: 0 };
      records.set(key, record);
    }

    // Start a fresh streak if the previous failure is outside the window.
    if (now - record.firstFailureAt >= WINDOW_MS) {
      record.failures = 0;
      record.firstFailureAt = now;
    }

    record.failures += 1;
    record.lastFailureAt = now;

    if (record.failures >= MAX_ATTEMPTS) {
      record.failures = 0;
      record.firstFailureAt = now;
      record.lockedUntil = now + LOCK_MS;
      retryAfterSeconds = Math.max(retryAfterSeconds, Math.ceil(LOCK_MS / 1000));
    } else {
      attemptsRemaining = Math.min(attemptsRemaining, MAX_ATTEMPTS - record.failures);
    }
  }

  return { locked: retryAfterSeconds > 0, retryAfterSeconds, attemptsRemaining };
}

/** Clear counters after a successful login. */
export function clearFailures(keys: string[]): void {
  for (const key of keys) records.delete(key);
}
