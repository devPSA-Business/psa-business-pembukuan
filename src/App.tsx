import { useCallback, useEffect, useRef, useState, useLayoutEffect } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  ChevronLeft,
  FileBarChart2,
  Home,
  LayoutDashboard,
  Menu,
  Lock,
  Package,
  Plus,
  Receipt,
  Coins,
  Settings,
  Users,
  Wallet,
  Wrench,
  X,
  CircleCheck,
} from 'lucide-react';
import { ToastProvider, useToast } from './context/ToastContext';
import { BookkeepingProvider, useBookkeeping, useBookkeepingDerived } from './context/BookkeepingContext';
import { LockProvider, useLock } from './context/LockContext';
import { AppSubTab, QuickEntryPreset, ReportTab, ViewTab } from './types/bookkeeping';
import { OverviewView } from './components/OverviewView';
import { HistoryView } from './components/HistoryView';
import { QUICK_PRESETS } from './data/quickPresets';
import { RecordView } from './components/RecordView';
import { CashierTab, cashierTabFor, CashierView } from './components/cashier/CashierView';
import { CartLine, CheckoutDraft, EMPTY_DRAFT } from './components/cashier/cart';
import { AssetsView, AssetTab } from './components/AssetsView';
import { GoldView } from './components/GoldView';
import { MenuView } from './components/MenuView';
import { WorkView } from './components/WorkView';
import { MenuDrawer } from './components/MenuDrawer';
import { ReportsView } from './components/ReportsView';
import { TransactionModal } from './components/TransactionModal';
import { SettingsModal } from './components/SettingsModal';
import { OnboardingModal } from './components/OnboardingModal';
import { LockScreen } from './components/LockScreen';
import { RecoveryScreen, ReloadScreen } from './components/BlockingScreens';
import { ErrorBoundary } from './components/ErrorBoundary';
import { needsBackupReminder } from './utils/analytics';
import { toDateInputValue } from './utils/format';
import { IS_PREVIEW } from './utils/namespace';
import { useBackLayer } from './hooks/useBackLayer';
import { useKeyboardOpen } from './hooks/useKeyboardOpen';

type RealTab = Exclude<ViewTab, 'aset'>;

interface NavItem {
  id: RealTab;
  label: string;
  icon: typeof Home;
  subtitle: string;
}

const NAV: Record<RealTab, NavItem> = {
  beranda: {
    id: 'beranda',
    label: 'Beranda',
    icon: Home,
    subtitle: 'Uang saya, yang perlu ditindak hari ini, dan catatan terakhir',
  },
  kerja: {
    id: 'kerja',
    label: 'Area Kerja',
    icon: LayoutDashboard,
    subtitle: 'Catat cepat, cek barang, dan catatan terakhir',
  },
  riwayat: {
    id: 'riwayat',
    label: 'Riwayat',
    icon: BookOpen,
    subtitle: 'Daftar seluruh transaksi dan arsip koreksi',
  },
  catat: {
    id: 'catat',
    label: 'Kasir',
    icon: Plus,
    subtitle: 'Jual, jasa, beli emas, dan catatan harian lainnya',
  },
  stok: {
    id: 'stok',
    label: 'Stok',
    icon: Package,
    subtitle: 'Barang dagangan, bahan perawatan, dan kemasan',
  },
  tagihan: {
    id: 'tagihan',
    label: 'Tagihan',
    icon: Receipt,
    subtitle: 'Uang pelanggan yang belum dibayar dan kewajiban ke pemasok',
  },
  kontak: {
    id: 'kontak',
    label: 'Pelanggan & Pemasok',
    icon: Users,
    subtitle: 'Buku kontak untuk saran otomatis saat mencatat',
  },
  laporan: {
    id: 'laporan',
    label: 'Laporan',
    icon: FileBarChart2,
    subtitle: 'Ringkasan bulanan, cocokkan kas, dan tutup buku',
  },
  kas: {
    id: 'kas',
    label: 'Kas & Rekening',
    icon: Wallet,
    subtitle: 'Laci tunai, rekening bank, dan saldo QRIS / e-wallet',
  },
  peralatan: {
    id: 'peralatan',
    label: 'Peralatan Usaha',
    icon: Wrench,
    subtitle: 'Alat kerja dan nilai perolehannya',
  },
  emas: {
    id: 'emas',
    label: 'Beli Emas',
    icon: Coins,
    subtitle: 'Beli dari konsumen, jual ke pengepul',
  },
  lainnya: {
    id: 'lainnya',
    label: 'Kantor',
    icon: Building2,
    subtitle: 'Pusat pengelolaan, laporan, dan pengaturan usaha',
  },
};

