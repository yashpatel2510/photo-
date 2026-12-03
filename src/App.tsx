import { Suspense, lazy, useEffect, useState } from 'react';
import {
  Globe,
  Menu,
  Moon,
  Printer,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import { usePreferences } from './hooks/usePreferences';
import { TRANSLATIONS } from './locales/translations';
import type { LanguageCode, PageRoute } from './types';
import { PhotoMaker } from './pages/PhotoMaker';

const PrintStudio = lazy(() =>
  import('./pages/PrintStudio').then((m) => ({ default: m.PrintStudio }))
);
const DigitalResizer = lazy(() =>
  import('./pages/DigitalResizer').then((m) => ({ default: m.DigitalResizer }))
);
const SizeGuide = lazy(() =>
  import('./pages/SizeGuide').then((m) => ({ default: m.SizeGuide }))
);
const HowToUse = lazy(() =>
  import('./pages/HowToUse').then((m) => ({ default: m.HowToUse }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const PrivacyTerms = lazy(() =>
  import('./pages/PrivacyTerms').then((m) => ({ default: m.PrivacyTerms }))
);
const Home = lazy(() =>
  import('./pages/Home').then((m) => ({ default: m.Home }))
);

const PAGE_TITLES: Record<PageRoute, string> = {
  home: 'PassportPrint Pro — Upload Once. Print Multiple.',
  'photo-maker': 'Photo Maker & A4 Print Sheet — PassportPrint Pro',
  'print-studio': 'Print Studio (Batch Packing) — PassportPrint Pro',
  'digital-resizer': 'Digital Photo Resizer & KB Compressor — PassportPrint Pro',
  'size-guide': 'Passport Photo Size Guide & Sources — PassportPrint Pro',
  'how-to-use': 'How to Use & Printing Guide — PassportPrint Pro',
  settings: 'Settings & Preferences — PassportPrint Pro',
  privacy: 'Privacy Policy — PassportPrint Pro',
  terms: 'Terms of Use — PassportPrint Pro',
};

export function App() {
  const { preferences, updatePreferences, resetPreferences } = usePreferences();
  const [route, setRoute] = useState<PageRoute>('photo-maker');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const t = TRANSLATIONS[preferences.language];

  useEffect(() => {
    document.title = PAGE_TITLES[route];
    document.documentElement.lang = preferences.language;
  }, [route, preferences.language]);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const navItems: Array<{ id: PageRoute; label: string }> = [
    { id: 'photo-maker', label: t.nav.photoMaker },
    { id: 'print-studio', label: t.nav.printStudio },
    { id: 'digital-resizer', label: t.nav.digitalResizer },
    { id: 'size-guide', label: t.nav.sizeGuide },
    { id: 'how-to-use', label: t.nav.howToUse },
    { id: 'settings', label: t.nav.settings },
  ];

  const toggleQuickTheme = () => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isCurrentlyDark =
      preferences.theme === 'dark' ||
      (preferences.theme === 'system' && prefersDark);
    const target = isCurrentlyDark ? 'light' : 'dark';
    const systemMatchesTarget =
      (target === 'dark' && prefersDark) || (target === 'light' && !prefersDark);
    updatePreferences({ theme: systemMatchesTarget ? 'system' : target });
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-[#F8FAFC] dark:bg-slate-950 text-[#0F172A] dark:text-slate-100">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Header */}
      <header className="no-print sticky top-0 z-30 border-b border-[#E2E8F0] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setRoute('home')}
              className="flex items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white shadow-xs">
                <Printer className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-extrabold leading-tight tracking-tight">
                  {t.appName}
                </span>
                <span className="block text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  {t.tagline}
                </span>
              </span>
            </button>
          </div>

          {/* Primary Desktop Nav */}
          <nav
            aria-label="Primary"
            className="hidden items-center gap-0.5 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-1 lg:flex"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={route === item.id ? 'page' : undefined}
                onClick={() => setRoute(item.id)}
                className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                  route === item.id
                    ? 'bg-white dark:bg-slate-900 text-[#2563EB] dark:text-blue-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Right Utilities: Language + Theme + Mobile Menu */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="header-lang" className="sr-only">
              Select language
            </label>
            <div className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1">
              <Globe className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <select
                id="header-lang"
                value={preferences.language}
                onChange={(e) =>
                  updatePreferences({ language: e.target.value as LanguageCode })
                }
                className="bg-transparent text-xs font-medium outline-none"
              >
                <option value="en">EN</option>
                <option value="hi">HI</option>
                <option value="gu">GU</option>
              </select>
            </div>

            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label="Toggle light or dark theme"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <Sun className="hidden h-4 w-4 dark:block" aria-hidden="true" />
              <Moon className="block h-4 w-4 dark:hidden" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-slate-700 lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2 lg:hidden"
          >
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => {
                  setRoute('home');
                  setMobileMenuOpen(false);
                }}
                className="rounded-lg px-3 py-2 text-left text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {t.nav.home}
              </button>
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setRoute(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`rounded-lg px-3 py-2 text-left text-xs font-semibold ${
                    route === item.id
                      ? 'bg-blue-50 text-[#2563EB] dark:bg-blue-950/60'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </nav>
        )}

        {isOffline && (
          <div className="flex items-center justify-center gap-2 bg-amber-100 dark:bg-amber-950 px-3 py-1 text-[11px] font-medium text-amber-900 dark:text-amber-200">
            <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            {t.offlineBanner}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1600px] flex-1 px-3 py-4 sm:px-4"
      >
        {route === 'photo-maker' ? (
          <PhotoMaker
            preferences={preferences}
            onUpdatePreferences={updatePreferences}
          />
        ) : (
          <Suspense
            fallback={
              <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-xs font-medium text-slate-500">
                Loading workspace…
              </div>
            }
          >
            {route === 'home' && <Home onNavigate={setRoute} />}
            {route === 'print-studio' && <PrintStudio preferences={preferences} />}
            {route === 'digital-resizer' && <DigitalResizer />}
            {route === 'size-guide' && (
              <SizeGuide onLaunchEditor={() => setRoute('photo-maker')} />
            )}
            {route === 'how-to-use' && <HowToUse language={preferences.language} />}
            {route === 'settings' && (
              <SettingsPage
                preferences={preferences}
                onUpdate={updatePreferences}
                onReset={resetPreferences}
              />
            )}
            {route === 'privacy' && <PrivacyTerms section="privacy" />}
            {route === 'terms' && <PrivacyTerms section="terms" />}
          </Suspense>
        )}
      </main>

      {/* Footer */}
      <footer className="no-print border-t border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-[11px] text-slate-500 dark:text-slate-400">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2">
          <p>
            PassportPrint Pro · Local-only browser processing · No watermarks · Always verify official authority requirements.
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setRoute('privacy')}
              className="hover:text-[#2563EB] hover:underline"
            >
              {t.nav.privacy}
            </button>
            <button
              type="button"
              onClick={() => setRoute('terms')}
              className="hover:text-[#2563EB] hover:underline"
            >
              {t.nav.terms}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
