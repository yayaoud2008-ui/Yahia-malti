import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import {
  ALGERIA_WILAYAS,
  getWilayaByCode,
  type AdminRole,
  type Drop,
  type Order,
  type Product,
} from './src/lib/shared.ts';
import { store, UPLOADS_DIR, type SessionRecord } from './server/store.ts';
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  createCsrfToken,
  createRateLimiter,
  createDropSchema,
  createOrderSchema,
  createProductSchema,
  createSubAdminSchema,
  csvCell,
  detectImageExtension,
  escapeHtmlAttr,
  getClientIp,
  hashToken,
  loginSchema,
  roleAllows,
  safeCompare,
  settingsSchema,
  setupAdminSchema,
  updateDropSchema,
  updateOrderStatusSchema,
  updateProductSchema,
  verifySameOriginOrHeader,
} from './server/security.ts';
import { buildOtpAuthUri, generateBase32Secret, verifyTotp } from './server/totp.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Active sessions stored in memory with hashed tokens
const activeSessions = new Map<string, SessionRecord>();
const pendingTotpSecrets = new Map<string, string>(); // adminId -> temporary base32 secret

// Upload handler: memory buffer only, max 5MB, verified by magic bytes before writing to disk
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('نوع الملف غير مدعوم. يُسمح فقط بـ JPG و PNG و WEBP'));
    }
  },
});

const app = express();
app.set('trust proxy', 1);

// Security headers (iframe-compatible CSP for AI Studio preview and shared URLs)
const allowedFrameAncestors = process.env.ALLOWED_FRAME_ANCESTORS
  ? process.env.ALLOWED_FRAME_ANCESTORS.split(',').map((s) => s.trim()).filter(Boolean)
  : [
      "'self'",
      'https://aistudio.google.com',
      'https://*.aistudio.google.com',
      'https://*.google.com',
      'https://*.googleusercontent.com',
      'https://*.run.app',
    ];

app.use(
  helmet({
    frameguard: false,
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: false,
    crossOriginResourcePolicy: false,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: isProduction
          ? ["'self'", "'unsafe-inline'", 'https://challenges.cloudflare.com']
          : ["'self'", "'unsafe-inline'", "'unsafe-eval'", 'https://challenges.cloudflare.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        connectSrc: isProduction
          ? ["'self'", 'https://challenges.cloudflare.com']
          : ["'self'", 'ws:', 'wss:', 'https://challenges.cloudflare.com'],
        frameSrc: ["'self'", 'https://challenges.cloudflare.com'],
        frameAncestors: allowedFrameAncestors,
        upgradeInsecureRequests: isProduction && process.env.FORCE_HTTPS === 'true' ? [] : null,
      },
    },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    hsts: isProduction ? { maxAge: 31536000, includeSubDomains: true } : false,
  }),
);

app.use((_req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Serve uploaded images safely with path confinement & nosniff
app.get('/uploads/:filename', (req, res) => {
  const filename = String(req.params.filename || '');
  if (!/^[a-f0-9-]+\.(jpg|png|webp)$/i.test(filename)) {
    res.status(400).json({ error: 'اسم ملف غير صالح' });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(403).json({ error: 'وصول مرفوض' });
    return;
  }
  if (!fs.existsSync(resolved)) {
    res.status(404).end();
    return;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(resolved);
});

// Rate limiters
const orderLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 12,
  message: 'تم تجاوز الحد المسموح للطلبات مؤقتاً. يرجى المحاولة بعد دقائق.',
});

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'محاولات تسجيل دخول كثيرة. يرجى الانتظار 15 دقيقة والمحاولة مجدداً.',
});

function hasEnvAdminOverride(): boolean {
  return Boolean(process.env.ADMIN_INITIAL_PASSWORD && process.env.ADMIN_INITIAL_PASSWORD.trim().length > 0);
}

function getEnvAdminEmail(): string {
  return (process.env.ADMIN_INITIAL_EMAIL || 'admin@masar.dz').trim().toLowerCase();
}

function needsFirstRunSetup(): boolean {
  if (hasEnvAdminOverride()) return false;
  return store.getState().admins.length === 0;
}

function setSessionCookie(req: express.Request, res: express.Response, rawToken: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS,
    ...(isHttps ? { partitioned: true } : {}),
  } as express.CookieOptions);
}

function clearSessionCookie(req: express.Request, res: express.Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/',
  });
}

