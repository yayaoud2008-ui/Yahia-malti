import { useState } from 'react';
import { ArrowRight, Check, Truck } from 'lucide-react';
import {
  ALGERIA_WILAYAS,
  ALGERIAN_PHONE_REGEX,
  SIZES,
  formatDA,
  type Drop,
  type Order,
  type Product,
  type SizeCode,
  type StoreSettings,
} from '../lib/shared';
import { apiRequest } from '../lib/api';
import { getContrastTextOnColor } from '../lib/theme';
import { SafeImage } from '../components/SafeImage';

interface OrderPageProps {
  product: Product;
  drop: Drop;
  initialSize: SizeCode;
  settings: StoreSettings;
  onOrderConfirmed: (order: Order, whatsappNumber: string) => void;
  onBack: () => void;
}

export function OrderPage({
  product,
  drop,
  initialSize,
  settings,
  onOrderConfirmed,
  onBack,
}: OrderPageProps) {
  const [size, setSize] = useState<SizeCode>(
    product.stock[initialSize] > 0
      ? initialSize
      : SIZES.find((s) => product.stock[s] > 0) || 'M',
  );
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [wilayaCode, setWilayaCode] = useState<number>(16); // Alger default
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [website, setWebsite] = useState(''); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const selectedWilaya = ALGERIA_WILAYAS.find((w) => w.code === wilayaCode) || ALGERIA_WILAYAS[15];
  const shippingFee = settings.shippingEnabled
    ? settings.freeShippingAbove && product.price >= settings.freeShippingAbove
      ? 0
      : selectedWilaya.shippingFee
    : 0;
  const estimatedTotal = product.price + shippingFee;
  const ctaText = getContrastTextOnColor(drop.theme.primary);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const normalizedPhone = phone.replace(/[\s\-]/g, '');
    if (customerName.trim().length < 3) {
      setError('يرجى كتابة الاسم الكامل (3 أحرف على الأقل)');
      return;
    }
    if (!ALGERIAN_PHONE_REGEX.test(normalizedPhone)) {
      setError('رقم الهاتف يجب أن يبدأ بـ 05 أو 06 أو 07 ويتكون من 10 أرقام');
      return;
    }
    if (address.trim().length < 6) {
      setError('يرجى كتابة عنوان توصيل واضح ومفصل');
      return;
    }
    if (product.stock[size] < 1) {
      setError(`المقاس ${size} غير متوفر حالياً`);
      return;
    }

    setSubmitting(true);
    try {
      const response = await apiRequest<{ order: Order; whatsappNumber: string }>(
        '/api/orders',
        {
          method: 'POST',
          body: JSON.stringify({
            productId: product.id,
            size,
            quantity: 1,
            customerName: customerName.trim(),
            phone: normalizedPhone,
            wilayaCode,
            address: address.trim(),
            notes: notes.trim() || undefined,
            website,
          }),
        },
      );
      onOrderConfirmed(response.order, response.whatsappNumber);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال الطلب، حاول مجدداً');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pt-24 pb-24 max-w-6xl mx-auto px-5 md:px-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs mb-8 cursor-pointer opacity-75 hover:opacity-100"
        style={{ color: 'var(--drop-text)' }}
      >
        <ArrowRight size={14} />
        <span>العودة إلى صفحة القطعة</span>
      </button>

      <div className="mb-10">
        <p className="font-calligraphy text-2xl mb-1" style={{ color: 'var(--drop-primary)' }}>
          {drop.name}
        </p>
        <h1 className="text-3xl md:text-4xl font-extrabold" style={{ color: 'var(--drop-text)' }}>
          إتمام الطلب — الدفع عند الاستلام
        </h1>
        <p className="text-sm mt-2" style={{ color: 'var(--drop-muted)' }}>
          لضمان أقل تكلفة توصيل وأسرع شحن، يحتوي كل طلب على قطعة واحدة فقط.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 border p-6 md:p-8 flex flex-col gap-5 theme-surface"
          style={{ borderColor: 'var(--drop-border)', borderRadius: '2px' }}
          noValidate
        >
          {/* Honeypot field hidden from legitimate users */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="website-field">Website</label>
            <input
              id="website-field"
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="order-size" className="text-sm font-bold" style={{ color: 'var(--drop-text)' }}>
              المقاس (قطعة واحدة فقط)
            </label>
            <div className="grid grid-cols-4 gap-2">
              {SIZES.map((s) => {
                const disabled = product.stock[s] < 1;
                const active = size === s;
                return (
                  <button
                    key={s}
                    type="button"
                    disabled={disabled}
                    onClick={() => setSize(s)}
                    className="py-2.5 border font-mono-num text-sm font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed theme-transition"
                    style={{
                      borderColor: active ? 'var(--drop-primary)' : 'var(--drop-border)',
                      backgroundColor: active ? 'var(--drop-primary)' : 'transparent',
                      color: active ? ctaText : 'var(--drop-text)',
                      borderRadius: '2px',
                    }}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="customer-name" className="text-sm font-bold" style={{ color: 'var(--drop-text)' }}>
              الاسم الكامل
            </label>
            <input
              id="customer-name"
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="مثال: أمين بوعلام"
              className="w-full px-4 py-3 text-sm border bg-transparent outline-none focus:border-[var(--drop-primary)]"
              style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="flex flex-col gap-2">
              <label htmlFor="customer-phone" className="text-sm font-bold" style={{ color: 'var(--drop-text)' }}>
                رقم الهاتف (جزائري)
              </label>
              <input
                id="customer-phone"
                type="tel"
                dir="ltr"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0550123456"
                className="w-full px-4 py-3 text-sm font-mono-num text-right border bg-transparent outline-none focus:border-[var(--drop-primary)]"
                style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
              />
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="customer-wilaya" className="text-sm font-bold" style={{ color: 'var(--drop-text)' }}>
                الولاية (58 ولاية)
              </label>
              <select
                id="customer-wilaya"
                value={wilayaCode}
                onChange={(e) => setWilayaCode(Number(e.target.value))}
                className="w-full px-4 py-3 text-sm border outline-none focus:border-[var(--drop-primary)]"
                style={{
                  borderColor: 'var(--drop-border)',
                  backgroundColor: 'var(--drop-surface)',
                  color: 'var(--drop-text)',
                  borderRadius: '2px',
                }}
              >
                {ALGERIA_WILAYAS.map((w) => (
                  <option key={w.code} value={w.code} style={{ color: '#fff', backgroundColor: '#111' }}>
                    {String(w.code).padStart(2, '0')} - {w.name} ({w.shippingFee} دج)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="customer-address" className="text-sm font-bold" style={{ color: 'var(--drop-text)' }}>
              العنوان التفصيلي
            </label>
            <textarea
              id="customer-address"
              rows={2}
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="البلدية، الحي، الشارع أو نقطة دالة قريبة"
              className="w-full px-4 py-3 text-sm border bg-transparent outline-none focus:border-[var(--drop-primary)] resize-none"
              style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="customer-notes" className="text-sm font-medium" style={{ color: 'var(--drop-muted)' }}>
              ملاحظات إضافية (اختياري)
            </label>
            <input
              id="customer-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: الاتصال قبل التوصيل بنصف ساعة"
              className="w-full px-4 py-3 text-sm border bg-transparent outline-none focus:border-[var(--drop-primary)]"
              style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
            />
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 text-sm border"
              style={{
                borderColor: '#ef4444',
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                color: '#fca5a5',
                borderRadius: '2px',
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-4 text-base font-bold cursor-pointer disabled:opacity-50 theme-transition hover:opacity-90 flex items-center justify-center gap-2"
            style={{
              backgroundColor: 'var(--drop-primary)',
              color: ctaText,
              borderRadius: '2px',
            }}
          >
            <Check size={18} />
            <span>
              {submitting ? 'جاري تسجيل الطلب...' : `تأكيد الطلب — ${formatDA(estimatedTotal)}`}
            </span>
          </button>

          <p className="text-xs text-center" style={{ color: 'var(--drop-muted)' }}>
            الدفع نقداً عند الاستلام · السعر النهائي يُحتسب ويؤكد عبر الخادم تلقائياً.
          </p>
        </form>

        {/* Order Summary Panel */}
        <aside
          className="lg:col-span-5 border p-6 flex flex-col gap-5 theme-surface lg:sticky lg:top-24"
          style={{ borderColor: 'var(--drop-border)', borderRadius: '2px' }}
        >
          <div className="flex items-center gap-4 pb-5 border-b" style={{ borderColor: 'var(--drop-border)' }}>
            <div className="w-20 aspect-[3/4] overflow-hidden border shrink-0" style={{ borderColor: 'var(--drop-border)' }}>
              <SafeImage
                src={product.images[0]}
                alt={product.name}
                className="w-full h-full object-cover"
                style={product.imageFilter ? { filter: product.imageFilter } : undefined}
              />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs" style={{ color: 'var(--drop-primary)' }}>
                {drop.name}
              </span>
              <h2 className="text-base font-bold" style={{ color: 'var(--drop-text)' }}>
                {product.name}
              </h2>
              <span className="text-xs" style={{ color: 'var(--drop-muted)' }}>
                المقاس: <strong className="font-mono-num">{size}</strong> · الكمية: 1 قطعة
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-3 text-sm">
            <div className="flex justify-between">
              <span style={{ color: 'var(--drop-muted)' }}>سعر القطعة</span>
              <span dir="ltr" className="font-mono-num" style={{ color: 'var(--drop-text)' }}>
                {formatDA(product.price)}
              </span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: 'var(--drop-muted)' }}>
                التوصيل ({selectedWilaya.name})
              </span>
              <span dir="ltr" className="font-mono-num" style={{ color: 'var(--drop-text)' }}>
                {shippingFee === 0 ? 'مجاني' : formatDA(shippingFee)}
              </span>
            </div>
            <div
              className="flex justify-between pt-4 mt-1 border-t text-base font-bold"
              style={{ borderColor: 'var(--drop-border)' }}
            >
              <span style={{ color: 'var(--drop-text)' }}>المجموع عند الاستلام</span>
              <span dir="ltr" className="font-mono-num" style={{ color: 'var(--drop-primary)' }}>
                {formatDA(estimatedTotal)}
              </span>
            </div>
          </div>

          <div
            className="flex items-start gap-2.5 text-xs pt-4 border-t"
            style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-muted)' }}
          >
            <Truck size={15} className="shrink-0 mt-0.5" style={{ color: 'var(--drop-primary)' }} />
            <span>سيتواصل معك فريق مسار هاتفياً لتأكيد العنوان قبل شحن الطلب إلى ولايتك.</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
