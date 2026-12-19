import { useCallback, useEffect, useState } from 'react';
import { Download, LogOut, ShieldCheck, Search, RefreshCw } from 'lucide-react';
import {
  ADMIN_ROLES,
  ADMIN_ROLE_LABELS,
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  formatDA,
  type AdminRole,
  type AuditLog,
  type Drop,
  type Order,
  type OrderStatus,
  type Product,
  type StoreSettings,
} from '../../lib/shared';
import { apiRequest, downloadAuthenticatedCsv, setAuthToken } from '../../lib/api';
import { getContrastTextOnColor } from '../../lib/theme';
import { AdminAuthView, type AdminUserInfo } from './AdminAuthView';
import { AdminDropsTab } from './AdminDropsTab';
import { AdminProductsTab } from './AdminProductsTab';

interface AdminOverviewResponse {
  drops: Drop[];
  products: Product[];
  orders: Order[];
  settings: StoreSettings;
  auditLogs: AuditLog[];
  backups: Array<{ name: string; size: number; createdAt: string }>;
  admins: Array<{ id: string; email: string; role: AdminRole; totpEnabled: boolean; createdAt: string }>;
  stats: {
    totalOrders: number;
    pendingOrders: number;
    deliveredOrders: number;
    totalRevenue: number;
    totalProducts: number;
    totalDrops: number;
  };
}

interface AdminPageProps {
  primaryColor: string;
  onStorefrontUpdated: () => Promise<void>;
  onPreviewDrop: (drop: Drop) => void;
  onNavigateHome: () => void;
}

type TabKey = 'orders' | 'drops' | 'products' | 'security';

