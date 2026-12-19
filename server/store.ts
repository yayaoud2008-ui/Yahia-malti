import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type {
  AdminRole,
  AuditLog,
  Drop,
  Order,
  Product,
  StoreSettings,
} from '../src/lib/shared.ts';

export interface AdminAccount {
  id: string;
  email: string;
  passwordHash: string;
  role: AdminRole;
  totpEnabled: boolean;
  totpSecret: string | null;
  failedAttempts: number;
  lockedUntil: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SessionRecord {
  tokenHash: string;
  adminId: string;
  email: string;
  role: AdminRole;
  expiresAt: number;
}

export interface DatabaseState {
  version: number;
  nextOrderNumber: number;
  drops: Drop[];
  products: Product[];
  orders: Order[];
  admins: AdminAccount[];
  auditLogs: AuditLog[];
  settings: StoreSettings;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const BACKUPS_DIR = path.resolve(DATA_DIR, 'backups');
const STORE_PATH = path.resolve(DATA_DIR, 'masar-store.json');

const HERO_DESERT = '/src/assets/images/hero_desert_masar_1797701798759.jpg';
const HERO_SEA = '/src/assets/images/hero_sea_masar_1797701799971.jpg';
const HERO_MOUNTAIN = '/src/assets/images/hero_mountain_masar_1797701798712.jpg';
const HERO_FOREST = '/src/assets/images/hero_forest_masar_1797701799886.jpg';
const PRODUCT_HOODIE = '/src/assets/images/product_hoodie_studio_1797701799977.jpg';
const PRODUCT_JACKET = '/src/assets/images/product_jacket_studio_1797701800507.jpg';

function buildSeedState(): DatabaseState {
  const now = new Date().toISOString();
  const upcomingDate = new Date(Date.now() + 9 * 24 * 60 * 60 * 1000).toISOString();

  const drops: Drop[] = [
    {
      id: 'drop-desert',
      slug: 'desert',
      name: 'مسار الصحراء',
      shortName: 'الصحراء',
      englishName: 'Desert',
      tagline: 'دفء الرمال تحت ليل الجنوب',
      description:
        'إصدار محدود مستلهم من كثبان تيميمون وجانت عند الغروب. قطن ثقيل بوزن 480 غرام بقصّات واسعة وخياطة بارزة تعكس صبر الصحراء وثباتها.',
      theme: {
        primary: '#D4A33A',
        secondary: '#8C621F',
        bg: '#0B0A08',
        text: '#F6F1E7',
      },
      coverImage: HERO_DESERT,
      pattern: 'dunes',
      isFeatured: true,
      isUpcoming: false,
      launchDate: null,
      order: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'drop-sea',
      slug: 'sea',
      name: 'مسار البحر',
      shortName: 'البحر',
      englishName: 'Sea',
      tagline: 'هدوء الساحل عند الفجر الأزرق',
      description:
        'قطع تقنية مصممة لأمسيات المتوسط بين الجزائر ووهران وبجاية. أنسجة مقاومة للرطوبة والرياح بدرجات الأزرق الكحلي والفولاذي العميق.',
      theme: {
        primary: '#4E92D6',
        secondary: '#1E4C7D',
        bg: '#070B12',
        text: '#EEF4FA',
      },
      coverImage: HERO_SEA,
      pattern: 'waves',
      isFeatured: false,
      isUpcoming: false,
      launchDate: null,
      order: 2,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'drop-mountain',
      slug: 'mountain',
      name: 'مسار الجبل',
      shortName: 'الجبل',
      englishName: 'Mountain',
      tagline: 'صلابة الصخر ووضوح القمم',
      description:
        'استيحاء مباشر من جرجرة وجبال الأوراس المغطاة بالضباب. تصاميم متعددة الجيوب بأزرار مخفية وأقمشة ثقيلة تمنحك حضوراً متزناً في الشارع.',
      theme: {
        primary: '#A3B0BC',
        secondary: '#56626E',
        bg: '#0A0B0D',
        text: '#F2F4F6',
      },
      coverImage: HERO_MOUNTAIN,
      pattern: 'peaks',
      isFeatured: false,
      isUpcoming: false,
      launchDate: null,
      order: 3,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'drop-forest',
      slug: 'forest',
      name: 'مسار الغابة',
      shortName: 'الغابة',
      englishName: 'Forest',
      tagline: 'ظلال الأرز وسكون الشريعة',
      description:
        'مجموعة خريفية شتوية قادمة قريباً، تحاكي غابات الأرز الكثيفة بأقمشة فليس سميكة ودرجات الأخضر العميق مع لمسات سوداء هادئة.',
      theme: {
        primary: '#4E9F6F',
        secondary: '#24583B',
        bg: '#070C09',
        text: '#EDF5EF',
      },
      coverImage: HERO_FOREST,
      pattern: 'leaves',
      isFeatured: false,
      isUpcoming: true,
      launchDate: upcomingDate,
      order: 4,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const products: Product[] = [
    {
      id: 'prod-d1',
      dropId: 'drop-desert',
      slug: 'desert-dune-hoodie',
      name: 'هودي كثبان تيميمون',
      description:
        'هودي واسع من القطن الجزائري الفاخر بوزن 480 جم/م². قبعة مزدوجة الطبقات، أكتاف منسدلة، ولمسة غسيل إنزيمي تمنحه ملمساً ناعماً ومظهراً متيناً يدوم لسنوات.',
      material: '100% قطن مشط ثقيل — 480 GSM',
      fit: 'قصة Boxy Oversized واسعة',
      price: 6800,
      images: [PRODUCT_HOODIE, HERO_DESERT],
      stock: { S: 2, M: 5, L: 4, XL: 1 },
      isLimited: true,
      isFeatured: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-d2',
      dropId: 'drop-desert',
      slug: 'sahara-nomad-overshirt',
      name: 'سترة رمال الدرب',
      description:
        'جاكيت قصير مربع القصة بأزرار كبس مخفية وياقة معمارية مصقولة. مثالي للتنسيق فوق هودي أو تيشيرت ثقيل خلال ليالي الصحراء والمدينة.',
      material: 'تويل قطني مقاوم للرياح — 360 GSM',
      fit: 'قصة Cropped Relaxed متوازنة',
      price: 8900,
      images: [PRODUCT_JACKET, HERO_DESERT],
      imageFilter: 'sepia(0.28) saturate(1.15) brightness(0.98)',
      stock: { S: 1, M: 3, L: 2, XL: 2 },
      isLimited: true,
      isFeatured: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-d3',
      dropId: 'drop-desert',
      slug: 'djanet-horizon-set',
      name: 'سويتشيرت أفق جانت',
      description:
        'قطعة أساسية محدودة الإصدار مستوحاة من ألوان الغسق الذهبي. حواف مطاطية سميكة وخياطة مزدوجة على كامل الأكمام والكتفين.',
      material: 'قطن فرنش تيري ثقيل — 440 GSM',
      fit: 'قصة Oversized مريحة',
      price: 5900,
      images: [HERO_DESERT, PRODUCT_HOODIE],
      stock: { S: 3, M: 1, L: 3, XL: 0 },
      isLimited: true,
      isFeatured: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-s1',
      dropId: 'drop-sea',
      slug: 'coast-shell-jacket',
      name: 'جاكيت موج الفجر',
      description:
        'سترة ساحلية عملية مصممة بطبقة خارجية طاردة للرطوبة والهواء البحري. تفاصيل معدنية مطفية وجيوب صدر متناظرة تمنحها حضوراً عصرياً حاداً.',
      material: 'نايلون تقني معالج مع بطانة قطنية',
      fit: 'قصة Relaxed Boxy',
      price: 9400,
      images: [HERO_SEA, PRODUCT_JACKET],
      stock: { S: 2, M: 4, L: 2, XL: 1 },
      isLimited: true,
      isFeatured: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-s2',
      dropId: 'drop-sea',
      slug: 'mediterranean-heavy-hoodie',
      name: 'هودي أعماق المتوسط',
      description:
        'نفس القصة الهندسية الشهيرة لهودي مسار ولكن بصبغة أزرق ساحلي داكن تتناغم مع ضوء الغسق. قطعة مثالية لإطلالة مسائية واثقة.',
      material: '100% قطن مشط ثقيل — 480 GSM',
      fit: 'قصة Boxy Oversized',
      price: 6900,
      images: [PRODUCT_HOODIE, HERO_SEA],
      imageFilter: 'hue-rotate(175deg) saturate(0.75) brightness(0.88)',
      stock: { S: 2, M: 2, L: 1, XL: 3 },
      isLimited: true,
      isFeatured: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-m1',
      dropId: 'drop-mountain',
      slug: 'djurdjura-ridge-jacket',
      name: 'سترة حافة جرجرة',
      description:
        'قطعة صخرية ثقيلة بلون فولاذي مطفي مع خطوط خياطة معززة على المرفقين والصدر. تمنحك حماية مريحة وتفاصيل متقنة طوال اليوم.',
      material: 'كانفاس قطني مزدوج النسج — 420 GSM',
      fit: 'قصة Structured Oversized',
      price: 9200,
      images: [PRODUCT_JACKET, HERO_MOUNTAIN],
      imageFilter: 'grayscale(0.95) contrast(1.06)',
      stock: { S: 1, M: 4, L: 3, XL: 2 },
      isLimited: true,
      isFeatured: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-m2',
      dropId: 'drop-mountain',
      slug: 'auras-peak-zip',
      name: 'جاكيت سحاب الأوراس',
      description:
        'مصمم ليتحمل برد المرتفعات بأناقة الشارع الحضري. ياقة عالية واقية وسحاب معدني ثقيل مع جيب داخلي مخفي.',
      material: 'قطن مغسول ثقيل مع بطانة فليس خفيفة',
      fit: 'قصة Boxy Fit',
      price: 8400,
      images: [HERO_MOUNTAIN, PRODUCT_JACKET],
      stock: { S: 3, M: 2, L: 1, XL: 2 },
      isLimited: true,
      isFeatured: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-f1',
      dropId: 'drop-forest',
      slug: 'chrea-cedar-fleece',
      name: 'هودي أرز الشريعة',
      description:
        'قطعة استباقية من درب الغابة المرتقب. خامة فليس سميكة بلون أخضر أرزي عميق تعكس سكون الطبيعة الجبلية في الشمال الجزائري.',
      material: 'فليس قطني كثيف — 500 GSM',
      fit: 'قصة Oversized دافئة',
      price: 7400,
      images: [HERO_FOREST, PRODUCT_HOODIE],
      stock: { S: 2, M: 3, L: 2, XL: 1 },
      isLimited: true,
      isFeatured: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-f2',
      dropId: 'drop-forest',
      slug: 'canopy-overshirt',
      name: 'سترة ظل الصنوبر',
      description:
        'نسخة محدودة للغاية بلمسة خضراء داكنة وقماش متماسك. عدد القطع الكلي لا يتجاوز 30 قطعة مرقّمة داخل الدرب.',
      material: 'تويل قطني ثقيل مصبوغ طبيعياً',
      fit: 'قصة Relaxed Boxy',
      price: 9100,
      images: [PRODUCT_HOODIE, HERO_FOREST],
      imageFilter: 'hue-rotate(92deg) saturate(0.65) brightness(0.84)',
      stock: { S: 1, M: 2, L: 1, XL: 1 },
      isLimited: true,
      isFeatured: false,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const orders: Order[] = [
    {
      id: 'ord-seed-1',
      orderNumber: 'MSR-1041',
      productId: 'prod-d1',
      productName: 'هودي كثبان تيميمون',
      productImage: PRODUCT_HOODIE,
      dropId: 'drop-desert',
      dropName: 'مسار الصحراء',
      size: 'L',
      quantity: 1,
      unitPrice: 6800,
      shippingFee: 400,
      totalPrice: 7200,
      customerName: 'أمين بوعلام',
      phone: '0554128934',
      wilayaCode: 16,
      wilayaName: 'الجزائر',
      address: 'حي حيدرة، شارع قدور رحيم عمارة 14',
      status: 'confirmed',
      createdAt: new Date(Date.now() - 18 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'ord-seed-2',
      orderNumber: 'MSR-1042',
      productId: 'prod-s1',
      productName: 'جاكيت موج الفجر',
      productImage: HERO_SEA,
      dropId: 'drop-sea',
      dropName: 'مسار البحر',
      size: 'M',
      quantity: 1,
      unitPrice: 9400,
      shippingFee: 550,
      totalPrice: 9950,
      customerName: 'سارة بن علي',
      phone: '0661839201',
      wilayaCode: 31,
      wilayaName: 'وهران',
      address: 'حي العقيد لطفي، إقامة الياسمين الطابق 3',
      status: 'new',
      createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
    },
  ];

  return {
    version: 1,
    nextOrderNumber: 1043,
    drops,
    products,
    orders,
    admins: [],
    auditLogs: [
      {
        id: 'log-seed-1',
        actorEmail: 'system',
        actorRole: 'SUPER_ADMIN',
        action: 'SYSTEM_SEED',
        details: 'تهيئة المتجر الأولي بـ 4 دروب و 9 قطع محدودة الإصدار',
        ip: '127.0.0.1',
        createdAt: now,
      },
    ],
    settings: {
      whatsappNumber: (process.env.WHATSAPP_NUMBER || '213550000000').replace(/\D/g, '') || '213550000000',
      announcementText: 'كل درب… مسار · التوصيل متوفر لجميع 58 ولاية · الدفع عند الاستلام',
      shippingEnabled: true,
      freeShippingAbove: null,
    },
  };
}

class MasarStore {
  private state: DatabaseState;
  private lastBackupMs = 0;

  constructor() {
    this.ensureDirs();
    this.state = this.loadOrSeed();
    this.createBackup(true);
  }

  private ensureDirs(): void {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  }

  private loadOrSeed(): DatabaseState {
    if (fs.existsSync(STORE_PATH)) {
      try {
        const raw = fs.readFileSync(STORE_PATH, 'utf8');
        const parsed = JSON.parse(raw) as DatabaseState;
        if (parsed && Array.isArray(parsed.drops) && Array.isArray(parsed.products)) {
          return parsed;
        }
      } catch (err) {
        console.error('Failed to read existing store, reseeding cleanly:', err);
      }
    }
    const seeded = buildSeedState();
    this.writeAtomic(seeded);
    return seeded;
  }

  private writeAtomic(state: DatabaseState): void {
    const tmpPath = `${STORE_PATH}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
  }

  public getState(): DatabaseState {
    return this.state;
  }

  public mutate<T>(fn: (draft: DatabaseState) => T, triggerBackup = false): T {
    const result = fn(this.state);
    this.writeAtomic(this.state);
    if (triggerBackup || Date.now() - this.lastBackupMs > 60 * 60 * 1000) {
      this.createBackup(false);
    }
    return result;
  }

  public createBackup(force = false): string | null {
    if (!force && Date.now() - this.lastBackupMs < 60 * 1000) {
      return null;
    }
    try {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const target = path.resolve(BACKUPS_DIR, `masar-backup-${stamp}.json`);
      fs.writeFileSync(target, JSON.stringify(this.state, null, 2), 'utf8');
      this.lastBackupMs = Date.now();

      // Retain latest 10 backup files
      const files = fs
        .readdirSync(BACKUPS_DIR)
        .filter((f) => f.startsWith('masar-backup-') && f.endsWith('.json'))
        .sort();
      while (files.length > 10) {
        const oldest = files.shift();
        if (oldest) {
          fs.unlinkSync(path.resolve(BACKUPS_DIR, oldest));
        }
      }
      return path.basename(target);
    } catch (err) {
      console.error('Backup error:', err);
      return null;
    }
  }

  public listBackups(): Array<{ name: string; size: number; createdAt: string }> {
    try {
      return fs
        .readdirSync(BACKUPS_DIR)
        .filter((f) => f.startsWith('masar-backup-') && f.endsWith('.json'))
        .map((name) => {
          const stat = fs.statSync(path.resolve(BACKUPS_DIR, name));
          return { name, size: stat.size, createdAt: stat.mtime.toISOString() };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch {
      return [];
    }
  }

  public appendAudit(
    actorEmail: string,
    actorRole: AdminRole | 'PUBLIC',
    action: string,
    details: string,
    ip: string,
  ): void {
    this.state.auditLogs.unshift({
      id: `log-${crypto.randomUUID()}`,
      actorEmail,
      actorRole,
      action,
      details,
      ip,
      createdAt: new Date().toISOString(),
    });
    if (this.state.auditLogs.length > 500) {
      this.state.auditLogs = this.state.auditLogs.slice(0, 500);
    }
  }
}

export const store = new MasarStore();
