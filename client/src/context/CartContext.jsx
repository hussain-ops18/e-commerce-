import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { cartApi } from '../services/api';
import { getCartLineKey, getVariantStock, resolveDefaultVariants } from '../utils/variants';
import { useAuth } from './AuthContext';
import { useSettings } from './SettingsContext';

const GUEST_CART_KEY = 'kv_guest_cart';

function readGuestCart() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return { items: [], bundles: [] };
    const parsed = JSON.parse(raw);
    return {
      items: Array.isArray(parsed.items) ? parsed.items : [],
      bundles: Array.isArray(parsed.bundles) ? parsed.bundles : [],
    };
  } catch {
    return { items: [], bundles: [] };
  }
}

function writeGuestCart(cart) {
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart));
}

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const { settings } = useSettings();
  const [items, setItems] = useState([]);
  const [bundles, setBundles] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const prevUserIdRef = useRef(null);

  const serializeForApi = useCallback((nextItems, nextBundles) => {
    return {
      items: nextItems.map((i) => ({
        product: i.product?._id || i.product,
        selectedSize: i.selectedSize || '',
        selectedColor: i.selectedColor || '',
        quantity: i.quantity,
      })),
      bundles: nextBundles.map((b) => ({
        bundleId: b.bundleId,
        products: b.products.map((p) => p?._id || p),
        quantity: b.quantity,
      })),
    };
  }, []);

  // Load cart on mount or auth change (merging guest cart when logging in)
  useEffect(() => {
    if (authLoading) return;

    let cancelled = false;

    async function syncOnAuthChange() {
      if (!user) {
        if (prevUserIdRef.current) {
          // User logged out
          setItems([]);
          setBundles([]);
          prevUserIdRef.current = null;
        } else {
          const guest = readGuestCart();
          if (!cancelled) {
            setItems(guest.items);
            setBundles(guest.bundles);
          }
        }
        return;
      }

      setSyncing(true);
      try {
        const guest = readGuestCart();
        let data;
        if (guest.items.length > 0 || guest.bundles.length > 0) {
          data = await cartApi.merge(serializeForApi(guest.items, guest.bundles));
          localStorage.removeItem(GUEST_CART_KEY);
        } else {
          data = await cartApi.get();
        }
        if (!cancelled && data?.cart) {
          setItems(data.cart.items || []);
          setBundles(data.cart.bundles || []);
          prevUserIdRef.current = user._id;
        }
      } catch {
        // Keep current state cleanly
      } finally {
        if (!cancelled) setSyncing(false);
      }
    }

    syncOnAuthChange();
    return () => {
      cancelled = true;
    };
  }, [user, authLoading, serializeForApi]);

  const persistCart = useCallback(
    async (nextItems, nextBundles) => {
      setItems(nextItems);
      setBundles(nextBundles);

      if (!user) {
        writeGuestCart({ items: nextItems, bundles: nextBundles });
        return;
      }

      try {
        const data = await cartApi.update(serializeForApi(nextItems, nextBundles));
        if (data?.cart) {
          setItems(data.cart.items || []);
          setBundles(data.cart.bundles || []);
        }
      } catch {
        // Ignore transient sync error
      }
    },
    [user, serializeForApi]
  );

  const addItem = useCallback(
    async (product, qty = 1, openDrawer = true, variantSelection = null) => {
      const defaults = resolveDefaultVariants(product);
      const selectedSize =
        variantSelection?.selectedSize !== undefined
          ? variantSelection.selectedSize
          : defaults.selectedSize;
      const selectedColor =
        variantSelection?.selectedColor !== undefined
          ? variantSelection.selectedColor
          : defaults.selectedColor;
      const cap = getVariantStock(product, selectedSize, selectedColor);
      if (!product || cap <= 0) return;

      const targetKey = `${product._id}::${String(selectedSize || '').trim()}::${String(
        selectedColor || ''
      ).trim()}`;
      const existingIndex = items.findIndex((i) => getCartLineKey(i) === targetKey);
      const nextItems = [...items];

      if (existingIndex >= 0) {
        const currentQty = nextItems[existingIndex].quantity;
        nextItems[existingIndex] = {
          product,
          selectedSize,
          selectedColor,
          quantity: Math.min(cap, currentQty + qty),
        };
      } else {
        nextItems.push({
          product,
          selectedSize,
          selectedColor,
          quantity: Math.min(cap, Math.max(1, qty)),
        });
      }

      await persistCart(nextItems, bundles);
      if (openDrawer) setDrawerOpen(true);
    },
    [items, bundles, persistCart]
  );

  const updateItemQty = useCallback(
    async (lineKeyOrProductId, nextQty) => {
      const matchFn = (i) =>
        getCartLineKey(i) === lineKeyOrProductId ||
        (i.product?._id || i.product) === lineKeyOrProductId;
      const nextItems =
        nextQty <= 0
          ? items.filter((i) => !matchFn(i))
          : items.map((i) => {
              if (!matchFn(i)) return i;
              const maxStock = getVariantStock(
                i.product,
                i.selectedSize || '',
                i.selectedColor || ''
              );
              return { ...i, quantity: Math.min(maxStock || 99, Math.max(1, nextQty)) };
            });

      await persistCart(nextItems, bundles);
    },
    [items, bundles, persistCart]
  );

  const removeItem = useCallback(
    async (lineKeyOrProductId) => {
      const nextItems = items.filter(
        (i) =>
          getCartLineKey(i) !== lineKeyOrProductId &&
          (i.product?._id || i.product) !== lineKeyOrProductId
      );
      await persistCart(nextItems, bundles);
    },
    [items, bundles, persistCart]
  );

  const addBundle = useCallback(
    async (selectedProducts, openDrawer = true) => {
      if (!Array.isArray(selectedProducts) || selectedProducts.length === 0) return;
      const bundle = {
        bundleId: `bundle-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        products: selectedProducts,
        quantity: 1,
      };
      await persistCart(items, [...bundles, bundle]);
      if (openDrawer) setDrawerOpen(true);
    },
    [items, bundles, persistCart]
  );

  const removeBundle = useCallback(
    async (bundleId) => {
      const nextBundles = bundles.filter((b) => b.bundleId !== bundleId);
      await persistCart(items, nextBundles);
    },
    [items, bundles, persistCart]
  );

  const clearAll = useCallback(async () => {
    setItems([]);
    setBundles([]);
    localStorage.removeItem(GUEST_CART_KEY);
    if (user) {
      await cartApi.clear().catch(() => {});
    }
  }, [user]);

  const totals = useMemo(() => {
    const itemsSubtotal = items.reduce(
      (sum, entry) => sum + Number(entry.product?.price || 0) * entry.quantity,
      0
    );

    let bundlesRaw = 0;
    let bundleDiscount = 0;
    for (const b of bundles) {
      const singleSum = (b.products || []).reduce((acc, p) => acc + Number(p?.price || 0), 0);
      const disc = settings.bundleEnabled
        ? Math.min(Number(settings.bundleDiscountAmount || 0), singleSum)
        : 0;
      bundlesRaw += singleSum * (b.quantity || 1);
      bundleDiscount += disc * (b.quantity || 1);
    }

    const subtotal = itemsSubtotal + bundlesRaw;
    const discountedSubtotal = Math.max(0, subtotal - bundleDiscount);
    const hasAnything = items.length > 0 || bundles.length > 0;
    const shippingFee = !hasAnything
      ? 0
      : discountedSubtotal >= Number(settings.freeShippingThreshold || 0)
        ? 0
        : Number(settings.shippingFee || 0);
    const totalAmount = discountedSubtotal + shippingFee;
    const itemCount =
      items.reduce((acc, i) => acc + i.quantity, 0) +
      bundles.reduce((acc, b) => acc + (b.quantity || 1), 0);

    return {
      itemsSubtotal,
      bundlesRaw,
      subtotal,
      bundleDiscount,
      discountedSubtotal,
      shippingFee,
      totalAmount,
      itemCount,
      freeShippingRemaining: Math.max(0, Number(settings.freeShippingThreshold || 0) - discountedSubtotal),
    };
  }, [items, bundles, settings]);

  return (
    <CartContext.Provider
      value={{
        items,
        bundles,
        totals,
        syncing,
        drawerOpen,
        setDrawerOpen,
        addItem,
        updateItemQty,
        removeItem,
        addBundle,
        removeBundle,
        clearAll,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
