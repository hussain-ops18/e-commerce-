import { useRef, useState } from 'react';

/**
 * Interactive 3D perspective stage supporting continuous 360° turntable rotation
 * (pausing smoothly on hover for pointer-driven tilt) + Z-axis elevation.
 */
export function Product3DStage({
  children,
  className = '',
  maxTilt = 14,
  elevateZ = 34,
  spinning = false,
  glare = true,
}) {
  const containerRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  function handlePointerMove(e) {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * (maxTilt * 2);
    const rx = (0.5 - py) * (maxTilt * 2);
    setTilt({
      rx: Number(rx.toFixed(2)),
      ry: Number(ry.toFixed(2)),
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      active: true,
    });
  }

  function handlePointerLeave() {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  }

  const shouldSpin = spinning && !tilt.active;

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ perspective: '1200px' }}
      className={`relative ${className}`}
    >
      <div
        className={`relative h-full w-full preserve-3d transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          shouldSpin ? 'animate-spin-3d' : ''
        }`}
        style={
          shouldSpin
            ? undefined
            : {
                transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${tilt.active ? 1.04 : 1})`,
              }
        }
      >
        {glare && tilt.active && (
          <div
            className="pointer-events-none absolute inset-0 rounded-[inherit] z-20 transition-opacity duration-200"
            style={{
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.22) 0%, transparent 62%)`,
            }}
          />
        )}

        <div
          className="h-full w-full preserve-3d flex items-center justify-center"
          style={{ transform: `translateZ(${elevateZ}px)` }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
