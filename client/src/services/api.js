const RAW_API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const API_PREFIX = RAW_API_BASE ? `${RAW_API_BASE}/api` : '/api';

export function resolveMediaUrl(url) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url;
  if (url.startsWith('/uploads') && RAW_API_BASE) {
    return `${RAW_API_BASE}${url}`;
  }
  return url;
}

function getStoredToken() {
  return localStorage.getItem('kv_token') || '';
}

function getStoredVaultToken() {
  return sessionStorage.getItem('kv_admin_vault') || '';
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const vaultToken = getStoredVaultToken();
  const headers = { ...(options.headers || {}) };

  const isFormData = options.body instanceof FormData;
  if (!isFormData && options.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (vaultToken) {
    headers['X-Admin-Vault'] = vaultToken;
  }

  const res = await fetch(`${API_PREFIX}${path}`, {
    ...options,
    headers,
    body: isFormData
      ? options.body
      : options.body !== undefined && typeof options.body !== 'string'
        ? JSON.stringify(options.body)
        : options.body,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 423) {
      sessionStorage.removeItem('kv_admin_vault');
      sessionStorage.removeItem('kv_admin_vault_meta');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('kv:vault-locked'));
      }
    }
    const error = new Error(data.message || `Request failed (${res.status})`);
    error.status = res.status;
    error.code = data.code;
    error.retryAfterSeconds = data.retryAfterSeconds;
    throw error;
  }
  return data;
}

export const authApi = {
  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request('/auth/me'),
  verifyAdminPin: (pin) => request('/auth/admin/verify-pin', { method: 'POST', body: { pin } }),
  lockAdminVault: () => request('/auth/admin/lock', { method: 'POST' }),
  updateAdminSecurity: (payload) =>
    request('/auth/admin/security', { method: 'POST', body: payload }),
};

export const settingsApi = {
  getPublic: () => request('/settings/public'),
  getAdmin: () => request('/settings/admin'),
  update: (payload) => request('/settings', { method: 'PUT', body: payload }),
  undo: (section) => request('/settings/undo', { method: 'POST', body: { section } }),
};

export const productsApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== '' && val !== null) {
        qs.set(key, String(val));
      }
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/products${suffix}`);
  },
  categories: (includeInactive = false) =>
    request(`/products/categories${includeInactive ? '?includeInactive=true' : ''}`),
  get: (id) => request(`/products/${id}`),
  autofill: (name) => request('/products/autofill', { method: 'POST', body: { name } }),
  generate3d: (payload) => request('/products/generate-3d', { method: 'POST', body: payload }),
  create: (payload) => request('/products', { method: 'POST', body: payload }),
  update: (id, payload) => request(`/products/${id}`, { method: 'PUT', body: payload }),
  updateStock: (id, payload) => request(`/products/${id}/stock`, { method: 'PATCH', body: payload }),
  remove: (id) => request(`/products/${id}`, { method: 'DELETE' }),
  addReview: (id, payload) => request(`/products/${id}/reviews`, { method: 'POST', body: payload }),
  deleteReview: (id, reviewId) => request(`/products/${id}/reviews/${reviewId}`, { method: 'DELETE' }),
};

export const cartApi = {
  get: () => request('/cart'),
  update: (payload) => request('/cart', { method: 'PUT', body: payload }),
  merge: (payload) => request('/cart/merge', { method: 'POST', body: payload }),
  clear: () => request('/cart', { method: 'DELETE' }),
  getWishlist: () => request('/wishlist'),
  toggleWishlist: (productId) => request(`/wishlist/${productId}`, { method: 'POST' }),
};

export const ordersApi = {
  create: (payload) => request('/orders', { method: 'POST', body: payload }),
  myOrders: () => request('/orders/my'),
  get: (id) => request(`/orders/${id}`),
  cancel: (id, reason = '') => request(`/orders/${id}/cancel`, { method: 'PATCH', body: { reason } }),
  trackPublic: (orderNumber, contact) => {
    const qs = new URLSearchParams({ orderNumber, contact });
    return request(`/orders/track?${qs.toString()}`);
  },
  adminList: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v && v !== 'All') qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/orders${suffix}`);
  },
  adminUpdateStatus: (id, payload) =>
    request(`/orders/${id}/status`, { method: 'PATCH', body: payload }),
  createPaymentSession: (payload) =>
    request('/orders/payment-session', { method: 'POST', body: payload }),
  getPaymentSession: (sessionId) => request(`/orders/payment-session/${sessionId}`),
  listActivePaymentSessions: () => request('/orders/payment-sessions/active'),
  confirmPaymentSession: (sessionId, utrRef = '') =>
    request(`/orders/payment-session/${sessionId}/confirm`, {
      method: 'POST',
      body: { utrRef },
    }),
};

export const promotionsApi = {
  listActive: () => request('/promotions/active'),
  validate: (code, subtotal) =>
    request('/promotions/validate', { method: 'POST', body: { code, subtotal } }),
  adminList: () => request('/promotions'),
  create: (payload) => request('/promotions', { method: 'POST', body: payload }),
  update: (id, payload) => request(`/promotions/${id}`, { method: 'PUT', body: payload }),
  toggle: (id) => request(`/promotions/${id}/toggle`, { method: 'PATCH' }),
  remove: (id) => request(`/promotions/${id}`, { method: 'DELETE' }),
};

export const adminApi = {
  uploadImage: (file, folder = 'products') => {
    const formData = new FormData();
    formData.append('folder', folder);
    formData.append('image', file);
    return request('/upload', { method: 'POST', body: formData });
  },
  fetchImageFromUrl: (url) =>
    request('/upload/fetch-url', { method: 'POST', body: { url } }),
  listUsers: () => request('/users'),
  getCustomerOrders: (id) => request(`/users/${id}/orders`),
  updateUser: (id, payload) => request(`/users/${id}`, { method: 'PATCH', body: payload }),
  getAnalytics: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.date) qs.set('date', params.date);
    if (params.range) qs.set('range', params.range);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/analytics${suffix}`);
  },
  listSubscribers: () => request('/newsletter'),
  subscribeNewsletter: (email) =>
    request('/newsletter/subscribe', { method: 'POST', body: { email } }),
  getSecurityOverview: () => request('/admin/security/overview'),
};