function createSession(adminId: string, email: string, role: AdminRole): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  activeSessions.set(tokenHash, {
    tokenHash,
    adminId,
    email,
    role,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return rawToken;
}

function extractSession(req: express.Request): SessionRecord | null {
  const authHeader = String(req.headers.authorization || '');
  let rawToken = '';
  if (authHeader.startsWith('Bearer ')) {
    rawToken = authHeader.slice(7).trim();
  } else if (req.cookies && typeof req.cookies[SESSION_COOKIE_NAME] === 'string') {
    rawToken = req.cookies[SESSION_COOKIE_NAME];
  }
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const record = activeSessions.get(tokenHash);
  if (!record) return null;
  if (record.expiresAt < Date.now()) {
    activeSessions.delete(tokenHash);
    return null;
  }
  return record;
}

interface AuthedRequest extends express.Request {
  admin?: SessionRecord;
}

function requireAuth(allowedRoles?: AdminRole[]) {
  return (req: AuthedRequest, res: express.Response, next: express.NextFunction): void => {
    const session = extractSession(req);
    if (!session) {
      res.status(401).json({ error: 'يجب تسجيل الدخول للوصول إلى لوحة الإدارة' });
      return;
    }
    if (allowedRoles && !roleAllows(session.role, allowedRoles)) {
      res.status(403).json({ error: 'ليست لديك صلاحية تنفيذ هذا الإجراء' });
      return;
    }
    req.admin = session;
    next();
  };
}

// ---------- PUBLIC API ----------

app.get('/api/csrf', (_req, res) => {
  const nonce = crypto.randomBytes(16).toString('hex');
  res.json({ token: createCsrfToken(nonce), nonce });
});

app.get('/api/storefront', (_req, res) => {
  const state = store.getState();
  const drops = [...state.drops].sort((a, b) => a.order - b.order);
  res.json({
    drops,
    products: state.products,
    wilayas: ALGERIA_WILAYAS,
    settings: state.settings,
  });
});

app.get('/api/drops/:slug', (req, res) => {
  const state = store.getState();
  const slug = String(req.params.slug || '').toLowerCase();
  const drop = state.drops.find((d) => d.slug === slug);
  if (!drop) {
    res.status(404).json({ error: 'الدرب غير موجود' });
    return;
  }
  const products = state.products.filter((p) => p.dropId === drop.id);
  res.json({ drop, products });
});

app.get('/api/products/:slugOrId', (req, res) => {
  const state = store.getState();
  const key = String(req.params.slugOrId || '');
  const product = state.products.find((p) => p.slug === key || p.id === key);
  if (!product) {
    res.status(404).json({ error: 'القطعة غير موجودة' });
    return;
  }
  const drop = state.drops.find((d) => d.id === product.dropId) || null;
  res.json({ product, drop });
});

// Create order — strictly 1 piece per order, server-authoritative pricing & shipping
app.post('/api/orders', orderLimiter, verifySameOriginOrHeader, async (req, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    res.status(400).json({ error: firstIssue?.message || 'بيانات الطلب غير صالحة' });
    return;
  }

  const data = parsed.data;

  // Honeypot anti-bot check: silently pretend success or reject cleanly
  if (data.website && data.website.trim().length > 0) {
    res.status(400).json({ error: 'تعذر معالجة الطلب' });
    return;
  }

  // Optional Cloudflare Turnstile verification if configured via env
  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY;
  if (turnstileSecret && turnstileSecret.trim().length > 0) {
    if (!data.turnstileToken) {
      res.status(400).json({ error: 'يرجى إتمام التحقق الأمني قبل إرسال الطلب' });
      return;
    }
    try {
      const verifyResp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          secret: turnstileSecret,
          response: data.turnstileToken,
        }),
      });
      const verifyJson = (await verifyResp.json()) as { success?: boolean };
      if (!verifyJson.success) {
        res.status(400).json({ error: 'فشل التحقق الأمني، يرجى إعادة المحاولة' });
        return;
      }
    } catch {
      res.status(502).json({ error: 'تعذر الاتصال بخدمة التحقق الأمني' });
      return;
    }
  }

  const wilaya = getWilayaByCode(data.wilayaCode);
  if (!wilaya) {
    res.status(400).json({ error: 'الولاية المختارة غير صالحة' });
    return;
  }

  const ip = getClientIp(req);

  try {
    const createdOrder = store.mutate((draft) => {
      const product = draft.products.find((p) => p.id === data.productId);
      if (!product) {
        throw Object.assign(new Error('القطعة المطلوبة غير متوفرة'), { statusCode: 404 });
      }
      const drop = draft.drops.find((d) => d.id === product.dropId);
      if (!drop) {
        throw Object.assign(new Error('المجموعة غير موجودة'), { statusCode: 404 });
      }
      if (product.stock[data.size] < 1) {
        throw Object.assign(
          new Error(`المقاس ${data.size} غير متوفر حالياً لهذه القطعة`),
          { statusCode: 409 },
        );
      }

      // Atomic stock decrement for strictly 1 piece
      product.stock[data.size] -= 1;
      product.updatedAt = new Date().toISOString();

      const unitPrice = product.price;
      let shippingFee = draft.settings.shippingEnabled ? wilaya.shippingFee : 0;
      if (
        draft.settings.freeShippingAbove &&
        unitPrice >= draft.settings.freeShippingAbove
      ) {
        shippingFee = 0;
      }
      const totalPrice = unitPrice + shippingFee;
      const now = new Date().toISOString();
      const orderNumber = `MSR-${draft.nextOrderNumber}`;
      draft.nextOrderNumber += 1;

      const order: Order = {
        id: `ord-${crypto.randomUUID()}`,
        orderNumber,
        productId: product.id,
        productName: product.name,
        productImage: product.images[0] || '',
        dropId: drop.id,
        dropName: drop.name,
        size: data.size,
        quantity: 1,
        unitPrice,
        shippingFee,
        totalPrice,
        customerName: data.customerName,
        phone: data.phone,
        wilayaCode: wilaya.code,
        wilayaName: wilaya.name,
        address: data.address,
        status: 'new',
        notes: data.notes || undefined,
        createdAt: now,
        updatedAt: now,
      };

      draft.orders.unshift(order);
      store.appendAudit(
        data.phone,
        'PUBLIC',
        'ORDER_CREATED',
        `طلب جديد ${orderNumber} — ${product.name} (${data.size}) — ${wilaya.name} — ${totalPrice} دج`,
        ip,
      );
      return order;
    });

    res.status(201).json({
      order: createdOrder,
      whatsappNumber: store.getState().settings.whatsappNumber,
    });
  } catch (err) {
    const e = err as Error & { statusCode?: number };
    res.status(e.statusCode || 500).json({ error: e.message || 'تعذر تسجيل الطلب' });
  }
});

