import { Box } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';

/**
 * Renders the product cutout image identically to standard card thumbs, or
 * displays a clean 3D `.GLB` icon fallback when a product only has a `.glb` mesh.
 */
export function ProductThumbnail({
  src,
  hasModel = false,
  alt = 'Product',
  className = '',
  style,
  badgeClassName = 'text-white/90',
}) {
  const resolved = resolveMediaUrl(src);
  if (resolved) {
    return <img src={resolved} alt={alt} className={className} style={style} />;
  }

  if (hasModel) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1 select-none ${badgeClassName}`}
        style={style}
      >
        <Box className="h-6 w-6 stroke-[1.75]" />
        <span className="font-mono-tabular text-[9px] font-bold uppercase tracking-widest">
          3D .GLB
        </span>
      </div>
    );
  }

  return null;
}

export default ProductThumbnail;
