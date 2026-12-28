import bcrypt from 'bcryptjs';
import { signToken, signVaultToken } from '../middleware/auth.js';
import { createRateLimiter, logSecurityEvent } from '../middleware/security.js';
import { AdminAuditLog } from '../models/AdminAuditLog.js';
import { StoreSettings } from '../models/StoreSettings.js';
import { User } from '../models/User.js';

const loginLimiter = createRateLimiter({
  namespace: 'login',
  maxAttempts: 5,
  windowMs: 15 * 60 * 1000,
  keyFn: (req) => String(req.body?.email || '').trim().toLowerCase(),
  blockMessage: 'Too many failed sign-in attempts. Please try again later.',
});

const pinLimiter = createRateLimiter({
  namespace: 'admin_pin',
  maxAttempts: 5,
  windowMs: 15 * 60 * 1000,
  keyFn: (req) => req.user?._id?.toString() || '',
  blockMessage: 'Too many wrong Security PIN attempts. Vault temporarily locked.',
});

export async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;
    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    // Public signup always assigns the 'user' role regardless of request body.
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: 'user',
    });

    const token = signToken(user);
    return res.status(201).json({ token, user: user.toJSON() });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email?.trim() || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const limitStatus = loginLimiter.check(req);
    if (!limitStatus.allowed) {
      await logSecurityEvent(req, {
        action: 'RATE_LIMITED',
        outcome: 'blocked',
        actorEmail: normalizedEmail,
        details: `Login locked for ${limitStatus.retryAfterSeconds}s`,
      });
      return res.status(429).json({
        message: `${limitStatus.message} Retry in ${limitStatus.retryAfterSeconds}s.`,
        retryAfterSeconds: limitStatus.retryAfterSeconds,
      });
    }

    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      loginLimiter.recordFailure(req);
      await logSecurityEvent(req, {
        action: 'LOGIN_FAILED',
        outcome: 'warning',
        actorEmail: normalizedEmail,
        details: 'Invalid credentials submitted',
      });
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    if (!user.isActive) {
      await logSecurityEvent(req, {
        action: 'LOGIN_FAILED',
        outcome: 'blocked',
        actor: user,
        details: 'Disabled account login blocked',
      });
      return res.status(403).json({ message: 'Your account has been disabled by an administrator.' });
    }

    loginLimiter.clear(req);
    if (user.role === 'admin') {
      await logSecurityEvent(req, {
        action: 'ADMIN_LOGIN_SUCCESS',
        outcome: 'success',
        actor: user,
        details: 'Step 1 admin credentials verified (awaiting Vault PIN)',
      });
    }

    const token = signToken(user);
    return res.json({ token, user: user.toJSON() });
  } catch (err) {
    next(err);
  }
}