// ---------- AUTH API ----------

app.get('/api/auth/status', (req, res) => {
  const session = extractSession(req);
  const setupRequired = needsFirstRunSetup();
  if (!session) {
    res.json({ authenticated: false, needsSetup: setupRequired, user: null });
    return;
  }
  const adminRecord = store.getState().admins.find((a) => a.id === session.adminId);
  res.json({
    authenticated: true,
    needsSetup: false,
    user: {
      id: session.adminId,
      email: session.email,
      role: session.role,
      totpEnabled: Boolean(adminRecord?.totpEnabled),
    },
  });
});

// First-run one-time admin claim route (locked permanently once claimed or when env override exists)
app.post('/api/auth/setup', loginLimiter, verifySameOriginOrHeader, async (req, res) => {
  if (!needsFirstRunSetup()) {
    res.status(403).json({ error: 'تم إعداد حساب المدير مسبقاً' });
    return;
  }

  const parsed = setupAdminSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة' });
    return;
  }

  const { email, password } = parsed.data;
  const passwordHash = await bcrypt.hash(password, 12);
  const ip = getClientIp(req);
  const now = new Date().toISOString();

  const admin = store.mutate((draft) => {
    if (draft.admins.length > 0) {
      throw Object.assign(new Error('تم إعداد حساب المدير مسبقاً'), { statusCode: 403 });
    }
    const created = {
      id: `adm-${crypto.randomUUID()}`,
      email,
      passwordHash,
      role: 'SUPER_ADMIN' as AdminRole,
      totpEnabled: false,
      totpSecret: null,
      failedAttempts: 0,
      lockedUntil: null,
      createdAt: now,
      updatedAt: now,
    };
    draft.admins.push(created);
    store.appendAudit(email, 'SUPER_ADMIN', 'ADMIN_SETUP', 'إنشاء حساب المدير العام الأول', ip);
    return created;
  }, true);

  const token = createSession(admin.id, admin.email, admin.role);
  setSessionCookie(req, res, token);
  res.status(201).json({
    token,
    user: { id: admin.id, email: admin.email, role: admin.role, totpEnabled: false },
  });
});

