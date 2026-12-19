import { useState } from 'react';
import { ArrowRight, Ruler, Truck, ShieldCheck } from 'lucide-react';
import {
  SIZES,
  formatDA,
  getTotalStock,
  type Drop,
  type Product,
  type SizeCode,
} from '../lib/shared';
import { getContrastTextOnColor } from '../lib/theme';
import { SafeImage } from '../components/SafeImage';
import { MagneticButton } from '../components/MagneticButton';
import { SizeGuideModal } from '../components/SizeGuideModal';

interface ProductPageProps {
  product: Product;
  drop: Drop;
  onOrderNow: (product: Product, size: SizeCode) => void;
  onBack: () => void;
}

export function ProductPage({ product, drop, onOrderNow, onBack }: ProductPageProps) {
  const firstAvailable = SIZES.find((s) => product.stock[s] > 0) || 'M';
  const [selectedSize, setSelectedSize] = useState<SizeCode>(firstAvailable);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [guideOpen, setGuideOpen] = useState(false);

  const totalStock = getTotalStock(product.stock);
  const selectedStock = product.stock[selectedSize];
  const isSoldOut = totalStock === 0 || selectedStock === 0;
  const ctaText = getContrastTextOnColor(drop.theme.primary);

  return (
    <div className="pt-24 pb-28 md:pb-24 max-w-7xl mx-auto px-5 md:px-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs mb-8 cursor-pointer opacity-75 hover:opacity-100"
        style={{ color: 'var(--drop-text)' }}
      >
        <ArrowRight size={14} />
        <span>العودة إلى {drop.name}</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Gallery */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div
            className="relative aspect-[3/4] w-full overflow-hidden border theme-surface"
            style={{ borderColor: 'var(--drop-border)', borderRadius: '2px' }}
          >
            <SafeImage
              src={product.images[activeImgIdx] || product.images[0]}
              alt={product.name}
              loading="eager"
              className="w-full h-full object-cover"
              style={
                activeImgIdx === 0 && product.imageFilter
                  ? { filter: product.imageFilter }
                  : undefined
              }
            />
          </div>
          {product.images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setActiveImgIdx(idx)}
                  className="aspect-[3/4] overflow-hidden border cursor-pointer theme-transition"
                  style={{
                    borderColor:
                      idx === activeImgIdx ? 'var(--drop-primary)' : 'var(--drop-border)',
                    opacity: idx === activeImgIdx ? 1 : 0.6,
                    borderRadius: '2px',
                  }}
                >
                  <SafeImage
                    src={img}
                    alt={`${product.name} صورة ${idx + 1}`}
                    className="w-full h-full object-cover"
                    style={
                      idx === 0 && product.imageFilter
                        ? { filter: product.imageFilter }
                        : undefined
                    }
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contiguous Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 flex flex-col gap-6">
          <div>
            <p className="font-calligraphy text-2xl mb-1" style={{ color: 'var(--drop-primary)' }}>
              {drop.name}
            </p>
            <h1 className="text-3xl md:text-4xl font-extrabold" style={{ color: 'var(--drop-text)' }}>
              {product.name}
            </h1>
            <div className="mt-4 flex items-baseline gap-4">
              <span
                dir="ltr"
                className="font-mono-num text-2xl md:text-3xl font-semibold"
                style={{ color: 'var(--drop-primary)' }}
              >
                {formatDA(product.price)}
              </span>
              <span className="text-xs" style={{ color: 'var(--drop-muted)' }}>
                {product.isLimited ? 'إصدار محدود' : 'متوفر'}
                {totalStock > 0 && totalStock <= 5 ? ` · متبقي ${totalStock} فقط` : ''}
              </span>
            </div>
          </div>

          <p className="text-base leading-relaxed" style={{ color: 'var(--drop-muted)' }}>
            {product.description}
          </p>

          <div
            className="grid grid-cols-1 gap-2 py-4 border-y text-sm"
            style={{ borderColor: 'var(--drop-border)' }}
          >
            <div className="flex justify-between gap-4">
              <span style={{ color: 'var(--drop-muted)' }}>الخامة</span>
              <span className="font-medium text-left" style={{ color: 'var(--drop-text)' }}>
                {product.material}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span style={{ color: 'var(--drop-muted)' }}>القصة</span>
              <span className="font-medium text-left" style={{ color: 'var(--drop-text)' }}>
                {product.fit}
              </span>
            </div>
          </div>

          {/* Size selector */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold" style={{ color: 'var(--drop-text)' }}>
                اختر المقاس
              </span>
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs cursor-pointer hover:underline"
                style={{ color: 'var(--drop-primary)' }}
              >
                <Ruler size={14} />
                <span>دليل المقاسات</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2.5">
              {SIZES.map((size) => {
                const count = product.stock[size];
                const unavailable = count === 0;
                const active = selectedSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    disabled={unavailable}
                    onClick={() => setSelectedSize(size)}
                    className="py-3 border text-center cursor-pointer disabled:cursor-not-allowed disabled:opacity-35 theme-transition"
                    style={{
                      borderColor: active ? 'var(--drop-primary)' : 'var(--drop-border)',
                      backgroundColor: active ? 'var(--drop-primary)' : 'transparent',
                      color: active ? ctaText : 'var(--drop-text)',
                      borderRadius: '2px',
                    }}
                  >
                    <span className="font-mono-num text-sm font-semibold block">{size}</span>
                    <span className="text-[11px] opacity-80 block mt-0.5">
                      {unavailable ? 'نفذ' : `${count} متاح`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <MagneticButton
            disabled={isSoldOut}
            onClick={() => onOrderNow(product, selectedSize)}
            className="w-full py-4 text-base font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed theme-transition hover:opacity-90"
            style={{
              backgroundColor: 'var(--drop-primary)',
              color: ctaText,
              borderRadius: '2px',
            }}
          >
            {isSoldOut ? 'هذا المقاس غير متوفر حالياً' : `اطلب الآن — قطعة واحدة (${selectedSize})`}
          </MagneticButton>

          <div className="flex flex-col gap-3 text-xs pt-2" style={{ color: 'var(--drop-muted)' }}>
            <div className="flex items-center gap-2.5">
              <Truck size={15} style={{ color: 'var(--drop-primary)' }} />
              <span>التوصيل لجميع 58 ولاية · الدفع عند الاستلام</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck size={15} style={{ color: 'var(--drop-primary)' }} />
              <span>للحفاظ على أقل تكلفة شحن، يشمل كل طلب قطعة واحدة فقط.</span>
            </div>
          </div>
        </div>
      </div>

      <SizeGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
