import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AdminQuickEditDrawer } from '../components/admin/AdminQuickEditDrawer';
import { ProductSpotlightModal } from '../components/common/ProductSpotlightModal';
import { BundleBuilder } from '../components/home/BundleBuilder';
import { CatalogGrid } from '../components/home/CatalogGrid';
import { FaqSection, FooterNewsletter } from '../components/home/FaqAndFooter';
import { HeroShowcase } from '../components/home/HeroShowcase';
import { HorizontalPicker } from '../components/home/HorizontalPicker';
import { PromotionsShowcase } from '../components/home/PromotionsShowcase';
import { StoryShowcase } from '../components/home/StoryShowcase';
import { productsApi, promotionsApi } from '../services/api';

export function HomePage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [quickEditTarget, setQuickEditTarget] = useState(null);
  const [inspectedProduct, setInspectedProduct] = useState(null);
  const location = useLocation();

  const loadStore = useCallback(async () => {
    try {
      const [prodData, catData, promoData] = await Promise.all([
        productsApi.list({ limit: 100 }),
        productsApi.categories(),
        promotionsApi.listActive().catch(() => ({ promotions: [] })),
      ]);
      setProducts(prodData.products || []);
      setCategories(catData.categories || []);
      setPromotions(promoData.promotions || []);
    } catch {
      // Keep empty gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStore();
  }, [loadStore]);

  useEffect(() => {
    if (!location.hash || loading) return;
    const target = document.getElementById(location.hash.slice(1));
    if (target) {
      setTimeout(() => target.scrollIntoView({ behavior: 'smooth' }), 80);
    }
  }, [location.hash, loading]);

  function handleProductSaved(updatedProduct) {
    setProducts((prev) =>
      prev.map((p) => (p._id === updatedProduct._id ? updatedProduct : p)).filter((p) => p.isActive)
    );
    loadStore();
  }

  return (
    <main>
      <HeroShowcase
        products={products}
        onQuickEdit={setQuickEditTarget}
        onInspectProduct={setInspectedProduct}
      />
      <PromotionsShowcase promotions={promotions} />
      <StoryShowcase products={products} onQuickEdit={setQuickEditTarget} />
      <CatalogGrid
        products={products}
        categories={categories}
        onQuickEdit={setQuickEditTarget}
        onInspectProduct={setInspectedProduct}
      />
      <BundleBuilder products={products} onQuickEdit={setQuickEditTarget} />
      <HorizontalPicker
        products={products}
        onQuickEdit={setQuickEditTarget}
        onInspectProduct={setInspectedProduct}
      />
      <FaqSection onQuickEdit={setQuickEditTarget} />
      <FooterNewsletter products={products} onQuickEdit={setQuickEditTarget} />

      <ProductSpotlightModal
        product={inspectedProduct}
        onClose={() => setInspectedProduct(null)}
        onQuickEdit={setQuickEditTarget}
      />

      <AdminQuickEditDrawer
        target={quickEditTarget}
        onClose={() => setQuickEditTarget(null)}
        onProductSaved={handleProductSaved}
      />
    </main>
  );
}