app.post('/api/auth/login', loginLimiter, verifySameOriginOrHeader, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات الدخول غير صالحة' });
    return;
  }

  const { email, password, totpCode } = parsed.data;
  const ip = getClientIp(req);

  // Environment-configured override takes precedence if set
  if (hasEnvAdminOverride()) {
    const envEmail = getEnvAdminEmail();
    const envPassword = process.env.ADMIN_INITIAL_PASSWORD || '';
    if (safeCompare(email, envEmail) && safeCompare(password, envPassword)) {
      const token = createSession('env-super-admin', envEmail, 'SUPER_ADMIN');
      setSessionCookie(req, res, token);
      store.mutate(() => {
        store.appendAudit(envEmail, 'SUPER_ADMIN', 'ADMIN_LOGIN', 'تسجيل دخول مدير عبر متغير البيئة', ip);
      });
      res.json({
        token,
        user: { id: 'env-super-admin', email: envEmail, role: 'SUPER_ADMIN', totpEnabled: false },
      });
      return;
    }
  }

  const state = store.getState();
  const admin = state.admins.find((a) => a.email === email);

  if (!admin) {
    store.mutate(() => {
      store.appendAudit(email, 'PUBLIC', 'LOGIN_FAILED', 'محاولة دخول ببريد غير مسجل', ip);
    });
    res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });
    return;
  }

  // Check account lockout
  if (admin.lockedUntil && new Date(admin.lockedUntil).getTime() > Date.now()) {
    const mins = Math.ceil((new Date(admin.lockedUntil).getTime() - Date.now()) / 60000);
    res.status(423).json({
      error: `تم قفل الحساب مؤقتاً بعد عدة محاولات فاشلة. حاول بعد ${mins} دقيقة.`,
    });
    return;
  }

  const passwordValid = await bcrypt.compare(password, admin.passwordHash);
  if (!passwordValid) {
    store.mutate((draft) => {
      const target = draft.admins.find((a) => a.id === admin.id);
      if (!target) return;
      target.failedAttempts += 1;
      target.updatedAt = new Date().toISOString();
      if (target.failedAttempts >= 5) {
        target.lockedUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        target.failedAttempts = 0;
        store.appendAudit(email, target.role, 'ACCOUNT_LOCKED', 'قفل الحساب 15 دقيقة بعد 5 محاولات فاشلة', ip);
      } else {
        store.appendAudit(email, target.role, 'LOGIN_FAILED', `كلمة مرور خاطئة (${target.failedAttempts}/5)`, ip);
      }
    });
    res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });
    return;
  }

  // Optional 2FA / TOTP check
  if (admin.totpEnabled && admin.totpSecret) {
    if (!totpCode) {
      res.status(401).json({ requiresTotp: true, error: 'أدخل رمز التحقق الثنائي (6 أرقام)' });
      return;
    }
    if (!verifyTotp(admin.totpSecret, totpCode)) {
      store.mutate(() => {
        store.appendAudit(email, admin.role, 'TOTP_FAILED', 'رمز تحقق ثنائي غير صحيح', ip);
      });
      res.status(401).json({ requiresTotp: true, error: 'رمز التحقق الثنائي غير صحيح' });
      return;
    }
  }

  store.mutate((draft) => {
    const target = draft.admins.find((a) => a.id === admin.id);
    if (target) {
      target.failedAttempts = 0;
      target.lockedUntil = null;
      target.updatedAt = new Date().toISOString();
    }
    store.appendAudit(email, admin.role, 'ADMIN_LOGIN', 'تسجيل دخول ناجح إلى لوحة الإدارة', ip);
  });

  const token = createSession(admin.id, admin.email, admin.role);
  setSessionCookie(req, res, token);
  res.json({
    token,
    user: {
      id: admin.id,
      email: admin.email,
      role: admin.role,
      totpEnabled: admin.totpEnabled,
    },
  });
});