export async function logout(req, res, next) {
  try {
    req.user.tokenVersion = (req.user.tokenVersion || 0) + 1;
    await req.user.save();
    if (req.user.role === 'admin') {
      await logSecurityEvent(req, {
        action: 'SESSION_REVOKED',
        outcome: 'success',
        actor: req.user,
        details: 'Admin logged out and server session token revoked',
      });
    }
    return res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req, res) {
  return res.json({ user: req.user });
}

export async function verifyAdminPin(req, res, next) {
  try {
    const limitStatus = pinLimiter.check(req);
    if (!limitStatus.allowed) {
      await logSecurityEvent(req, {
        action: 'RATE_LIMITED',
        outcome: 'blocked',
        actor: req.user,
        details: `Admin PIN locked for ${limitStatus.retryAfterSeconds}s`,
      });
      return res.status(429).json({
        message: `${limitStatus.message} Retry in ${limitStatus.retryAfterSeconds}s.`,
        retryAfterSeconds: limitStatus.retryAfterSeconds,
      });
    }

    const pin = String(req.body?.pin || '').trim();
    if (!pin) {
      return res.status(400).json({ message: 'Security PIN is required.' });
    }

    const settings = await StoreSettings.findOne({ singletonKey: 'default' }).select('+adminPinHash');
    const pinHash = settings?.adminPinHash;
    const isValid = pinHash ? await bcrypt.compare(pin, pinHash) : false;

    if (!isValid) {
      pinLimiter.recordFailure(req);
      await logSecurityEvent(req, {
        action: 'VAULT_PIN_FAILED',
        outcome: 'blocked',
        actor: req.user,
        details: 'Incorrect Admin Security PIN submitted',
      });
      return res.status(401).json({ message: 'Invalid Admin Security PIN.' });
    }

    pinLimiter.clear(req);
    const timeoutMinutes = settings?.adminAutoLockMinutes || 15;
    const vaultPayload = signVaultToken(req.user, timeoutMinutes);

    await logSecurityEvent(req, {
      action: 'VAULT_UNLOCKED',
      outcome: 'success',
      actor: req.user,
      details: `Admin vault unlocked for ${vaultPayload.autoLockMinutes}m`,
    });

    return res.json({
      ...vaultPayload,
      isDefaultPin: !settings?.adminPinCustomized,
    });
  } catch (err) {
    next(err);
  }
}

export async function lockAdminVault(req, res, next) {
  try {
    await logSecurityEvent(req, {
      action: 'VAULT_LOCKED',
      outcome: 'success',
      actor: req.user,
      details: 'Admin manually locked security vault',
    });
    return res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

export async function updateAdminVaultSecurity(req, res, next) {
  try {
    const { currentPin, newPin, adminAutoLockMinutes } = req.body;
    const settings = await StoreSettings.findOne({ singletonKey: 'default' }).select('+adminPinHash');
    if (!settings) {
      return res.status(404).json({ message: 'Store settings not found.' });
    }

    let rotatedPin = false;
    if (newPin !== undefined && String(newPin).trim() !== '') {
      const cleanNew = String(newPin).trim();
      if (!/^\d{6,12}$/.test(cleanNew)) {
        return res.status(400).json({ message: 'New Security PIN must be 6 to 12 digits.' });
      }
      const cleanCurrent = String(currentPin || '').trim();
      if (!cleanCurrent || !(await bcrypt.compare(cleanCurrent, settings.adminPinHash || ''))) {
        await logSecurityEvent(req, {
          action: 'VAULT_PIN_FAILED',
          outcome: 'blocked',
          actor: req.user,
          details: 'Wrong current PIN when attempting PIN rotation',
        });
        return res.status(401).json({ message: 'Current Security PIN is incorrect.' });
      }
      settings.adminPinHash = await bcrypt.hash(cleanNew, 10);
      settings.adminPinCustomized = true;
      rotatedPin = true;
    }

    if (adminAutoLockMinutes !== undefined) {
      const mins = Number(adminAutoLockMinutes);
      if (!Number.isFinite(mins) || mins < 1 || mins > 120) {
        return res
          .status(400)
          .json({ message: 'Auto-lock timeout must be between 1 and 120 minutes.' });
      }
      settings.adminAutoLockMinutes = Math.round(mins);
    }

    await settings.save();

    if (rotatedPin) {
      req.user.tokenVersion = (req.user.tokenVersion || 0) + 1;
      await req.user.save();
    }

    const token = signToken(req.user);
    const vaultPayload = signVaultToken(req.user, settings.adminAutoLockMinutes);

    await logSecurityEvent(req, {
      action: rotatedPin ? 'VAULT_PIN_CHANGED' : 'VAULT_POLICY_UPDATED',
      outcome: 'success',
      actor: req.user,
      details: rotatedPin
        ? `PIN rotated & prior tokens revoked (idle lock ${settings.adminAutoLockMinutes}m)`
        : `Idle auto-lock updated to ${settings.adminAutoLockMinutes}m`,
    });

    return res.json({
      token,
      ...vaultPayload,
      isDefaultPin: !settings.adminPinCustomized,
    });
  } catch (err) {
    next(err);
  }
}

function maskEmail(email) {
  const clean = String(email || '').trim();
  if (!clean.includes('@')) return clean ? '***' : '';
  const [local, domain] = clean.split('@');
  const head = local.slice(0, Math.min(2, local.length));
  return `${head}***@${domain}`;
}

function maskIp(ip) {
  const clean = String(ip || '').trim();
  if (!clean || clean === 'unknown') return '';
  if (clean.includes(':')) return '::*';
  const parts = clean.split('.');
  return parts.length === 4 ? `${parts[0]}.${parts[1]}.*.*` : '***';
}

export async function getAdminSecurityOverview(_req, res, next) {
  try {
    const [settings, rawLogs] = await Promise.all([
      StoreSettings.findOne({ singletonKey: 'default' }),
      AdminAuditLog.find().sort({ createdAt: -1 }).limit(50).lean(),
    ]);
    const logs = rawLogs.map((entry) => ({
      ...entry,
      actorEmail: maskEmail(entry.actorEmail),
      ip: maskIp(entry.ip),
    }));
    return res.json({
      autoLockMinutes: settings?.adminAutoLockMinutes || 15,
      isDefaultPin: !settings?.adminPinCustomized,
      logs,
    });
  } catch (err) {
    next(err);
  }
}
