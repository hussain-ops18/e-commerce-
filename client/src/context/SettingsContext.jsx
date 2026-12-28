import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { settingsApi } from '../services/api';

const DEFAULT_SETTINGS = {
  storeName: 'KARTVAULT',
  tagline: 'CURATED DROPS. REAL STOCK. FAST TRACKING.',
  logoUrl: '',
  currencyCode: 'INR',
  currencySymbol: '₹',
  shippingFee: 49,
  freeShippingThreshold: 499,
  enableCOD: true,
  enableUPI: true,
  upiId: '',
  upiPayUrl: '',
  upiQrCodeUrl: '',
  upiMerchantName: '',
  upiQrMode: 'auto',
  bundleEnabled: true,
  bundleTitle: 'BUILD YOUR 3 PACK',
  bundleSize: 3,
  bundleDiscountAmount: 100,
  heroHeading: 'FEATURED DROPS',
  catalogHeading: 'GRAB YOUR PICK',
  carouselHeading: 'PICK YOUR FAVORITE',
  newsletterHeading: 'FIRST DIBS ON NEW DROPS',
  ai3dProvider: 'auto',
  storyChapters: [],
  faqs: [],
};

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [canUndoSections, setCanUndoSections] = useState([]);
  const [ai3dConfigured, setAi3dConfigured] = useState({
    hfToken: false,
    tripoApiKey: false,
    meshyApiKey: false,
  });
  const [loading, setLoading] = useState(true);

  const refreshSettings = useCallback(async () => {
    try {
      const data = await settingsApi.getPublic();
      if (data.settings) {
        setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
      }
    } catch {
      // Keep default fallback if backend is starting
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshAdminSettings = useCallback(async () => {
    try {
      const data = await settingsApi.getAdmin();
      if (data.settings) {
        setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
      }
      setCanUndoSections(data.canUndoSections || []);
      if (data.ai3dConfigured) setAi3dConfigured(data.ai3dConfigured);
    } catch {
      // Ignore if not admin
    }
  }, []);

  const updateSettingsSection = useCallback(async (patch) => {
    const data = await settingsApi.update(patch);
    if (data.settings) {
      setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
    }
    if (Array.isArray(data.canUndoSections)) {
      setCanUndoSections(data.canUndoSections);
    }
    if (data.ai3dConfigured) setAi3dConfigured(data.ai3dConfigured);
    return data;
  }, []);

  const undoSettingsSection = useCallback(async (section) => {
    const data = await settingsApi.undo(section);
    if (data.settings) {
      setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
    }
    if (Array.isArray(data.canUndoSections)) {
      setCanUndoSections(data.canUndoSections);
    }
    if (data.ai3dConfigured) setAi3dConfigured(data.ai3dConfigured);
    return data;
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  const formatPrice = useCallback(
    (amount) => {
      const num = Number(amount || 0);
      const formatted = Number.isInteger(num) ? num.toLocaleString('en-IN') : num.toFixed(2);
      return `${settings.currencySymbol || '₹'}${formatted}`;
    },
    [settings.currencySymbol]
  );

  return (
    <SettingsContext.Provider
      value={{
        settings,
        setSettings,
        canUndoSections,
        ai3dConfigured,
        loading,
        refreshSettings,
        refreshAdminSettings,
        updateSettingsSection,
        undoSettingsSection,
        formatPrice,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
