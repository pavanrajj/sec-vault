export const MAX_AUTH_FAILURES = 5;
export const PERMANENT_LOCKOUT_MS = 24 * 60 * 60 * 1000; // 24 hours
export const MAX_BACKOFF_MS = 30_000; // 30s cap for exponential delay
export const DECAY_WINDOW_MS = 30 * 60 * 1000; // 30 min decay step

export interface RateLimitState {
  scope: 'normal' | 'hidden';
  failureCount: number;
  lastFailureAt: number | null;
  cooldownUntil: number | null;
  lockedOutUntil: number | null;
}

export function createInitialRateLimitState(scope: 'normal' | 'hidden'): RateLimitState {
  return {
    scope,
    failureCount: 0,
    lastFailureAt: null,
    cooldownUntil: null,
    lockedOutUntil: null,
  };
}

export function calculateBackoffMs(failureCount: number): number {
  if (failureCount <= 0) return 0;
  if (failureCount >= 5) return MAX_BACKOFF_MS;
  // 1 -> 1000ms, 2 -> 2000ms, 3 -> 4000ms, 4 -> 8000ms, 5+ -> 30000ms (capped)
  return 1000 * Math.pow(2, failureCount - 1);
}

export function applyGradualDecay(state: RateLimitState, now: number): RateLimitState {
  if (state.failureCount === 0 || state.lastFailureAt === null) return state;
  // If permanently locked out (5+ failures) and 24h hasn't elapsed, keep locked out
  if (state.lockedOutUntil !== null && now < state.lockedOutUntil) {
    return state;
  }
  // If 24h lockout expired, reset state
  if (state.lockedOutUntil !== null && now >= state.lockedOutUntil) {
    return createInitialRateLimitState(state.scope);
  }

  const elapsed = now - state.lastFailureAt;
  const decaySteps = Math.floor(elapsed / DECAY_WINDOW_MS);
  if (decaySteps <= 0) return state;

  const decayedCount = Math.max(0, state.failureCount - decaySteps);
  if (decayedCount === 0) {
    return createInitialRateLimitState(state.scope);
  }
  return {
    ...state,
    failureCount: decayedCount,
    cooldownUntil: null,
  };
}

export function getAuthBlockStatus(
  state: RateLimitState,
  now: number
): {
  blocked: boolean;
  reason: 'none' | 'cooldown' | 'lockout';
  remainingMs: number;
} {
  const effective = applyGradualDecay(state, now);
  if (effective.lockedOutUntil !== null && now < effective.lockedOutUntil) {
    return {
      blocked: true,
      reason: 'lockout',
      remainingMs: effective.lockedOutUntil - now,
    };
  }
  if (effective.cooldownUntil !== null && now < effective.cooldownUntil) {
    return {
      blocked: true,
      reason: 'cooldown',
      remainingMs: effective.cooldownUntil - now,
    };
  }
  return {
    blocked: false,
    reason: 'none',
    remainingMs: 0,
  };
}

export function recordAuthFailure(state: RateLimitState, now: number): RateLimitState {
  const effective = applyGradualDecay(state, now);
  const nextCount = effective.failureCount + 1;
  const backoffMs = calculateBackoffMs(nextCount);
  const lockedOutUntil =
    nextCount >= MAX_AUTH_FAILURES ? now + PERMANENT_LOCKOUT_MS : null;

  return {
    scope: state.scope,
    failureCount: nextCount,
    lastFailureAt: now,
    cooldownUntil: now + backoffMs,
    lockedOutUntil,
  };
}

export function recordAuthSuccess(scope: 'normal' | 'hidden'): RateLimitState {
  return createInitialRateLimitState(scope);
}

export function formatRemainingDuration(ms: number): string {
  const totalSeconds = Math.max(1, Math.ceil(ms / 1000));
  if (totalSeconds < 60) {
    return `${totalSeconds}s`;
  }
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m ${seconds}s`;
}
