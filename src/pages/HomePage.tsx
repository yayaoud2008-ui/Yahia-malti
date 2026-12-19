import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import type { Drop, Product } from '../lib/shared';
import { getContrastTextOnColor } from '../lib/theme';
import { DropPattern } from '../components/DropPattern';
import { SafeImage } from '../components/SafeImage';
import { MagneticButton } from '../components/MagneticButton';
import { ProductCard } from '../components/ProductCard';
import { CountdownTimer } from '../components/CountdownTimer';

interface HomePageProps {
  drops: Drop[];
  products: Product[];
  activeDrop: Drop;
  onSelectDrop: (drop: Drop, navigate?: boolean) => void;
  onOpenProduct: (product: Product) => void;
  onNavigate: (path: string) => void;
}

export function HomePage({
  drops,
  products,
  activeDrop,
  onSelectDrop,
  onOpenProduct,
  onNavigate,
}: HomePageProps) {
  const prefersReduced = useReducedMotion();
  const activeProducts = products.filter((p) => p.dropId === activeDrop.id);
  const displayProducts = activeProducts.length > 0 ? activeProducts : products.slice(0, 3);
  const upcomingDrop = drops.find((d) => d.isUpcoming && d.launchDate) || drops[drops.length - 1];
  const ctaText = getContrastTextOnColor(activeDrop.theme.primary);

  return (
    <div className="relative">
      {/* Section 1: Full-screen Immersive Drop Hero */}
      <section className="relative min-h-[100svh] flex flex-col justify-end overflow-hidden pt-16">
        {/* Background campaign photography with smooth crossfade */}
        <motion.div
          key={activeDrop.id}
          initial={prefersReduced ? false : { opacity: 0.25, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-0 z-0"
        >
          <SafeImage
            src={activeDrop.coverImage}
            alt={activeDrop.name}
            loading="eager"
            className="w-full h-full object-cover object-center"
          />
        </motion.div>

        {/* Subtle SVG motif & atmospheric glow tinted by active drop */}
        <div className="absolute inset-0 z-0 opacity-25 mix-blend-screen">
          <DropPattern pattern={activeDrop.pattern} />
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-0 z-0 theme-transition"
          style={{
            background:
              'radial-gradient(circle at 22% 28%, var(--drop-glow), transparent 55%), linear-gradient(to top, var(--drop-bg) 4%, rgba(0,0,0,0.48) 46%, rgba(0,0,0,0.28) 100%)',
          }}
        />

        {/* Focal Hero Content */}
        <div className="relative z-10 max-w-7xl w-full mx-auto px-5 md:px-10 pb-12 md:pb-16 pt-28 flex flex-col gap-10">
          <div className="max-w-3xl">
            <motion.p
              key={`kicker-${activeDrop.id}`}
              initial={prefersReduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="text-sm md:text-base font-medium mb-3"
              style={{ color: 'var(--drop-primary)' }}
            >
              {activeDrop.isUpcoming ? 'إصدار مرتقب قريباً' : 'مجموعة محدودة متاحة الآن'}
              <span aria-hidden="true" className="mx-2 opacity-60">·</span>
              <span>{activeDrop.englishName}</span>
            </motion.p>

            <motion.h1
              key={`title-${activeDrop.id}`}
              initial={prefersReduced ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="font-calligraphy text-6xl sm:text-7xl md:text-8xl leading-[1.15] text-balance"
              style={{ color: 'var(--drop-text)' }}
            >
              {activeDrop.name}
            </motion.h1>

            <motion.p
              key={`tag-${activeDrop.id}`}
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.08 }}
              className="mt-5 text-lg md:text-xl leading-relaxed max-w-xl"
              style={{ color: 'var(--drop-muted)' }}
            >
              {activeDrop.tagline}. {activeDrop.description}
            </motion.p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <MagneticButton
                onClick={() => onNavigate(`/drop/${activeDrop.slug}`)}
                className="px-8 py-4 text-sm md:text-base font-bold inline-flex items-center gap-3 cursor-pointer theme-transition hover:opacity-90"
                style={{
                  backgroundColor: 'var(--drop-primary)',
                  color: ctaText,
                  borderRadius: '2px',
                }}
              >
                <span>اكتشف {activeDrop.name}</span>
                <ArrowLeft size={18} />
              </MagneticButton>

              {displayProducts[0] && (
                <button
                  type="button"
                  onClick={() => onOpenProduct(displayProducts[0])}
                  className="px-6 py-4 text-sm md:text-base font-medium border cursor-pointer theme-transition hover:opacity-100"
                  style={{
                    borderColor: 'var(--drop-border)',
                    color: 'var(--drop-text)',
                    backgroundColor: 'color-mix(in srgb, var(--drop-bg) 55%, transparent)',
                    borderRadius: '2px',
                  }}
                >
                  اطلب القطعة الرئيسية
                </button>
              )}
            </div>
          </div>

          {/* Interactive Drop Theme Switcher Bar */}
          <div
            className="pt-6 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            style={{ borderColor: 'var(--drop-border)' }}
          >
            <div className="flex flex-wrap items-center gap-2">
              {drops.map((drop) => {
                const isSelected = drop.id === activeDrop.id;
                return (
                  <button
                    key={drop.id}
                    type="button"
                    onClick={() => onSelectDrop(drop, false)}
                    className="inline-flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium border cursor-pointer whitespace-nowrap shrink-0 theme-transition"
                    style={{
                      borderColor: isSelected ? drop.theme.primary : 'var(--drop-border)',
                      backgroundColor: isSelected
                        ? 'color-mix(in srgb, var(--drop-surface) 88%, transparent)'
                        : 'transparent',
                      color: isSelected ? 'var(--drop-text)' : 'var(--drop-muted)',
                      borderRadius: '2px',
                    }}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: drop.theme.primary }}
                    />
                    <span>{drop.shortName}</span>
                  </button>
                );
              })}
            </div>
            <span className="text-xs whitespace-nowrap" style={{ color: 'var(--drop-muted)' }}>
              الدفع عند الاستلام · 58 ولاية · قطعة واحدة لكل طلب
            </span>
          </div>
        </div>
      </section>

      {/* Slogan Marquee Strip */}
      <div
        className="relative z-20 border-y overflow-hidden py-4 theme-transition"
        style={{
          borderColor: 'var(--drop-border)',
          backgroundColor: 'var(--drop-surface)',
        }}
        aria-label="كل درب… مسار"
      >
        <div className="marquee-track flex items-center gap-12 whitespace-nowrap">
          {Array.from({ length: 10 }).map((_, idx) => (
            <span key={idx} className="inline-flex items-center gap-12">
              <span
                className="font-calligraphy text-2xl md:text-3xl"
                style={{ color: 'var(--drop-primary)' }}
              >
                كل درب… مسار
              </span>
              <span className="text-xs opacity-60" style={{ color: 'var(--drop-text)' }}>
                الجزائر · إصدار محدود
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* Section 2: Active Drop Featured Pieces */}
      <section className="relative z-20 max-w-7xl mx-auto px-5 md:px-10 py-20 md:py-28">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-xs font-medium mb-2" style={{ color: 'var(--drop-primary)' }}>
              مختارات {activeDrop.shortName}
            </p>
            <h2
              className="font-calligraphy text-4xl md:text-5xl"
              style={{ color: 'var(--drop-text)' }}
            >
              {activeDrop.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(`/drop/${activeDrop.slug}`)}
            className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer self-start md:self-auto hover:underline"
            style={{ color: 'var(--drop-primary)' }}
          >
            <span>عرض كامل الدرب ({displayProducts.length})</span>
            <ArrowLeft size={16} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {displayProducts.map((product, index) => (
            <ProductCard
              key={product.id}
              product={product}
              drop={drops.find((d) => d.id === product.dropId)}
              onOpen={onOpenProduct}
              index={index}
            />
          ))}
        </div>
      </section>

      {/* Section 3: Editorial Lookbook Split + All Drops Directory */}
      <section
        className="relative z-20 border-t py-20 md:py-28 overflow-hidden theme-transition"
        style={{
          borderColor: 'var(--drop-border)',
          backgroundColor: 'var(--drop-surface)',
        }}
      >
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <DropPattern pattern={activeDrop.pattern} />
        </div>

        <div className="relative max-w-7xl mx-auto px-5 md:px-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <p className="text-xs font-medium mb-2" style={{ color: 'var(--drop-primary)' }}>
                فصول الدرب
              </p>
              <h2
                className="text-3xl md:text-4xl font-extrabold"
                style={{ color: 'var(--drop-text)' }}
              >
                أربع تضاريس. هوية واحدة.
              </h2>
            </div>
            <p className="text-sm max-w-md" style={{ color: 'var(--drop-muted)' }}>
              اضغط على أي درب ليتحول كامل المتجر فوراً إلى لوحة ألوانه، نقشه الهندسي، ومجموعته المخصصة.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            {drops.map((drop) => (
              <button
                key={drop.id}
                type="button"
                onClick={() => onSelectDrop(drop, true)}
                className="group relative aspect-[16/10] w-full overflow-hidden border text-right cursor-pointer"
                style={{
                  borderColor:
                    drop.id === activeDrop.id ? drop.theme.primary : 'var(--drop-border)',
                  borderRadius: '2px',
                }}
              >
                <SafeImage
                  src={drop.coverImage}
                  alt={drop.name}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{
                    background: `linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.34) 55%, rgba(0,0,0,0.12) 100%)`,
                  }}
                />
                <div className="relative z-10 h-full p-6 md:p-8 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-white/80">
                      {drop.isUpcoming ? 'قريباً' : 'متاح'} · {drop.englishName}
                    </span>
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/40"
                      style={{ backgroundColor: drop.theme.primary }}
                    />
                  </div>
                  <div>
                    <h3 className="font-calligraphy text-4xl md:text-5xl text-white">
                      {drop.name}
                    </h3>
                    <p className="text-sm text-white/75 mt-2">{drop.tagline}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Section 4: Upcoming Drop Countdown Spotlight */}
      {upcomingDrop && upcomingDrop.launchDate && (
        <section className="relative z-20 max-w-7xl mx-auto px-5 md:px-10 py-20 md:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 relative aspect-[4/3] lg:aspect-auto lg:min-h-[420px] overflow-hidden border" style={{ borderColor: 'var(--drop-border)', borderRadius: '2px' }}>
              <SafeImage
                src={upcomingDrop.coverImage}
                alt={upcomingDrop.name}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="lg:col-span-6 flex flex-col justify-center gap-6 py-4">
              <p className="text-xs font-medium" style={{ color: upcomingDrop.theme.primary }}>
                الإصدار القادم
              </p>
              <h2
                className="font-calligraphy text-5xl md:text-6xl leading-tight"
                style={{ color: 'var(--drop-text)' }}
              >
                {upcomingDrop.name}
              </h2>
              <p className="text-base leading-relaxed max-w-lg" style={{ color: 'var(--drop-muted)' }}>
                {upcomingDrop.description}
              </p>
              <div className="py-4 border-y" style={{ borderColor: 'var(--drop-border)' }}>
                <CountdownTimer targetIso={upcomingDrop.launchDate} />
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => onSelectDrop(upcomingDrop, true)}
                  className="inline-flex items-center gap-3 px-7 py-3.5 text-sm font-bold cursor-pointer border theme-transition hover:opacity-90"
                  style={{
                    borderColor: upcomingDrop.theme.primary,
                    color: upcomingDrop.theme.primary,
                    borderRadius: '2px',
                  }}
                >
                  <span>استعرض قطع {upcomingDrop.shortName}</span>
                  <ArrowLeft size={16} />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
