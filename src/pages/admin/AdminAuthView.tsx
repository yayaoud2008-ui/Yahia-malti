import { useState } from 'react';
import { Lock, ArrowRight } from 'lucide-react';
import { apiRequest, setAuthToken } from '../../lib/api';
import type { AdminRole } from '../../lib/shared';
import { getContrastTextOnColor } from '../../lib/theme';

export interface AdminUserInfo {
  id: string;
  email: string;
  role: AdminRole;
  totpEnabled: boolean;
}

interface AdminAuthViewProps {
  needsSetup: boolean;
  primaryColor: string;
  onAuthenticated: (user: AdminUserInfo) => void;
  onBackHome: () => void;
}

export function AdminAuthView({
  needsSetup,
  primaryColor,
  onAuthenticated,
  onBackHome,
}: AdminAuthViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [requiresTotp, setRequiresTotp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const ctaText = getContrastTextOnColor(primaryColor);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = needsSetup ? '/api/auth/setup' : '/api/auth/login';
      const payload = needsSetup
        ? { email: email.trim(), password }
        : { email: email.trim(), password, totpCode: totpCode.trim() || undefined };
      const res = await apiRequest<{ token: string; user: AdminUserInfo }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      const typed = err as Error & { data?: Record<string, unknown> };
      if (typed.data?.requiresTotp) {
        setRequiresTotp(true);
      }
      setError(typed.message || 'تعذر تسجيل الدخول');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pt-24 pb-16 px-5 flex flex-col items-center justify-center">
      <div
        className="w-full max-w-md border p-8 flex flex-col gap-6 theme-surface"
        style={{ borderColor: 'var(--drop-border)', borderRadius: '2px' }}
      >
        <div className="flex flex-col items-center text-center gap-2">
          <Lock size={26} style={{ color: 'var(--drop-primary)' }} />
          <span className="font-calligraphy text-5xl" style={{ color: 'var(--drop-primary)' }}>
            مسار
          </span>
          <h1 className="text-xl font-bold" style={{ color: 'var(--drop-text)' }}>
            {needsSetup ? 'الإعداد الأولي لحساب المدير' : 'دخول لوحة الإدارة'}
          </h1>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--drop-muted)' }}>
            {needsSetup
              ? 'أنشئ حساب المدير العام الأول الآن لحماية لوحة التحكم. سيُقفل هذا النموذج تلقائياً بعد الإنشاء.'
              : 'أدخل بيانات المدير للوصول إلى الدروب، المنتجات، والطلبات.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="admin-email" className="text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
              البريد الإلكتروني
            </label>
            <input
              id="admin-email"
              type="email"
              dir="ltr"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@masar.dz"
              className="w-full px-4 py-3 text-sm text-right border bg-transparent outline-none focus:border-[var(--drop-primary)]"
              style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="admin-password" className="text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
              كلمة المرور {needsSetup ? '(8 أحرف على الأقل)' : ''}
            </label>
            <input
              id="admin-password"
              type="password"
              dir="ltr"
              required
              minLength={needsSetup ? 8 : 1}
              autoComplete={needsSetup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 py-3 text-sm text-right border bg-transparent outline-none focus:border-[var(--drop-primary)]"
              style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
            />
          </div>

          {requiresTotp && !needsSetup && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="admin-totp" className="text-xs font-bold" style={{ color: 'var(--drop-primary)' }}>
                رمز المصادقة الثنائية (6 أرقام)
              </label>
              <input
                id="admin-totp"
                type="text"
                inputMode="numeric"
                dir="ltr"
                maxLength={6}
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                className="w-full px-4 py-3 text-sm font-mono-num text-center tracking-widest border bg-transparent outline-none focus:border-[var(--drop-primary)]"
                style={{ borderColor: 'var(--drop-primary)', color: 'var(--drop-text)', borderRadius: '2px' }}
              />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3 text-xs border"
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
            disabled={loading}
            className="w-full py-3.5 text-sm font-bold cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: 'var(--drop-primary)', color: ctaText, borderRadius: '2px' }}
          >
            {loading
              ? 'جاري التحقق...'
              : needsSetup
                ? 'إنشاء الحساب والدخول'
                : 'تسجيل الدخول'}
          </button>
        </form>

        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center justify-center gap-2 text-xs cursor-pointer opacity-70 hover:opacity-100"
          style={{ color: 'var(--drop-text)' }}
        >
          <ArrowRight size={14} />
          <span>العودة إلى المتجر</span>
        </button>
      </div>
    </div>
  );
}
