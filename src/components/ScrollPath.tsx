import { motion, useScroll, useSpring, useReducedMotion } from 'framer-motion';

/**
 * Brand Signature: Winding dashed SVG "path" line that draws itself as the user scrolls.
 * Uses GPU-composited pathLength animation and respects prefers-reduced-motion.
 */
export function ScrollPath() {
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    restDelta: 0.001,
  });

  const d =
    'M 50 0 C 16 140, 86 240, 48 380 C 12 520, 90 620, 52 760 C 14 900, 84 1000, 50 1140';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-y-0 left-1/2 -translate-x-1/2 w-24 md:w-36 z-10 opacity-35"
    >
      <svg
        viewBox="0 0 100 1140"
        preserveAspectRatio="none"
        className="w-full h-full overflow-visible"
      >
        {/* Subtle base guide track */}
        <path
          d={d}
          fill="none"
          stroke="var(--drop-primary)"
          strokeWidth="0.9"
          strokeDasharray="5 9"
          opacity="0.22"
        />
        {/* Animated self-drawing dashed path */}
        <motion.path
          d={d}
          fill="none"
          stroke="var(--drop-primary)"
          strokeWidth="1.5"
          strokeDasharray="8 8"
          strokeLinecap="round"
          style={{ pathLength: prefersReduced ? 1 : smoothProgress }}
        />
      </svg>
    </div>
  );
}