app.post('/api/auth/logout', verifySameOriginOrHeader, (req, res) => {
  const session = extractSession(req);
  if (session) {
    activeSessions.delete(session.tokenHash);
    store.mutate(() => {
      store.appendAudit(session.email, session.role, 'ADMIN_LOGOUT', 'تسجيل خروج', getClientIp(req));
    });
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

// TOTP Setup & Verification
app.post(
  '/api/auth/totp/init',
  verifySameOriginOrHeader,
  requireAuth(['SUPER_ADMIN', 'EDITOR', 'FULFILLMENT']),
  (req: AuthedRequest, res) => {
    const admin = req.admin!;
    if (admin.adminId === 'env-super-admin') {
      res.status(400).json({ error: 'حساب متغير البيئة لا يدعم تفعيل 2FA محلياً' });
      return;
    }
    const secret = generateBase32Secret();
    pendingTotpSecrets.set(admin.adminId, secret);
    const uri = buildOtpAuthUri(admin.email, secret, 'Masar');
    res.json({ secret, otpauthUri: uri });
  },
);

app.post(
  '/api/auth/totp/enable',
  verifySameOriginOrHeader,
  requireAuth(['SUPER_ADMIN', 'EDITOR', 'FULFILLMENT']),
  (req: AuthedRequest, res) => {
    const admin = req.admin!;
    const code = String(req.body?.code || '').trim();
    const secret = pendingTotpSecrets.get(admin.adminId);
    if (!secret) {
      res.status(400).json({ error: 'ابدأ إعداد المصادقة الثنائية أولاً' });
      return;
    }
    if (!verifyTotp(secret, code)) {
      res.status(400).json({ error: 'الرمز غير صحيح، تأكد من وقت هاتفك وأعد المحاولة' });
      return;
    }
    store.mutate((draft) => {
      const target = draft.admins.find((a) => a.id === admin.adminId);
      if (target) {
        target.totpSecret = secret;
        target.totpEnabled = true;
        target.updatedAt = new Date().toISOString();
      }
      store.appendAudit(admin.email, admin.role, 'TOTP_ENABLED', 'تفعيل المصادقة الثنائية (2FA)', getClientIp(req));
    });
    pendingTotpSecrets.delete(admin.adminId);
    res.json({ ok: true, totpEnabled: true });
  },
);

app.post(
  '/api/auth/totp/disable',
  verifySameOriginOrHeader,
  requireAuth(['SUPER_ADMIN', 'EDITOR', 'FULFILLMENT']),
  (req: AuthedRequest, res) => {
    const admin = req.admin!;
    store.mutate((draft) => {
      const target = draft.admins.find((a) => a.id === admin.adminId);
      if (target) {
        target.totpSecret = null;
        target.totpEnabled = false;
        target.updatedAt = new Date().toISOString();
      }
      store.appendAudit(admin.email, admin.role, 'TOTP_DISABLED', 'إيقاف المصادقة الثنائية', getClientIp(req));
    });
    res.json({ ok: true, totpEnabled: false });
  },
);

// ---------- PROTECTED ADMIN API ----------

app.get(
  '/api/admin/overview',
  requireAuth(['SUPER_ADMIN', 'EDITOR', 'FULFILLMENT']),
  (_req, res) => {
    const state = store.getState();
    const totalRevenue = state.orders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.totalPrice, 0);
    const pendingOrders = state.orders.filter((o) => o.status === 'new').length;
    const deliveredOrders = state.orders.filter((o) => o.status === 'delivered').length;
    res.json({
      drops: [...state.drops].sort((a, b) => a.order - b.order),
      products: state.products,
      orders: state.orders,
      settings: state.settings,
      auditLogs: state.auditLogs.slice(0, 80),
      backups: store.listBackups(),
      admins: state.admins.map((a) => ({
        id: a.id,
        email: a.email,
        role: a.role,
        totpEnabled: a.totpEnabled,
        createdAt: a.createdAt,
      })),
      stats: {
        totalOrders: state.orders.length,
        pendingOrders,
        deliveredOrders,
        totalRevenue,
        totalProducts: state.products.length,
        totalDrops: state.drops.length,
      },
    });
  },
);

// Secure Image Upload
app.post(
  '/api/admin/upload',
  verifySameOriginOrHeader,
  requireAuth(['SUPER_ADMIN', 'EDITOR']),
  (req: AuthedRequest, res) => {
    upload.single('image')(req, res, (err: unknown) => {
      if (err) {
        const message = err instanceof Error ? err.message : 'فشل رفع الصورة';
        res.status(400).json({ error: message });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'لم يتم إرسال أي صورة' });
        return;
      }

      const detected = detectImageExtension(req.file.buffer);
      if (!detected) {
        res.status(400).json({ error: 'محتوى الملف ليس صورة صالحة (JPG / PNG / WEBP)' });
        return;
      }

      const safeFilename = `${crypto.randomUUID()}${detected.ext}`;
      const destination = path.resolve(UPLOADS_DIR, safeFilename);
      if (!destination.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(403).json({ error: 'مسار حفظ غير آمن' });
        return;
      }

      fs.writeFileSync(destination, req.file.buffer);
      const publicUrl = `/uploads/${safeFilename}`;
      store.mutate(() => {
        store.appendAudit(
          req.admin!.email,
          req.admin!.role,
          'IMAGE_UPLOAD',
          `رفع صورة جديدة (${detected.mime})`,
          getClientIp(req),
        );
      });
      res.status(201).json({ url: publicUrl });
    });
  },
);

// Drops CRUD
app.post(
  '/api/admin/drops',
  verifySameOriginOrHeader,
  requireAuth(['SUPER_ADMIN']),
  (req: AuthedRequest, res) => {
    const parsed = createDropSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات الدرب غير صالحة' });
      return;
    }
    const data = parsed.data;
    const now = new Date().toISOString();

    try {
      const created = store.mutate((draft) => {
        if (draft.drops.some((d) => d.slug === data.slug)) {
          throw Object.assign(new Error('هذا الرابط المختصر مستخدم بالفعل'), { statusCode: 409 });
        }
        const drop: Drop = {
          id: `drop-${crypto.randomUUID().slice(0, 8)}`,
          ...data,
          createdAt: now,
          updatedAt: now,
        };
        if (drop.isFeatured) {
          draft.drops.forEach((d) => {
            d.isFeatured = false;
          });
        }
        draft.drops.push(drop);
        store.appendAudit(
          req.admin!.email,
          req.admin!.role,
          'DROP_CREATED',
          `إضافة درب جديد: ${drop.name} (${drop.theme.primary})`,
          getClientIp(req),
        );
        return drop;
      }, true);
      res.status(201).json({ drop: created });
    } catch (err) {
      const e = err as Error & { statusCode?: number };
      res.status(e.statusCode || 500).json({ error: e.message });
    }
  },
);

