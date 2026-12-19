import { useState } from 'react';
import { Plus, Trash2, Upload, Eye } from 'lucide-react';
import {
  PATTERN_LABELS,
  PATTERN_TYPES,
  type Drop,
  type PatternType,
} from '../../lib/shared';
import { apiRequest } from '../../lib/api';
import { buildThemeStyleObject, getContrastTextOnColor } from '../../lib/theme';
import { DropPattern } from '../../components/DropPattern';
import { SafeImage } from '../../components/SafeImage';

interface AdminDropsTabProps {
  drops: Drop[];
  canEdit: boolean;
  onRefresh: () => Promise<void>;
  onPreviewGlobal: (drop: Drop) => void;
}

interface DropDraft {
  id?: string;
  slug: string;
  name: string;
  shortName: string;
  englishName: string;
  tagline: string;
  description: string;
  primary: string;
  secondary: string;
  bg: string;
  text: string;
  coverImage: string;
  pattern: PatternType;
  isFeatured: boolean;
  isUpcoming: boolean;
  launchDate: string;
  order: number;
}

function toDraft(drop?: Drop): DropDraft {
  if (!drop) {
    return {
      slug: '',
      name: '',
      shortName: '',
      englishName: '',
      tagline: '',
      description: '',
      primary: '#D4A33A',
      secondary: '#8C621F',
      bg: '#0B0A08',
      text: '#F6F1E7',
      coverImage: '/src/assets/images/hero_desert_masar_1797701798759.jpg',
      pattern: 'dunes',
      isFeatured: false,
      isUpcoming: false,
      launchDate: '',
      order: 5,
    };
  }
  return {
    id: drop.id,
    slug: drop.slug,
    name: drop.name,
    shortName: drop.shortName,
    englishName: drop.englishName,
    tagline: drop.tagline,
    description: drop.description,
    primary: drop.theme.primary,
    secondary: drop.theme.secondary,
    bg: drop.theme.bg,
    text: drop.theme.text,
    coverImage: drop.coverImage,
    pattern: drop.pattern,
    isFeatured: drop.isFeatured,
    isUpcoming: drop.isUpcoming,
    launchDate: drop.launchDate ? drop.launchDate.slice(0, 16) : '',
    order: drop.order,
  };
}

