import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  CalendarClock,
  ChevronDown,
  Compass,
  Download,
  FolderHeart,
  Globe,
  Grid2x2,
  HeartPulse,
  Layers,
  LocateFixed,
  Moon,
  Orbit,
  Plus,
  Printer,
  Settings,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { loadFullOfflineAtlas } from './data/cities';
import {
  formatLocationFromCoords,
  getInitialDeviceLocation,
  makeCurrentMomentChartInput,
  requestDeviceLocation,
  type DeviceLocation,
} from './data/geolocation';
import { AccountModal, type AccountModalSection } from './components/AccountModal';
import { ChartFormModal } from './components/ChartFormModal';
import { ChartWheel, type WheelSelection } from './components/ChartWheel';
import { DetailsSidebar, type SidebarTab } from './components/DetailsSidebar';
import { ElectionalView } from './components/ElectionalView';
import { FixedStarsManager } from './components/FixedStarsManager';
import { HelpGuideModal } from './components/HelpGuideModal';
import { HistoricalDatabaseModal } from './components/HistoricalDatabaseModal';
import { MedicalView } from './components/MedicalView';
import { MundaneView } from './components/MundaneView';
import { SettingsModal } from './components/SettingsModal';
import { ShareChartModal } from './components/ShareChartModal';
import { SolarReturnView } from './components/SolarReturnView';
import { SquareChart } from './components/SquareChart';
import { TimelineView } from './components/TimelineView';
import { TimeScrubber } from './components/TimeScrubber';
import { calculateChartWithSwe } from './engine/chartCalculator';
import { DEFAULT_SETTINGS, HOUSE_SYSTEMS } from './engine/constants';
import { getSwissEph } from './engine/ephemeris';
import type {
  AccountProfile,
  ArabicPartDefinition,
  CalculatedChart,
  ChartInput,
  ChartSettings,
  FixedStarEntry,
  HouseSystemId,
  SavedChartRecord,
  SharedChartRecord,
  WorkspaceTab,
} from './engine/types';
import {
  ACTIVE_ACCOUNT_KEY,
  createAccount,
  deleteAccount,
  deleteChart,
  deleteCustomPart,
  deleteFixedStar,
  ensureDefaultAccount,
  getAccountSettings,
  listAccounts,
  listCharts,
  listCustomParts,
  listFixedStars,
  listIncomingSharedCharts,
  replaceFixedStars,
  saveAccountSettings,
  saveChart,
  saveCustomPart,
  saveFixedStar,
} from './storage/db';
import type SwissEph from 'swisseph-wasm';

type MainMode =
  | 'chart'
  | 'solar_return'
  | 'fixed_stars'
  | 'timeline'
  | 'electional'
  | 'mundane'
  | 'medical';

function makeNowInput(base?: ChartInput): ChartInput {
  const now = new Date();
  const offset = -now.getTimezoneOffset() / 60;
  return {
    name: 'Trânsitos Agora',
    category: 'horary',
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
    hour: now.getHours(),
    minute: now.getMinutes(),
    second: now.getSeconds(),
    utcOffsetHours: offset,
    locationName: base?.locationName ?? 'São Paulo, SP — Brasil',
    latitude: base?.latitude ?? -23.5505,
    longitude: base?.longitude ?? -46.6333,
    calendar: 'gregorian',
  };
}