export function AdminPage({
  primaryColor,
  onStorefrontUpdated,
  onPreviewDrop,
  onNavigateHome,
}: AdminPageProps) {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [user, setUser] = useState<AdminUserInfo | null>(null);
  const [tab, setTab] = useState<TabKey>('orders');
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [phoneQuery, setPhoneQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // TOTP setup state
  const [totpSetup, setTotpSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [totpVerifyCode, setTotpVerifyCode] = useState('');

  // Settings form state
  const [settingsForm, setSettingsForm] = useState<StoreSettings | null>(null);

  // Add team member form state
  const [memberEmail, setMemberEmail] = useState('');
  const [memberPassword, setMemberPassword] = useState('');
  const [memberRole, setMemberRole] = useState<AdminRole>('FULFILLMENT');

  const loadOverview = useCallback(async () => {
    const res = await apiRequest<AdminOverviewResponse>('/api/admin/overview');
    setData(res);
    setSettingsForm(res.settings);
    await onStorefrontUpdated();
  }, [onStorefrontUpdated]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const status = await apiRequest<{
          authenticated: boolean;
          needsSetup: boolean;
          user: AdminUserInfo | null;
        }>('/api/auth/status');
        if (!active) return;
        setNeedsSetup(status.needsSetup);
        if (status.authenticated && status.user) {
          setUser(status.user);
          await loadOverview();
        }
      } catch {
        // show login form
      } finally {
        if (active) setCheckingAuth(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadOverview]);

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // clear locally regardless
    }
    setAuthToken(null);
    setUser(null);
    setData(null);
  };

  const handleOrderStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadOverview();
      setNotice('تم تحديث حالة الطلب بنجاح');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث الحالة');
    }
  };

  const handleExportCsv = async () => {
    try {
      await downloadAuthenticatedCsv(statusFilter);
      setNotice('تم تنزيل ملف CSV للطلبات');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر التصدير');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm) return;
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settingsForm),
      });
      await loadOverview();
      setNotice('تم حفظ إعدادات المتجر بنجاح');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الإعدادات');
    }
  };

  const handleInitTotp = async () => {
    setError('');
    try {
      const res = await apiRequest<{ secret: string; otpauthUri: string }>('/api/auth/totp/init', {
        method: 'POST',
      });
      setTotpSetup(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء إعداد 2FA');
    }
  };

  const handleEnableTotp = async () => {
    setError('');
    try {
      await apiRequest('/api/auth/totp/enable', {
        method: 'POST',
        body: JSON.stringify({ code: totpVerifyCode }),
      });
      setUser((prev) => (prev ? { ...prev, totpEnabled: true } : prev));
      setTotpSetup(null);
      setTotpVerifyCode('');
      setNotice('تم تفعيل المصادقة الثنائية (2FA) لحسابك');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'الرمز غير صحيح');
    }
  };

  const handleDisableTotp = async () => {
    setError('');
    try {
      await apiRequest('/api/auth/totp/disable', { method: 'POST' });
      setUser((prev) => (prev ? { ...prev, totpEnabled: false } : prev));
      setNotice('تم إيقاف المصادقة الثنائية');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر الإيقاف');
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/admin/admins', {
        method: 'POST',
        body: JSON.stringify({
          email: memberEmail.trim(),
          password: memberPassword,
          role: memberRole,
        }),
      });
      setMemberEmail('');
      setMemberPassword('');
      await loadOverview();
      setNotice('تمت إضافة عضو الفريق بنجاح');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إضافة العضو');
    }
  };

  const handleManualBackup = async () => {
    setError('');
    try {
      await apiRequest('/api/admin/backups', { method: 'POST' });
      await loadOverview();
      setNotice('تم إنشاء نسخة احتياطية جديدة');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إنشاء النسخة الاحتياطية');
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <span className="font-calligraphy text-5xl" style={{ color: 'var(--drop-primary)' }}>
          مسار
        </span>
      </div>
    );
  }

  if (!user) {
    return (
      <AdminAuthView
        needsSetup={needsSetup}
        primaryColor={primaryColor}
        onBackHome={onNavigateHome}
        onAuthenticated={async (authed) => {
          setUser(authed);
          setNeedsSetup(false);
          await loadOverview();
        }}
      />
    );
  }

  const isSuper = user.role === 'SUPER_ADMIN';
  const canEditCatalog = user.role === 'SUPER_ADMIN' || user.role === 'EDITOR';
  const canManageOrders = user.role === 'SUPER_ADMIN' || user.role === 'FULFILLMENT';
  const ctaText = getContrastTextOnColor(primaryColor);

  const filteredOrders = (data?.orders || []).filter((o) => {
    const matchStatus = statusFilter === 'all' || o.status === statusFilter;
    const matchPhone =
      !phoneQuery.trim() ||
      o.phone.includes(phoneQuery.trim()) ||
      o.orderNumber.toLowerCase().includes(phoneQuery.trim().toLowerCase()) ||
      o.customerName.includes(phoneQuery.trim());
    return matchStatus && matchPhone;
  });

  return (
    <div className="pt-24 pb-24 max-w-7xl mx-auto px-5 md:px-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b" style={{ borderColor: 'var(--drop-border)' }}>
        <div>
          <p className="text-xs font-medium mb-1" style={{ color: 'var(--drop-primary)' }}>
            لوحة تحكم مسار · {ADMIN_ROLE_LABELS[user.role]}
          </p>
          <h1 className="font-calligraphy text-5xl" style={{ color: 'var(--drop-text)' }}>
            إدارة المتجر
          </h1>
          <p dir="ltr" className="text-xs font-mono-num mt-1" style={{ color: 'var(--drop-muted)' }}>
            {user.email}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={loadOverview}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border cursor-pointer"
            style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
          >
            <RefreshCw size={14} />
            <span>تحديث</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border cursor-pointer"
            style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
          >
            <LogOut size={14} />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      {data && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 py-8 border-b" style={{ borderColor: 'var(--drop-border)' }}>
          {[
            ['إجمالي الطلبات', String(data.stats.totalOrders)],
            ['طلبات جديدة', String(data.stats.pendingOrders)],
            ['تم توصيلها', String(data.stats.deliveredOrders)],
            ['إجمالي المبيعات', formatDA(data.stats.totalRevenue)],
          ].map(([label, value]) => (
            <div
              key={label}
              className="border p-5 theme-surface"
              style={{ borderColor: 'var(--drop-border)', borderRadius: '2px' }}
            >
              <span className="text-xs block mb-2" style={{ color: 'var(--drop-muted)' }}>
                {label}
              </span>
              <span dir="ltr" className="font-mono-num text-2xl font-semibold block text-right" style={{ color: 'var(--drop-primary)' }}>
                {value}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 py-6">
        {(
          [
            ['orders', 'الطلبات'],
            ['drops', 'الدروب والألوان'],
            ['products', 'المنتجات والمخزون'],
            ['security', 'الإعدادات والأمان'],
          ] as Array<[TabKey, string]>
        ).map(([key, label]) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key);
                setNotice('');
                setError('');
              }}
              className="px-5 py-2.5 text-sm font-bold border cursor-pointer whitespace-nowrap shrink-0 theme-transition"
              style={{
                borderColor: active ? 'var(--drop-primary)' : 'var(--drop-border)',
                backgroundColor: active ? 'var(--drop-primary)' : 'transparent',
                color: active ? ctaText : 'var(--drop-text)',
                borderRadius: '2px',
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      {notice && (
        <div
          className="mb-6 p-3 text-xs border"
          style={{
            borderColor: 'var(--drop-primary)',
            backgroundColor: 'var(--drop-glow)',
            color: 'var(--drop-text)',
            borderRadius: '2px',
          }}
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          className="mb-6 p-3 text-xs border border-red-500/60 bg-red-500/10 text-red-300"
          style={{ borderRadius: '2px' }}
        >
          {error}
        </div>
      )}

      {/* TAB: ORDERS */}
      {tab === 'orders' && data && (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', ...ORDER_STATUSES] as Array<'all' | OrderStatus>).map((st) => {
                const active = statusFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className="px-3.5 py-2 text-xs font-medium border cursor-pointer whitespace-nowrap shrink-0"
                    style={{
                      borderColor: active ? 'var(--drop-primary)' : 'var(--drop-border)',
                      color: active ? 'var(--drop-primary)' : 'var(--drop-muted)',
                      borderRadius: '2px',
                    }}
                  >
                    {st === 'all' ? 'الكل' : ORDER_STATUS_LABELS[st]}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search
                  size={15}
                  className="absolute right-3 top-1/2 -translate-y-1/2 opacity-50"
                  style={{ color: 'var(--drop-text)' }}
                />
                <input
                  type="text"
                  value={phoneQuery}
                  onChange={(e) => setPhoneQuery(e.target.value)}
                  placeholder="بحث برقم الهاتف أو الطلب..."
                  className="pr-9 pl-4 py-2 text-xs border bg-transparent outline-none w-56"
                  style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
                />
              </div>

              {canManageOrders && (
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold border cursor-pointer"
                  style={{ borderColor: 'var(--drop-primary)', color: 'var(--drop-primary)', borderRadius: '2px' }}
                >
                  <Download size={14} />
                  <span>تصدير CSV</span>
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto border theme-surface" style={{ borderColor: 'var(--drop-border)', borderRadius: '2px' }}>
            <table className="w-full text-right border-collapse min-w-[820px]">
              <thead>
                <tr className="border-b text-xs" style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-muted)' }}>
                  <th className="p-4 font-medium">رقم الطلب</th>
                  <th className="p-4 font-medium">العميل والهاتف</th>
                  <th className="p-4 font-medium">الولاية</th>
                  <th className="p-4 font-medium">القطعة والمقاس</th>
                  <th className="p-4 font-medium">الإجمالي</th>
                  <th className="p-4 font-medium">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-sm" style={{ color: 'var(--drop-muted)' }}>
                      لا توجد طلبات مطابقة للبحث.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => (
                    <tr
                      key={order.id}
                      className="border-b text-sm"
                      style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)' }}
                    >
                      <td className="p-4 font-mono-num text-xs" style={{ color: 'var(--drop-primary)' }}>
                        {order.orderNumber}
                      </td>
                      <td className="p-4">
                        <div className="font-bold">{order.customerName}</div>
                        <div dir="ltr" className="font-mono-num text-xs text-right" style={{ color: 'var(--drop-muted)' }}>
                          {order.phone}
                        </div>
                      </td>
                      <td className="p-4 text-xs">
                        <div>{order.wilayaCode} - {order.wilayaName}</div>
                        <div className="truncate max-w-[180px]" style={{ color: 'var(--drop-muted)' }}>
                          {order.address}
                        </div>
                      </td>
                      <td className="p-4 text-xs">
                        <div className="font-medium">{order.productName}</div>
                        <div style={{ color: 'var(--drop-muted)' }}>
                          {order.dropName} · <span className="font-mono-num">{order.size}</span>
                        </div>
                      </td>
                      <td dir="ltr" className="p-4 font-mono-num text-sm text-right">
                        {formatDA(order.totalPrice)}
                      </td>
                      <td className="p-4">
                        <select
                          disabled={!canManageOrders}
                          value={order.status}
                          onChange={(e) => handleOrderStatusChange(order.id, e.target.value as OrderStatus)}
                          className="px-3 py-1.5 text-xs border outline-none cursor-pointer"
                          style={{
                            borderColor: 'var(--drop-border)',
                            backgroundColor: 'var(--drop-bg)',
                            color: 'var(--drop-text)',
                            borderRadius: '2px',
                          }}
                        >
                          {ORDER_STATUSES.map((s) => (
                            <option key={s} value={s} style={{ backgroundColor: '#111', color: '#fff' }}>
                              {ORDER_STATUS_LABELS[s]}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: DROPS & THEME PICKERS */}
      {tab === 'drops' && data && (
        <AdminDropsTab
          drops={data.drops}
          canEdit={isSuper}
          onRefresh={loadOverview}
          onPreviewGlobal={onPreviewDrop}
        />
      )}

      {/* TAB: PRODUCTS */}
      {tab === 'products' && data && (
        <AdminProductsTab
          drops={data.drops}
          products={data.products}
          primaryColor={primaryColor}
          canEdit={canEditCatalog}
          onRefresh={loadOverview}
        />
      )}

      {/* TAB: SECURITY, SETTINGS, 2FA, TEAM, BACKUPS & AUDIT LOGS */}
      {tab === 'security' && data && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Store Settings */}
          {settingsForm && (
            <form
              onSubmit={handleSaveSettings}
              className="lg:col-span-6 border p-6 flex flex-col gap-4 theme-surface"
              style={{ borderColor: 'var(--drop-border)', borderRadius: '2px' }}
            >
              <h2 className="text-base font-bold" style={{ color: 'var(--drop-text)' }}>
                إعدادات المتجر والشحن
              </h2>
              <label className="flex flex-col gap-1.5 text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
                رقم واتساب لاستقبال الطلبات (دولي بدون +)
                <input
                  dir="ltr"
                  disabled={!isSuper}
                  value={settingsForm.whatsappNumber}
                  onChange={(e) =>
                    setSettingsForm((prev) => (prev ? { ...prev, whatsappNumber: e.target.value } : prev))
                  }
                  className="px-3 py-2.5 text-sm font-mono-num text-right border bg-transparent outline-none"
                  style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-bold" style={{ color: 'var(--drop-text)' }}>
                نص الشريط العلوي
                <input
                  disabled={!isSuper}
                  value={settingsForm.announcementText}
                  onChange={(e) =>
                    setSettingsForm((prev) => (prev ? { ...prev, announcementText: e.target.value } : prev))
                  }
                  className="px-3 py-2.5 text-sm font-normal border bg-transparent outline-none"
                  style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
                />
              </label>
              <label className="inline-flex items-center gap-2 text-xs" style={{ color: 'var(--drop-text)' }}>
                <input
                  type="checkbox"
                  disabled={!isSuper}
                  checked={settingsForm.shippingEnabled}
                  onChange={(e) =>
                    setSettingsForm((prev) => (prev ? { ...prev, shippingEnabled: e.target.checked } : prev))
                  }
                />
                <span>تفعيل حساب رسوم الشحن حسب الولاية على الخادم</span>
              </label>
              {isSuper && (
                <button
                  type="submit"
                  className="self-start px-6 py-2.5 text-xs font-bold cursor-pointer"
                  style={{ backgroundColor: 'var(--drop-primary)', color: ctaText, borderRadius: '2px' }}
                >
                  حفظ الإعدادات
                </button>
              )}
            </form>
          )}

          {/* 2FA / TOTP */}
          <div
            className="lg:col-span-6 border p-6 flex flex-col gap-4 theme-surface"
            style={{ borderColor: 'var(--drop-border)', borderRadius: '2px' }}
          >
            <div className="flex items-center gap-2">
              <ShieldCheck size={18} style={{ color: 'var(--drop-primary)' }} />
              <h2 className="text-base font-bold" style={{ color: 'var(--drop-text)' }}>
                المصادقة الثنائية (2FA / TOTP)
              </h2>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--drop-muted)' }}>
              الحالة الحالية: {user.totpEnabled ? 'مفعّلة لحسابك' : 'غير مفعّلة'}. يمكنك ربط حسابك بأي تطبيق مصادقة مثل Google Authenticator أو Authy.
            </p>

            {user.totpEnabled ? (
              <button
                type="button"
                onClick={handleDisableTotp}
                className="self-start px-4 py-2 text-xs border border-red-500/40 text-red-400 cursor-pointer"
                style={{ borderRadius: '2px' }}
              >
                إيقاف المصادقة الثنائية
              </button>
            ) : totpSetup ? (
              <div className="flex flex-col gap-3">
                <div className="p-3 border text-xs" style={{ borderColor: 'var(--drop-border)' }}>
                  <p className="mb-1" style={{ color: 'var(--drop-muted)' }}>أضف المفتاح التالي في تطبيق المصادقة:</p>
                  <p dir="ltr" className="font-mono-num text-sm break-all select-all" style={{ color: 'var(--drop-primary)' }}>
                    {totpSetup.secret}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    dir="ltr"
                    maxLength={6}
                    placeholder="أدخل الرمز (6 أرقام)"
                    value={totpVerifyCode}
                    onChange={(e) => setTotpVerifyCode(e.target.value.replace(/\D/g, ''))}
                    className="flex-1 px-3 py-2 text-sm font-mono-num text-center border bg-transparent outline-none"
                    style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
                  />
                  <button
                    type="button"
                    onClick={handleEnableTotp}
                    className="px-4 py-2 text-xs font-bold cursor-pointer"
                    style={{ backgroundColor: 'var(--drop-primary)', color: ctaText, borderRadius: '2px' }}
                  >
                    تفعيل
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleInitTotp}
                className="self-start px-4 py-2 text-xs font-bold border cursor-pointer"
                style={{ borderColor: 'var(--drop-primary)', color: 'var(--drop-primary)', borderRadius: '2px' }}
              >
                بدء إعداد 2FA
              </button>
            )}
          </div>

          {/* Team RBAC + Backups */}
          {isSuper && (
            <div
              className="lg:col-span-6 border p-6 flex flex-col gap-4 theme-surface"
              style={{ borderColor: 'var(--drop-border)', borderRadius: '2px' }}
            >
              <h2 className="text-base font-bold" style={{ color: 'var(--drop-text)' }}>
                فريق الإدارة والصلاحيات (RBAC)
              </h2>
              <form onSubmit={handleAddMember} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="email"
                  dir="ltr"
                  required
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  placeholder="team@masar.dz"
                  className="px-3 py-2 text-xs border bg-transparent outline-none"
                  style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
                />
                <input
                  type="password"
                  dir="ltr"
                  required
                  minLength={8}
                  value={memberPassword}
                  onChange={(e) => setMemberPassword(e.target.value)}
                  placeholder="كلمة مرور قوية"
                  className="px-3 py-2 text-xs border bg-transparent outline-none"
                  style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)', borderRadius: '2px' }}
                />
                <div className="flex gap-2">
                  <select
                    value={memberRole}
                    onChange={(e) => setMemberRole(e.target.value as AdminRole)}
                    className="flex-1 px-2 py-2 text-xs border outline-none"
                    style={{
                      borderColor: 'var(--drop-border)',
                      backgroundColor: 'var(--drop-surface)',
                      color: 'var(--drop-text)',
                      borderRadius: '2px',
                    }}
                  >
                    {ADMIN_ROLES.map((r) => (
                      <option key={r} value={r} style={{ backgroundColor: '#111', color: '#fff' }}>
                        {ADMIN_ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="px-3 py-2 text-xs font-bold cursor-pointer shrink-0"
                    style={{ backgroundColor: 'var(--drop-primary)', color: ctaText, borderRadius: '2px' }}
                  >
                    إضافة
                  </button>
                </div>
              </form>

              <div className="flex flex-col gap-2 pt-2">
                {data.admins.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between text-xs border-b pb-2"
                    style={{ borderColor: 'var(--drop-border)' }}
                  >
                    <span dir="ltr" className="font-mono-num" style={{ color: 'var(--drop-text)' }}>
                      {a.email}
                    </span>
                    <span style={{ color: 'var(--drop-muted)' }}>
                      {ADMIN_ROLE_LABELS[a.role]} · {a.totpEnabled ? '2FA مفعّل' : 'بدون 2FA'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Backups */}
          {isSuper && (
            <div
              className="lg:col-span-6 border p-6 flex flex-col gap-4 theme-surface"
              style={{ borderColor: 'var(--drop-border)', borderRadius: '2px' }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold" style={{ color: 'var(--drop-text)' }}>
                  النسخ الاحتياطي التلقائي
                </h2>
                <button
                  type="button"
                  onClick={handleManualBackup}
                  className="px-3 py-1.5 text-xs font-bold border cursor-pointer"
                  style={{ borderColor: 'var(--drop-primary)', color: 'var(--drop-primary)', borderRadius: '2px' }}
                >
                  إنشاء نسخة الآن
                </button>
              </div>
              <div className="flex flex-col gap-2 max-h-48 overflow-y-auto text-xs">
                {data.backups.map((b) => (
                  <div
                    key={b.name}
                    className="flex items-center justify-between border-b pb-2"
                    style={{ borderColor: 'var(--drop-border)' }}
                  >
                    <span dir="ltr" className="font-mono-num truncate max-w-[240px]" style={{ color: 'var(--drop-text)' }}>
                      {b.name}
                    </span>
                    <span className="font-mono-num" style={{ color: 'var(--drop-muted)' }}>
                      {(b.size / 1024).toFixed(1)} KB
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Audit Logs */}
          <div
            className="lg:col-span-12 border p-6 theme-surface"
            style={{ borderColor: 'var(--drop-border)', borderRadius: '2px' }}
          >
            <h2 className="text-base font-bold mb-4" style={{ color: 'var(--drop-text)' }}>
              سجل العمليات الإدارية (Audit Log)
            </h2>
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-right text-xs border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-muted)' }}>
                    <th className="py-2.5 pl-3 font-medium">الوقت</th>
                    <th className="py-2.5 pl-3 font-medium">المنفذ</th>
                    <th className="py-2.5 pl-3 font-medium">العملية</th>
                    <th className="py-2.5 font-medium">التفاصيل</th>
                  </tr>
                </thead>
                <tbody>
                  {data.auditLogs.map((log) => (
                    <tr
                      key={log.id}
                      className="border-b"
                      style={{ borderColor: 'var(--drop-border)', color: 'var(--drop-text)' }}
                    >
                      <td dir="ltr" className="py-2.5 pl-3 font-mono-num text-right whitespace-nowrap" style={{ color: 'var(--drop-muted)' }}>
                        {new Date(log.createdAt).toLocaleString('en-GB')}
                      </td>
                      <td dir="ltr" className="py-2.5 pl-3 font-mono-num text-right">
                        {log.actorEmail}
                      </td>
                      <td className="py-2.5 pl-3 font-mono-num" style={{ color: 'var(--drop-primary)' }}>
                        {log.action}
                      </td>
                      <td className="py-2.5">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
