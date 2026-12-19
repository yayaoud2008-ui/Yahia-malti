import { CheckCircle2, MessageCircle, ArrowRight } from 'lucide-react';
import { formatDA, type Order } from '../lib/shared';
import { getContrastTextOnColor } from '../lib/theme';

interface ConfirmationPageProps {
  order: Order;
  whatsappNumber: string;
  primaryColor: string;
  onContinue: () => void;
}

export function ConfirmationPage({
  order,
  whatsappNumber,
  primaryColor,
  onContinue,
}: ConfirmationPageProps) {
  const ctaText = getContrastTextOnColor(primaryColor);

  const summaryText = [
    `مرحباً مسار، أرغب في تأكيد طلبي:`,
    `رقم الطلب: ${order.orderNumber}`,
    `الدرب: ${order.dropName}`,
    `القطعة: ${order.productName}`,
    `المقاس: ${order.size} (قطعة واحدة)`,
    `الاسم: ${order.customerName}`,
    `الهاتف: ${order.phone}`,
    `الولاية: ${order.wilayaCode} - ${order.wilayaName}`,
    `العنوان: ${order.address}`,
    `الإجمالي عند الاستلام: ${formatDA(order.totalPrice)}`,
  ].join('\n');

  const cleanNumber = whatsappNumber.replace(/\D/g, '') || '213550000000';
  const whatsappUrl = `https://wa.me/${cleanNumber}?text=${encodeURIComponent(summaryText)}`;

  return (
    <div className="pt-28 pb-24 max-w-2xl mx-auto px-5 md:px-10">
      <div
        className="border p-8 md:p-10 flex flex-col gap-6 theme-surface"
        style={{ borderColor: 'var(--drop-border)', borderRadius: '2px' }}
      >
        <div className="flex flex-col items-center text-center gap-3 pb-6 border-b" style={{ borderColor: 'var(--drop-border)' }}>
          <CheckCircle2 size={46} style={{ color: 'var(--drop-primary)' }} />
          <span className="font-calligraphy text-4xl" style={{ color: 'var(--drop-primary)' }}>
            مسار
          </span>
          <h1 className="text-2xl md:text-3xl font-extrabold" style={{ color: 'var(--drop-text)' }}>
            تم استلام طلبك بنجاح
          </h1>
          <p className="text-sm" style={{ color: 'var(--drop-muted)' }}>
            رقم الطلب المرجعي:{' '}
            <strong dir="ltr" className="font-mono-num" style={{ color: 'var(--drop-primary)' }}>
              {order.orderNumber}
            </strong>
          </p>
        </div>

        <div className="flex flex-col gap-3 text-sm">
          {[
            ['القطعة', `${order.productName} (${order.dropName})`],
            ['المقاس والكمية', `${order.size} — قطعة واحدة`],
            ['الاسم الكامل', order.customerName],
            ['رقم الهاتف', order.phone],
            ['الولاية والعنوان', `${order.wilayaCode} - ${order.wilayaName}، ${order.address}`],
            ['سعر القطعة', formatDA(order.unitPrice)],
            ['رسوم التوصيل', order.shippingFee === 0 ? 'مجاني' : formatDA(order.shippingFee)],
          ].map(([label, val]) => (
            <div key={label} className="flex justify-between gap-4">
              <span style={{ color: 'var(--drop-muted)' }}>{label}</span>
              <span className="font-medium text-left" style={{ color: 'var(--drop-text)' }}>
                {val}
              </span>
            </div>
          ))}
          <div
            className="flex justify-between pt-4 mt-2 border-t text-base font-bold"
            style={{ borderColor: 'var(--drop-border)' }}
          >
            <span style={{ color: 'var(--drop-text)' }}>الإجمالي عند الاستلام</span>
            <span dir="ltr" className="font-mono-num" style={{ color: 'var(--drop-primary)' }}>
              {formatDA(order.totalPrice)}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-3 pt-4">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="w-full py-4 text-center text-sm md:text-base font-bold inline-flex items-center justify-center gap-2.5 transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--drop-primary)',
              color: ctaText,
              borderRadius: '2px',
            }}
          >
            <MessageCircle size={18} />
            <span>إرسال ملخص الطلب عبر واتساب</span>
          </a>

          <button
            type="button"
            onClick={onContinue}
            className="w-full py-3.5 text-sm font-medium border cursor-pointer inline-flex items-center justify-center gap-2 hover:opacity-90"
            style={{
              borderColor: 'var(--drop-border)',
              color: 'var(--drop-text)',
              borderRadius: '2px',
            }}
          >
            <ArrowRight size={15} />
            <span>العودة إلى المتجر</span>
          </button>
        </div>
      </div>
    </div>
  );
}
