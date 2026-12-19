import { motion, useReducedMotion } from 'framer-motion';
import { formatDA, getTotalStock, type Drop, type Product } from '../lib/shared';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
  drop?: Drop;
  onOpen: (product: Product) => void;
  index?: number;
}

export function ProductCard({ product, drop, onOpen, index = 0 }: ProductCardProps) {
  const prefersReduced = useReducedMotion();
  const totalStock = getTotalStock(product.stock);
  const isSoldOut = totalStock === 0;
  const isLowStock = totalStock > 0 && totalStock <= 5;
  const primaryImage = product.images[0];
  const secondaryImage = product.images[1] || product.images[0];

  const metaParts: string[] = [];
  if (product.isLimited) metaParts.push('إصدار محدود');
  if (isSoldOut) metaParts.push('نفذت الكمية');
  else if (isLowStock) metaParts.push(`بقي ${totalStock} قطع فقط`);

  return (
    <motion.article
      initial={prefersReduced ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.45, delay: Math.min(index * 0.06, 0.24), ease: [0.16, 1, 0.3, 1] }}
      className="group cursor-pointer flex flex-col"
      onClick={() => onOpen(product)}
    >
      {/* 3:4 uniform image frame with secondary image crossfade & subtle zoom on hover */}
      <div
        className="relative aspect-[3/4] w-full overflow-hidden border theme-surface"
        style={{
          borderColor: 'var(--drop-border)',
          borderRadius: '2px',
        }}
      >
        <SafeImage
          src={primaryImage}
          alt={product.name}
          fallbackTitle={product.name}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          style={product.imageFilter ? { filter: product.imageFilter } : undefined}
        />
        {secondaryImage !== primaryImage && (
          <SafeImage
            src={secondaryImage}
            alt={`${product.name} - لقطة إضافية`}
            fallbackTitle={product.name}
            className="absolute inset-0 w-full h-full object-cover opacity-0 transition-all duration-700 ease-out group-hover:opacity-100 group-hover:scale-105"
          />
        )}

        {/* Measured bottom contrast scrim for crisp quiet hover action */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-28 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          style={{
            background: 'linear-gradient(to top, rgba(0,0,0,0.82), transparent)',
          }}
        />
        <div className="absolute inset-x-4 bottom-4 flex items-center justify-between opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
          <span className="text-xs font-medium text-white">
            {isSoldOut ? 'عرض التفاصيل' : 'معاينة واختيار المقاس'}
          </span>
          <span
            className="text-xs font-bold"
            style={{ color: 'var(--drop-primary)' }}
          >
            ←
          </span>
        </div>
      </div>

      {/* Clean unboxed metadata (zero pill sandwiches) */}
      <div className="pt-4 flex flex-col gap-1.5">
        <div
          className="flex items-center gap-2 text-xs"
          style={{ color: 'var(--drop-muted)' }}
        >
          <span>{drop?.shortName || 'مسار'}</span>
          {metaParts.map((part) => (
            <span key={part} className="inline-flex items-center gap-2">
              <span aria-hidden="true">·</span>
              <span
                style={
                  part.includes('بقي')
                    ? { color: 'var(--drop-primary)', fontWeight: 500 }
                    : undefined
                }
              >
                {part}
              </span>
            </span>
          ))}
        </div>

        <div className="flex items-baseline justify-between gap-4">
          <h3
            className="text-base md:text-lg font-bold leading-snug"
            style={{ color: 'var(--drop-text)' }}
          >
            {product.name}
          </h3>
          <span
            dir="ltr"
            className="font-mono-num text-sm md:text-[15px] font-medium whitespace-nowrap shrink-0"
            style={{ color: 'var(--drop-primary)' }}
          >
            {formatDA(product.price)}
          </span>
        </div>
      </div>
    </motion.article>
  );
}
