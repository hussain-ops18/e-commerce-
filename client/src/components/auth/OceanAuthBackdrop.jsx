import { useEffect, useRef } from 'react';

const BUBBLES = [
  { id: 1, left: '8%', size: 10, duration: '11s', delay: '0s', opacity: 0.45 },
  { id: 2, left: '16%', size: 6, duration: '9s', delay: '2.5s', opacity: 0.35 },
  { id: 3, left: '24%', size: 14, duration: '14s', delay: '1.2s', opacity: 0.4 },
  { id: 4, left: '34%', size: 7, duration: '10s', delay: '4.1s', opacity: 0.32 },
  { id: 5, left: '48%', size: 9, duration: '12.5s', delay: '0.8s', opacity: 0.38 },
  { id: 6, left: '61%', size: 12, duration: '13s', delay: '3.4s', opacity: 0.42 },
  { id: 7, left: '73%', size: 6, duration: '8.8s', delay: '1.9s', opacity: 0.36 },
  { id: 8, left: '82%', size: 15, duration: '15s', delay: '0.4s', opacity: 0.44 },
  { id: 9, left: '91%', size: 8, duration: '10.5s', delay: '2.8s', opacity: 0.34 },
  { id: 10, left: '54%', size: 5, duration: '8.2s', delay: '5.1s', opacity: 0.3 },
];

/**
 * Full-viewport live looping underwater ocean video background with gentle surface
 * sunlight vignette and rising ocean micro-bubbles for Auth pages.
 */
export function OceanAuthBackdrop() {
  const videoRef = useRef(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reducedMotion) {
      video.pause();
      return undefined;
    }

    video.muted = true;
    const playPromise = video.play?.();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        /* Browser autoplay fallback stays harmless; controls remain silent ambient backdrop */
      });
    }
    return undefined;
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#032436]"
      aria-hidden="true"
    >
      {/* Real live looping HD underwater ocean footage */}
      <video
        ref={videoRef}
        src="/videos/ocean-underwater.mp4"
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        className="h-full w-full object-cover scale-[1.03] saturate-[1.12] contrast-[1.04]"
      />

      {/* Crystal sunlit surface tint + deeper lagoon vignette for crisp frosted glass contrast */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 0%, rgba(103, 232, 249, 0.22) 0%, rgba(8, 145, 178, 0.14) 40%, rgba(3, 30, 48, 0.56) 100%)',
        }}
      />

      {/* Subtle animated underwater caustic light shimmer */}
      <div className="ocean-caustic-sheen absolute inset-0 opacity-45 mix-blend-screen" />

      {/* Gently rising ambient ocean micro-bubbles */}
      <div className="absolute inset-0 overflow-hidden">
        {BUBBLES.map((bubble) => (
          <span
            key={bubble.id}
            className="ocean-bubble absolute -bottom-8 rounded-full border border-white/60 bg-cyan-100/20 backdrop-blur-[1px]"
            style={{
              left: bubble.left,
              width: `${bubble.size}px`,
              height: `${bubble.size}px`,
              opacity: bubble.opacity,
              animationDuration: bubble.duration,
              animationDelay: bubble.delay,
            }}
          />
        ))}
      </div>
    </div>
  );
}
