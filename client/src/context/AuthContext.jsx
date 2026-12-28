import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, cartApi } from '../services/api';

const AuthContext = createContext(null);

const VAULT_KEY = 'kv_admin_vault';
const VAULT_META_KEY = 'kv_admin_vault_meta';

function readInitialVaultState() {
  const token = sessionStorage.getItem(VAULT_KEY) || '';
  if (!token) return { token: '', meta: null };
  try {
    const meta = JSON.parse(sessionStorage.getItem(VAULT_META_KEY) || 'null');
    if (meta?.expiresAt && new Date(meta.expiresAt).getTime() <= Date.now()) {
      sessionStorage.removeItem(VAULT_KEY);
      sessionStorage.removeItem(VAULT_META_KEY);
      return { token: '', meta: null };
    }
    return { token, meta };
  } catch {
    return { token, meta: null };
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [wishlist, setWishlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [vaultState, setVaultState] = useState(() => readInitialVaultState());

  const clearVaultStorage = useCallback(() => {
    sessionStorage.removeItem(VAULT_KEY);
    sessionStorage.removeItem(VAULT_META_KEY);
    setVaultState({ token: '', meta: null });
  }, []);

  const loadWishlist = useCallback(async () => {
    try {
      const data = await cartApi.getWishlist();
      setWishlist(data.wishlist || []);
    } catch {
      setWishlist([]);
    }
  }, []);

  const hydrateUser = useCallback(async () => {
    const token = localStorage.getItem('kv_token');
    if (!token) {
      setUser(null);
      setWishlist([]);
      clearVaultStorage();
      setLoading(false);
      return;
    }

    try {
      const data = await authApi.me();
      setUser(data.user);
      if (data.user?.role !== 'admin') {
        clearVaultStorage();
      }
      await loadWishlist();
    } catch {
      localStorage.removeItem('kv_token');
      clearVaultStorage();
      setUser(null);
      setWishlist([]);
    } finally {
      setLoading(false);
    }
  }, [clearVaultStorage, loadWishlist]);

  useEffect(() => {
    hydrateUser();
  }, [hydrateUser]);

  useEffect(() => {
    function onVaultLocked() {
      clearVaultStorage();
    }
    window.addEventListener('kv:vault-locked', onVaultLocked);
    return () => window.removeEventListener('kv:vault-locked', onVaultLocked);
  }, [clearVaultStorage]);

  const applyVaultPayload = useCallback((payload) => {
    const meta = {
      expiresAt: payload.expiresAt,
      autoLockMinutes: payload.autoLockMinutes || 15,
      isDefaultPin: Boolean(payload.isDefaultPin),
    };
    sessionStorage.setItem(VAULT_KEY, payload.vaultToken);
    sessionStorage.setItem(VAULT_META_KEY, JSON.stringify(meta));
    setVaultState({ token: payload.vaultToken, meta });
  }, []);

  const login = useCallback(
    async (credentials) => {
      const data = await authApi.login(credentials);
      localStorage.setItem('kv_token', data.token);
      clearVaultStorage();
      setUser(data.user);
      await loadWishlist();
      return data.user;
    },
    [clearVaultStorage, loadWishlist]
  );

  const register = useCallback(
    async (payload) => {
      const data = await authApi.register(payload);
      localStorage.setItem('kv_token', data.token);
      clearVaultStorage();
      setUser(data.user);
      await loadWishlist();
      return data.user;
    },
    [clearVaultStorage, loadWishlist]
  );

  const unlockAdminVault = useCallback(
    async (pin) => {
      const payload = await authApi.verifyAdminPin(pin);
      applyVaultPayload(payload);
      return payload;
    },
    [applyVaultPayload]
  );

  const lockAdminVault = useCallback(async () => {
    try {
      if (localStorage.getItem('kv_token')) {
        await authApi.lockAdminVault();
      }
    } catch {
      // Proceed with immediate local vault clear even if offline
    } finally {
      clearVaultStorage();
    }
  }, [clearVaultStorage]);

  const updateVaultSession = useCallback(
    (payload) => {
      if (payload?.token) {
        localStorage.setItem('kv_token', payload.token);
      }
      if (payload?.vaultToken) {
        applyVaultPayload(payload);
      }
    },
    [applyVaultPayload]
  );

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem('kv_token')) {
        await authApi.logout();
      }
    } catch {
      // Always finish client session teardown
    } finally {
      localStorage.removeItem('kv_token');
      clearVaultStorage();
      setUser(null);
      setWishlist([]);
    }
  }, [clearVaultStorage]);

  const toggleWishlist = useCallback(
    async (productId) => {
      if (!user) {
        const err = new Error('Please log in to save items to your wishlist.');
        err.requiresAuth = true;
        throw err;
      }
      const data = await cartApi.toggleWishlist(productId);
      setWishlist(data.wishlist || []);
      return data.added;
    },
    [user]
  );

  const isInWishlist = useCallback(
    (productId) => wishlist.some((p) => (p._id || p) === productId),
    [wishlist]
  );

  const isVaultUnlocked = Boolean(
    user?.role === 'admin' &&
      vaultState.token &&
      (!vaultState.meta?.expiresAt ||
        new Date(vaultState.meta.expiresAt).getTime() > Date.now())
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isAdmin: user?.role === 'admin',
        isVaultUnlocked,
        vaultMeta: vaultState.meta,
        loading,
        wishlist,
        login,
        register,
        logout,
        unlockAdminVault,
        lockAdminVault,
        updateVaultSession,
        toggleWishlist,
        isInWishlist,
        refreshWishlist: loadWishlist,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
