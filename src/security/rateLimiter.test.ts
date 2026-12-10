import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DECAY_WINDOW_MS,
  MAX_AUTH_FAILURES,
  PERMANENT_LOCKOUT_MS,
  applyGradualDecay,
  calculateBackoffMs,
  createInitialRateLimitState,
  getAuthBlockStatus,
  recordAuthFailure,
  recordAuthSuccess,
} from './rateLimiter';

test('Exponential backoff follows 1s -> 2s -> 4s -> 8s -> 30s capped schedule', () => {
  assert.equal(calculateBackoffMs(0), 0);
  assert.equal(calculateBackoffMs(1), 1000);
  assert.equal(calculateBackoffMs(2), 2000);
  assert.equal(calculateBackoffMs(3), 4000);
  assert.equal(calculateBackoffMs(4), 8000);
  assert.equal(calculateBackoffMs(5), 30_000);
  assert.equal(calculateBackoffMs(10), 30_000);
});

test('Lockout activates for 24 hours after 5 consecutive failures', () => {
  let state = createInitialRateLimitState('normal');
  const t0 = 1_700_000_000_000;

  for (let i = 1; i < MAX_AUTH_FAILURES; i++) {
    state = recordAuthFailure(state, t0 + i * 100);
    const status = getAuthBlockStatus(state, t0 + i * 100);
    assert.equal(status.blocked, true);
    assert.equal(status.reason, 'cooldown');
  }

  state = recordAuthFailure(state, t0 + 1000);
  assert.equal(state.failureCount, MAX_AUTH_FAILURES);
  const lockoutStatus = getAuthBlockStatus(state, t0 + 1500);
  assert.equal(lockoutStatus.blocked, true);
  assert.equal(lockoutStatus.reason, 'lockout');
  assert.ok(lockoutStatus.remainingMs > PERMANENT_LOCKOUT_MS - 10_000);
});

test('Auth success resets failure count and clears cooldown', () => {
  const reset = recordAuthSuccess('hidden');
  assert.equal(reset.scope, 'hidden');
  assert.equal(reset.failureCount, 0);
  assert.equal(getAuthBlockStatus(reset, Date.now()).blocked, false);
});

test('Gradual decay reduces failure count after decay window elapses', () => {
  const t0 = 1_700_000_000_000;
  let state = createInitialRateLimitState('normal');
  state = recordAuthFailure(state, t0);
  state = recordAuthFailure(state, t0 + 2000);
  assert.equal(state.failureCount, 2);

  const afterOneWindow = applyGradualDecay(state, t0 + 2000 + DECAY_WINDOW_MS + 100);
  assert.equal(afterOneWindow.failureCount, 1);

  const afterTwoWindows = applyGradualDecay(state, t0 + 2000 + DECAY_WINDOW_MS * 2 + 100);
  assert.equal(afterTwoWindows.failureCount, 0);
});