app.put(
  '/api/admin/drops/:id',
  verifySameOriginOrHeader,
  requireAuth(['SUPER_ADMIN']),
  (req: AuthedRequest, res) => {
    const parsed = updateDropSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة' });
      return;
    }
    const id = String(req.params.id);
    const data = parsed.data;

    try {
      const updated = store.mutate((draft) => {
        const idx = draft.drops.findIndex((d) => d.id === id);
        if (idx === -1) {
          throw Object.assign(new Error('الدرب غير موجود'), { statusCode: 404 });
        }
        if (data.slug && draft.drops.some((d) => d.slug === data.slug && d.id !== id)) {
          throw Object.assign(new Error('الرابط المختصر مستخدم لدرب آخر'), { statusCode: 409 });
        }
        if (data.isFeatured) {
          draft.drops.forEach((d) => {
            d.isFeatured = false;
          });
        }
        const current = draft.drops[idx];
        draft.drops[idx] = {
          ...current,
          ...data,
          theme: data.theme ? { ...current.theme, ...data.theme } : current.theme,
          updatedAt: new Date().toISOString(),
        };
        store.appendAudit(
          req.admin!.email,
          req.admin!.role,
          'DROP_UPDATED',
          `تحديث درب: ${draft.drops[idx].name} — اللون الأساسي ${draft.drops[idx].theme.primary}`,
          getClientIp(req),
        );
        return draft.drops[idx];
      }, true);
      res.json({ drop: updated });
    } catch (err) {
      const e = err as Error & { statusCode?: number };
      res.status(e.statusCode || 500).json({ error: e.message });
    }
  },
);

app.delete(
  '/api/admin/drops/:id',
  verifySameOriginOrHeader,
  requireAuth(['SUPER_ADMIN']),
  (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    try {
      store.mutate((draft) => {
        const idx = draft.drops.findIndex((d) => d.id === id);
        if (idx === -1) {
          throw Object.assign(new Error('الدرب غير موجود'), { statusCode: 404 });
        }
        if (draft.drops.length <= 1) {
          throw Object.assign(new Error('لا يمكن حذف آخر درب في المتجر'), { statusCode: 400 });
        }
        const hasProducts = draft.products.some((p) => p.dropId === id);
        if (hasProducts) {
          throw Object.assign(
            new Error('انقل أو احذف القطع المرتبطة بهذا الدرب قبل حذفه'),
            { statusCode: 409 },
          );
        }
        const removed = draft.drops.splice(idx, 1)[0];
        store.appendAudit(
          req.admin!.email,
          req.admin!.role,
          'DROP_DELETED',
          `حذف درب: ${removed.name}`,
          getClientIp(req),
        );
      }, true);
      res.json({ ok: true });
    } catch (err) {
      const e = err as Error & { statusCode?: number };
      res.status(e.statusCode || 500).json({ error: e.message });
    }
  },
);

// Products CRUD
app.post(
  '/api/admin/products',
  verifySameOriginOrHeader,
  requireAuth(['SUPER_ADMIN', 'EDITOR']),
  (req: AuthedRequest, res) => {
    const parsed = createProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات القطعة غير صالحة' });
      return;
    }
    const data = parsed.data;
    const now = new Date().toISOString();

    try {
      const created = store.mutate((draft) => {
        if (!draft.drops.some((d) => d.id === data.dropId)) {
          throw Object.assign(new Error('الدرب المختار غير موجود'), { statusCode: 404 });
        }
        if (draft.products.some((p) => p.slug === data.slug)) {
          throw Object.assign(new Error('الرابط المختصر للقطعة مستخدم بالفعل'), { statusCode: 409 });
        }
        const product: Product = {
          id: `prod-${crypto.randomUUID().slice(0, 8)}`,
          ...data,
          createdAt: now,
          updatedAt: now,
        };
        draft.products.unshift(product);
        store.appendAudit(
          req.admin!.email,
          req.admin!.role,
          'PRODUCT_CREATED',
          `إضافة قطعة: ${product.name} (${product.price} دج)`,
          getClientIp(req),
        );
        return product;
      });
      res.status(201).json({ product: created });
    } catch (err) {
      const e = err as Error & { statusCode?: number };
      res.status(e.statusCode || 500).json({ error: e.message });
    }
  },
);

app.put(
  '/api/admin/products/:id',
  verifySameOriginOrHeader,
  requireAuth(['SUPER_ADMIN', 'EDITOR']),
  (req: AuthedRequest, res) => {
    const parsed = updateProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة' });
      return;
    }
    const id = String(req.params.id);
    const data = parsed.data;

    try {
      const updated = store.mutate((draft) => {
        const idx = draft.products.findIndex((p) => p.id === id);
        if (idx === -1) {
          throw Object.assign(new Error('القطعة غير موجودة'), { statusCode: 404 });
        }
        if (data.dropId && !draft.drops.some((d) => d.id === data.dropId)) {
          throw Object.assign(new Error('الدرب المختار غير موجود'), { statusCode: 404 });
        }
        const current = draft.products[idx];
        draft.products[idx] = {
          ...current,
          ...data,
          stock: data.stock ? { ...current.stock, ...data.stock } : current.stock,
          updatedAt: new Date().toISOString(),
        };
        store.appendAudit(
          req.admin!.email,
          req.admin!.role,
          'PRODUCT_UPDATED',
          `تحديث قطعة: ${draft.products[idx].name}`,
          getClientIp(req),
        );
        return draft.products[idx];
      });
      res.json({ product: updated });
    } catch (err) {
      const e = err as Error & { statusCode?: number };
      res.status(e.statusCode || 500).json({ error: e.message });
    }
  },
);