const SIDEBAR_GROUPS: { title: string; ids: RealTab[] }[] = [
  { title: 'Utama', ids: ['beranda'] },
  { title: 'Area Kerja', ids: ['kerja', 'riwayat', 'stok', 'emas'] },
  { title: 'Kantor', ids: ['lainnya', 'tagihan', 'kontak', 'kas', 'peralatan'] },
  { title: 'Eksekutif', ids: ['laporan'] },
];

const MOBILE_NAV: RealTab[] = ['beranda', 'kerja', 'catat', 'lainnya', 'laporan'];

/** Halaman turunan yang menyalakan tab induknya di navigasi bawah. */
const MOBILE_CHILDREN: Partial<Record<RealTab, RealTab[]>> = {
  kerja: ['riwayat', 'emas'],
  lainnya: ['stok', 'tagihan', 'kontak', 'kas', 'peralatan'],
};

const LEGACY_SUBTAB_TO_TAB: Record<AssetTab, RealTab> = {
  stok: 'stok',
  peralatan: 'peralatan',
  hutang: 'tagihan',
  kontak: 'kontak',
  akun: 'kas',
};

const SECTION_BY_TAB: Partial<Record<RealTab, AssetTab>> = {
  stok: 'stok',
  tagihan: 'hutang',
  kontak: 'kontak',
  kas: 'akun',
  peralatan: 'peralatan',
};

function initialTab(): RealTab {
  try {
    const aksi = new URLSearchParams(window.location.search).get('aksi');
    if (aksi === 'catat') return 'catat';
  } catch {
    // abaikan
  }
  return 'beranda';
}

