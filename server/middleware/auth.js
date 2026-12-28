import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { logSecurityEvent } from './security.js';

function getJwtSecret() {
  return process.env.JWT_SECRET || 'dev_fallback_secret_change_in_production';
}

function getVaultSecret() {
  return `${getJwtSecret()}:admin_vault`;
}

export function signToken(userOrId, tokenVersion = 0) {
  const id = typeof userOrId === 'object' && userOrId?._id ? userOrId._id : userOrId;
  const tv =
    typeof userOrId === 'object' && userOrId?.tokenVersion !== undefined
      ? userOrId.tokenVersion
      : tokenVersion;
  return jwt.sign({ id, tv }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

export function signVaultToken(user, timeoutMinutes = 15) {
  const mins = Math.min(120, Math.max(1, Number(timeoutMinutes) || 15));
  const expiresAt = new Date(Date.now() + mins * 60 * 1000).toISOString();
  const vaultToken = jwt.sign(
    {
      id: user._id,
      tv: user.tokenVersion || 0,
      scope: 'admin_vault',
    },
    getVaultSecret(),
    { expiresIn: `${mins}m` }
  );
  return { vaultToken, expiresAt, autoLockMinutes: mins };
}

/**
 * Verifies Bearer JWT token, ensures tokenVersion matches active user session,
 * and attaches the active user to req.user.
 */
export async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Authentication required. Please log in.' });
    }

    const token = authHeader.slice(7).trim();
    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({ message: 'User account no longer exists.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ message: 'Your account has been disabled by an administrator.' });
    }
    if ((decoded.tv ?? 0) !== (user.tokenVersion ?? 0)) {
      return res.status(401).json({ message: 'Session expired or revoked. Please log in again.' });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired authentication token.' });
  }
}

/**
 * Attaches req.user if a valid Bearer token is present, otherwise continues as guest.
 */
export async function optionalAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      const decoded = jwt.verify(token, getJwtSecret());
      const user = await User.findById(decoded.id);
      if (user && user.isActive && (decoded.tv ?? 0) === (user.tokenVersion ?? 0)) {
        req.user = user;
      }
    }
  } catch {
    // Ignore invalid optional tokens for public endpoints
  }
  next();
}

/**
 * Role-based access control middleware.
 */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required.' });
    }
    if (!roles.includes(req.user.role)) {
      logSecurityEvent(req, {
        action: 'FORBIDDEN_ACCESS',
        outcome: 'blocked',
        actor: req.user,
        details: `Attempted ${req.method} ${req.originalUrl}`,
      });
      return res.status(403).json({ message: 'Forbidden: insufficient permissions.' });
    }
    next();
  };
}

/**
 * Enforces the short-lived 2nd-Step Admin Security Vault token (X-Admin-Vault) on all admin routes.
 */
export function requireAdminVault(req, res, next) {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden: insufficient permissions.' });
    }
    const vaultHeader = String(req.headers['x-admin-vault'] || '').trim();
    if (!vaultHeader) {
      return res.status(423).json({
        message: 'Admin security vault locked. Please verify your Security PIN.',
        code: 'VAULT_LOCKED',
      });
    }

    const decoded = jwt.verify(vaultHeader, getVaultSecret());
    if (
      decoded.scope !== 'admin_vault' ||
      String(decoded.id) !== req.user._id.toString() ||
      (decoded.tv ?? 0) !== (req.user.tokenVersion ?? 0)
    ) {
      return res.status(423).json({
        message: 'Admin vault session expired or revoked. Re-verify Security PIN.',
        code: 'VAULT_LOCKED',
      });
    }
    next();
  } catch {
    return res.status(423).json({
      message: 'Admin vault session expired. Please re-enter Security PIN.',
      code: 'VAULT_LOCKED',
    });
  }
}
