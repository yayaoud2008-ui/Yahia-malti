export const SIZES = ['S', 'M', 'L', 'XL'] as const;
export type SizeCode = (typeof SIZES)[number];

export const ORDER_STATUSES = [
  'new',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'جديد',
  confirmed: 'مؤكد',
  shipped: 'قيد الشحن',
  delivered: 'تم التوصيل',
  cancelled: 'ملغى',
};

export const PATTERN_TYPES = ['dunes', 'waves', 'peaks', 'leaves', 'none'] as const;
export type PatternType = (typeof PATTERN_TYPES)[number];

export const PATTERN_LABELS: Record<PatternType, string> = {
  dunes: 'كثبان الصحراء',
  waves: 'أمواج البحر',
  peaks: 'قمم الجبال',
  leaves: 'أوراق الغابة',
  none: 'بدون نقش',
};

export const ADMIN_ROLES = ['SUPER_ADMIN', 'EDITOR', 'FULFILLMENT'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  SUPER_ADMIN: 'مدير عام',
  EDITOR: 'محرر المجموعات',
  FULFILLMENT: 'مسؤول الطلبات',
};

export const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
export const ALGERIAN_PHONE_REGEX = /^(05|06|07)\d{8}$/;

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_REGEX.test(value);
}

export function safeHex(value: string | undefined, fallback: string): string {
  return value && HEX_COLOR_REGEX.test(value) ? value : fallback;
}

export function safeUrl(value: string | undefined, fallback = ''): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function formatDA(amount: number): string {
  return `${Math.round(amount).toLocaleString('en-US')} دج`;
}

export interface DropTheme {
  primary: string;
  secondary: string;
  bg: string;
  text: string;
}

