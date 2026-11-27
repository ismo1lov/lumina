import { useCallback, useEffect, useState } from "react";
import { ApiError } from "./api";

/**
 * Tracks a server-side login lockout (HTTP 429) and ticks down the remaining
 * time so the form can disable itself until the account is unlocked again.
 */
export function useLoginLockout() {
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!lockedUntil) {
      setSecondsLeft(0);
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0) setLockedUntil(null);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [lockedUntil]);

  /**
   * Reads the lock details from a failed request. Returns true when the
   * request was rejected because the account/IP is locked.
   */
  const applyError = useCallback((err: unknown): boolean => {
    if (!(err instanceof ApiError) || err.status !== 429) return false;
    const seconds = Number(err.data?.retryAfterSeconds);
    const duration = Number.isFinite(seconds) && seconds > 0 ? seconds : 15 * 60;
    setLockedUntil(Date.now() + duration * 1000);
    return true;
  }, []);

  return { locked: secondsLeft > 0, secondsLeft, applyError };
}

/** Formats a number of seconds as mm:ss for the lockout countdown. */
export function formatCountdown(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