function AppShell() {
  const { state, storageWarning, saveFailed, retrySave, isFirstRun, exportBackupJSON, lastBackupAt } = useBookkeeping();
  const derived = useBookkeepingDerived();
  const keyboardOpen = useKeyboardOpen();
  const { pinEnabled, lockNow } = useLock();
  const { toasts, dismissToast } = useToast();
  // Halaman aktif beserta jejaknya, agar tombol Kembali HP mundur ke halaman sebelumnya.
  const [{ activeTab, trail }, setPage] = useState<{ activeTab: RealTab; trail: RealTab[] }>(() => ({
    activeTab: initialTab(),
    trail: [],
  }));
  const goToTab = useCallback((target: RealTab) => {
    setPage((page) => {
      if (target === page.activeTab) return page;
      if (target === 'beranda') return { activeTab: target, trail: [] };
      const seen = page.trail.indexOf(target);
      return {
        activeTab: target,
        trail: seen >= 0 ? page.trail.slice(0, seen) : [...page.trail, page.activeTab],
      };
    });
  }, []);
  useBackLayer(
    trail.length,
    () => {
      setPage((page) =>
        page.trail.length
          ? { activeTab: page.trail[page.trail.length - 1], trail: page.trail.slice(0, -1) }
          : page
      );
      window.scrollTo({ top: 0 });
    },
    0
  );
  const [recordPreset, setRecordPreset] = useState<QuickEntryPreset | null>(null);
  const [reportTab, setReportTab] = useState<ReportTab>('strategi');

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editPreset, setEditPreset] = useState<QuickEntryPreset | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Keranjang dan tab kasir disimpan di sini agar tidak hilang saat pindah halaman.
  const [cart, setCart] = useState<CartLine[]>([]);
  const [checkoutDraft, setCheckoutDraft] = useState<CheckoutDraft>(EMPTY_DRAFT);
  const [cashierTab, setCashierTab] = useState<CashierTab>('jual');

  const countForTab = (id: RealTab): number => {
    if (id === 'beranda') return derived.urgentRemindersCount;
    if (id === 'stok' || id === 'kerja') return derived.lowStockCount;
    if (id === 'tagihan') return derived.dueDebtsCount;
    if (id === 'lainnya') return derived.dueDebtsCount;
    return 0;
  };

  const needsBackup = needsBackupReminder(state, lastBackupAt ? toDateInputValue(new Date(lastBackupAt)) : null);

  const navigate = useCallback((tab: ViewTab, subTab?: AppSubTab) => {
    let target: RealTab;
    if (tab === 'aset') {
      target = subTab && subTab in LEGACY_SUBTAB_TO_TAB
        ? LEGACY_SUBTAB_TO_TAB[subTab as AssetTab]
        : 'stok';
    } else {
      target = tab;
    }
    if (target === 'laporan') {
      setReportTab(subTab === 'rekonsiliasi' ? 'rekonsiliasi' : 'strategi');
    }
    goToTab(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [goToTab]);

  const startRecord = useCallback((preset?: QuickEntryPreset) => {
    setRecordPreset(preset || null);
    setCashierTab(cashierTabFor(preset));
    goToTab('catat');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [goToTab]);

  const handleHistoryAction = useCallback(
    (preset?: QuickEntryPreset) => {
      if (preset?.editTransaction) {
        setEditPreset(preset);
        setEditModalOpen(true);
      } else {
        startRecord(preset);
      }
    },
    [startRecord]
  );

  const clearRecordPreset = useCallback(() => setRecordPreset(null), []);

  // Pintasan: tekan "N" di luar kolom isian untuk membuka halaman Catat (untuk pengguna PC/keyboard).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'n' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (editModalOpen || settingsOpen || drawerOpen || isFirstRun) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      navigate('catat');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editModalOpen, settingsOpen, drawerOpen, isFirstRun, navigate]);

  // Di HP toast berada tepat di bawah header; saat dialog terbuka ia naik ke atas layar
  // dan dialog diberi ruang setinggi toast agar tombol X tidak tertutup (lihat index.css).
  const headerRef = useRef<HTMLElement>(null);
  const toastRef = useRef<HTMLDivElement>(null);
  const hasToast = toasts.length > 0;
  useEffect(() => {
    const el = toastRef.current;
    if (!el) return;
    const root = document.documentElement;
    const update = () => {
      const headerBottom = headerRef.current?.getBoundingClientRect().bottom ?? 0;
      root.style.setProperty('--bawah-header', `${Math.max(0, headerBottom)}px`);
      root.style.setProperty('--ruang-toast', `${el.offsetHeight + 16}px`);
    };
    update();
    root.classList.add('ada-toast');
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.classList.remove('ada-toast');
      root.style.removeProperty('--ruang-toast');
      root.style.removeProperty('--bawah-header');
    };
  }, [hasToast]);

  // Isi halaman memudar masuk saat pindah. Memakai Web Animations agar halaman tidak dipasang
  // ulang (keranjang dan isian tetap) dan hanya opacity agar elemen menempel tidak bergeser.
  const mainRef = useRef<HTMLElement>(null);
  const shownTabRef = useRef(activeTab);
  useLayoutEffect(() => {
    if (shownTabRef.current === activeTab) return;
    shownTabRef.current = activeTab;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    mainRef.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' });
  }, [activeTab]);

  const activeNav = NAV[activeTab];
  const mobileHighlight = (id: RealTab) =>
    activeTab === id || Boolean(MOBILE_CHILDREN[id]?.includes(activeTab));
  const previousTab = trail.length > 0 ? trail[trail.length - 1] : null;
  // Panah kembali hanya di layar turunan; tab di navigasi bawah adalah akar.
  // Tombol Kembali HP tetap mengikuti jejak halaman (useBackLayer di atas).
  const showTrailBack = Boolean(previousTab && !MOBILE_NAV.includes(activeTab));
  const section = SECTION_BY_TAB[activeTab];

  // Isi menu yang sama untuk sidebar desktop dan menu geser HP.
  const pick = (action: () => void) => {
    setDrawerOpen(false);
    action();
  };
  const menuPanel = (
    <>
        <div className="px-3 pt-4">
          <button
            type="button"
            onClick={() => pick(() => navigate('catat'))}
            title="Kasir (tombol N)"
            className={`flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-colors ${
              activeTab === 'catat'
                ? 'bg-[#0B473B] ring-2 ring-[#0F5C4D]/25'
                : 'bg-[#0F5C4D] hover:bg-[#0B473B]'
            }`}
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Kasir</span>
          </button>
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4" aria-label="Menu utama">
          {SIDEBAR_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="px-3.5 pb-1 text-xs font-semibold uppercase tracking-wide text-[#5A6169]">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {group.ids.map((id) => {
                  const item = NAV[id];
                  const Icon = item.icon;
                  const active = activeTab === id;
                  const count = countForTab(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => pick(() => navigate(id))}
                      aria-current={active ? 'page' : undefined}
                      className={`flex w-full items-center justify-between gap-2 whitespace-nowrap rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                        active
                          ? 'bg-[#EDF5F3] text-[#0F5C4D]'
                          : 'text-[#5A6169] hover:bg-[#F6F6F3] hover:text-[#14171A]'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {count > 0 && (
                        <span
                          className={`num-tabular text-xs font-semibold ${
                            active ? 'text-[#0F5C4D]' : 'text-[#B45309]'
                          }`}
                          title={`${count} hal perlu perhatian`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="space-y-1 border-t border-[#E4E2DA] px-3 py-3">
          <button
            type="button"
            onClick={() => pick(() => setSettingsOpen(true))}
            className="flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-[#5A6169] hover:bg-[#F6F6F3] hover:text-[#14171A]"
          >
            <Settings className="h-4 w-4" />
            Pengaturan &amp; Cadangan
          </button>
          {pinEnabled && (
            <button
              type="button"
              onClick={() => pick(lockNow)}
              className="flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-[#5A6169] hover:bg-[#F6F6F3] hover:text-[#14171A]"
            >
              <Lock className="h-4 w-4" />
              Kunci Aplikasi
            </button>
          )}
          <p className="px-3.5 pt-2 text-xs leading-relaxed text-[#5A6169]">Tersimpan otomatis di perangkat ini.</p>
        </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[#F6F6F3] text-[#14171A] lg:flex">
      {/* Sidebar desktop: tombol Kasir di atas, menu dikelompokkan */}
      <aside className="hidden w-[256px] shrink-0 flex-col border-r border-[#E4E2DA] bg-white lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="border-b border-[#E4E2DA] px-6 py-5">
          <button type="button" onClick={() => navigate('beranda')} className="text-left">
            <span className="block font-display text-lg font-bold tracking-tight text-[#14171A]">
              {state.businessName}
            </span>
          </button>
          <p className="mt-1 text-xs text-[#5A6169]">Retail &amp; Perawatan Perhiasan</p>
        </div>

        {menuPanel}
      </aside>

      <MenuDrawer open={drawerOpen} title={state.businessName} onClose={() => setDrawerOpen(false)}>
        {menuPanel}
      </MenuDrawer>

      {/* Area utama */}
      <div className={`flex min-w-0 flex-1 flex-col lg:pb-10 ${keyboardOpen ? 'pb-4' : 'pb-28'}`}>
        <header ref={headerRef} className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-line bg-canvas/95 px-4 py-2 backdrop-blur-sm sm:px-8 lg:py-3.5">
          {/* Header HP: 1 baris (Beranda tampil nama usaha; layar lain tampil kembali + judul) */}
          <div className="flex min-w-0 items-center gap-1.5 lg:hidden">
            {!showTrailBack && (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Buka menu"
                className="-ml-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink hover:bg-surface-muted"
              >
                <Menu className="h-5 w-5" />
              </button>
            )}
            {activeTab === 'beranda' ? (
              <span className="truncate font-display text-base font-bold tracking-tight text-ink">
                {state.businessName}
              </span>
            ) : (
              <>
                {showTrailBack && previousTab && (
                  <button
                    type="button"
                    onClick={() => navigate(previousTab)}
                    aria-label={
                      previousTab === 'beranda' || previousTab === 'lainnya'
                        ? `Kembali ke ${NAV[previousTab].label}`
                        : 'Kembali'
                    }
                    className="-ml-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-accent hover:bg-accent-soft"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                )}
                <h1 className="truncate font-display text-lg font-bold tracking-tight text-ink">
                  {activeNav.label}
                </h1>
              </>
            )}
          </div>

          {/* Breadcrumb desktop */}
          <div className="hidden min-w-0 items-center gap-2 text-sm lg:flex">
            <span className="shrink-0 font-display font-medium tracking-tight text-ink-muted">
              {state.businessName}
            </span>
            <span className="shrink-0 text-ink-muted" aria-hidden="true">
              /
            </span>
            <span className="truncate font-medium text-ink">{activeNav.label}</span>
          </div>

          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            {pinEnabled && (
              <button
                type="button"
                onClick={lockNow}
                aria-label="Kunci aplikasi"
                title="Kunci aplikasi"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-line-strong bg-surface text-ink transition-colors hover:bg-surface-muted"
              >
                <Lock className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Pengaturan dan cadangan"
              title="Pengaturan"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-line-strong bg-surface text-ink transition-colors hover:bg-surface-muted"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main ref={mainRef} className="mx-auto w-full max-w-[1200px] flex-1 px-4 pt-4 sm:px-8 lg:pt-6">
          {storageWarning && (
            <div
              className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F3B5B0] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
              role="alert"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{storageWarning}</span>
              </div>
              {saveFailed && (
                <button type="button" onClick={retrySave} className="btn-inline shrink-0 whitespace-nowrap font-semibold underline underline-offset-4">
                  Coba simpan lagi
                </button>
              )}
              <button
                type="button"
                onClick={exportBackupJSON}
                className="btn-inline shrink-0 whitespace-nowrap font-semibold underline underline-offset-4 hover:text-[#7F1D1D]"
              >
                Unduh File Cadangan (JSON)
              </button>
            </div>
          )}

          <div className="mb-6 hidden lg:block">
            <h1 className="text-2xl font-bold tracking-tight text-ink">
              {activeNav.label}
            </h1>
            <p className="mt-1 text-sm text-ink-muted">{activeNav.subtitle}</p>
          </div>

          {activeTab === 'beranda' && (
            <OverviewView
              onNavigate={navigate}
              onStartRecord={startRecord}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}
          {activeTab === 'kerja' && <WorkView onNavigate={navigate} onStartRecord={startRecord} />}
          {activeTab === 'riwayat' && <HistoryView onOpenQuickEntry={handleHistoryAction} onOpenGold={() => navigate('emas')} />}
          {activeTab === 'catat' && (
            <CashierView
              tab={cashierTab}
              onTabChange={setCashierTab}
              lines={cart}
              onLinesChange={setCart}
              draft={checkoutDraft}
              onDraftChange={setCheckoutDraft}
              onExpense={() => startRecord(QUICK_PRESETS.pengeluaran)}
              onHistory={() => navigate('riwayat')}
              other={
                <RecordView
                  preset={recordPreset}
                  onClearPreset={clearRecordPreset}
                  onNavigate={navigate}
                  onOpenSettings={() => setSettingsOpen(true)}
                  keyboardOpen={keyboardOpen}
                />
              }
            />
          )}
          {section && <AssetsView key={section} section={section} onNavigate={navigate} />}
          {activeTab === 'laporan' && <ReportsView tab={reportTab} onTabChange={setReportTab} />}
          {activeTab === 'emas' && <GoldView />}
          {activeTab === 'lainnya' && (
            <MenuView onNavigate={navigate} onOpenSettings={() => setSettingsOpen(true)} />
          )}
        </main>
      </div>

      {/* Navigasi bawah HP: Catat di tengah agar mudah dijangkau ibu jari */}
      <nav
        aria-label="Navigasi utama seluler"
        className={`fixed inset-x-0 bottom-0 z-30 items-center border-t border-[#E4E2DA] bg-white px-1 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] lg:hidden ${
          keyboardOpen ? 'hidden' : 'grid grid-cols-5'
        }`}
      >
        {MOBILE_NAV.map((id) => {
          const item = NAV[id];
          const Icon = item.icon;
          const active = mobileHighlight(id);
          // Di HP hanya tagihan jatuh tempo yang berangka; cadangan cukup titik di Beranda.
          const count = id === 'lainnya' ? derived.dueDebtsCount : 0;

          if (id === 'catat') {
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigate('catat')}
                aria-label="Kasir: catat transaksi"
                className="flex flex-col items-center justify-center gap-0.5 py-0.5"
              >
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-sm transition-colors ${
                    active ? 'bg-[#0B473B]' : 'bg-[#0F5C4D]'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="whitespace-nowrap text-xs font-semibold text-[#0F5C4D]">{item.label}</span>
              </button>
            );
          }

          return (
            <button
              key={id}
              type="button"
              onClick={() => navigate(id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-xs font-medium transition-colors ${
                active ? 'text-[#0F5C4D]' : 'text-[#5A6169]'
              }`}
            >
              <span
                className={`relative flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                  active ? 'bg-accent-soft' : ''
                }`}
              >
                <Icon className="h-5 w-5" />
                {id === 'beranda' && needsBackup && (
                  <span className="absolute right-2.5 top-0.5 h-2 w-2 rounded-full bg-warning">
                    <span className="sr-only">Cadangan perlu dibuat</span>
                  </span>
                )}
                {id === 'kerja' && derived.lowStockCount > 0 && (
                  <span className="absolute right-2.5 top-0.5 h-2 w-2 rounded-full bg-warning">
                    <span className="sr-only">Ada stok menipis</span>
                  </span>
                )}
                {count > 0 && (
                  <span className="num-tabular absolute right-0.5 -top-0.5 min-w-4 rounded-full bg-warning px-1 text-center text-xs font-semibold leading-4 text-white">
                    {count}
                  </span>
                )}
              </span>
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Ubah transaksi lama (dibuka dari Riwayat) */}
      <TransactionModal
        open={editModalOpen}
        preset={editPreset}
        onClose={() => {
          setEditModalOpen(false);
          setEditPreset(null);
        }}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenStock={() => {
          setSettingsOpen(false);
          navigate('stok');
        }}
      />

      <OnboardingModal />

      {toasts.length > 0 && (
        <div
          ref={toastRef}
          className="toast-wadah fixed right-4 top-[calc(0.5rem+env(safe-area-inset-top))] z-[70] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 lg:bottom-6 lg:right-6 lg:top-auto"
          aria-live="polite"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              role={toast.tone === 'error' ? 'alert' : 'status'}
              className={`muncul-notifikasi flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg ${
                toast.tone === 'error'
                  ? 'border-[#F3B5B0] bg-[#FEF2F2] text-[#991B1B]'
                  : toast.tone === 'warning'
                    ? 'border-[#F3D19E] bg-[#FEF6E7] text-[#92400E]'
                    : 'border-[#D3E4DF] bg-white text-[#14171A]'
              }`}
            >
              {toast.tone === 'success' && (
                <CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-positive" aria-hidden="true" />
              )}
              <div className="min-w-0 flex-1 leading-relaxed">
                <span>{toast.text}</span>
                {toast.action && (
                  <button
                    type="button"
                    onClick={() => {
                      toast.action?.onClick();
                      dismissToast(toast.id);
                    }}
                    className="btn-inline ml-2 font-semibold text-[#0F5C4D] underline underline-offset-2 hover:text-[#0B473B]"
                  >
                    {toast.action.label}
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Tutup notifikasi"
                className="ketuk-kecil shrink-0 text-[#5A6169] hover:text-[#14171A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Menahan aplikasi bila data tidak aman untuk ditulis. */
function DataGate() {
  const { externalChange, recovery } = useBookkeeping();
  if (externalChange) return <ReloadScreen />;
  if (recovery) return <RecoveryScreen />;
  return <AppShell />;
}

/** Menampilkan layar kunci bila PIN aktif; isi aplikasi tidak ditampilkan selama terkunci. */
function LockGate() {
  const { locked } = useLock();
  if (locked) return <LockScreen />;
  return <DataGate />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <>
        {IS_PREVIEW && (
          <div className="bg-[#B45309] px-3 py-1.5 text-center text-xs font-bold text-white" role="status">
            PRATINJAU · data terpisah · {__COMMIT__}
          </div>
        )}
        <ToastProvider>
          <LockProvider>
            <BookkeepingProvider>
              <LockGate />
            </BookkeepingProvider>
          </LockProvider>
        </ToastProvider>
      </>
    </ErrorBoundary>
  );
}