export interface Drop {
  id: string;
  slug: string;
  name: string; // e.g., "مسار الصحراء"
  shortName: string; // e.g., "الصحراء"
  englishName: string; // e.g., "Desert"
  tagline: string;
  description: string;
  theme: DropTheme;
  coverImage: string;
  pattern: PatternType;
  isFeatured: boolean;
  isUpcoming: boolean;
  launchDate: string | null; // ISO string for upcoming countdown
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  dropId: string;
  slug: string;
  name: string;
  description: string;
  material: string;
  fit: string;
  price: number; // in DA
  images: string[];
  /** Optional subtle visual tinting filter applied to studio base photography */
  imageFilter?: string;
  stock: Record<SizeCode, number>;
  isLimited: boolean;
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Order {
  id: string;
  orderNumber: string; // e.g., MSR-1042
  productId: string;
  productName: string;
  productImage: string;
  dropId: string;
  dropName: string;
  size: SizeCode;
  quantity: 1; // Always strictly 1
  unitPrice: number;
  shippingFee: number;
  totalPrice: number;
  customerName: string;
  phone: string;
  wilayaCode: number;
  wilayaName: string;
  address: string;
  status: OrderStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  actorEmail: string;
  actorRole: AdminRole | 'PUBLIC';
  action: string;
  details: string;
  ip: string;
  createdAt: string;
}

export interface StoreSettings {
  whatsappNumber: string;
  announcementText: string;
  shippingEnabled: boolean;
  freeShippingAbove: number | null;
}

export interface Wilaya {
  code: number;
  name: string;
  shippingFee: number;
}

/**
 * All 58 Algerian Wilayas with realistic Cash-on-Delivery shipping fees (DA).
 * Server uses this authoritative table to compute totals.
 */
export const ALGERIA_WILAYAS: Wilaya[] = [
  { code: 1, name: 'أدرار', shippingFee: 900 },
  { code: 2, name: 'الشلف', shippingFee: 600 },
  { code: 3, name: 'الأغواط', shippingFee: 750 },
  { code: 4, name: 'أم البواقي', shippingFee: 650 },
  { code: 5, name: 'باتنة', shippingFee: 650 },
  { code: 6, name: 'بجاية', shippingFee: 550 },
  { code: 7, name: 'بسكرة', shippingFee: 700 },
  { code: 8, name: 'بشار', shippingFee: 850 },
  { code: 9, name: 'البليدة', shippingFee: 450 },
  { code: 10, name: 'البويرة', shippingFee: 550 },
  { code: 11, name: 'تمنراست', shippingFee: 1100 },
  { code: 12, name: 'تبسة', shippingFee: 700 },
  { code: 13, name: 'تلمسان', shippingFee: 650 },
  { code: 14, name: 'تيارت', shippingFee: 650 },
  { code: 15, name: 'تيزي وزو', shippingFee: 550 },
  { code: 16, name: 'الجزائر', shippingFee: 400 },
  { code: 17, name: 'الجلفة', shippingFee: 700 },
  { code: 18, name: 'جيجل', shippingFee: 600 },
  { code: 19, name: 'سطيف', shippingFee: 600 },
  { code: 20, name: 'سعيدة', shippingFee: 700 },
  { code: 21, name: 'سكيكدة', shippingFee: 600 },
  { code: 22, name: 'سيدي بلعباس', shippingFee: 650 },
  { code: 23, name: 'عنابة', shippingFee: 600 },
  { code: 24, name: 'قالمة', shippingFee: 650 },
  { code: 25, name: 'قسنطينة', shippingFee: 550 },
  { code: 26, name: 'المدية', shippingFee: 550 },
  { code: 27, name: 'مستغانم', shippingFee: 600 },
  { code: 28, name: 'المسيلة', shippingFee: 650 },
  { code: 29, name: 'معسكر', shippingFee: 650 },
  { code: 30, name: 'ورقلة', shippingFee: 800 },
  { code: 31, name: 'وهران', shippingFee: 550 },
  { code: 32, name: 'البيض', shippingFee: 800 },
  { code: 33, name: 'إليزي', shippingFee: 1100 },
  { code: 34, name: 'برج بوعريريج', shippingFee: 600 },
  { code: 35, name: 'بومرداس', shippingFee: 450 },
  { code: 36, name: 'الطارف', shippingFee: 650 },
  { code: 37, name: 'تندوف', shippingFee: 1100 },
  { code: 38, name: 'تيسمسيلت', shippingFee: 650 },
  { code: 39, name: 'الوادي', shippingFee: 800 },
  { code: 40, name: 'خنشلة', shippingFee: 700 },
  { code: 41, name: 'سوق أهراس', shippingFee: 650 },
  { code: 42, name: 'تيبازة', shippingFee: 450 },
  { code: 43, name: 'ميلة', shippingFee: 600 },
  { code: 44, name: 'عين الدفلى', shippingFee: 550 },
  { code: 45, name: 'النعامة', shippingFee: 800 },
  { code: 46, name: 'عين تموشنت', shippingFee: 650 },
  { code: 47, name: 'غرداية', shippingFee: 800 },
  { code: 48, name: 'غليزان', shippingFee: 650 },
  { code: 49, name: 'تيميمون', shippingFee: 950 },
  { code: 50, name: 'برج باجي مختار', shippingFee: 1200 },
  { code: 51, name: 'أولاد جلال', shippingFee: 750 },
  { code: 52, name: 'بني عباس', shippingFee: 950 },
  { code: 53, name: 'عين صالح', shippingFee: 1050 },
  { code: 54, name: 'عين قزام', shippingFee: 1200 },
  { code: 55, name: 'تقرت', shippingFee: 800 },
  { code: 56, name: 'جانت', shippingFee: 1150 },
  { code: 57, name: 'المغير', shippingFee: 750 },
  { code: 58, name: 'المنيعة', shippingFee: 850 },
];

export function getWilayaByCode(code: number): Wilaya | undefined {
  return ALGERIA_WILAYAS.find((w) => w.code === code);
}

export function getTotalStock(stock: Record<SizeCode, number>): number {
  return SIZES.reduce((sum, s) => sum + (Number(stock[s]) || 0), 0);
}

export const SIZE_GUIDE_ROWS = [
  { size: 'S', chest: '58 سم', length: '68 سم', shoulder: '56 سم', fit: '165 - 172 سم' },
  { size: 'M', chest: '61 سم', length: '70 سم', shoulder: '58 سم', fit: '172 - 178 سم' },
  { size: 'L', chest: '64 سم', length: '73 سم', shoulder: '60 سم', fit: '178 - 185 سم' },
  { size: 'XL', chest: '67 سم', length: '75 سم', shoulder: '62 سم', fit: '185 - 193 سم' },
];
