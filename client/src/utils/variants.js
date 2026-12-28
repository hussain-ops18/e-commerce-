export const PRESET_SIZE_LABELS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

export const COLOR_SWATCH_PRESETS = [
  { name: 'Red', hex: '#DC2626' },
  { name: 'Blue', hex: '#2563EB' },
  { name: 'Black', hex: '#141210' },
  { name: 'White', hex: '#F9FAFB' },
  { name: 'Green', hex: '#16A34A' },
  { name: 'Yellow', hex: '#EAB308' },
];

const EXTRA_COLOR_HEX = {
  navy: '#1E3A8A',
  grey: '#6B7280',
  gray: '#6B7280',
  pink: '#EC4899',
  purple: '#7C3AED',
  orange: '#EA580C',
  brown: '#78350F',
  beige: '#D6D3C9',
  cream: '#FEF3C7',
  maroon: '#7F1D1D',
  olive: '#4D7C0F',
  teal: '#0D9488',
  gold: '#CA8A04',
  silver: '#9CA3AF',
  khaki: '#A3A380',
};

export function inferColorHex(name = '') {
  const key = String(name || '').trim().toLowerCase();
  if (!key) return '#6B7280';
  const preset = COLOR_SWATCH_PRESETS.find((p) => p.name.toLowerCase() === key);
  if (preset) return preset.hex;
  return EXTRA_COLOR_HEX[key] || '#6B7280';
}

export function getVariantStock(product, selectedSize = '', selectedColor = '') {
  if (!product) return 0;
  let cap = Number(product.stock ?? 0);

  if (selectedSize && Array.isArray(product.sizes) && product.sizes.length > 0) {
    const match = product.sizes.find(
      (s) => (s.label || '').toLowerCase() === String(selectedSize).toLowerCase()
    );
    cap = Math.min(cap, Number(match ? match.quantity : 0));
  }

  if (selectedColor && Array.isArray(product.colors) && product.colors.length > 0) {
    const match = product.colors.find(
      (c) => (c.name || '').toLowerCase() === String(selectedColor).toLowerCase()
    );
    cap = Math.min(cap, Number(match ? match.quantity : 0));
  }

  return Math.max(0, cap);
}

export function resolveDefaultVariants(product) {
  const sizes = Array.isArray(product?.sizes) ? product.sizes : [];
  const colors = Array.isArray(product?.colors) ? product.colors : [];

  const firstSize = sizes.find((s) => Number(s.quantity) > 0) || sizes[0];
  const firstColor = colors.find((c) => Number(c.quantity) > 0) || colors[0];

  return {
    selectedSize: firstSize?.label || '',
    selectedColor: firstColor?.name || '',
  };
}

export function getCartLineKey(entry) {
  const pid = entry?.product?._id || entry?.product || '';
  const size = String(entry?.selectedSize || '').trim();
  const color = String(entry?.selectedColor || '').trim();
  return `${pid}::${size}::${color}`;
}

export function normalizeVariantsPayload(sizes = [], colors = []) {
  const cleanSizes = (Array.isArray(sizes) ? sizes : [])
    .map((s) => ({
      label: String(s?.label || '').trim(),
      quantity: Math.max(0, Math.floor(Number(s?.quantity) || 0)),
    }))
    .filter((s) => s.label.length > 0);

  const cleanColors = (Array.isArray(colors) ? colors : [])
    .map((c) => ({
      name: String(c?.name || '').trim(),
      hex: String(c?.hex || '').trim() || inferColorHex(c?.name),
      quantity: Math.max(0, Math.floor(Number(c?.quantity) || 0)),
    }))
    .filter((c) => c.name.length > 0);

  return { sizes: cleanSizes, colors: cleanColors };
}
