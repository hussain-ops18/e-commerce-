import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { OceanAuthBackdrop } from '../components/auth/OceanAuthBackdrop';
import { PasswordInput } from '../components/common/PasswordInput';
import { useAuth } from '../context/AuthContext';

const GLASS_INPUT_CLASS =
  'w-full rounded-2xl border border-white/40 bg-[#031c2e]/50 px-4 py-3 text-sm text-white placeholder:text-cyan-100/70 backdrop-blur-md transition focus:border-cyan-200 focus:bg-[#031c2e]/65 focus:outline-none focus:ring-2 focus:ring-cyan-300/35';

const GLASS_LABEL_CLASS =
  'block text-xs font-semibold uppercase tracking-wider text-cyan-50/85 mb-1.5';

const GLASS_CTA_CLASS =
  'w-full rounded-full border border-white/50 bg-gradient-to-r from-cyan-300/90 via-sky-300/90 to-teal-200/90 px-5 py-3.5 text-sm font-bold uppercase tracking-widest text-[#042436] shadow-[0_12px_30px_rgba(34,211,238,0.38)] hover:from-cyan-200 hover:to-teal-100 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 transition cursor-pointer';

/**
 * Shared animated crystal-glass container suspended over the live looping underwater video.
 */
function OceanAuthShell({ eyebrow, title, subtitle, children }) {
  return (
    <div className="relative min-h-screen w-full overflow-hidden flex items-center justify-center px-4 pt-28 pb-16 text-white">
      <OceanAuthBackdrop />

      <div className="relative z-10 w-full max-w-md ocean-glass-enter">
        <div className="ocean-glass-float relative w-full rounded-[34px] border border-white/40 bg-[#05263b]/44 p-8 sm:p-10 backdrop-blur-2xl shadow-[0_32px_80px_rgba(3,34,54,0.68)] overflow-hidden">
          {/* Specular crystal water-rim reflection */}
          <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/85 to-transparent" />
          <div className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-cyan-200/20" />

          <div className="relative z-10">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.22em] text-cyan-200/95 mb-2">
              {eyebrow}
            </p>
            <h1 className="font-display text-5xl font-black uppercase leading-none text-white drop-shadow-[0_2px_12px_rgba(3,34,54,0.45)] mb-2">
              {title}
            </h1>
            {subtitle ? (
              <p className="text-xs text-cyan-50/80 mb-6">{subtitle}</p>
            ) : (
              <div className="mb-6" />
            )}

            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login({ email, password });
      navigate(user.role === 'admin' ? '/admin' : redirectTo);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <OceanAuthShell
      eyebrow="WELCOME BACK"
      title="Sign In"
      subtitle="Step back into your crystal-clear storefront workspace."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={GLASS_LABEL_CLASS}>Email</label>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={GLASS_INPUT_CLASS}
          />
        </div>

        <div>
          <label className={GLASS_LABEL_CLASS}>Password</label>
          <PasswordInput
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className={GLASS_INPUT_CLASS}
            buttonClassName="text-white/75 hover:text-white"
          />
        </div>

        {error && (
          <div className="rounded-xl border border-rose-300/45 bg-rose-500/25 px-3.5 py-2.5 text-xs font-medium text-rose-50 backdrop-blur-md">
            {error}
          </div>
        )}

        <button type="submit" disabled={submitting} className={GLASS_CTA_CLASS}>
          {submitting ? 'Signing In...' : 'Sign In'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-cyan-50/80">
        New here?{' '}
        <Link
          to="/register"
          className="font-bold text-white underline underline-offset-4 hover:text-cyan-200 transition"
        >
          Create Account
        </Link>
      </p>
    </OceanAuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register({ name, email, password });
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <OceanAuthShell
      eyebrow="JOIN THE DROP"
      title="Create Account"
      subtitle="Dive in to track orders, save favorites, and unlock offers."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={GLASS_LABEL_CLASS}>Full Name</label>
          <input
            type="text"
            required
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Rivera"
            className={GLASS_INPUT_CLASS}
          />
        </div>

        <div>
          <label className={GLASS_LABEL_CLASS}>Email</label>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={GLASS_INPUT_CLASS}
          />
        </div>

        <div>
          <label className={GLASS_LABEL_CLASS}>Password</label>
          <PasswordInput
            required
            minLength={6}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 6 characters"
            className={GLASS_INPUT_CLASS}
            buttonClassName="text-white/75 hover:text-white"
          />
        </div>

        {error && (
          <div className="rounded-xl border border-rose-300/45 bg-rose-500/25 px-3.5 py-2.5 text-xs font-medium text-rose-50 backdrop-blur-md">
            {error}
          </div>
        )}

        <button type="submit" disabled={submitting} className={GLASS_CTA_CLASS}>
          {submitting ? 'Creating Account...' : 'Create Account'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-cyan-50/80">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-bold text-white underline underline-offset-4 hover:text-cyan-200 transition"
        >
          Sign In
        </Link>
      </p>
    </OceanAuthShell>
  );
}
