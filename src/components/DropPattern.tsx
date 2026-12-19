import type { PatternType } from '../lib/shared';

interface DropPatternProps {
  pattern: PatternType;
  className?: string;
}

/** Subtle repeating inline SVG motif tinted directly by the active drop CSS variable */
export function DropPattern({ pattern, className = '' }: DropPatternProps) {
  if (pattern === 'none') return null;

  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none select-none w-full h-full ${className}`}
      style={{ color: 'var(--drop-primary)' }}
    >
      <defs>
        {pattern === 'dunes' && (
          <pattern id="masar-pat-dunes" width="160" height="80" patternUnits="userSpaceOnUse">
            <path
              d="M0 60 Q40 28 80 55 T160 50"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              opacity="0.22"
            />
            <path
              d="M0 74 Q45 48 95 70 T160 66"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.7"
              strokeDasharray="3 5"
              opacity="0.16"
            />
          </pattern>
        )}
        {pattern === 'waves' && (
          <pattern id="masar-pat-waves" width="140" height="70" patternUnits="userSpaceOnUse">
            <path
              d="M0 30 Q18 12 35 30 T70 30 T105 30 T140 30"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              opacity="0.2"
            />
            <path
              d="M0 54 Q18 38 35 54 T70 54 T105 54 T140 54"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.8"
              strokeDasharray="4 4"
              opacity="0.14"
            />
          </pattern>
        )}
        {pattern === 'peaks' && (
          <pattern id="masar-pat-peaks" width="150" height="90" patternUnits="userSpaceOnUse">
            <path
              d="M0 78 L36 32 L68 62 L106 18 L150 78"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              opacity="0.2"
            />
            <path
              d="M12 86 L48 48 L84 74 L126 36 L150 64"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.7"
              strokeDasharray="3 5"
              opacity="0.14"
            />
          </pattern>
        )}
        {pattern === 'leaves' && (
          <pattern id="masar-pat-leaves" width="120" height="120" patternUnits="userSpaceOnUse">
            <path
              d="M60 18 Q84 44 60 76 Q36 44 60 18 Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.9"
              opacity="0.18"
            />
            <path
              d="M60 22 L60 88"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.6"
              strokeDasharray="2 4"
              opacity="0.16"
            />
            <path
              d="M20 74 Q36 90 20 112 Q4 90 20 74 Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.7"
              opacity="0.12"
            />
          </pattern>
        )}
      </defs>
      <rect width="100%" height="100%" fill={`url(#masar-pat-${pattern})`} />
    </svg>
  );
}
