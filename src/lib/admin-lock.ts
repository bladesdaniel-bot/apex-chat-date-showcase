export const MAX_FAILED_TRIES = 5;
export const LOCK_MINUTES = 30;
export const ADMIN_IDLE_MS = 30 * 60 * 1000;
export const MIN_ADMIN_PASSWORD = 6;

/** Next counter state after a failed staff sign-in. */
export function afterFailure(failures: number, now: Date): { failures: number; lockedUntil: string | null } {
  const next = failures + 1;
  if (next >= MAX_FAILED_TRIES) {
    return { failures: next, lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60_000).toISOString() };
  }
  return { failures: next, lockedUntil: null };
}

export function isLocked(lockedUntil: string | null | undefined, now: Date): boolean {
  return !!lockedUntil && new Date(lockedUntil).getTime() > now.getTime();
}
