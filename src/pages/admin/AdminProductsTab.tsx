import { useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import {
  SIZES,
  formatDA,
  getTotalStock,
  type Drop,
  type Product,
  type SizeCode,
} from '../../lib/shared';
import { apiRequest } from '../../lib/api';
import { getContrastTextOnColor } from '../../lib/theme';
import { SafeImage } from '../../components/SafeImage';

interface AdminProductsTabProps {
  drops: Drop[];
  products: Product[];
  primaryColor: string;
  canEdit: boolean;
  onRefresh: () => Promise<void>;
}

interface ProductDraft {
  id?: string;
  dropId: string;
  slug: string;
  name: string;
  description: string;
  material: string;
  fit: string;
  price: number;
  imageUrl: string;
  secondImageUrl: string;
  stock: Record<SizeCode, number>;
  isLimited: boolean;
  isFeatured: boolean;
}

function toDraft(drops: Drop[], product?: Product): ProductDraft {
  if (!product) {
    return {
      dropId: drops[0]?.id || '',
      slug: '',
      name: '',
      description: '',
      material: '100% قطن مشط ثقيل — 480 GSM',
      fit: 'قصة Boxy Oversized واسعة',
      price: 6800,
      imageUrl: '/src/assets/images/product_hoodie_studio_1797701799977.jpg',
      secondImageUrl: '/src/assets/images/hero_desert_masar_1797701798759.jpg',
      stock: { S: 3, M: 5, L: 5, XL: 2 },
      isLimited: true,
      isFeatured: false,
    };
  }
  return {
    id: product.id,
    dropId: product.dropId,
    slug: product.slug,
    name: product.name,
    description: product.description,
    material: product.material,
    fit: product.fit,
    price: product.price,
    imageUrl: product.images[0] || '',
    secondImageUrl: product.images[1] || '',
    stock: { ...product.stock },
    isLimited: product.isLimited,
    isFeatured: product.isFeatured,
  };
}

export function AdminProductsTab({
  drops,
  products,
  primaryColor,
  canEdit,
  onRefresh,
}: AdminProductsTabProps) {
  const [draft, setDraft] = useState<ProductDraft>(() => toDraft(drops, products[0]));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>, slot: 'first' | 'second') => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const form = new FormData();
      form.append('image', file);
      const res = await apiRequest<{ url: string }>('/api/admin/upload', {
        method: 'POST',
        body: form,
      });
      setDraft((prev) =>
        slot === 'first' ? { ...prev, imageUrl: res.url } : { ...prev, secondImageUrl: res.url },
      );
      setMessage('تم رفع الصورة وتدقيق صيغتها بنجاح');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل رفع الصورة');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');

    const images = [draft.imageUrl.trim()];
    if (draft.secondImageUrl.trim()) images.push(draft.secondImageUrl.trim());

    const payload = {
      dropId: draft.dropId,
      slug: draft.slug.trim().toLowerCase(),
      name: draft.name.trim(),
      description: draft.description.trim(),
      material: draft.material.trim(),
      fit: draft.fit.trim(),
      price: Number(draft.price),
      images,
      stock: {
        S: Number(draft.stock.S) || 0,
        M: Number(draft.stock.M) || 0,
        L: Number(draft.stock.L) || 0,
        XL: Number(draft.stock.XL) || 0,
      },
      isLimited: draft.isLimited,
      isFeatured: draft.isFeatured,
    };

    try {
      if (draft.id) {
        await apiRequest(`/api/admin/products/${draft.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setMessage('تم تحديث بيانات القطعة والمخزون');
      } else {
        const res = await apiRequest<{ product: Product }>('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setDraft(toDraft(drops, res.product));
        setMessage('تمت إضافة القطعة الجديدة بنجاح');
      }
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ القطعة');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذه القطعة؟')) return;
    try {
      await apiRequest(`/api/admin/products/${id}`, { method: 'DELETE' });
      await onRefresh();
      setDraft(toDraft(drops, products.find((p) => p.id !== id)));
      setMessage('تم حذف القطعة');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف القطعة');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Products list */}
      <div className="lg:col-span-5 flex flex-col gap-3">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-base font-bold" style={{ color: 'var(--drop-text)' }}>
            القطع ({products.length})
          </h2>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setDraft(toDraft(drops));
                setMessage('');
                setError('');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border cursor-pointer"
              style={{ borderColor: 'var(--drop-primary)', color: 'var(--drop-primary)', borderRadius: '2px' }}
            >
              <Plus size={14} />
              <span>قطعة جديدة</span>
            </button>
          )}
        </div>

        <div className="flex flex-col gap-2 max-h-[680px] overflow-y-auto pl-1">
          {products.map((p) => {
            const drop = drops.find((d) => d.id === p.dropId);
            const selected = draft.id === p.id;
            const total = getTotalStock(p.stock);
            return (
              <div
                key={p.id}
                onClick={() => {
                  setDraft(toDraft(drops, p));
                  setMessage('');
                  setError('');
                }}
                className="border p-3 flex items-center gap-3 cursor-pointer theme-transition"
                style={{
                  borderColor: selected ? 'var(--drop-primary)' : 'var(--drop-border)',
                  backgroundColor: selected ? 'var(--drop-surface)' : 'transparent',
                  borderRadius: '2px',
                }}
              >
                <div className="w-12 h-16 overflow-hidden border shrink-0" style={{ borderColor: 'var(--drop-border)' }}>
                  <SafeImage src={p.images[0]} alt={p.name} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate" style={{ color: 'var(--drop-text)' }}>
                    {p.name}
                  </p>
                  <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--drop-muted)' }}>
                    {drop?.shortName || '—'} · <span className="font-mono-num">{formatDA(p.price)}</span> · مخزون {total}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Product Editor Form */}
      <form
        onSubmit={handleSave}
        className="lg:col-span-7 border p-6 flex flex-col gap-5 theme-surface"
        style={{ borderColor: 'var(--drop-border)', borderRadius: '2px' }}
      >
        <h3 className="text-base font-bold" style={{ color: 'var(--drop-text)' }}>
          {draft.id ? 'تعديل القطعة والمخزون' : 'إضافة قطعة جديدة'}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5 text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
            اسم القطعة
            <input
              required
              disabled={!canEdit}
              value={draft.name}
              onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
              className="px-3 py-2.5 text-sm font-normal border bg-transparent outline-none"
              style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
            الرابط المختصر (slug)
            <input
              required
              dir="ltr"
              disabled={!canEdit}
              value={draft.slug}
              onChange={(e) => setDraft((prev) => ({ ...prev, slug: e.target.value.toLowerCase() }))}
              placeholder="desert-cargo-pant"
              className="px-3 py-2.5 text-sm font-mono-num text-right font-normal border bg-transparent outline-none"
              style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
            />
          </label>

          <label className="flex flex-col gap-1.5 text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
            الدرب
            <select
              disabled={!canEdit}
              value={draft.dropId}
              onChange={(e) => setDraft((prev) => ({ ...prev, dropId: e.target.value }))}
              className="px-3 py-2.5 text-sm font-normal border outline-none"
              style={{
                borderColor: 'var(--drop-border)',
                backgroundColor: 'var(--drop-surface)',
                color: 'var(--drop-text)',
                borderRadius: '2px',
              }}
            >
              {drops.map((d) => (
                <option key={d.id} value={d.id} style={{ backgroundColor: '#111', color: '#fff' }}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5 text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
            السعر (دج)
            <input
              type="number"
              required
              min={500}
              max={200000}
              disabled={!canEdit}
              value={draft.price}
              onChange={(e) => setDraft((prev) => ({ ...prev, price: Number(e.target.value) }))}
              className="px-3 py-2.5 text-sm font-mono-num font-normal border bg-transparent outline-none"
              style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
            />
          </label>
        </div>

        <label className="flex flex-col gap-1.5 text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
          الوصف
          <textarea
            rows={2}
            required
            disabled={!canEdit}
            value={draft.description}
            onChange={(e) => setDraft((prev) => ({ ...prev, description: e.target.value }))}
            className="px-3 py-2.5 text-sm font-normal border bg-transparent outline-none resize-none"
            style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5 text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
            الخامة
            <input
              required
              disabled={!canEdit}
              value={draft.material}
              onChange={(e) => setDraft((prev) => ({ ...prev, material: e.target.value }))}
              className="px-3 py-2.5 text-sm font-normal border bg-transparent outline-none"
              style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
            القصة
            <input
              required
              disabled={!canEdit}
              value={draft.fit}
              onChange={(e) => setDraft((prev) => ({ ...prev, fit: e.target.value }))}
              className="px-3 py-2.5 text-sm font-normal border bg-transparent outline-none"
              style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
            />
          </label>
        </div>

        {/* Stock per size */}
        <div>
          <p className="text-xs font-bold mb-2" style={{ color: 'var(--drop-text)' }}>
            المخزون حسب المقاس
          </p>
          <div className="grid grid-cols-4 gap-3">
            {SIZES.map((s) => (
              <label key={s} className="flex flex-col gap-1 text-xs" style={{ color: 'var(--drop-muted)' }}>
                <span className="font-mono-num font-bold" style={{ color: 'var(--drop-primary)' }}>
                  {s}
                </span>
                <input
                  type="number"
                  min={0}
                  max={999}
                  disabled={!canEdit}
                  value={draft.stock[s]}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      stock: { ...prev.stock, [s]: Number(e.target.value) },
                    }))
                  }
                  className="px-3 py-2 font-mono-num text-sm border bg-transparent outline-none"
                  style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
                />
              </label>
            ))}
          </div>
        </div>

        {/* Images + secure upload */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <label className="flex-1 flex flex-col gap-1 text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
              الصورة الرئيسية
              <input
                required
                dir="ltr"
                disabled={!canEdit}
                value={draft.imageUrl}
                onChange={(e) => setDraft((prev) => ({ ...prev, imageUrl: e.target.value }))}
                className="px-3 py-2 text-xs font-mono-num text-right border bg-transparent outline-none"
                style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
              />
            </label>
            {canEdit && (
              <label
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold border cursor-pointer shrink-0"
                style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
              >
                <Upload size={14} />
                <span>{uploading ? 'رفع...' : 'رفع'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleUpload(e, 'first')}
                />
              </label>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <label className="flex-1 flex flex-col gap-1 text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
              الصورة الثانوية (تظهر عند التمرير)
              <input
                dir="ltr"
                disabled={!canEdit}
                value={draft.secondImageUrl}
                onChange={(e) => setDraft((prev) => ({ ...prev, secondImageUrl: e.target.value }))}
                className="px-3 py-2 text-xs font-mono-num text-right border bg-transparent outline-none"
                style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
              />
            </label>
            {canEdit && (
              <label
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold border cursor-pointer shrink-0"
                style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
              >
                <Upload size={14} />
                <span>رفع</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleUpload(e, 'second')}
                />
              </label>
            )}
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--drop-text)' }}>
          <input
            type="checkbox"
            disabled={!canEdit}
            checked={draft.isLimited}
            onChange={(e) => setDraft((prev) => ({ ...prev, isLimited: e.target.checked }))}
          />
          <span>وسم "إصدار محدود"</span>
        </label>

        {message && <p className="text-xs" style={{ color: 'var(--drop-primary)' }}>{message}</p>}
        {error && <p className="text-xs text-red-400">{error}</p>}

        {canEdit && (
          <div className="flex items-center justify-between pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-3 text-sm font-bold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: primaryColor,
                color: getContrastTextOnColor(primaryColor),
                borderRadius: '2px',
              }}
            >
              {saving ? 'جاري الحفظ...' : draft.id ? 'حفظ القطعة' : 'إضافة القطعة'}
            </button>
            {draft.id && (
              <button
                type="button"
                onClick={() => handleDelete(draft.id!)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs border border-red-500/40 text-red-400 cursor-pointer hover:bg-red-500/10"
                style={{ borderRadius: '2px' }}
              >
                <Trash2 size={14} />
                <span>حذف</span>
              </button>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
