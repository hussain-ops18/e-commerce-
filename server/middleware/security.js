import { AdminAuditLog } from '../models/AdminAuditLog.js';

const attemptBuckets = new Map();

export function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export async function logSecurityEvent(req, { action, outcome = 'success', actor = null, actorEmail = '', details = '' }) {
  try {
    await AdminAuditLog.create({
      action,
      outcome,
      actorId: actor?._id || null,
      actorEmail: actorEmail || actor?.email || '',
      ip: getClientIp(req),
      userAgent: String(req.headers['user-agent'] || '').slice(0, 240),
      details: String(details || '').slice(0, 290),
    });
  } catch {
    // Non-blocking audit logging should never crash request flow
  }
}

/**
 * Creates a brute-force rate limiter keyed by namespace + client IP (+ optional identifier).
 */
export function createRateLimiter({
  namespace,
  maxAttempts = 5,
  windowMs = 15 * 60 * 1000,
  keyFn = null,
  blockMessage = 'Too many failed attempts. Please wait before trying again.',
}) {
  return {
    check(req) {
      const suffix = keyFn ? String(keyFn(req) || '') : '';
      const key = `${namespace}:${getClientIp(req)}:${suffix}`;
      const now = Date.now();
      const entry = attemptBuckets.get(key);

      if (!entry) return { allowed: true, key };
      if (now >= entry.resetAt) {
        attemptBuckets.delete(key);
        return { allowed: true, key };
      }
      if (entry.count >= maxAttempts) {
        const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
        return {
          allowed: false,
          key,
          retryAfterSeconds,
          message: blockMessage,
        };
      }
      return { allowed: true, key };
    },
    recordFailure(req) {
      const suffix = keyFn ? String(keyFn(req) || '') : '';
      const key = `${namespace}:${getClientIp(req)}:${suffix}`;
      const now = Date.now();
      const entry = attemptBuckets.get(key);
      if (!entry || now >= entry.resetAt) {
        const next = { count: 1, resetAt: now + windowMs };
        attemptBuckets.set(key, next);
        return next;
      }
      entry.count += 1;
      return entry;
    },
    clear(req) {
      const suffix = keyFn ? String(keyFn(req) || '') : '';
      const key = `${namespace}:${getClientIp(req)}:${suffix}`;
      attemptBuckets.delete(key);
    },
  };
}

export function resetAllRateLimiters() {
  attemptBuckets.clear();
}
