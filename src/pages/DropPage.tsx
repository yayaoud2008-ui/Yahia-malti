import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import type { Drop, Product } from '../lib/shared';
import { DropPattern } from '../components/DropPattern';
import { SafeImage } from '../components/SafeImage';
import { ProductCard } from '../components/ProductCard';
import { CountdownTimer } from '../components/CountdownTimer';

interface DropPageProps {
  drop: Drop;
  drops: Drop[];
  products: Product[];
  onSelectDrop: (drop: Drop, navigate?: boolean) => void;
  onOpenProduct: (product: Product) => void;
  onBack: () => void;
}

export function DropPage({
  drop,
  drops,
  products,
  onSelectDrop,
  onOpenProduct,
  onBack,
}: DropPageProps) {
  const prefersReduced = useReducedMotion();
  const dropProducts = products.filter((p) => p.dropId === drop.id);

  return (
    <div className="pt-16">
      <section className="relative min-h-[68vh] flex flex-col justify-end overflow-hidden">
        <motion.div
          key={drop.id}
          initial={prefersReduced ? false : { opacity: 0.3, scale: 1.03 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-0"
        >
          <SafeImage
            src={drop.coverImage}
            alt={drop.name}
            loading="eager"
            className="w-full h-full object-cover"
          />
        </motion.div>

        <div className="absolute inset-0 opacity-25 mix-blend-screen pointer-events-none">
          <DropPattern pattern={drop.pattern} />
        </div>

        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to top, var(--drop-bg) 4%, rgba(0,0,0,0.48) 55%, rgba(0,0,0,0.28) 100%)',
          }}
        />

        <div className="relative z-10 max-w-7xl w-full mx-auto px-5 md:px-10 pb-14 pt-24">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-xs mb-8 cursor-pointer opacity-80 hover:opacity-100"
            style={{ color: 'var(--drop-text)' }}
          >
            <ArrowRight size={14} />
            <span>العودة للرئيسية</span>
          </button>

          <p className="text-xs font-medium mb-3" style={{ color: 'var(--drop-primary)' }}>
            {drop.isUpcoming ? 'إصدار مرتقب' : 'مجموعة متوفرة'} · {drop.englishName}
          </p>
          <h1
            className="font-calligraphy text-6xl md:text-8xl leading-tight"
            style={{ color: 'var(--drop-text)' }}
          >
            {drop.name}
          </h1>
          <p className="mt-4 text-lg max-w-2xl leading-relaxed" style={{ color: 'var(--drop-muted)' }}>
            {drop.tagline} — {drop.description}
          </p>

          {drop.isUpcoming && drop.launchDate && (
            <div className="mt-8 pt-6 border-t inline-block" style={{ borderColor: 'var(--drop-border)' }}>
              <CountdownTimer targetIso={drop.launchDate} />
            </div>
          )}
        </div>
      </section>

      {/* Switch between drops directly */}
      <div
        className="border-y px-5 md:px-10 py-4 theme-transition"
        style={{ borderColor: 'var(--drop-border)', backgroundColor: 'var(--drop-surface)' }}
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-2">
          {drops.map((d) => {
            const active = d.id === drop.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => onSelectDrop(d, true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border cursor-pointer whitespace-nowrap shrink-0 theme-transition"
                style={{
                  borderColor: active ? d.theme.primary : 'var(--drop-border)',
                  color: active ? 'var(--drop-text)' : 'var(--drop-muted)',
                  borderRadius: '2px',
                }}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: d.theme.primary }} />
                <span>{d.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <section className="max-w-7xl mx-auto px-5 md:px-10 py-16 md:py-24">
        {dropProducts.length === 0 ? (
          <div className="py-16 text-center">
            <p className="font-calligraphy text-3xl mb-2" style={{ color: 'var(--drop-primary)' }}>
              قريباً في هذا الدرب
            </p>
            <p className="text-sm" style={{ color: 'var(--drop-muted)' }}>
              يتم حالياً تجهيز القطع الحصرية لهذه المجموعة.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {dropProducts.map((product, i) => (
              <ProductCard
                key={product.id}
                product={product}
                drop={drop}
                onOpen={onOpenProduct}
                index={i}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
