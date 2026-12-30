// Input is validated by each API contract. Render strings as text and use parameterized SQL.
export function sanitizePlainText(value: unknown, limit = 500) {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFC')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/gu, '')
    .trim()
    .slice(0, limit);
}

// UI feedback only. Per-operation limits are enforced by server-owned procedures.
const clientActionTimestamps = new Map<string, number[]>();
const MAX_COOLDOWN_KEYS = 128;

function pruneCooldownMap(now: number, windowMs: number) {
  for (const [key, timestamps] of clientActionTimestamps.entries()) {
    const active = timestamps.filter((ts) => now - ts < windowMs);
    if (active.length === 0) {
      clientActionTimestamps.delete(key);
    } else if (active.length !== timestamps.length) {
      clientActionTimestamps.set(key, active);
    }
  }
  while (clientActionTimestamps.size >= MAX_COOLDOWN_KEYS) {
    const oldestKey = clientActionTimestamps.keys().next().value;
    if (oldestKey === undefined) break;
    clientActionTimestamps.delete(oldestKey);
  }
}

/**
 * Protects client-side mutations (e.g., booking creation, review submission)
 * from rapid-fire automated script abuse while allowing normal user operation.
 */
export function checkClientActionCooldown(
  actionKey: string,
  maxActionsPerWindow = 5,
  windowMs = 60_000
): { allowed: boolean; waitSeconds: number } {
  const now = Date.now();
  if (clientActionTimestamps.size >= MAX_COOLDOWN_KEYS) {
    pruneCooldownMap(now, windowMs);
  }
  const history = (clientActionTimestamps.get(actionKey) || []).filter((ts) => now - ts < windowMs);

  if (history.length >= maxActionsPerWindow) {
    const oldest = history[0] || now;
    const waitSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    return { allowed: false, waitSeconds };
  }

  history.push(now);
  clientActionTimestamps.set(actionKey, history);
  return { allowed: true, waitSeconds: 0 };
}