app.delete(
  '/api/admin/products/:id',
  verifySameOriginOrHeader,
  requireAuth(['SUPER_ADMIN', 'EDITOR']),
  (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    try {
      store.mutate((draft) => {
        const idx = draft.products.findIndex((p) => p.id === id);
        if (idx === -1) {
          throw Object.assign(new Error('القطعة غير موجودة'), { statusCode: 404 });
        }
        const removed = draft.products.splice(idx, 1)[0];
        store.appendAudit(
          req.admin!.email,
          req.admin!.role,
          'PRODUCT_DELETED',
          `حذف قطعة: ${removed.name}`,
          getClientIp(req),
        );
      });
      res.json({ ok: true });
    } catch (err) {
      const e = err as Error & { statusCode?: number };
      res.status(e.statusCode || 500).json({ error: e.message });
    }
  },
);

// Orders management & CSV Export
app.patch(
  '/api/admin/orders/:id',
  verifySameOriginOrHeader,
  requireAuth(['SUPER_ADMIN', 'FULFILLMENT']),
  (req: AuthedRequest, res) => {
    const parsed = updateOrderStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'حالة الطلب غير صالحة' });
      return;
    }
    const id = String(req.params.id);
    const { status, notes } = parsed.data;

    try {
      const updated = store.mutate((draft) => {
        const order = draft.orders.find((o) => o.id === id);
        if (!order) {
          throw Object.assign(new Error('الطلب غير موجود'), { statusCode: 404 });
        }
        const prevStatus = order.status;
        order.status = status;
        if (notes !== undefined) order.notes = notes;
        order.updatedAt = new Date().toISOString();

        // Restock piece when order is cancelled from active state
        if (status === 'cancelled' && prevStatus !== 'cancelled') {
          const product = draft.products.find((p) => p.id === order.productId);
          if (product) product.stock[order.size] += 1;
        }
        // Deduct again if restored from cancelled
        if (prevStatus === 'cancelled' && status !== 'cancelled') {
          const product = draft.products.find((p) => p.id === order.productId);
          if (product && product.stock[order.size] > 0) product.stock[order.size] -= 1;
        }

        store.appendAudit(
          req.admin!.email,
          req.admin!.role,
          'ORDER_STATUS_CHANGED',
          `تغيير حالة ${order.orderNumber} من ${prevStatus} إلى ${status}`,
          getClientIp(req),
        );
        return order;
      });
      res.json({ order: updated });
    } catch (err) {
      const e = err as Error & { statusCode?: number };
      res.status(e.statusCode || 500).json({ error: e.message });
    }
  },
);

app.get(
  '/api/admin/orders/export',
  requireAuth(['SUPER_ADMIN', 'FULFILLMENT']),
  (req: AuthedRequest, res) => {
    const statusFilter = String(req.query.status || 'all');
    const orders = store
      .getState()
      .orders.filter((o) => statusFilter === 'all' || o.status === statusFilter);

    const header = [
      'رقم الطلب',
      'التاريخ',
      'العميل',
      'الهاتف',
      'الولاية',
      'العنوان',
      'الدرب',
      'القطعة',
      'المقاس',
      'السعر (دج)',
      'التوصيل (دج)',
      'الإجمالي (دج)',
      'الحالة',
    ]
      .map(csvCell)
      .join(',');

    const rows = orders.map((o) =>
      [
        o.orderNumber,
        o.createdAt,
        o.customerName,
        o.phone,
        `${o.wilayaCode} - ${o.wilayaName}`,
        o.address,
        o.dropName,
        o.productName,
        o.size,
        o.unitPrice,
        o.shippingFee,
        o.totalPrice,
        o.status,
      ]
        .map(csvCell)
        .join(','),
    );

    const csvContent = `\uFEFF${[header, ...rows].join('\r\n')}`;
    store.mutate(() => {
      store.appendAudit(
        req.admin!.email,
        req.admin!.role,
        'CSV_EXPORT',
        `تصدير ${orders.length} طلب بصيغة CSV`,
        getClientIp(req),
      );
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="masar-orders.csv"');
    res.send(csvContent);
  },
);

// Settings, Team & Backups
app.put(
  '/api/admin/settings',
  verifySameOriginOrHeader,
  requireAuth(['SUPER_ADMIN']),
  (req: AuthedRequest, res) => {
    const parsed = settingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'إعدادات غير صالحة' });
      return;
    }
    const updated = store.mutate((draft) => {
      draft.settings = { ...draft.settings, ...parsed.data };
      store.appendAudit(
        req.admin!.email,
        req.admin!.role,
        'SETTINGS_UPDATED',
        'تحديث إعدادات المتجر والواتساب والشحن',
        getClientIp(req),
      );
      return draft.settings;
    }, true);
    res.json({ settings: updated });
  },
);

