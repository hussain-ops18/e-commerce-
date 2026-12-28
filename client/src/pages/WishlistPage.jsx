import { Heart, Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useSettings } from '../context/SettingsContext';
import { ProductThumbnail } from '../components/common/ProductThumbnail';

export function WishlistPage() {
  const { user, wishlist, toggleWishlist } = useAuth();
  const { addItem } = useCart();
  const { formatPrice } = useSettings();

  return (
    <div className="min-h-screen bg-[#F5F0E8] text-[#141210] pt-28 pb-20 px-4 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <h1 className="font-display text-5xl sm:text-7xl font-black uppercase leading-none mb-8">
          Saved Wishlist
        </h1>

        {!user ? (
          <div className="rounded-3xl bg-white border border-black/10 p-12 text-center">
            <Heart className="h-10 w-10 mx-auto text-black/30 mb-3" />
            <h2 className="font-display text-3xl font-black uppercase mb-2">
              Sign in to save favorites
            </h2>
            <p className="text-sm text-black/60 mb-6">
              Your wishlist syncs across sessions once you sign in.
            </p>
            <Link
              to="/login"
              className="inline-flex rounded-full bg-[#141210] text-white px-7 py-3 text-xs font-bold uppercase tracking-wider"
            >
              Sign In
            </Link>
          </div>
        ) : wishlist.length === 0 ? (
          <div className="rounded-3xl bg-white border border-black/10 p-12 text-center">
            <Heart className="h-10 w-10 mx-auto text-black/30 mb-3" />
            <h2 className="font-display text-3xl font-black uppercase mb-2">
              No saved products yet
            </h2>
            <Link
              to="/#shop-grid"
              className="mt-4 inline-flex rounded-full bg-[#141210] text-white px-7 py-3 text-xs font-bold uppercase tracking-wider"
            >
              Browse Catalog
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
            {wishlist.map((prod) => (
              <div
                key={prod._id}
                style={{ backgroundColor: prod.accentColor || '#B91C1C' }}
                className="rounded-[24px] p-5 text-white flex flex-col justify-between shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/products/${prod._id}`} className="font-display text-2xl font-black uppercase leading-none hover:underline">
                    {prod.name}
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(prod._id)}
                    className="rounded-full bg-black/25 p-2 hover:bg-black/45 cursor-pointer"
                    title="Remove"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <Link to={`/products/${prod._id}`} className="my-5 h-36 flex items-center justify-center">
                  <ProductThumbnail
                    src={prod.imageUrl}
                    hasModel={Boolean(prod.model3dUrl)}
                    alt={prod.name}
                    className="max-h-full object-contain drop-shadow"
                  />
                </Link>

                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular font-bold">{formatPrice(prod.price)}</span>
                  <button
                    type="button"
                    onClick={() => addItem(prod, 1)}
                    disabled={prod.stock <= 0}
                    className="inline-flex items-center gap-1 rounded-full bg-white text-[#141210] hover:bg-[#FACC15] px-3.5 py-1.5 text-xs font-extrabold uppercase cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