export default function App() {
  const [swe, setSwe] = useState<SwissEph | null>(null);
  const [epheError, setEpheError] = useState<string | null>(null);

  // Account & persisted account data
  const [activeAccount, setActiveAccount] = useState<AccountProfile | null>(null);
  const [accounts, setAccounts] = useState<AccountProfile[]>([]);
  const [savedCharts, setSavedCharts] = useState<SavedChartRecord[]>([]);
  const [incomingShares, setIncomingShares] = useState<SharedChartRecord[]>([]);
  const [fixedStars, setFixedStars] = useState<FixedStarEntry[]>([]);
  const [customParts, setCustomParts] = useState<ArabicPartDefinition[]>([]);
  const [settings, setSettings] = useState<ChartSettings>(DEFAULT_SETTINGS);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  // Workspace Multi-Tab state (Aspectarian style)
  const [deviceLocation, setDeviceLocation] = useState<DeviceLocation>(() => getInitialDeviceLocation());
  const [locatingGps, setLocatingGps] = useState(false);
  const initialLiveTabIdRef = useRef<string | null>(null);
  const initialTabTouchedRef = useRef(false);

  const [tabs, setTabs] = useState<WorkspaceTab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string>('');
  const [mainMode, setMainMode] = useState<MainMode>('chart');
  const [selection, setSelection] = useState<WheelSelection | null>(null);
  const [mobilePane, setMobilePane] = useState<'wheel' | 'details'>('wheel');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [navRailPinned, setNavRailPinned] = useState(false);
  const [navRailHovered, setNavRailHovered] = useState(false);
  const navRailExpanded = navRailPinned || navRailHovered;

  // Modals
  const [showNewChartModal, setShowNewChartModal] = useState(false);
  const [showEditChartModal, setShowEditChartModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [accountModalSection, setAccountModalSection] = useState<AccountModalSection>('charts');
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showHistoricalModal, setShowHistoricalModal] = useState(false);
  const [showNewTabMenu, setShowNewTabMenu] = useState(false);
  const [showOtherHousesMenu, setShowOtherHousesMenu] = useState(false);
  const [timePauseSignal, setTimePauseSignal] = useState(0);
  const [sidebarTabReq, setSidebarTabReq] = useState<{ tab: SidebarTab; seq: number } | null>(null);
  const [shareModalState, setShareModalState] = useState<{
    open: boolean;
    mode: 'send' | 'receive';
    input?: ChartInput;
    recipientHandle?: string;
  }>({ open: false, mode: 'send' });

  // Sync HTML theme class
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
  }, [theme]);

  const loadAccountData = useCallback(async (acc: AccountProfile, keepTabs = false) => {
    const [allAccs, charts, shares, stars, parts, prefs] = await Promise.all([
      listAccounts(),
      listCharts(acc.id),
      listIncomingSharedCharts(acc.id),
      listFixedStars(acc.id),
      listCustomParts(acc.id),
      getAccountSettings(acc.id),
    ]);
    const refreshedAcc = allAccs.find((a) => a.id === acc.id) ?? acc;
    setActiveAccount(refreshedAcc);
    setAccounts(allAccs);
    setSavedCharts(charts);
    setIncomingShares(shares);
    setFixedStars(stars);
    setCustomParts(parts);
    setSettings(prefs.settings);
    setTheme(prefs.theme);
    try {
      localStorage.setItem(ACTIVE_ACCOUNT_KEY, refreshedAcc.id);
    } catch {
      // ignore storage quota errors
    }

    if (!keepTabs) {
      const initialLoc = getInitialDeviceLocation();
      const initialInput = makeCurrentMomentChartInput(initialLoc, 'Mapa Atual');
      const tabId = `tab-${Date.now()}`;
      initialLiveTabIdRef.current = tabId;
      initialTabTouchedRef.current = false;
      setTabs([
        {
          id: tabId,
          title: initialInput.name,
          kind: 'chart',
          chartInput: initialInput,
        },
      ]);
      setActiveTabId(tabId);
      setSelection(null);
    }
  }, []);

  // Preload complete 29k-city offline atlas & automatically request live device geolocation on startup
  useEffect(() => {
    let active = true;
    setLocatingGps(true);
    Promise.all([loadFullOfflineAtlas(), requestDeviceLocation()])
      .then(([, gpsLoc]) => {
        if (!active || !gpsLoc) return;
        // Re-resolve exact city name now that all 5,571 Brazilian municipalities + world cities are loaded!
        const refinedLoc: DeviceLocation = {
          ...gpsLoc,
          locationName: formatLocationFromCoords(gpsLoc.latitude, gpsLoc.longitude),
        };
        setDeviceLocation(refinedLoc);
        if (!initialTabTouchedRef.current && initialLiveTabIdRef.current) {
          const targetTabId = initialLiveTabIdRef.current;
          setTabs((prev) =>
            prev.map((t) =>
              t.id === targetTabId
                ? {
                    ...t,
                    chartInput: {
                      ...t.chartInput,
                      latitude: refinedLoc.latitude,
                      longitude: refinedLoc.longitude,
                      locationName: refinedLoc.locationName,
                      timezone: refinedLoc.timezone,
                      utcOffsetHours: refinedLoc.utcOffsetHours,
                      notes: 'Gerado automaticamente com a localização atual do dispositivo.',
                    },
                  }
                : t
            )
          );
        }
      })
      .finally(() => {
        if (active) setLocatingGps(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleUseMyLocationOnActiveChart = async () => {
    setLocatingGps(true);
    try {
      const gpsLoc = await requestDeviceLocation(10000);
      if (!gpsLoc) return;
      setDeviceLocation(gpsLoc);
      setTabs((prev) =>
        prev.map((t) =>
          t.id === activeTabId
            ? {
                ...t,
                chartInput: {
                  ...t.chartInput,
                  latitude: gpsLoc.latitude,
                  longitude: gpsLoc.longitude,
                  locationName: gpsLoc.locationName,
                  timezone: gpsLoc.timezone,
                  utcOffsetHours: gpsLoc.utcOffsetHours,
                },
              }
            : t
        )
      );
    } finally {
      setLocatingGps(false);
    }
  };

  // Boot Swiss Ephemeris offline + Local IndexedDB Account
  useEffect(() => {
    let mounted = true;
    Promise.all([getSwissEph(), ensureDefaultAccount()])
      .then(async ([sweInst, account]) => {
        if (!mounted) return;
        setSwe(sweInst);
        await loadAccountData(account, false);
      })
      .catch((err) => {
        if (!mounted) return;
        setEpheError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      mounted = false;
    };
  }, [loadAccountData]);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0] ?? null,
    [tabs, activeTabId]
  );

  // Calculate active primary & optional secondary/tertiary/quaternary charts synchronously via WASM
  const primaryChart: CalculatedChart | null = useMemo(() => {
    if (!swe || !activeTab) return null;
    try {
      return calculateChartWithSwe(swe, activeTab.chartInput, settings, fixedStars, customParts);
    } catch (e) {
      console.error('Chart calculation error:', e);
      return null;
    }
  }, [swe, activeTab, settings, fixedStars, customParts]);

  const secondaryChart: CalculatedChart | null = useMemo(() => {
    if (!swe || !activeTab?.secondaryInput) return null;
    try {
      return calculateChartWithSwe(swe, activeTab.secondaryInput, settings, fixedStars, customParts);
    } catch {
      return null;
    }
  }, [swe, activeTab?.secondaryInput, settings, fixedStars, customParts]);

  const tertiaryChart: CalculatedChart | null = useMemo(() => {
    if (!swe || !activeTab?.tertiaryInput) return null;
    try {
      return calculateChartWithSwe(swe, activeTab.tertiaryInput, settings, fixedStars, customParts);
    } catch {
      return null;
    }
  }, [swe, activeTab?.tertiaryInput, settings, fixedStars, customParts]);

  const quaternaryChart: CalculatedChart | null = useMemo(() => {
    if (!swe || !activeTab?.quaternaryInput) return null;
    try {
      return calculateChartWithSwe(swe, activeTab.quaternaryInput, settings, fixedStars, customParts);
    } catch {
      return null;
    }
  }, [swe, activeTab?.quaternaryInput, settings, fixedStars, customParts]);

  // Persist settings updates
  const handleUpdateSettings = useCallback(
    (patch: Partial<ChartSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        if (activeAccount) {
          saveAccountSettings(activeAccount.id, next, theme).catch(console.error);
        }
        return next;
      });
    },
    [activeAccount, theme]
  );

  const handleToggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (activeAccount) {
      saveAccountSettings(activeAccount.id, settings, next).catch(console.error);
    }
  };

  // Tab management helpers
  const openNewTabChart = useCallback((input: ChartInput, savedChartId?: string) => {
    const id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setTabs((prev) => [
      ...prev,
      { id, title: input.name, kind: 'chart', chartInput: input, savedChartId },
    ]);
    setActiveTabId(id);
    setMainMode('chart');
    setSelection(null);
  }, []);

  /** Creates a frozen snapshot tab for the exact current instant WITHOUT stopping Ao Vivo or switching away. */
  const snapshotCurrentToNewTab = useCallback((snapshotInput: ChartInput) => {
    const id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setTabs((prev) => [
      ...prev,
      { id, title: snapshotInput.name, kind: 'chart', chartInput: snapshotInput },
    ]);
  }, []);

  const updateActiveTabInput = useCallback(
    (updated: ChartInput) => {
      if (activeTabId === initialLiveTabIdRef.current) {
        initialTabTouchedRef.current = true;
      }
      setTabs((prev) =>
        prev.map((t) =>
          t.id === activeTabId ? { ...t, title: updated.name, chartInput: updated } : t
        )
      );
    },
    [activeTabId]
  );

  const attachSecondaryChart = useCallback(
    (overlay: ChartInput, label: string) => {
      setTabs((prev) =>
        prev.map((t) => {
          if (t.id !== activeTabId) return t;
          if (!t.secondaryInput) {
            return { ...t, secondaryInput: overlay, secondaryLabel: label };
          }
          if (!t.tertiaryInput) {
            return { ...t, tertiaryInput: overlay, tertiaryLabel: label };
          }
          return { ...t, quaternaryInput: overlay, quaternaryLabel: label };
        })
      );
      setMainMode('chart');
      setSidebarCollapsed(false);
      setSidebarTabReq((prev) => ({ tab: 'compare', seq: (prev?.seq ?? 0) + 1 }));
    },
    [activeTabId]
  );

  const removeOverlaySlot = useCallback(
    (slot: 'secondary' | 'tertiary' | 'quaternary') => {
      setTabs((prev) =>
        prev.map((t) => {
          if (t.id !== activeTabId) return t;
          if (slot === 'secondary') {
            return {
              ...t,
              secondaryInput: t.tertiaryInput,
              secondaryLabel: t.tertiaryLabel,
              tertiaryInput: t.quaternaryInput,
              tertiaryLabel: t.quaternaryLabel,
              quaternaryInput: undefined,
              quaternaryLabel: undefined,
            };
          }
          if (slot === 'tertiary') {
            return {
              ...t,
              tertiaryInput: t.quaternaryInput,
              tertiaryLabel: t.quaternaryLabel,
              quaternaryInput: undefined,
              quaternaryLabel: undefined,
            };
          }
          return { ...t, quaternaryInput: undefined, quaternaryLabel: undefined };
        })
      );
    },
    [activeTabId]
  );

  const clearSecondaryChart = () => {
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTabId
          ? {
              ...t,
              secondaryInput: undefined,
              secondaryLabel: undefined,
              tertiaryInput: undefined,
              tertiaryLabel: undefined,
              quaternaryInput: undefined,
              quaternaryLabel: undefined,
            }
          : t
      )
    );
  };

  const closeTab = (tabId: string) => {
    setTabs((prev) => {
      if (prev.length <= 1) return prev;
      const filtered = prev.filter((t) => t.id !== tabId);
      if (activeTabId === tabId) {
        setActiveTabId(filtered[filtered.length - 1].id);
      }
      return filtered;
    });
  };

  const handleSaveInputToAccount = async (inp: ChartInput) => {
    if (!activeAccount) return;
    await saveChart(activeAccount.id, inp);
    setSavedCharts(await listCharts(activeAccount.id));
  };

  const handleSaveActiveChartTime = useCallback(async () => {
    if (!activeAccount || !activeTab) return;
    const rec = await saveChart(activeAccount.id, activeTab.chartInput, activeTab.savedChartId);
    setSavedCharts(await listCharts(activeAccount.id));
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id ? { ...t, savedChartId: rec.id, chartInput: rec.input } : t
      )
    );
  }, [activeAccount, activeTab]);

  // Fixed stars & custom parts handlers
  const handleSaveStar = async (star: FixedStarEntry) => {
    if (!activeAccount) return;
    await saveFixedStar(activeAccount.id, star);
    setFixedStars(await listFixedStars(activeAccount.id));
  };

  const handleDeleteStar = async (starId: string) => {
    if (!activeAccount) return;
    await deleteFixedStar(starId);
    setFixedStars(await listFixedStars(activeAccount.id));
  };

  const handleReplaceStars = async (stars: FixedStarEntry[]) => {
    if (!activeAccount) return;
    const saved = await replaceFixedStars(activeAccount.id, stars);
    setFixedStars(saved);
  };

  const handleAddCustomPart = async (part: ArabicPartDefinition) => {
    if (!activeAccount) return;
    await saveCustomPart(activeAccount.id, part);
    setCustomParts(await listCustomParts(activeAccount.id));
  };

  const handleDeleteCustomPart = async (partId: string) => {
    if (!activeAccount) return;
    await deleteCustomPart(partId);
    setCustomParts(await listCustomParts(activeAccount.id));
  };

  const unreadSharesCount = incomingShares.filter((s) => !s.accepted).length;

  // Loading / Error screen
  if (epheError) {
    return (
      <div className="h-screen flex items-center justify-center p-6">
        <div className="twk-card rounded-xl p-6 max-w-md text-center space-y-2">
          <div className="text-rose-400 font-semibold">Erro ao carregar efemérides offline</div>
          <div className="text-xs text-[var(--twk-text-muted)]">{epheError}</div>
        </div>
      </div>
    );
  }

  if (!swe || !activeAccount || !primaryChart || !activeTab) {
    return (
      <div className="h-screen flex flex-col items-center justify-center gap-3">
        <div className="w-12 h-12 rounded-full border-2 border-[var(--twk-gold)] border-t-transparent animate-spin" />
        <div className="text-sm font-semibold tracking-widest text-[var(--twk-gold)]">
          TWK — THREE WISE KINGS
        </div>
        <div className="text-xs text-[var(--twk-text-muted)]">
          Inicializando Swiss Ephemeris offline na memória do aplicativo...
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-[var(--twk-bg)] text-[var(--twk-text)]">
      {/* === LEFT COLLAPSIBLE MODULE SIDEBAR RAIL (auto-expands on mouse hover, optional pin) === */}
      <aside
        onMouseEnter={() => setNavRailHovered(true)}
        onMouseLeave={() => setNavRailHovered(false)}
        className={`no-print hidden md:flex flex-col shrink-0 border-r border-[var(--twk-border)] bg-[var(--twk-surface)] transition-all duration-150 ${
          navRailExpanded ? 'w-44' : 'w-14'
        }`}
      >
        <div className="h-12 px-2.5 flex items-center justify-between border-b border-[var(--twk-border)] shrink-0">
          <button
            onClick={() => setMainMode('chart')}
            className="flex items-center gap-2 cursor-pointer min-w-0"
            title="TWK — Three Wise Kings"
          >
            <img src={`${import.meta.env.BASE_URL}twk-icon.svg`} alt="TWK" className="w-7 h-7 rounded-md shrink-0" />
            {navRailExpanded && (
              <div className="text-left leading-tight min-w-0">
                <div className="text-xs font-bold tracking-widest text-[var(--twk-gold)]">TWK</div>
                <div className="text-[9.5px] text-[var(--twk-text-muted)] truncate">Three Wise Kings</div>
              </div>
            )}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-1.5 space-y-1">
          {(
            [
              ['chart', 'Mapa', Compass],
              ['solar_return', 'Rev. Solar', Orbit],
              ['fixed_stars', `Estrelas (${fixedStars.length})`, Star],
              ['timeline', 'Linha do Tempo', CalendarClock],
              ['electional', 'Eleições', Sparkles],
              ['mundane', 'Mundana', Globe],
              ['medical', 'Medicina', HeartPulse],
            ] as Array<[MainMode, string, React.FC<{ className?: string }>]>
          ).map(([mode, label, Icon]) => {
            const active = mainMode === mode;
            return (
              <button
                key={mode}
                onClick={() => setMainMode(mode)}
                title={label}
                className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] border border-[var(--twk-gold)]/40 font-semibold'
                    : 'text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] hover:bg-[var(--twk-surface-2)] border border-transparent'
                } ${!navRailExpanded ? 'justify-center px-0' : ''}`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {navRailExpanded && <span className="truncate">{label}</span>}
              </button>
            );
          })}

          <div className="my-2 border-t border-[var(--twk-border-subtle)]" />

          <button
            onClick={() => {
              setAccountModalSection('directory');
              setShowAccountModal(true);
            }}
            title="Buscar Perfis e @handles cadastrados"
            className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] hover:bg-[var(--twk-surface-2)] cursor-pointer ${
              !navRailExpanded ? 'justify-center px-0' : ''
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            {navRailExpanded && <span className="truncate">Buscar Perfis</span>}
          </button>

          <button
            onClick={() => setShowHistoricalModal(true)}
            title="Acervo Histórico (Personalidades & Eventos)"
            className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] hover:bg-[var(--twk-surface-2)] cursor-pointer ${
              !navRailExpanded ? 'justify-center px-0' : ''
            }`}
          >
            <BookMarked className="w-4 h-4 shrink-0" />
            {navRailExpanded && <span className="truncate">Acervo Histórico</span>}
          </button>

          <button
            onClick={() => setShowHelpModal(true)}
            title="Guia Completo de Funcionalidades"
            className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] hover:bg-[var(--twk-surface-2)] cursor-pointer ${
              !navRailExpanded ? 'justify-center px-0' : ''
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            {navRailExpanded && <span className="truncate">Guia & Ajuda</span>}
          </button>

          <a
            href={`${import.meta.env.BASE_URL}download.html`}
            target="_blank"
            rel="noopener"
            title="Baixar TWK para Windows, Linux, macOS, Android e iPhone/iPad"
            className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] hover:bg-[var(--twk-surface-2)] cursor-pointer ${
              !navRailExpanded ? 'justify-center px-0' : ''
            }`}
          >
            <Download className="w-4 h-4 shrink-0" />
            {navRailExpanded && <span className="truncate">Baixar App</span>}
          </a>
        </nav>

        <div className="p-1.5 border-t border-[var(--twk-border)] shrink-0">
          <button
            onClick={() => setNavRailPinned((v) => !v)}
            title={navRailPinned ? 'Desafixar (recolher ao tirar o mouse)' : 'Fixar menu lateral aberto'}
            className={`w-full py-1.5 rounded-md text-[11px] hover:text-[var(--twk-gold)] hover:bg-[var(--twk-surface-2)] cursor-pointer ${
              navRailPinned ? 'text-[var(--twk-gold)] font-medium' : 'text-[var(--twk-text-muted)]'
            }`}
          >
            {navRailExpanded ? (navRailPinned ? '📌 Fixado' : '‹ Auto') : '›'}
          </button>
        </div>
      </aside>

      {/* === RIGHT WORKSPACE COLUMN (Clean Header + Tabs + Active View) === */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
      {/* === TOP HEADER BAR (Clean & airy — Astrodienst clarity) === */}
      <header className="no-print h-11 px-3 border-b border-[var(--twk-border)] bg-[var(--twk-surface)] flex items-center justify-between gap-2 shrink-0">
        {/* Left: Compact mobile nav (desktop uses left sidebar rail) */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => setMainMode('chart')}
            className="flex md:hidden items-center gap-1.5 pr-2 border-r border-[var(--twk-border)] cursor-pointer shrink-0"
          >
            <img src={`${import.meta.env.BASE_URL}twk-icon.svg`} alt="TWK" className="w-6 h-6 rounded-md" />
          </button>

          <nav className="flex md:hidden items-center gap-1 overflow-x-auto">
            {(
              [
                ['chart', 'Mapa', Compass],
                ['solar_return', 'Rev. Solar', Orbit],
                ['fixed_stars', 'Estrelas', Star],
                ['timeline', 'Tempo', CalendarClock],
                ['electional', 'Eleições', Sparkles],
                ['mundane', 'Mundana', Globe],
                ['medical', 'Medicina', HeartPulse],
              ] as Array<[MainMode, string, React.FC<{ className?: string }>]>
            ).map(([mode, label, Icon]) => (
              <button
                key={mode}
                onClick={() => setMainMode(mode)}
                title={label}
                className={`p-1.5 rounded-md text-xs cursor-pointer ${
                  mainMode === mode
                    ? 'bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] border border-[var(--twk-gold)]/40'
                    : 'text-[var(--twk-text-muted)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </nav>

          {/* Desktop subtle breadcrumb of current view */}
          <div className="hidden md:flex items-center gap-2 text-xs text-[var(--twk-text-muted)] min-w-0">
            <span className="font-semibold text-[var(--twk-text)] truncate">
              {mainMode === 'chart'
                ? primaryChart.input.name
                : mainMode === 'solar_return'
                  ? 'Revolução Solar Automática'
                  : mainMode === 'fixed_stars'
                    ? `Estrelas Fixas (${fixedStars.length})`
                    : mainMode === 'timeline'
                      ? 'Linha do Tempo & Eclipses'
                      : mainMode === 'electional'
                        ? 'Buscador Elecional'
                        : mainMode === 'mundane'
                          ? 'Astrologia Mundana (Bonatti)'
                          : 'Astrologia Medicinal Tradicional'}
            </span>
          </div>
        </div>

        {/* Center/Right: House System Quick Switch (Placidus / Regiomontanus highlighted) + Tools */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Compact House System Quick Switch (zero wasted whitespace!) */}
          <div className="hidden lg:flex items-center bg-[var(--twk-surface-2)] border border-[var(--twk-border)] rounded-md p-0.5 text-[11px] shrink-0">
            <button
              onClick={() => {
                setShowOtherHousesMenu(false);
                handleUpdateSettings({ houseSystem: 'placidus', presetId: 'custom' });
              }}
              className={`px-2 py-0.5 rounded cursor-pointer transition-colors whitespace-nowrap ${
                settings.houseSystem === 'placidus'
                  ? 'bg-[var(--twk-gold)] text-[#0b0e14] font-semibold'
                  : 'text-[var(--twk-text-muted)] hover:text-[var(--twk-text)]'
              }`}
              title="Sistema de Casas Placidus"
            >
              Placidus
            </button>
            <button
              onClick={() => {
                setShowOtherHousesMenu(false);
                handleUpdateSettings({ houseSystem: 'regiomontanus', presetId: 'custom' });
              }}
              className={`px-2 py-0.5 rounded cursor-pointer transition-colors whitespace-nowrap ${
                settings.houseSystem === 'regiomontanus'
                  ? 'bg-[var(--twk-gold)] text-[#0b0e14] font-semibold'
                  : 'text-[var(--twk-text-muted)] hover:text-[var(--twk-text)]'
              }`}
              title="Sistema de Casas Regiomontanus"
            >
              Regiomontanus
            </button>

            <div className="relative">
              {(() => {
                const otherSelected = HOUSE_SYSTEMS.find(
                  (h) => !h.featured && h.id === settings.houseSystem
                );
                return (
                  <button
                    type="button"
                    onClick={() => setShowOtherHousesMenu((v) => !v)}
                    title="Outros sistemas de casas tradicionais"
                    className={`px-2 py-0.5 rounded cursor-pointer transition-colors flex items-center gap-1 whitespace-nowrap ${
                      otherSelected
                        ? 'bg-[var(--twk-gold)] text-[#0b0e14] font-semibold'
                        : 'text-[var(--twk-text-muted)] hover:text-[var(--twk-text)]'
                    }`}
                  >
                    <span>{otherSelected ? otherSelected.namePt.split(' (')[0] : 'Outros'}</span>
                    <ChevronDown className="w-3 h-3 shrink-0" />
                  </button>
                );
              })()}

              {showOtherHousesMenu && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setShowOtherHousesMenu(false)}
                  />
                  <div className="absolute right-0 top-full mt-1.5 w-56 rounded-lg twk-card shadow-2xl z-40 p-1 space-y-0.5 text-xs">
                    {HOUSE_SYSTEMS.filter((h) => !h.featured).map((h) => {
                      const active = settings.houseSystem === h.id;
                      return (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => {
                            handleUpdateSettings({
                              houseSystem: h.id as HouseSystemId,
                              presetId: 'custom',
                            });
                            setShowOtherHousesMenu(false);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-md cursor-pointer transition-colors flex items-center justify-between ${
                            active
                              ? 'bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] font-semibold'
                              : 'text-[var(--twk-text)] hover:bg-[var(--twk-surface-2)]'
                          }`}
                        >
                          <span>{h.namePt}</span>
                          {active && <span className="text-[10px]">✓</span>}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Circular vs Square chart toggle */}
          <button
            onClick={() =>
              handleUpdateSettings({
                chartStyle: settings.chartStyle === 'circular' ? 'square' : 'circular',
              })
            }
            title={
              settings.chartStyle === 'circular'
                ? 'Alternar para Mapa Quadrado Tradicional'
                : 'Alternar para Roda Circular'
            }
            className={`p-1.5 rounded-md border text-xs cursor-pointer ${
              settings.chartStyle === 'square'
                ? 'border-[var(--twk-gold)] text-[var(--twk-gold)] bg-[var(--twk-gold-soft)]'
                : 'border-[var(--twk-border)] bg-[var(--twk-surface-2)] text-[var(--twk-text-muted)] hover:text-[var(--twk-text)]'
            }`}
          >
            <Grid2x2 className="w-4 h-4" />
          </button>

          {/* New Chart */}
          <button
            onClick={() => setShowNewChartModal(true)}
            className="px-2.5 py-1.5 rounded-md bg-[var(--twk-gold)] text-[#0b0e14] font-semibold text-xs flex items-center gap-1 cursor-pointer hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Novo Mapa</span>
          </button>

          {/* Saved Charts / Profile button with incoming shares badge */}
          <button
            onClick={() => {
              setAccountModalSection('charts');
              setShowAccountModal(true);
            }}
            className="relative px-2.5 py-1.5 rounded-md border border-[var(--twk-border)] bg-[var(--twk-surface-2)] hover:border-[var(--twk-gold)] text-xs flex items-center gap-1.5 cursor-pointer"
            title="Perfil Pessoal, Memória de Mapas e Compartilhamento"
          >
            <FolderHeart className="w-3.5 h-3.5 text-[var(--twk-gold)]" />
            <span className="hidden xl:inline max-w-[100px] truncate">{activeAccount.name}</span>
            {unreadSharesCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 text-[#0b0e14] text-[10px] font-bold flex items-center justify-center">
                {unreadSharesCount}
              </span>
            )}
          </button>

          {/* Mobile-only Historical & Guide buttons (desktop has them in left rail) */}
          <button
            onClick={() => {
              setAccountModalSection('directory');
              setShowAccountModal(true);
            }}
            title="Buscar Perfis e @handles cadastrados"
            className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] hover:bg-[var(--twk-surface-2)] cursor-pointer ${
              !navRailExpanded ? 'justify-center px-0' : ''
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            {navRailExpanded && <span className="truncate">Buscar Perfis</span>}
          </button>

          <button
            onClick={() => setShowHistoricalModal(true)}
            title="Acervo Histórico de Personalidades Famosas e Eventos"
            className="flex md:hidden p-1.5 rounded-md border border-[var(--twk-border)] bg-[var(--twk-surface-2)] text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] cursor-pointer"
          >
            <BookMarked className="w-4 h-4 shrink-0" />
          </button>

          <button
            onClick={() => setShowHelpModal(true)}
            title="Guia completo de funcionalidades e explicações do TWK"
            className="flex md:hidden p-1.5 rounded-md border border-[var(--twk-border)] bg-[var(--twk-surface-2)] text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] cursor-pointer"
          >
            <BookOpen className="w-4 h-4 shrink-0" />
          </button>

          {/* Settings */}
          <button
            onClick={() => setShowSettingsModal(true)}
            title="Configurações Tradicionais & Escolas"
            className="p-1.5 rounded-md border border-[var(--twk-border)] bg-[var(--twk-surface-2)] text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* Print / PDF */}
          <button
            onClick={() => window.print()}
            title="Imprimir / Salvar PDF"
            className="hidden sm:flex p-1.5 rounded-md border border-[var(--twk-border)] bg-[var(--twk-surface-2)] text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] cursor-pointer"
          >
            <Printer className="w-4 h-4" />
          </button>

          {/* Theme Toggle */}
          <button
            onClick={handleToggleTheme}
            title="Alternar tema Claro / Escuro"
            className="p-1.5 rounded-md border border-[var(--twk-border)] bg-[var(--twk-surface-2)] text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* === MULTI-TAB WORKSPACE BAR (Aspectarian Style) === */}
      <div className="no-print relative h-10 px-2 bg-[var(--twk-bg)] border-b border-[var(--twk-border)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 min-w-0 flex-1">
          <div className="flex items-center gap-1 overflow-x-auto py-1">
            {tabs.map((t) => {
              const isActive = t.id === activeTab.id;
              return (
                <div
                  key={t.id}
                  onClick={() => {
                    setActiveTabId(t.id);
                    setMainMode('chart');
                    setSelection(null);
                  }}
                  onMouseDown={(e) => {
                    if (e.button === 1 && tabs.length > 1) {
                      e.preventDefault();
                      closeTab(t.id);
                    }
                  }}
                  className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-t-md text-xs cursor-pointer border-t border-x whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-[var(--twk-surface)] border-[var(--twk-gold)]/60 text-[var(--twk-gold)] font-semibold'
                      : 'bg-[var(--twk-surface-2)]/50 border-[var(--twk-border-subtle)] text-[var(--twk-text-muted)] hover:bg-[var(--twk-surface)]/70 hover:text-[var(--twk-text)]'
                  }`}
                >
                  <span className="max-w-[170px] truncate">{t.title}</span>
                  {t.secondaryInput && (
                    <span className="text-[9.5px] px-1 rounded bg-sky-500/20 text-sky-400">2x</span>
                  )}
                  {tabs.length > 1 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        closeTab(t.id);
                      }}
                      title="Fechar aba"
                      className="opacity-70 hover:opacity-100 hover:text-rose-400 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* "+" New Map Tab Button + Quick Picker Menu */}
          <div className="relative shrink-0">
            <button
              onClick={() => setShowNewTabMenu((v) => !v)}
              title="Abrir outro mapa em nova aba"
              className={`flex items-center gap-1 px-2 py-1 rounded-md border text-xs cursor-pointer transition-colors ${
                showNewTabMenu
                  ? 'border-[var(--twk-gold)] bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] font-semibold'
                  : 'border-[var(--twk-border)] bg-[var(--twk-surface)] text-[var(--twk-text-muted)] hover:border-[var(--twk-gold)] hover:text-[var(--twk-gold)]'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline text-[11px]">Aba</span>
            </button>

            {showNewTabMenu && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setShowNewTabMenu(false)}
                />
                <div className="absolute left-0 top-full mt-1 w-72 rounded-xl twk-card shadow-2xl z-40 p-2 space-y-1 text-xs">
                  <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
                    Abrir Mapa em Nova Aba ({tabs.length} aberta{tabs.length > 1 ? 's' : ''})
                  </div>

                  <button
                    onClick={() => {
                      setShowNewTabMenu(false);
                      setShowNewChartModal(true);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--twk-surface-2)] flex items-center gap-2 cursor-pointer font-medium"
                  >
                    <Plus className="w-3.5 h-3.5 text-[var(--twk-gold)]" />
                    Criar Novo Mapa (Natal / Horária / Evento)
                  </button>

                  <button
                    onClick={() => {
                      setShowNewTabMenu(false);
                      setShowHistoricalModal(true);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--twk-surface-2)] flex items-center gap-2 cursor-pointer font-medium text-[var(--twk-gold)]"
                  >
                    <BookMarked className="w-3.5 h-3.5" />
                    Acervo Histórico (Personalidades & Eventos)
                  </button>

                  <button
                    onClick={() => {
                      setShowNewTabMenu(false);
                      openNewTabChart(
                        makeCurrentMomentChartInput(deviceLocation, `Horária (${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })})`)
                      );
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--twk-surface-2)] flex items-center gap-2 cursor-pointer"
                  >
                    <LocateFixed className="w-3.5 h-3.5 text-emerald-400" />
                    Mapa do Momento (Agora · Meu Local)
                  </button>

                  <button
                    onClick={() => {
                      setShowNewTabMenu(false);
                      openNewTabChart({
                        ...activeTab.chartInput,
                        id: undefined,
                        name: `${activeTab.chartInput.name} (Cópia)`,
                      });
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--twk-surface-2)] flex items-center gap-2 cursor-pointer"
                  >
                    <Grid2x2 className="w-3.5 h-3.5 text-sky-400" />
                    Duplicar Aba Atual
                  </button>

                  {savedCharts.length > 0 && (
                    <div className="pt-1.5 mt-1 border-t border-[var(--twk-border)]">
                      <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">
                        Mapas Salvos na Conta ({savedCharts.length})
                      </div>
                      <div className="max-h-52 overflow-y-auto space-y-0.5">
                        {savedCharts.map((rec) => (
                          <button
                            key={rec.id}
                            onClick={() => {
                              setShowNewTabMenu(false);
                              openNewTabChart(rec.input, rec.id);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--twk-surface-2)] cursor-pointer"
                          >
                            <div className="font-medium truncate">{rec.input.name}</div>
                            <div className="text-[10px] font-mono-deg text-[var(--twk-text-muted)] truncate">
                              {String(rec.input.day).padStart(2, '0')}/{String(rec.input.month).padStart(2, '0')}/{rec.input.year} · {rec.input.locationName}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Active Chart Quick Actions */}
        <div className="flex items-center gap-1.5 text-[11px] shrink-0">
          <button
            onClick={handleUseMyLocationOnActiveChart}
            disabled={locatingGps}
            className="px-2 py-0.5 rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] hover:border-[var(--twk-gold)] text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] flex items-center gap-1 cursor-pointer disabled:opacity-50"
            title={`Usar localização GPS do dispositivo (${deviceLocation.source === 'gps' ? 'GPS ativo' : 'clique para atualizar'})`}
          >
            <LocateFixed className={`w-3 h-3 ${deviceLocation.source === 'gps' ? 'text-emerald-400' : ''}`} />
            <span className="hidden lg:inline">{locatingGps ? 'Localizando...' : 'Meu Local'}</span>
          </button>

          <button
            onClick={() =>
              setShareModalState({ open: true, mode: 'send', input: activeTab.chartInput })
            }
            className="px-2 py-0.5 rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] hover:border-[var(--twk-gold)] text-[var(--twk-gold)] flex items-center gap-1 cursor-pointer"
            title="Compartilhar este mapa com outros usuários/perfis"
          >
            <Share2 className="w-3 h-3" />
            <span className="hidden sm:inline">Compartilhar</span>
          </button>

          <button
            onClick={() => setShowEditChartModal(true)}
            className="px-2 py-0.5 rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] hover:border-[var(--twk-gold)] text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] flex items-center gap-1 cursor-pointer"
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span className="hidden sm:inline">Editar Dados</span>
          </button>

          <button
            onClick={() => {
              setMainMode('chart');
              setSidebarCollapsed(false);
              setMobilePane('details');
              setSidebarTabReq((prev) => ({ tab: 'compare', seq: (prev?.seq ?? 0) + 1 }));
            }}
            className={`px-2 py-0.5 rounded border flex items-center gap-1 cursor-pointer ${
              activeTab.secondaryInput
                ? 'border-sky-500/45 bg-sky-500/15 text-sky-300 font-medium'
                : 'border-[var(--twk-border)] bg-[var(--twk-surface)] hover:border-sky-400 text-[var(--twk-text-muted)] hover:text-sky-300'
            }`}
            title="Comparar e sobrepor 2, 3 ou 4 mapas (Sinastria Lilly/Ptolomeu, Noivos, Amigos, Trânsitos)"
          >
            <Layers className="w-3 h-3" />
            <span className="hidden sm:inline">
              {activeTab.secondaryInput
                ? `Comparando (${1 + (activeTab.secondaryInput ? 1 : 0) + (activeTab.tertiaryInput ? 1 : 0) + (activeTab.quaternaryInput ? 1 : 0)})`
                : 'Comparar'}
            </span>
          </button>

          {activeTab.secondaryInput ? (
            <button
              onClick={clearSecondaryChart}
              className="px-2 py-0.5 rounded border border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
              title="Limpar mapas sobrepostos"
            >
              Limpar ✕
            </button>
          ) : (
            <button
              onClick={() => attachSecondaryChart(makeNowInput(activeTab.chartInput), 'Trânsitos Agora')}
              className="px-2 py-0.5 rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] hover:border-sky-400 text-[var(--twk-text-muted)] hover:text-sky-400 cursor-pointer"
              title="Sobrepor trânsitos atuais em Bi-Roda"
            >
              + Trânsitos
            </button>
          )}

          <span
            className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px]"
            title="Swiss Ephemeris carregado localmente na memória"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            Offline Ready
          </span>
        </div>
      </div>

      {/* === MAIN CONTENT STAGE === */}
      <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {mainMode === 'chart' && (
          <>
            {/* Mobile view switcher */}
            <div className="no-print flex lg:hidden border-b border-[var(--twk-border)] bg-[var(--twk-surface)] text-xs">
              <button
                onClick={() => setMobilePane('wheel')}
                className={`flex-1 py-1.5 font-medium ${
                  mobilePane === 'wheel' ? 'text-[var(--twk-gold)] border-b-2 border-[var(--twk-gold)]' : 'text-[var(--twk-text-muted)]'
                }`}
              >
                Roda do Mapa
              </button>
              <button
                onClick={() => setMobilePane('details')}
                className={`flex-1 py-1.5 font-medium ${
                  mobilePane === 'details' ? 'text-[var(--twk-gold)] border-b-2 border-[var(--twk-gold)]' : 'text-[var(--twk-text-muted)]'
                }`}
              >
                Detalhes & Técnicas
              </button>
            </div>

            <div className="flex-1 min-h-0 flex overflow-hidden">
              {/* Left / Center Interactive Chart Stage */}
              <section
                className={`flex-1 min-w-0 flex flex-col items-center justify-center p-2 overflow-hidden ${
                  mobilePane === 'details' ? 'hidden lg:flex' : 'flex'
                }`}
              >
                {/* Compact Chart Metadata Header */}
                <div className="w-full flex flex-wrap items-center justify-between gap-2 px-2 pb-1 text-xs shrink-0">
                  <div>
                    <span className="font-semibold text-sm">{primaryChart.input.name}</span>
                    <span className="ml-2 text-[11px] text-[var(--twk-text-muted)]">
                      {primaryChart.sect === 'diurnal' ? '☀ Diurno' : '☾ Noturno'} ·{' '}
                      {HOUSE_SYSTEMS.find((h) => h.id === settings.houseSystem)?.namePt}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    {primaryChart.outerMovingStars.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/35">
                        ♅/♆ {primaryChart.outerMovingStars.length} est. movente(s)
                      </span>
                    )}
                    {primaryChart.fixedStarConjunctions.length > 0 && (
                      <button
                        onClick={() => setMainMode('fixed_stars')}
                        className="px-2 py-0.5 rounded-full bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] border border-[var(--twk-gold)]/35 cursor-pointer"
                      >
                        ★ {primaryChart.fixedStarConjunctions.length} conj. Estrelas Fixas
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 min-h-0 w-full flex items-center justify-center">
                  {settings.chartStyle === 'square' ? (
                    <SquareChart
                      chart={primaryChart}
                      selection={selection}
                      onSelect={setSelection}
                      theme={theme}
                    />
                  ) : (
                    <ChartWheel
                      chart={primaryChart}
                      secondaryChart={secondaryChart}
                      secondaryLabel={activeTab.secondaryLabel}
                      tertiaryChart={tertiaryChart}
                      tertiaryLabel={activeTab.tertiaryLabel}
                      quaternaryChart={quaternaryChart}
                      quaternaryLabel={activeTab.quaternaryLabel}
                      selection={selection}
                      onSelect={setSelection}
                      onUpdateSettings={handleUpdateSettings}
                      theme={theme}
                      sidebarCollapsed={sidebarCollapsed}
                      onToggleSidebar={() => setSidebarCollapsed((c) => !c)}
                      swe={swe}
                      onDragChartTime={updateActiveTabInput}
                      onDragStart={() => setTimePauseSignal((n) => n + 1)}
                    />
                  )}
                </div>
              </section>

              {/* Right Interactive Details Sidebar (Aspectarian style — collapsible for huge map view) */}
              {!sidebarCollapsed && (
                <div
                  className={`w-full lg:w-[390px] xl:w-[420px] shrink-0 h-full overflow-hidden ${
                    mobilePane === 'wheel' ? 'hidden lg:block' : 'block'
                  }`}
                >
                  <DetailsSidebar
                    chart={primaryChart}
                    secondaryChart={secondaryChart}
                    tertiaryChart={tertiaryChart}
                    quaternaryChart={quaternaryChart}
                    secondaryLabel={activeTab.secondaryLabel}
                    tertiaryLabel={activeTab.tertiaryLabel}
                    quaternaryLabel={activeTab.quaternaryLabel}
                    savedCharts={savedCharts}
                    openTabs={tabs}
                    activeTabId={activeTab.id}
                    selection={selection}
                    onSelect={setSelection}
                    onUpdateSettings={handleUpdateSettings}
                    onChangeChartTime={updateActiveTabInput}
                    onSaveRectifiedChart={handleSaveActiveChartTime}
                    onOpenSecondaryChart={attachSecondaryChart}
                    onRemoveOverlaySlot={removeOverlaySlot}
                    onOpenHistoricalDb={() => setShowHistoricalModal(true)}
                    onAttachTransitsNow={() =>
                      attachSecondaryChart(makeNowInput(activeTab.chartInput), 'Trânsitos Agora')
                    }
                    onOpenNewTabChart={(inp) => openNewTabChart(inp)}
                    onAddCustomPart={handleAddCustomPart}
                    onDeleteCustomPart={handleDeleteCustomPart}
                    onOpenFixedStarsTab={() => setMainMode('fixed_stars')}
                    onOpenSolarReturnTab={() => setMainMode('solar_return')}
                    externalTabRequest={sidebarTabReq}
                  />
                </div>
              )}
            </div>

            {/* Bottom Interactive Time Scrubber */}
            <TimeScrubber
              input={activeTab.chartInput}
              chart={primaryChart}
              onChangeTime={updateActiveTabInput}
              onSaveTime={handleSaveActiveChartTime}
              onSnapshotToNewTab={snapshotCurrentToNewTab}
              pauseSignal={timePauseSignal}
            />
          </>
        )}

        {mainMode === 'solar_return' && (
          <SolarReturnView
            natalChart={primaryChart}
            fixedStars={fixedStars}
            customParts={customParts}
            theme={theme}
            onOpenNewTabChart={(inp) => openNewTabChart(inp)}
            onOpenAsBiWheel={attachSecondaryChart}
            onSaveChartToAccount={handleSaveInputToAccount}
          />
        )}

        {mainMode === 'fixed_stars' && (
          <FixedStarsManager
            stars={fixedStars}
            chart={primaryChart}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onSaveStar={handleSaveStar}
            onDeleteStar={handleDeleteStar}
            onReplaceAllStars={handleReplaceStars}
          />
        )}

        {mainMode === 'timeline' && <TimelineView chart={primaryChart} />}

        {mainMode === 'electional' && (
          <ElectionalView
            baseInput={activeTab.chartInput}
            settings={settings}
            fixedStars={fixedStars}
            customParts={customParts}
            onOpenChart={(inp) => openNewTabChart(inp)}
          />
        )}

        {mainMode === 'mundane' && (
          <MundaneView
            chart={primaryChart}
            settings={settings}
            fixedStars={fixedStars}
            customParts={customParts}
            theme={theme}
            onOpenChart={(inp) => openNewTabChart(inp)}
            onSaveChartToAccount={handleSaveInputToAccount}
          />
        )}

        {mainMode === 'medical' && (
          <MedicalView
            chart={primaryChart}
            swe={swe}
            onOpenChartInTab={(inp) => openNewTabChart(inp)}
            onOverlayChart={(inp, lbl) => attachSecondaryChart(inp, lbl)}
          />
        )}
      </main>

      {/* === MODALS === */}
      {showNewChartModal && (
        <ChartFormModal
          title="Novo Mapa Astrológico"
          defaultLocation={deviceLocation}
          onClose={() => setShowNewChartModal(false)}
          onSubmit={async (inp, saveToAccount) => {
            let savedId: string | undefined;
            if (saveToAccount && activeAccount) {
              const rec = await saveChart(activeAccount.id, inp);
              savedId = rec.id;
              setSavedCharts(await listCharts(activeAccount.id));
            }
            openNewTabChart(inp, savedId);
          }}
        />
      )}

      {showEditChartModal && (
        <ChartFormModal
          title="Editar Dados do Mapa Atual"
          initial={activeTab.chartInput}
          onClose={() => setShowEditChartModal(false)}
          onSubmit={async (inp, saveToAccount) => {
            if (saveToAccount && activeAccount) {
              const rec = await saveChart(activeAccount.id, inp, activeTab.savedChartId);
              setSavedCharts(await listCharts(activeAccount.id));
              setTabs((prev) =>
                prev.map((t) =>
                  t.id === activeTabId
                    ? { ...t, title: inp.name, chartInput: rec.input, savedChartId: rec.id }
                    : t
                )
              );
            } else {
              updateActiveTabInput(inp);
            }
          }}
        />
      )}

      {showAccountModal && (
        <AccountModal
          activeAccount={activeAccount}
          accounts={accounts}
          savedCharts={savedCharts}
          incomingShares={incomingShares}
          initialSection={accountModalSection}
          onClose={() => setShowAccountModal(false)}
          onSwitchAccount={(acc) => loadAccountData(acc, false)}
          onCreateAccount={async (name, email, pass, handle, bio) => {
            const acc = await createAccount(name, email, pass, handle, bio);
            await loadAccountData(acc, false);
          }}
          onDeleteAccount={async (accId) => {
            await deleteAccount(accId);
            setAccounts(await listAccounts());
          }}
          onOpenChart={(rec) => openNewTabChart(rec.input, rec.id)}
          onOpenChartInput={(inp) => openNewTabChart(inp)}
          onOpenAsBiWheel={attachSecondaryChart}
          onShareChart={(inp) =>
            setShareModalState({ open: true, mode: 'send', input: inp, recipientHandle: undefined })
          }
          onShareToHandle={(handle) =>
            setShareModalState({
              open: true,
              mode: 'send',
              input: activeTab.chartInput,
              recipientHandle: handle,
            })
          }
          onOpenReceiveShare={() =>
            setShareModalState({ open: true, mode: 'receive', input: activeTab.chartInput })
          }
          onDeleteChart={async (chartId) => {
            await deleteChart(chartId);
            setSavedCharts(await listCharts(activeAccount.id));
          }}
          onReloadAccountData={() => loadAccountData(activeAccount, true)}
        />
      )}

      {shareModalState.open && (
        <ShareChartModal
          activeAccount={activeAccount}
          accounts={accounts}
          chartInput={shareModalState.input ?? activeTab.chartInput}
          initialMode={shareModalState.mode}
          initialRecipientHandle={shareModalState.recipientHandle}
          onClose={() => setShareModalState((s) => ({ ...s, open: false, recipientHandle: undefined }))}
          onImportReceivedChart={async (payload, saveToAccount) => {
            let savedId: string | undefined;
            if (saveToAccount && activeAccount) {
              const rec = await saveChart(
                activeAccount.id,
                payload.chartInput,
                undefined,
                `${payload.fromName} (${payload.fromHandle})`
              );
              savedId = rec.id;
              setSavedCharts(await listCharts(activeAccount.id));
            }
            openNewTabChart(payload.chartInput, savedId);
          }}
        />
      )}

      {showSettingsModal && (
        <SettingsModal
          settings={settings}
          onUpdate={handleUpdateSettings}
          onClose={() => setShowSettingsModal(false)}
        />
      )}

      {showHelpModal && <HelpGuideModal onClose={() => setShowHelpModal(false)} />}

      {showHistoricalModal && (
        <HistoricalDatabaseModal
          onClose={() => setShowHistoricalModal(false)}
          onOpenNewTab={(inp) => openNewTabChart(inp)}
          onOverlayCompare={(inp, lbl) => attachSecondaryChart(inp, lbl)}
          onSaveToAccount={handleSaveInputToAccount}
        />
      )}
      </div>
    </div>
  );
}
