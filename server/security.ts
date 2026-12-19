import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import {
  ADMIN_ROLES,
  ALGERIAN_PHONE_REGEX,
  HEX_COLOR_REGEX,
  ORDER_STATUSES,
  PATTERN_TYPES,
  SIZES,
  type AdminRole,
} from '../src/lib/shared.ts';

export const SESSION_COOKIE_NAME = 'masar_session';
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(`${SESSION_SECRET}:${rawToken}`).digest('hex');
}

export function createCsrfToken(seed: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(seed).digest('hex').slice(0, 32);
}

export function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/** In-memory sliding-window rate limiter */
export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  message: string;
}) {
  const buckets = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const ip =
      String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      req.socket.remoteAddress ||
      'unknown';
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const timestamps = (buckets.get(ip) || []).filter((t) => t > cutoff);

    if (timestamps.length >= options.max) {
      res.status(429).json({ error: options.message });
      return;
    }

    timestamps.push(now);
    buckets.set(ip, timestamps);

    // Occasional cleanup to prevent unbounded growth
    if (buckets.size > 2000) {
      for (const [key, list] of buckets.entries()) {
        const alive = list.filter((t) => t > cutoff);
        if (alive.length === 0) buckets.delete(key);
        else buckets.set(key, alive);
      }
    }

    next();
  };
}

export function getClientIp(req: Request): string {
  return (
    String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    req.socket.remoteAddress ||
    'unknown'
  );
}

/** Verify Origin/Host or X-Requested-With on state-changing requests */
export function verifySameOriginOrHeader(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }

  const origin = req.headers.origin;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const customHeader = req.headers['x-requested-with'];

  if (customHeader === 'masar-client') {
    next();
    return;
  }

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through
    }
  }

  res.status(403).json({ error: 'طلب غير مصرح به (تحقق الحماية من CSRF)' });
}

/** Verify uploaded file magic bytes strictly match allowed raster image formats */
export function detectImageExtension(buffer: Buffer): { ext: string; mime: string } | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: '.png', mime: 'image/png' };
  }
  // WEBP: RIFF....WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { ext: '.webp', mime: 'image/webp' };
  }

  return null;
}

/** RFC 4180 CSV escaping + Excel formula-injection protection */
export function csvCell(value: unknown): string {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function isValidImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/uploads/')) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const dropThemeSchema = z.object({
  primary: z.string().regex(HEX_COLOR_REGEX, 'لون أساسي غير صالح (Hex #RRGGBB)'),
  secondary: z.string().regex(HEX_COLOR_REGEX, 'لون ثانوي غير صالح (Hex #RRGGBB)'),
  bg: z.string().regex(HEX_COLOR_REGEX, 'لون الخلفية غير صالح (Hex #RRGGBB)'),
  text: z.string().regex(HEX_COLOR_REGEX, 'لون النص غير صالح (Hex #RRGGBB)'),
});

export const createDropSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{2,40}$/, 'الرابط المختصر يجب أن يحتوي أحرفاً إنجليزية وأرقاماً وشرطات فقط'),
  name: z.string().trim().min(2, 'اسم الدرب مطلوب').max(60),
  shortName: z.string().trim().min(2, 'الاسم القصير مطلوب').max(30),
  englishName: z.string().trim().min(2).max(40),
  tagline: z.string().trim().min(4, 'الشعار القصير مطلوب').max(120),
  description: z.string().trim().min(10, 'الوصف قصير جداً').max(600),
  theme: dropThemeSchema,
  coverImage: z.string().trim().refine(isValidImageUrl, 'رابط صورة الغلاف غير صالح'),
  pattern: z.enum(PATTERN_TYPES),
  isFeatured: z.boolean().optional().default(false),
  isUpcoming: z.boolean().optional().default(false),
  launchDate: z.string().datetime().nullable().optional().default(null),
  order: z.number().int().min(1).max(99).optional().default(5),
});

export const updateDropSchema = createDropSchema.partial();

export const createProductSchema = z.object({
  dropId: z.string().trim().min(2),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{2,60}$/, 'الرابط المختصر غير صالح'),
  name: z.string().trim().min(2, 'اسم القطعة مطلوب').max(80),
  description: z.string().trim().min(8).max(800),
  material: z.string().trim().min(2).max(120),
  fit: z.string().trim().min(2).max(120),
  price: z.number().int().min(500).max(200000),
  images: z.array(z.string().trim().refine(isValidImageUrl, 'رابط صورة غير صالح')).min(1).max(6),
  imageFilter: z.string().trim().max(120).optional(),
  stock: z.object({
    S: z.number().int().min(0).max(999),
    M: z.number().int().min(0).max(999),
    L: z.number().int().min(0).max(999),
    XL: z.number().int().min(0).max(999),
  }),
  isLimited: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
});

export const updateProductSchema = createProductSchema.partial();

export const createOrderSchema = z.object({
  productId: z.string().trim().min(2),
  size: z.enum(SIZES),
  /** Strict server-side 1-piece rule: reject anything other than 1 */
  quantity: z
    .literal(1, { message: 'يُسمح بطلب قطعة واحدة فقط في كل طلب' })
    .optional()
    .default(1),
  customerName: z.string().trim().min(3, 'الاسم الكامل مطلوب (3 أحرف على الأقل)').max(80),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s\-]/g, ''))
    .refine((v) => ALGERIAN_PHONE_REGEX.test(v), 'رقم الهاتف يجب أن يبدأ بـ 05 أو 06 أو 07 ويتكون من 10 أرقام'),
  wilayaCode: z.number().int().min(1).max(58),
  address: z.string().trim().min(6, 'يرجى كتابة عنوان واضح ومفصل').max(220),
  notes: z.string().trim().max(240).optional(),
  /** Honeypot field — must stay empty for real visitors */
  website: z.string().optional(),
  turnstileToken: z.string().optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  notes: z.string().trim().max(240).optional(),
});

export const setupAdminSchema = z.object({
  email: z.string().trim().toLowerCase().email('بريد إلكتروني غير صالح'),
  password: z
    .string()
    .min(8, 'كلمة المرور يجب أن لا تقل عن 8 أحرف')
    .max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('بريد إلكتروني غير صالح'),
  password: z.string().min(1, 'كلمة المرور مطلوبة').max(128),
  totpCode: z.string().trim().optional(),
});

export const createSubAdminSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(128),
  role: z.enum(ADMIN_ROLES),
});

export const settingsSchema = z.object({
  whatsappNumber: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, ''))
    .refine((v) => v.length >= 10 && v.length <= 15, 'رقم واتساب غير صالح'),
  announcementText: z.string().trim().min(4).max(160),
  shippingEnabled: z.boolean(),
  freeShippingAbove: z.number().int().min(1000).max(200000).nullable(),
});

export function roleAllows(userRole: AdminRole, allowed: AdminRole[]): boolean {
  return allowed.includes(userRole);
}
