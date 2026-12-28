import { ArrowLeft, KeyRound, Lock, LogOut, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { PasswordInput } from '../common/PasswordInput';

/**
 * 2nd-step Admin Security PIN Gate shown to authenticated admins before unlocking /admin.
 */
export function AdminVaultGate() {
  const { unlockAdminVault, logout } = useAuth();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleUnlock(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await unlockAdminVault(pin);
      setPin('');
    } catch (err) {
      setError(err.message || 'Invalid Security PIN.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="admin-aurora-shell relative min-h-screen flex items-center justify-center px-4 py-12 overflow-hidden">
      {/* Ambient Aurora Mesh */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-36 left-1/4 h-96 w-96 rounded-full bg-indigo-600/20 blur-[120px]" />
        <div className="absolute bottom-0 right-1/4 h-96 w-96 rounded-full bg-cyan-500/15 blur-[130px]" />
      </div>

      <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/12 bg-[#0B101E]/85 backdrop-blur-2xl p-8 shadow-[0_32px_80px_rgba(0,0,0,0.65)] text-slate-100">
        <div className="flex items-center justify-between mb-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 font-mono-tabular text-[10px] font-bold uppercase tracking-widest text-indigo-200">
            <ShieldCheck className="h-3.5 w-3.5 text-cyan-300" />
            2-Step Vault Verification
          </span>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-indigo-300">
            <Lock className="h-4 w-4" />
          </span>
        </div>

        <h1 className="font-display text-4xl font-black uppercase tracking-tight text-white mb-2">
          Admin Vault Locked
        </h1>
        <p className="text-xs text-slate-400 leading-relaxed mb-6">
          Administrator session active. Enter your server-configured Security PIN to unlock console
          controls and elevated API access.
        </p>

        <form onSubmit={handleUnlock} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1.5">
              Security PIN
            </label>
            <PasswordInput
              required
              autoFocus
              inputMode="numeric"
              autoComplete="one-time-code"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Enter 6-12 digit PIN"
              buttonClassName="text-slate-400 hover:text-white"
              className="w-full rounded-2xl border border-white/15 bg-[#070B16] px-4 py-3 text-sm font-mono-tabular tracking-[0.25em] text-white placeholder:tracking-normal placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !pin.trim()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500 px-5 py-3 text-xs font-extrabold uppercase tracking-widest text-white shadow-[0_12px_30px_rgba(99,102,241,0.35)] hover:brightness-110 disabled:opacity-50 transition cursor-pointer"
          >
            <KeyRound className="h-4 w-4" />
            {submitting ? 'Verifying PIN...' : 'Unlock Admin Console'}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-between gap-3 text-xs">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-slate-400 hover:text-white transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Storefront
          </Link>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 text-rose-300 hover:text-rose-200 font-semibold cursor-pointer transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
