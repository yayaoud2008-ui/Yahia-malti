// In-memory auth token holder (never stored in localStorage/sessionStorage for XSS safety)
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'masar-client');

  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  const contentType = response.headers.get('content-type') || '';
  if (!response.ok) {
    let errorMessage = 'حدث خطأ غير متوقع';
    let extra: Record<string, unknown> = {};
    if (contentType.includes('application/json')) {
      const payload = (await response.json()) as Record<string, unknown>;
      if (typeof payload.error === 'string') {
        errorMessage = payload.error;
      }
      extra = payload;
    }
    const err = new Error(errorMessage) as Error & {
      status?: number;
      data?: Record<string, unknown>;
    };
    err.status = response.status;
    err.data = extra;
    throw err;
  }

  if (contentType.includes('application/json')) {
    return (await response.json()) as T;
  }
  return (await response.text()) as unknown as T;
}

export async function downloadAuthenticatedCsv(status = 'all'): Promise<void> {
  const headers = new Headers();
  headers.set('X-Requested-With', 'masar-client');
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  const response = await fetch(
    `/api/admin/orders/export?status=${encodeURIComponent(status)}`,
    { headers, credentials: 'include' },
  );
  if (!response.ok) {
    throw new Error('تعذر تصدير ملف CSV');
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `masar-orders-${status}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
