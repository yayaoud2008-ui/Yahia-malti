import { useState } from 'react';
import { safeUrl } from '../lib/shared';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
  loading?: 'eager' | 'lazy';
  fallbackTitle?: string;
}

export function SafeImage({
  src,
  alt,
  className = '',
  style,
  loading = 'lazy',
  fallbackTitle,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const cleanSrc = safeUrl(src);

  if (!cleanSrc || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center p-6 text-center select-none ${className}`}
        style={{
          background:
            'radial-gradient(circle at 30% 25%, var(--drop-glow), transparent 65%), var(--drop-surface)',
          ...style,
        }}
      >
        <span className="font-calligraphy text-3xl" style={{ color: 'var(--drop-primary)' }}>
          مسار
        </span>
        {fallbackTitle && (
          <span className="mt-2 text-xs" style={{ color: 'var(--drop-muted)' }}>
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={cleanSrc}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      style={style}
    />
  );
}
