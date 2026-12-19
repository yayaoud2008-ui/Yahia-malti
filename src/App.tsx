/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { Drop, Order, Product, SizeCode, StoreSettings } from './lib/shared';
import { apiRequest } from './lib/api';
import { applyDropThemeToDocument, getContrastTextOnColor } from './lib/theme';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ScrollPath } from './components/ScrollPath';
import { HomePage } from './pages/HomePage';
import { DropPage } from './pages/DropPage';
import { ProductPage } from './pages/ProductPage';
import { OrderPage } from './pages/OrderPage';
import { ConfirmationPage } from './pages/ConfirmationPage';
import { AdminPage } from './pages/admin/AdminPage';

interface StorefrontResponse {
  drops: Drop[];
  products: Product[];
  settings: StoreSettings;
}

const DEFAULT_SETTINGS: StoreSettings = {
  whatsappNumber: '213550000000',
  announcementText: 'كل درب… مسار · التوصيل لجميع 58 ولاية · الدفع عند الاستلام',
  shippingEnabled: true,
  freeShippingAbove: null,
};

export default function App() {
  const prefersReduced = useReducedMotion();
  const [path, setPath] = useState(() => window.location.pathname || '/');
  const [drops, setDrops] = useState<Drop[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [activeDropId, setActiveDropId] = useState<string>('');
  const [orderSize, setOrderSize] = useState<SizeCode>('M');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [confirmedWhatsapp, setConfirmedWhatsapp] = useState<string>('213550000000');
  const [loading, setLoading] = useState(true);
  const [showSplash, setShowSplash] = useState(true);
  const [loadError, setLoadError] = useState('');

  const fetchStorefront = useCallback(async () => {
    try {
      const data = await apiRequest<StorefrontResponse>('/api/storefront');
      setDrops(data.drops);
      setProducts(data.products);
      setSettings(data.settings);
      setLoadError('');
      setActiveDropId((prev) => {
        if (prev && data.drops.some((d) => d.id === prev)) return prev;
        const featured = data.drops.find((d) => d.isFeatured) || data.drops[0];
        return featured?.id || '';
      });
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'تعذر تحميل بيانات المتجر');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStorefront();
  }, [fetchStorefront]);

  // Brief calligraphic intro loader respecting active drop color
  useEffect(() => {
    if (prefersReduced) {
      setShowSplash(false);
      return;
    }
    const timer = window.setTimeout(() => setShowSplash(false), 650);
    return () => window.clearTimeout(timer);
  }, [prefersReduced]);

  // Sync browser back/forward history
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setPath(nextPath);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Derive active drop from route when viewing /drop/:slug or /product/:slug
  const dropMatch = path.match(/^\/drop\/([a-z0-9-]+)$/i);
  const productMatch = path.match(/^\/product\/([a-z0-9-]+)$/i);
  const orderMatch = path.match(/^\/order\/([a-z0-9-]+)$/i);
  const isConfirmation = path.startsWith('/confirmation/');
  const isAdmin = path.startsWith('/admin');

  const routeDrop = dropMatch
    ? drops.find((d) => d.slug === dropMatch[1].toLowerCase())
    : undefined;

  const routeProduct = productMatch
    ? products.find((p) => p.slug === productMatch[1].toLowerCase() || p.id === productMatch[1])
    : undefined;

  const orderProduct = orderMatch
    ? products.find((p) => p.id === orderMatch[1] || p.slug === orderMatch[1])
    : undefined;

  const productDrop = routeProduct
    ? drops.find((d) => d.id === routeProduct.dropId)
    : orderProduct
      ? drops.find((d) => d.id === orderProduct.dropId)
      : undefined;

  const activeDrop =
    routeDrop ||
    productDrop ||
    drops.find((d) => d.id === activeDropId) ||
    drops[0];

  // Apply dynamic CSS variables, meta tags & SVG favicon whenever active drop changes
  useEffect(() => {
    if (activeDrop) {
      applyDropThemeToDocument(activeDrop.theme, {
        name: activeDrop.name,
        tagline: activeDrop.tagline,
      });
    }
  }, [activeDrop]);

  const handleSelectDrop = useCallback(
    (drop: Drop, shouldNavigate = false) => {
      setActiveDropId(drop.id);
      if (shouldNavigate) {
        navigate(`/drop/${drop.slug}`);
      }
    },
    [navigate],
  );

  const handleOpenProduct = useCallback(
    (product: Product) => {
      const parentDrop = drops.find((d) => d.id === product.dropId);
      if (parentDrop) setActiveDropId(parentDrop.id);
      navigate(`/product/${product.slug}`);
    },
    [drops, navigate],
  );

  const handleOrderNow = useCallback(
    (product: Product, size: SizeCode) => {
      setOrderSize(size);
      navigate(`/order/${product.id}`);
    },
    [navigate],
  );

  const handlePrimaryOrder = useCallback(() => {
    if (routeProduct) {
      navigate(`/order/${routeProduct.id}`);
      return;
    }
    const candidate =
      products.find((p) => activeDrop && p.dropId === activeDrop.id) || products[0];
    if (candidate) {
      navigate(`/product/${candidate.slug}`);
    }
  }, [routeProduct, products, activeDrop, navigate]);

  const handleOrderConfirmed = useCallback(
    async (order: Order, whatsappNumber: string) => {
      setConfirmedOrder(order);
      setConfirmedWhatsapp(whatsappNumber);
      await fetchStorefront();
      navigate(`/confirmation/${order.orderNumber}`);
    },
    [fetchStorefront, navigate],
  );

  if (loading && drops.length === 0) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-4"
        style={{ backgroundColor: 'var(--drop-bg)', color: 'var(--drop-primary)' }}
      >
        <span className="font-calligraphy text-7xl">مسار</span>
        <span className="text-xs opacity-70" style={{ color: 'var(--drop-text)' }}>
          كل درب… مسار
        </span>
      </div>
    );
  }

  if (loadError && drops.length === 0) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center"
        style={{ backgroundColor: 'var(--drop-bg)', color: 'var(--drop-text)' }}
      >
        <span className="font-calligraphy text-5xl" style={{ color: 'var(--drop-primary)' }}>
          مسار
        </span>
        <p className="text-sm">{loadError}</p>
        <button
          type="button"
          onClick={fetchStorefront}
          className="px-6 py-2.5 text-sm font-bold cursor-pointer"
          style={{
            backgroundColor: 'var(--drop-primary)',
            color: '#0B0A08',
            borderRadius: '2px',
          }}
        >
          إعادة المحاولة
        </button>
      </div>
    );
  }

  const fallbackDrop = activeDrop || drops[0];
  if (!fallbackDrop) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center"
        style={{ backgroundColor: 'var(--drop-bg)', color: 'var(--drop-text)' }}
      >
        <span className="font-calligraphy text-5xl" style={{ color: 'var(--drop-primary)' }}>
          مسار
        </span>
        <p className="text-sm">لا توجد مجموعات متاحة حالياً.</p>
      </div>
    );
  }
  const ctaText = getContrastTextOnColor(fallbackDrop.theme.primary);

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-clip">
      {/* Analog grain texture overlay */}
      <div aria-hidden="true" className="masar-grain" />

      {/* Brief calligraphic themed loader */}
      <AnimatePresence>
        {showSplash && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 pointer-events-none"
            style={{ backgroundColor: 'var(--drop-bg)' }}
          >
            <motion.span
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45 }}
              className="font-calligraphy text-7xl md:text-8xl"
              style={{ color: 'var(--drop-primary)' }}
            >
              مسار
            </motion.span>
            <span className="text-xs tracking-wide" style={{ color: 'var(--drop-muted)' }}>
              كل درب… مسار
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Brand Signature Scroll-Linked Dashed Path (storefront views only) */}
      {!isAdmin && <ScrollPath />}

      <Navbar
        drops={drops}
        activeDrop={fallbackDrop}
        currentPath={path}
        onNavigate={navigate}
        onSelectDrop={handleSelectDrop}
        onPrimaryOrder={handlePrimaryOrder}
      />

      <main className="flex-1 relative z-20">
        <AnimatePresence mode="wait">
          <motion.div
            key={path}
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? undefined : { opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            {isAdmin ? (
              <AdminPage
                primaryColor={fallbackDrop.theme.primary}
                onStorefrontUpdated={fetchStorefront}
                onPreviewDrop={(d) => {
                  setActiveDropId(d.id);
                  applyDropThemeToDocument(d.theme, d);
                }}
                onNavigateHome={() => navigate('/')}
              />
            ) : orderMatch && orderProduct ? (
              <OrderPage
                product={orderProduct}
                drop={drops.find((d) => d.id === orderProduct.dropId) || fallbackDrop}
                initialSize={orderSize}
                settings={settings}
                onOrderConfirmed={handleOrderConfirmed}
                onBack={() => navigate(`/product/${orderProduct.slug}`)}
              />
            ) : isConfirmation && confirmedOrder ? (
              <ConfirmationPage
                order={confirmedOrder}
                whatsappNumber={confirmedWhatsapp}
                primaryColor={fallbackDrop.theme.primary}
                onContinue={() => navigate('/')}
              />
            ) : productMatch && routeProduct ? (
              <ProductPage
                product={routeProduct}
                drop={drops.find((d) => d.id === routeProduct.dropId) || fallbackDrop}
                onOrderNow={handleOrderNow}
                onBack={() => {
                  const d = drops.find((x) => x.id === routeProduct.dropId);
                  navigate(d ? `/drop/${d.slug}` : '/');
                }}
              />
            ) : dropMatch && routeDrop ? (
              <DropPage
                drop={routeDrop}
                drops={drops}
                products={products}
                onSelectDrop={handleSelectDrop}
                onOpenProduct={handleOpenProduct}
                onBack={() => navigate('/')}
              />
            ) : (
              <HomePage
                drops={drops}
                products={products}
                activeDrop={fallbackDrop}
                onSelectDrop={handleSelectDrop}
                onOpenProduct={handleOpenProduct}
                onNavigate={navigate}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {!isAdmin && (
        <Footer
          drops={drops}
          settings={settings}
          onNavigate={navigate}
          onSelectDrop={handleSelectDrop}
        />
      )}

      {/* Slim Sticky Mobile Bottom Bar (<= 15% cap combined with 64px top bar) */}
      {!isAdmin && !orderMatch && !isConfirmation && (
        <div
          className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 px-4 border-t flex items-center justify-between gap-4 backdrop-blur-md theme-transition"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--drop-bg) 90%, transparent)',
            borderColor: 'var(--drop-border)',
          }}
        >
          <span className="font-calligraphy text-2xl leading-none" style={{ color: 'var(--drop-primary)' }}>
            {fallbackDrop.name}
          </span>
          <button
            type="button"
            onClick={handlePrimaryOrder}
            className="px-5 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--drop-primary)',
              color: ctaText,
              borderRadius: '2px',
            }}
          >
            اطلب الآن
          </button>
        </div>
      )}
    </div>
  );
}
