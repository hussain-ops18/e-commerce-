import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { NotFoundPage } from '../../pages/NotFoundPage';
import { AdminVaultGate } from '../admin/AdminVaultGate';

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F0E8] flex items-center justify-center">
        <div className="text-xs font-mono-tabular uppercase tracking-widest text-[#141210]/60">
          Loading session...
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return children;
}

export function AdminRoute({ children }) {
  const { user, isAdmin, isVaultUnlocked, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#141210] flex items-center justify-center text-white">
        <div className="text-xs font-mono-tabular uppercase tracking-widest text-white/60">
          Verifying access...
        </div>
      </div>
    );
  }

  // Stealth 404 masking: guests and non-admin accounts see 404 instead of exposing Admin UI.
  if (!user || !isAdmin) {
    return <NotFoundPage />;
  }

  // Authenticated admins must pass 2nd-step server-verified Security PIN vault gate.
  if (!isVaultUnlocked) {
    return <AdminVaultGate />;
  }

  return children;
}
