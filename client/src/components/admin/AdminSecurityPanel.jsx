import { KeyRound, Lock, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { adminApi, authApi } from '../../services/api';
import { PasswordInput } from '../common/PasswordInput';

const OUTCOME_BADGE = {
  success: 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200',
  blocked: 'bg-rose-500/15 border-rose-400/35 text-rose-200',
  warning: 'bg-amber-400/15 border-amber-400/30 text-amber-200',
};

/**
 * Security Vault policy controls (PIN rotation, idle auto-lock) & live Security Audit Log
 * embedded cleanly at the bottom of Admin Settings.
 */
export function AdminSecurityPanel() {
  const { updateVaultSession, lockAdminVault } = useAuth();
  const [autoLockMinutes, setAutoLockMinutes] = useState(15);
  const [isDefaultPin, setIsDefaultPin] = useState(true);
  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(true);

  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const loadSecurityOverview = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const data = await adminApi.getSecurityOverview();
      setAutoLockMinutes(data.autoLockMinutes || 15);
      setIsDefaultPin(Boolean(data.isDefaultPin));
      setLogs(data.logs || []);
    } catch {
      // Keep graceful empty state
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  useEffect(() => {
    loadSecurityOverview();
  }, [loadSecurityOverview]);

  async function handleSaveSecurity(e) {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    setSaving(true);
    try {
      const payload = { adminAutoLockMinutes: Number(autoLockMinutes) };
      if (newPin.trim()) {
        payload.currentPin = currentPin;
        payload.newPin = newPin.trim();
      }
      const res = await authApi.updateAdminSecurity(payload);
      updateVaultSession(res);
      setCurrentPin('');
      setNewPin('');
      setFeedback({
        type: 'success',
        text: payload.newPin
          ? 'Security PIN rotated and previous session tokens revoked.'
          : 'Auto-lock security policy updated.',
      });
      await loadSecurityOverview();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to update security settings.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="admin-section-card rounded-2xl border p-6 space-y-5 shadow-[0_20px_50px_rgba(0,0,0,0.4)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-cyan-300" />
          <h2 className="text-lg font-extrabold tracking-tight text-white">
            Admin Security Vault & Audit Log
          </h2>
          {isDefaultPin ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 border border-amber-400/35 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-200">
              <ShieldAlert className="h-3 w-3" />
              Default PIN Active
            </span>
          ) : (
            <span className="rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-200">
              Custom PIN Set
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={lockAdminVault}
          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-400/15 px-3.5 py-1.5 text-[11px] font-bold uppercase text-amber-200 hover:bg-amber-400/25 cursor-pointer transition"
        >
          <Lock className="h-3.5 w-3.5" />
          Lock Vault Now
        </button>
      </div>

      <form onSubmit={handleSaveSecurity} className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">
            Idle Auto-Lock Timeout
          </label>
          <select
            value={autoLockMinutes}
            onChange={(e) => setAutoLockMinutes(Number(e.target.value))}
            className="w-full rounded-2xl border px-4 py-2.5 text-sm font-semibold"
          >
            <option value={5}>5 Minutes (Strict)</option>
            <option value={15}>15 Minutes (Recommended)</option>
            <option value={30}>30 Minutes</option>
            <option value={60}>60 Minutes</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">
            Current Security PIN (for PIN change)
          </label>
          <PasswordInput
            inputMode="numeric"
            value={currentPin}
            onChange={(e) => setCurrentPin(e.target.value)}
            placeholder="Enter current PIN"
            buttonClassName="text-slate-400 hover:text-white"
            className="w-full rounded-2xl border px-4 py-2.5 text-sm font-mono-tabular"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">
            New Security PIN (6-12 digits)
          </label>
          <PasswordInput
            inputMode="numeric"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value)}
            placeholder="Leave blank to keep PIN"
            buttonClassName="text-slate-400 hover:text-white"
            className="w-full rounded-2xl border px-4 py-2.5 text-sm font-mono-tabular"
          />
        </div>

        <div className="md:col-span-3 flex flex-wrap items-center justify-between gap-3 pt-1">
          {feedback.text ? (
            <p
              className={`text-xs font-semibold ${
                feedback.type === 'error' ? 'text-rose-300' : 'text-emerald-300'
              }`}
            >
              {feedback.text}
            </p>
          ) : (
            <p className="text-xs text-slate-400">
              Rotating your Security PIN immediately revokes older Admin tokens across devices.
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-5 py-2.5 text-xs font-bold uppercase text-white hover:brightness-110 cursor-pointer disabled:opacity-50 transition"
          >
            <KeyRound className="h-3.5 w-3.5" />
            {saving ? 'Updating...' : 'Update Security Policy'}
          </button>
        </div>
      </form>

      {/* Audit Activity Feed */}
      <div className="pt-3 border-t border-white/[0.08] space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Recent Security Audit Events ({logs.length})
          </h3>
          <button
            type="button"
            onClick={loadSecurityOverview}
            disabled={loadingLogs}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-semibold text-slate-300 hover:bg-white/[0.08] cursor-pointer"
          >
            <RefreshCw className={`h-3 w-3 ${loadingLogs ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="max-h-64 overflow-y-auto rounded-2xl border border-white/[0.07] bg-[#070B16]/80 divide-y divide-white/[0.06]">
          {logs.length === 0 ? (
            <p className="p-4 text-xs text-slate-400 text-center">No security events recorded yet.</p>
          ) : (
            logs.map((entry) => (
              <div
                key={entry._id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono-tabular text-[10px] font-bold uppercase ${
                      OUTCOME_BADGE[entry.outcome] || OUTCOME_BADGE.success
                    }`}
                  >
                    {entry.action}
                  </span>
                  <span className="text-slate-200 truncate">{entry.details || entry.action}</span>
                </div>
                <div className="flex items-center gap-3 font-mono-tabular text-[10px] text-slate-400">
                  {entry.actorEmail && <span>{entry.actorEmail}</span>}
                  {entry.ip && <span>{entry.ip}</span>}
                  <span>{new Date(entry.createdAt).toLocaleString()}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