export function AdminDropsTab({ drops, canEdit, onRefresh, onPreviewGlobal }: AdminDropsTabProps) {
  const [draft, setDraft] = useState<DropDraft>(() => toDraft(drops[0]));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const previewStyle = buildThemeStyleObject({
    primary: draft.primary,
    secondary: draft.secondary,
    bg: draft.bg,
    text: draft.text,
  });
  const previewBtnText = getContrastTextOnColor(draft.primary);

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
      setDraft((prev) => ({ ...prev, coverImage: res.url }));
      setMessage('تم رفع صورة الغلاف بنجاح');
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

    const payload = {
      slug: draft.slug.trim().toLowerCase(),
      name: draft.name.trim(),
      shortName: draft.shortName.trim(),
      englishName: draft.englishName.trim(),
      tagline: draft.tagline.trim(),
      description: draft.description.trim(),
      theme: {
        primary: draft.primary,
        secondary: draft.secondary,
        bg: draft.bg,
        text: draft.text,
      },
      coverImage: draft.coverImage.trim(),
      pattern: draft.pattern,
      isFeatured: draft.isFeatured,
      isUpcoming: draft.isUpcoming,
      launchDate:
        draft.isUpcoming && draft.launchDate
          ? new Date(draft.launchDate).toISOString()
          : null,
      order: Number(draft.order) || 1,
    };

    try {
      if (draft.id) {
        await apiRequest(`/api/admin/drops/${draft.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setMessage('تم حفظ تعديلات الدرب والألوان وتطبيقها فوراً على المتجر');
      } else {
        const res = await apiRequest<{ drop: Drop }>('/api/admin/drops', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setDraft(toDraft(res.drop));
        setMessage('تم إنشاء الدرب الجديد بنجاح');
      }
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الدرب');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا الدرب؟')) return;
    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/admin/drops/${id}`, { method: 'DELETE' });
      await onRefresh();
      const remaining = drops.find((d) => d.id !== id);
      setDraft(toDraft(remaining));
      setMessage('تم حذف الدرب');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف الدرب');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Drops list sidebar */}
      <div className="lg:col-span-4 flex flex-col gap-3">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-base font-bold" style={{ color: 'var(--drop-text)' }}>
            الدروب الحالية ({drops.length})
          </h2>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setDraft(toDraft(undefined));
                setMessage('');
                setError('');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border cursor-pointer"
              style={{ borderColor: 'var(--drop-primary)', color: 'var(--drop-primary)', borderRadius: '2px' }}
            >
              <Plus size={14} />
              <span>درب جديد</span>
            </button>
          )}
        </div>

        {drops.map((d) => {
          const selected = draft.id === d.id;
          return (
            <div
              key={d.id}
              className="border p-4 flex items-center justify-between gap-3 cursor-pointer theme-transition"
              style={{
                borderColor: selected ? d.theme.primary : 'var(--drop-border)',
                backgroundColor: selected ? 'var(--drop-surface)' : 'transparent',
                borderRadius: '2px',
              }}
              onClick={() => {
                setDraft(toDraft(d));
                setMessage('');
                setError('');
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-4 h-4 rounded-full shrink-0 border border-white/25"
                  style={{ backgroundColor: d.theme.primary }}
                />
                <div className="min-w-0">
                  <p className="font-calligraphy text-2xl leading-none truncate" style={{ color: 'var(--drop-text)' }}>
                    {d.name}
                  </p>
                  <p className="text-xs mt-1 truncate" style={{ color: 'var(--drop-muted)' }}>
                    {d.slug} · {PATTERN_LABELS[d.pattern]}
                  </p>
                </div>
              </div>
              <button
                type="button"
                title="معاينة الثيم على المتجر"
                onClick={(e) => {
                  e.stopPropagation();
                  onPreviewGlobal(d);
                }}
                className="p-2 opacity-70 hover:opacity-100 cursor-pointer shrink-0"
                style={{ color: 'var(--drop-primary)' }}
              >
                <Eye size={16} />
              </button>
            </div>
          );
        })}
      </div>

      {/* Live Theme Studio & Form */}
      <div className="lg:col-span-8 flex flex-col gap-6">
        {/* Real-time live preview card BEFORE saving */}
        <div
          className="relative overflow-hidden border p-6 md:p-8 theme-transition"
          style={{
            ...(previewStyle as React.CSSProperties),
            backgroundColor: 'var(--drop-bg)',
            borderColor: 'var(--drop-border)',
            color: 'var(--drop-text)',
            borderRadius: '2px',
          }}
        >
          <div className="absolute inset-0 opacity-30 pointer-events-none">
            <DropPattern pattern={draft.pattern} />
          </div>
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-7 flex flex-col gap-2">
              <span className="text-xs font-medium" style={{ color: 'var(--drop-primary)' }}>
                معاينة حية للثيم قبل الحفظ
              </span>
              <h3 className="font-calligraphy text-4xl md:text-5xl">
                {draft.name || 'اسم الدرب الجديد'}
              </h3>
              <p className="text-sm opacity-75">{draft.tagline || 'شعار الدرب سيظهر هنا'}</p>
              <div className="mt-3 flex items-center gap-3">
                <span
                  className="px-5 py-2 text-xs font-bold inline-block"
                  style={{ backgroundColor: draft.primary, color: previewBtnText, borderRadius: '2px' }}
                >
                  اطلب الآن
                </span>
                <span
                  className="px-4 py-2 text-xs border inline-block"
                  style={{ borderColor: draft.secondary, color: draft.text, borderRadius: '2px' }}
                >
                  لون ثانوي
                </span>
              </div>
            </div>
            <div className="md:col-span-5 aspect-[16/10] overflow-hidden border" style={{ borderColor: 'var(--drop-border)' }}>
              <SafeImage src={draft.coverImage} alt="معاينة الغلاف" className="w-full h-full object-cover" />
            </div>
          </div>
        </div>

        {/* Form */}
        <form
          onSubmit={handleSave}
          className="border p-6 flex flex-col gap-5 theme-surface"
          style={{ borderColor: 'var(--drop-border)', borderRadius: '2px' }}
        >
          {/* Color Pickers Row */}
          <div>
            <h3 className="text-sm font-bold mb-3" style={{ color: 'var(--drop-text)' }}>
              ألوان الدرب الديناميكية (تُحقن كمتغيرات CSS بعد التحقق الأمني)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {(
                [
                  ['primary', 'اللون الأساسي'],
                  ['secondary', 'اللون الثانوي'],
                  ['bg', 'لون الخلفية'],
                  ['text', 'لون النص'],
                ] as const
              ).map(([field, label]) => (
                <label
                  key={field}
                  className="flex flex-col gap-2 border p-3 cursor-pointer"
                  style={{ borderColor: 'var(--drop-border)', borderRadius: '2px' }}
                >
                  <span className="text-xs" style={{ color: 'var(--drop-muted)' }}>
                    {label}
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      disabled={!canEdit}
                      value={draft[field]}
                      onChange={(e) => setDraft((prev) => ({ ...prev, [field]: e.target.value.toUpperCase() }))}
                      className="w-9 h-9 border-0 bg-transparent cursor-pointer p-0"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      disabled={!canEdit}
                      value={draft[field]}
                      onChange={(e) => setDraft((prev) => ({ ...prev, [field]: e.target.value }))}
                      className="w-full text-xs font-mono-num bg-transparent outline-none"
                      style={{ color: 'var(--drop-text)' }}
                    />
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5 text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
              الاسم بالخط العربي
              <input
                required
                disabled={!canEdit}
                value={draft.name}
                onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="مسار الواحة"
                className="px-3 py-2.5 text-sm font-normal border bg-transparent outline-none"
                style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
              الاسم القصير
              <input
                required
                disabled={!canEdit}
                value={draft.shortName}
                onChange={(e) => setDraft((prev) => ({ ...prev, shortName: e.target.value }))}
                placeholder="الواحة"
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
                placeholder="oasis"
                className="px-3 py-2.5 text-sm font-mono-num text-right font-normal border bg-transparent outline-none"
                style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
              الاسم الإنجليزي
              <input
                required
                dir="ltr"
                disabled={!canEdit}
                value={draft.englishName}
                onChange={(e) => setDraft((prev) => ({ ...prev, englishName: e.target.value }))}
                placeholder="Oasis"
                className="px-3 py-2.5 text-sm text-right font-normal border bg-transparent outline-none"
                style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5 text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
            الشعار القصير (Tagline)
            <input
              required
              disabled={!canEdit}
              value={draft.tagline}
              onChange={(e) => setDraft((prev) => ({ ...prev, tagline: e.target.value }))}
              className="px-3 py-2.5 text-sm font-normal border bg-transparent outline-none"
              style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
            />
          </label>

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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <label className="flex flex-col gap-1.5 text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
              النقش الهندسي (SVG)
              <select
                disabled={!canEdit}
                value={draft.pattern}
                onChange={(e) => setDraft((prev) => ({ ...prev, pattern: e.target.value as PatternType }))}
                className="px-3 py-2.5 text-sm font-normal border outline-none"
                style={{
                  borderColor: 'var(--drop-border)',
                  backgroundColor: 'var(--drop-surface)',
                  color: 'var(--drop-text)',
                  borderRadius: '2px',
                }}
              >
                {PATTERN_TYPES.map((p) => (
                  <option key={p} value={p} style={{ backgroundColor: '#111', color: '#fff' }}>
                    {PATTERN_LABELS[p]}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
              ترتيب الظهور
              <input
                type="number"
                min={1}
                max={99}
                disabled={!canEdit}
                value={draft.order}
                onChange={(e) => setDraft((prev) => ({ ...prev, order: Number(e.target.value) }))}
                className="px-3 py-2.5 text-sm font-mono-num font-normal border bg-transparent outline-none"
                style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
              />
            </label>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <label className="flex-1 flex flex-col gap-1.5 text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
              رابط صورة الغلاف
              <input
                required
                dir="ltr"
                disabled={!canEdit}
                value={draft.coverImage}
                onChange={(e) => setDraft((prev) => ({ ...prev, coverImage: e.target.value }))}
                className="px-3 py-2.5 text-xs font-mono-num text-right font-normal border bg-transparent outline-none"
                style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
              />
            </label>
            {canEdit && (
              <label
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold border cursor-pointer shrink-0"
                style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
              >
                <Upload size={14} />
                <span>{uploading ? 'جاري الرفع...' : 'رفع صورة'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleUploadCover}
                />
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs" style={{ color: 'var(--drop-text)' }}>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={draft.isFeatured}
                onChange={(e) => setDraft((prev) => ({ ...prev, isFeatured: e.target.checked }))}
              />
              <span>الدرب الرئيسي عند فتح المتجر</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={draft.isUpcoming}
                onChange={(e) => setDraft((prev) => ({ ...prev, isUpcoming: e.target.checked }))}
              />
              <span>درب قادم (مع عداد تنازلي)</span>
            </label>
          </div>

          {draft.isUpcoming && (
            <label className="flex flex-col gap-1.5 text-xs font-bold max-w-xs" style={{ color: 'var(--drop-text)' }}>
              موعد الإطلاق
              <input
                type="datetime-local"
                disabled={!canEdit}
                value={draft.launchDate}
                onChange={(e) => setDraft((prev) => ({ ...prev, launchDate: e.target.value }))}
                className="px-3 py-2 text-xs font-mono-num border bg-transparent outline-none"
                style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
              />
            </label>
          )}

          {message && <p className="text-xs" style={{ color: 'var(--drop-primary)' }}>{message}</p>}
          {error && <p className="text-xs text-red-400">{error}</p>}

          {canEdit && (
            <div className="flex items-center justify-between gap-4 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-3 text-sm font-bold cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--drop-primary)',
                  color: getContrastTextOnColor(draft.primary),
                  borderRadius: '2px',
                }}
              >
                {saving ? 'جاري الحفظ...' : draft.id ? 'حفظ الدرب والثيم' : 'إنشاء الدرب'}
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
    </div>
  );
}