app.post(
  '/api/admin/admins',
  verifySameOriginOrHeader,
  requireAuth(['SUPER_ADMIN']),
  async (req: AuthedRequest, res) => {
    const parsed = createSubAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة' });
      return;
    }
    const { email, password, role } = parsed.data;
    const passwordHash = await bcrypt.hash(password, 12);

    try {
      const created = store.mutate((draft) => {
        if (draft.admins.some((a) => a.email === email)) {
          throw Object.assign(new Error('هذا البريد الإلكتروني مسجل مسبقاً'), { statusCode: 409 });
        }
        const now = new Date().toISOString();
        const account = {
          id: `adm-${crypto.randomUUID().slice(0, 8)}`,
          email,
          passwordHash,
          role,
          totpEnabled: false,
          totpSecret: null,
          failedAttempts: 0,
          lockedUntil: null,
          createdAt: now,
          updatedAt: now,
        };
        draft.admins.push(account);
        store.appendAudit(
          req.admin!.email,
          req.admin!.role,
          'ADMIN_ADDED',
          `إضافة عضو فريق: ${email} (${role})`,
          getClientIp(req),
        );
        return { id: account.id, email: account.email, role: account.role, totpEnabled: false, createdAt: account.createdAt };
      }, true);
      res.status(201).json({ admin: created });
    } catch (err) {
      const e = err as Error & { statusCode?: number };
      res.status(e.statusCode || 500).json({ error: e.message });
    }
  },
);

app.post(
  '/api/admin/backups',
  verifySameOriginOrHeader,
  requireAuth(['SUPER_ADMIN']),
  (req: AuthedRequest, res) => {
    const name = store.createBackup(true);
    store.mutate(() => {
      store.appendAudit(
        req.admin!.email,
        req.admin!.role,
        'BACKUP_CREATED',
        `إنشاء نسخة احتياطية يدوية: ${name || 'OK'}`,
        getClientIp(req),
      );
    });
    res.status(201).json({ name, backups: store.listBackups() });
  },
);

// Dynamic OpenGraph tag injector for SPA HTML
function injectOpenGraph(html: string, reqPath: string): string {
  const state = store.getState();
  let title = 'مسار | كل درب… مسار — أزياء الشارع الجزائرية';
  let description = 'علامة ستريت وير جزائرية محدودة الإصدار — التوصيل لـ 58 ولاية والدفع عند الاستلام.';
  let image = state.drops[0]?.coverImage || '/src/assets/images/hero_desert_masar_1797701798759.jpg';
  let themeColor = state.drops[0]?.theme.bg || '#0B0A08';

  const dropMatch = reqPath.match(/^\/drop\/([a-z0-9-]+)$/i);
  if (dropMatch) {
    const drop = state.drops.find((d) => d.slug === dropMatch[1].toLowerCase());
    if (drop) {
      title = `${drop.name} | مسار`;
      description = `${drop.tagline} — ${drop.description}`;
      image = drop.coverImage;
      themeColor = drop.theme.bg;
    }
  }

  const productMatch = reqPath.match(/^\/product\/([a-z0-9-]+)$/i);
  if (productMatch) {
    const prod = state.products.find((p) => p.slug === productMatch[1].toLowerCase() || p.id === productMatch[1]);
    if (prod) {
      const drop = state.drops.find((d) => d.id === prod.dropId);
      title = `${prod.name} | ${drop?.name || 'مسار'}`;
      description = prod.description;
      image = prod.images[0] || image;
      themeColor = drop?.theme.bg || themeColor;
    }
  }

  return html
    .replace(/<title>.*?<\/title>/s, `<title>${escapeHtmlAttr(title)}</title>`)
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:title" content="${escapeHtmlAttr(title)}" />`,
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:description" content="${escapeHtmlAttr(description)}" />`,
    )
    .replace(
      /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:image" content="${escapeHtmlAttr(image)}" />`,
    )
    .replace(
      /<meta\s+id="theme-color-meta"\s+name="theme-color"\s+content="[^"]*"\s*\/?>/,
      `<meta id="theme-color-meta" name="theme-color" content="${escapeHtmlAttr(themeColor)}" />`,
    );
}

// Mount Vite in dev or serve static dist in production
async function start() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api') || req.originalUrl.startsWith('/uploads')) {
        next();
        return;
      }
      try {
        const templatePath = path.resolve(process.cwd(), 'index.html');
        let template = fs.readFileSync(templatePath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        template = injectOpenGraph(template, req.originalUrl.split('?')[0]);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      const indexPath = path.resolve(distDir, 'index.html');
      const html = fs.readFileSync(indexPath, 'utf-8');
      res.status(200).set({ 'Content-Type': 'text/html' }).send(injectOpenGraph(html, req.path));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Masar server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start Masar server:', err);
  process.exit(1);
});
