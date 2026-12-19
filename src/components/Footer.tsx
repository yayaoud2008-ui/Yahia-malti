import type { Drop, StoreSettings } from '../lib/shared';

interface FooterProps {
  drops: Drop[];
  settings: StoreSettings;
  onNavigate: (path: string) => void;
  onSelectDrop: (drop: Drop, navigate?: boolean) => void;
}

export function Footer({ drops, settings, onNavigate, onSelectDrop }: FooterProps) {
  return (
    <footer
      className="relative z-20 border-t pt-16 pb-28 md:pb-14 px-5 md:px-10 theme-transition"
      style={{
        backgroundColor: 'var(--drop-bg)',
        borderColor: 'var(--drop-border)',
      }}
    >
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 pb-14 border-b" style={{ borderColor: 'var(--drop-border)' }}>
          {/* Packaging-style monumental calligraphy lockup */}
          <div className="md:col-span-6 flex flex-col gap-4">
            <span
              className="font-calligraphy text-7xl md:text-8xl leading-none select-none"
              style={{ color: 'var(--drop-primary)' }}
            >
              مسار
            </span>
            <p className="text-lg font-medium" style={{ color: 'var(--drop-text)' }}>
              كل درب… مسار
            </p>
            <p className="text-sm max-w-md leading-relaxed" style={{ color: 'var(--drop-muted)' }}>
              دار أزياء شارع جزائرية تصدر مجموعات محدودة مستوحاة من تضاريس الوطن.
              قطعة واحدة لكل طلب للحفاظ على جودة التغليف وأقل تكلفة توصيل إلى 58 ولاية.
            </p>
          </div>

          <div className="md:col-span-3 flex flex-col gap-3">
            <h3 className="text-xs font-bold mb-2" style={{ color: 'var(--drop-muted)' }}>
              الدروب
            </h3>
            {drops.map((drop) => (
              <button
                key={drop.id}
                type="button"
                onClick={() => onSelectDrop(drop, true)}
                className="text-right text-sm cursor-pointer transition-opacity hover:opacity-100 opacity-80 flex items-center gap-2"
                style={{ color: 'var(--drop-text)' }}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: drop.theme.primary }}
                />
                <span>{drop.name}</span>
              </button>
            ))}
          </div>

          <div className="md:col-span-3 flex flex-col gap-3">
            <h3 className="text-xs font-bold mb-2" style={{ color: 'var(--drop-muted)' }}>
              خدمة الزبائن
            </h3>
            <span className="text-sm" style={{ color: 'var(--drop-text)' }}>
              الدفع نقداً عند الاستلام
            </span>
            <span className="text-sm" style={{ color: 'var(--drop-text)' }}>
              شحن لجميع 58 ولاية جزائرية
            </span>
            <a
              href={`https://wa.me/${settings.whatsappNumber}`}
              target="_blank"
              rel="noreferrer"
              className="text-sm hover:underline"
              style={{ color: 'var(--drop-primary)' }}
            >
              تواصل عبر واتساب
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="text-right text-sm cursor-pointer mt-2 opacity-60 hover:opacity-100"
              style={{ color: 'var(--drop-text)' }}
            >
              دخول لوحة الإدارة
            </button>
          </div>
        </div>

        <div
          className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
          style={{ color: 'var(--drop-muted)' }}
        >
          <span>© {new Date().getFullYear()} مسار — جميع الحقوق محفوظة</span>
          <span dir="ltr" className="font-mono-num">
            ALGERIA · 58 WILAYAS · COD
          </span>
        </div>
      </div>
    </footer>
  );
}
