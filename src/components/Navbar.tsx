import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { Drop } from '../lib/shared';
import { getContrastTextOnColor } from '../lib/theme';

interface NavbarProps {
  drops: Drop[];
  activeDrop: Drop;
  currentPath: string;
  onNavigate: (path: string) => void;
  onSelectDrop: (drop: Drop, navigate?: boolean) => void;
  onPrimaryOrder: () => void;
}

export function Navbar({
  drops,
  activeDrop,
  currentPath,
  onNavigate,
  onSelectDrop,
  onPrimaryOrder,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const ctaText = getContrastTextOnColor(activeDrop.theme.primary);

  return (
    <header
      className="fixed top-0 inset-x-0 z-30 h-16 backdrop-blur-md border-b theme-transition"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--drop-bg) 82%, transparent)',
        borderColor: 'var(--drop-border)',
      }}
    >
      <div className="max-w-7xl mx-auto h-full px-5 md:px-10 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element calligraphic brand wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="font-calligraphy text-3xl leading-none whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4"
          style={{ color: 'var(--drop-primary)' }}
          aria-label="مسار - الصفحة الرئيسية"
        >
          مسار
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="مجموعات مسار"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {drops.slice(0, 4).map((drop) => {
            const isActive =
              currentPath === `/drop/${drop.slug}` ||
              (currentPath === '/' && activeDrop.id === drop.id);
            return (
              <button
                key={drop.id}
                type="button"
                onClick={() => onSelectDrop(drop, true)}
                className="relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-100"
                style={{
                  color: isActive ? 'var(--drop-primary)' : 'var(--drop-text)',
                  opacity: isActive ? 1 : 0.78,
                }}
              >
                {drop.shortName}
                <span
                  aria-hidden="true"
                  className="block h-px w-full mt-0.5 theme-transition"
                  style={{
                    backgroundColor: isActive ? 'var(--drop-primary)' : 'transparent',
                  }}
                />
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onNavigate('/admin')}
            className="py-1 whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-100"
            style={{
              color: currentPath.startsWith('/admin')
                ? 'var(--drop-primary)'
                : 'var(--drop-text)',
              opacity: currentPath.startsWith('/admin') ? 1 : 0.62,
            }}
          >
            الإدارة
          </button>
        </nav>

        {/* Zone 3: Primary action + mobile menu trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onPrimaryOrder}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer theme-transition hover:opacity-90"
            style={{
              backgroundColor: 'var(--drop-primary)',
              color: ctaText,
              borderRadius: '2px',
            }}
          >
            اطلب الآن
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 cursor-pointer"
            style={{ color: 'var(--drop-text)' }}
            aria-label={menuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile full-width drop drawer */}
      {menuOpen && (
        <div
          className="md:hidden border-b px-5 py-6 theme-transition"
          style={{
            backgroundColor: 'var(--drop-bg)',
            borderColor: 'var(--drop-border)',
          }}
        >
          <div className="flex flex-col gap-4">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onNavigate('/');
              }}
              className="text-right text-base font-medium py-1"
              style={{ color: 'var(--drop-text)' }}
            >
              الرئيسية
            </button>
            {drops.map((drop) => (
              <button
                key={drop.id}
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onSelectDrop(drop, true);
                }}
                className="flex items-center justify-between text-right py-1"
                style={{
                  color:
                    activeDrop.id === drop.id ? 'var(--drop-primary)' : 'var(--drop-text)',
                }}
              >
                <span className="font-calligraphy text-2xl">{drop.name}</span>
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: drop.theme.primary }}
                />
              </button>
            ))}
            <div className="h-px my-1" style={{ backgroundColor: 'var(--drop-border)' }} />
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onNavigate('/admin');
              }}
              className="text-right text-sm py-1"
              style={{ color: 'var(--drop-muted)' }}
            >
              لوحة الإدارة
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
