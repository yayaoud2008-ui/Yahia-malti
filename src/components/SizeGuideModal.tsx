import { X } from 'lucide-react';
import { SIZE_GUIDE_ROWS } from '../lib/shared';

interface SizeGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function SizeGuideModal({ open, onClose }: SizeGuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="size-guide-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl border p-6 md:p-8 theme-surface"
        style={{
          borderColor: 'var(--drop-border)',
          borderRadius: '2px',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h2
              id="size-guide-title"
              className="text-xl font-bold"
              style={{ color: 'var(--drop-text)' }}
            >
              دليل المقاسات — قصة مسار الواسعة
            </h2>
            <p className="text-sm mt-1" style={{ color: 'var(--drop-muted)' }}>
              جميع القطع بقصة Boxy Oversized مريحة. إن كنت تفضل مقاساً أقرب للجسم، اختر مقاساً أقل بدرجة.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 inline-flex items-center justify-center cursor-pointer"
            style={{ color: 'var(--drop-text)' }}
            aria-label="إغلاق دليل المقاسات"
          >
            <X size={20} />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr
                className="border-b text-xs"
                style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-muted)' }}
              >
                <th className="py-3 font-medium">المقاس</th>
                <th className="py-3 font-medium">عرض الصدر</th>
                <th className="py-3 font-medium">الطول</th>
                <th className="py-3 font-medium">الكتف</th>
                <th className="py-3 font-medium">الطول المناسب</th>
              </tr>
            </thead>
            <tbody>
              {SIZE_GUIDE_ROWS.map((row) => (
                <tr
                  key={row.size}
                  className="border-b text-sm"
                  style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)' }}
                >
                  <td
                    className="py-3 font-mono-num font-semibold"
                    style={{ color: 'var(--drop-primary)' }}
                  >
                    {row.size}
                  </td>
                  <td className="py-3 font-mono-num">{row.chest}</td>
                  <td className="py-3 font-mono-num">{row.length}</td>
                  <td className="py-3 font-mono-num">{row.shoulder}</td>
                  <td className="py-3 font-mono-num" style={{ color: 'var(--drop-muted)' }}>
                    {row.fit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
