import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ASPECT_DEFS,
  CLASSICAL_PLANETS,
  DEFAULT_TEMPERAMENT_CONFIG,
  getFaceRuler,
  PLANETS,
  SIGNS,
  TERMS,
  TRIPLICITIES,
} from '../engine/constants';
import { formatDegMin, formatOrb, jdToDate } from '../engine/math';
import {
  computeAlmutenFiguris,
  computeCircumambulations,
  computePrimaryDirections,
  computeRectificationHints,
  type DirectionMethod,
  type DirectionTimeKey,
} from '../engine/primaryDirections';
import { computeLunarReturn, computeSolarReturn } from '../engine/returnsAndMundane';
import { TEMPERAMENT_METHODS } from '../engine/temperament';
import { PhysiognomyProfileCard } from './PhysiognomyProfileCard';
import {
  computeAnnualProfections,
  computeDecennials,
  computeFirdaria,
  computeMonthlyProfections,
  computeZodiacalReleasingL1,
  computeZodiacalReleasingSubLevel,
} from '../engine/timeLords';
import type {
  ArabicPartDefinition,
  CalculatedChart,
  ChartInput,
  ChartSettings,
  ClassicalPlanetId,
  SavedChartRecord,
  SignIndex,
  TemperamentConfig,
  TemperamentMethodId,
  WorkspaceTab,
  ZodiacalReleasingPeriod,
} from '../engine/types';
import { AspectGrid } from './AspectGrid';
import type { WheelSelection } from './ChartWheel';
import { ComparisonSidebarPanel } from './ComparisonSidebarPanel';
import { shiftChartMinutes, shiftChartSeconds } from './TimeScrubber';

interface DetailsSidebarProps {
  chart: CalculatedChart;
  secondaryChart?: CalculatedChart | null;
  tertiaryChart?: CalculatedChart | null;
  quaternaryChart?: CalculatedChart | null;
  secondaryLabel?: string;
  tertiaryLabel?: string;
  quaternaryLabel?: string;
  savedCharts?: SavedChartRecord[];
  openTabs?: WorkspaceTab[];
  activeTabId?: string;
  selection: WheelSelection | null;
  onSelect: (sel: WheelSelection | null) => void;
  onUpdateSettings: (patch: Partial<ChartSettings>) => void;
  onChangeChartTime: (updated: ChartInput) => void;
  onSaveRectifiedChart: () => Promise<void>;
  onOpenSecondaryChart: (secondary: ChartInput, label: string) => void;
  onRemoveOverlaySlot?: (slot: 'secondary' | 'tertiary' | 'quaternary') => void;
  onOpenHistoricalDb?: () => void;
  onAttachTransitsNow?: () => void;
  onOpenNewTabChart: (input: ChartInput) => void;
  onAddCustomPart: (part: ArabicPartDefinition) => Promise<void>;
  onDeleteCustomPart: (partId: string) => Promise<void>;
  onOpenFixedStarsTab: () => void;
  onOpenSolarReturnTab: () => void;
  externalTabRequest?: { tab: SidebarTab; seq: number } | null;
}

export type SidebarTab = 'overview' | 'compare' | 'dignities' | 'aspects' | 'stars' | 'parts' | 'forecasts';
type ForecastSubTab =
  | 'profections'
  | 'firdaria'
  | 'zr'
  | 'directions'
  | 'circumambulations'
  | 'returns'
  | 'almuten'
  | 'decennials'
  | 'rectification';

const fmtDate = (d: Date) =>
  d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });

export const DetailsSidebar: React.FC<DetailsSidebarProps> = ({
  chart,
  secondaryChart,
  tertiaryChart,
  quaternaryChart,
  secondaryLabel,
  tertiaryLabel,
  quaternaryLabel,
  savedCharts = [],
  openTabs = [],
  activeTabId = '',
  selection,
  onSelect,
  onUpdateSettings,
  onChangeChartTime,
  onSaveRectifiedChart,
  onOpenSecondaryChart,
  onRemoveOverlaySlot,
  onOpenHistoricalDb,
  onAttachTransitsNow,
  onOpenNewTabChart,
  onAddCustomPart,
  onDeleteCustomPart,
  onOpenFixedStarsTab,
  onOpenSolarReturnTab,
  externalTabRequest,
}) => {
  const [tab, setTab] = useState<SidebarTab>('overview');
  const [forecastSub, setForecastSub] = useState<ForecastSubTab>('profections');

  const overlayCount =
    (secondaryChart ? 1 : 0) + (tertiaryChart ? 1 : 0) + (quaternaryChart ? 1 : 0);
  const prevOverlayCountRef = useRef(overlayCount);
  useEffect(() => {
    if (overlayCount > prevOverlayCountRef.current) {
      setTab('compare');
    }
    prevOverlayCountRef.current = overlayCount;
  }, [overlayCount]);

  useEffect(() => {
    if (externalTabRequest) {
      setTab(externalTabRequest.tab);
    }
  }, [externalTabRequest]);
  const [rectBaseline, setRectBaseline] = useState<ChartInput | null>(null);
  const [rectOffsetMin, setRectOffsetMin] = useState<number>(0);
  const [rectSavedMsg, setRectSavedMsg] = useState<string | null>(null);
  const [showTempCustom, setShowTempCustom] = useState(false);
  const [tempSavedMsg, setTempSavedMsg] = useState(false);

  const tempCfg: TemperamentConfig = {
    ...DEFAULT_TEMPERAMENT_CONFIG,
    ...(chart.settings.temperamentConfig ?? {}),
  };

  const patchTemperamentConfig = (patch: Partial<TemperamentConfig>, markSaved = false) => {
    const next: TemperamentConfig = { ...tempCfg, ...patch };
    onUpdateSettings({ temperamentConfig: next });
    if (markSaved) {
      setTempSavedMsg(true);
      setTimeout(() => setTempSavedMsg(false), 2200);
    }
  };

  // Interactive states for forecasting panels
  const currentAge = Math.max(
    0,
    Math.min(95, new Date().getFullYear() - chart.input.year)
  );
  const [selectedAge, setSelectedAge] = useState<number>(currentAge);
  const [zrLotId, setZrLotId] = useState<string>('spirit');
  const [selectedZrL1, setSelectedZrL1] = useState<ZodiacalReleasingPeriod | null>(null);
  const [selectedZrL2, setSelectedZrL2] = useState<ZodiacalReleasingPeriod | null>(null);
  const [selectedZrL3, setSelectedZrL3] = useState<ZodiacalReleasingPeriod | null>(null);

  const [dirMethod, setDirMethod] = useState<DirectionMethod>('regiomontanus');
  const [dirKey, setDirKey] = useState<DirectionTimeKey>('naibod');
  const [dirFilter, setDirFilter] = useState<'all' | 'direct' | 'converse'>('direct');
  const [returnYear, setReturnYear] = useState<number>(new Date().getFullYear());
  const [returnBusy, setReturnBusy] = useState(false);

  // Custom Arabic Part form
  const [newPartName, setNewPartName] = useState('');
  const [newPartA, setNewPartA] = useState('asc');
  const [newPartB, setNewPartB] = useState('venus');
  const [newPartC, setNewPartC] = useState('sun');
  const [newPartRev, setNewPartRev] = useState(true);

  // Memoized heavy computations
  const almuten = useMemo(() => computeAlmutenFiguris(chart), [chart]);
  const profections = useMemo(() => computeAnnualProfections(chart, 96), [chart]);
  const firdaria = useMemo(
    () => computeFirdaria(chart, chart.settings.firdariaNocturnalMode, 2),
    [chart]
  );
  const decennials = useMemo(() => computeDecennials(chart, 8), [chart]);
  const rectification = useMemo(() => computeRectificationHints(chart), [chart]);

  const fortunaSign: SignIndex = useMemo(() => {
    const f = chart.parts.find((p) => p.definition.id === 'fortune');
    return f ? f.position.signIndex : chart.ascendant.signIndex;
  }, [chart]);

  const zrL1 = useMemo(() => {
    const lot = chart.parts.find((p) => p.definition.id === zrLotId) ?? chart.parts[0];
    return computeZodiacalReleasingL1(chart, lot ? lot.position.signIndex : chart.ascendant.signIndex, 100);
  }, [chart, zrLotId]);

  const zrL2 = useMemo(
    () => (selectedZrL1 ? computeZodiacalReleasingSubLevel(selectedZrL1, fortunaSign) : []),
    [selectedZrL1, fortunaSign]
  );
  const zrL3 = useMemo(
    () => (selectedZrL2 ? computeZodiacalReleasingSubLevel(selectedZrL2, fortunaSign) : []),
    [selectedZrL2, fortunaSign]
  );
  const zrL4 = useMemo(
    () => (selectedZrL3 ? computeZodiacalReleasingSubLevel(selectedZrL3, fortunaSign) : []),
    [selectedZrL3, fortunaSign]
  );

  const primaryDirections = useMemo(
    () => (forecastSub === 'directions' ? computePrimaryDirections(chart, dirMethod, dirKey, 85) : []),
    [chart, dirMethod, dirKey, forecastSub]
  );

  const circumambulations = useMemo(
    () => (forecastSub === 'circumambulations' ? computeCircumambulations(chart, 'asc', dirKey, 90) : []),
    [chart, dirKey, forecastSub]
  );

  const activeProfection = profections[Math.min(selectedAge, profections.length - 1)] ?? profections[0];
  const monthlyProfections = useMemo(
    () => (activeProfection ? computeMonthlyProfections(activeProfection) : []),
    [activeProfection]
  );

  const handleOpenSolarReturn = async (biwheel: boolean) => {
    setReturnBusy(true);
    try {
      const sr = await computeSolarReturn(chart, returnYear);
      if (biwheel) {
        onOpenSecondaryChart(sr.input, `Rev. Solar ${returnYear}`);
      } else {
        onOpenNewTabChart(sr.input);
      }
    } finally {
      setReturnBusy(false);
    }
  };

  const handleOpenLunarReturn = async (biwheel: boolean) => {
    setReturnBusy(true);
    try {
      const lr = await computeLunarReturn(chart, new Date());
      if (biwheel) {
        onOpenSecondaryChart(lr.input, 'Rev. Lunar');
      } else {
        onOpenNewTabChart(lr.input);
      }
    } finally {
      setReturnBusy(false);
    }
  };

  const handleCreatePart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPartName.trim()) return;
    await onAddCustomPart({
      id: `custom-${Date.now()}`,
      name: newPartName.trim(),
      pointA: newPartA,
      pointB: newPartB,
      pointC: newPartC,
      reverseAtNight: newPartRev,
      isCustom: true,
    });
    setNewPartName('');
  };

  // --- Render Selection Inspector Card (Aspectarian style) ---
  const renderSelectionInspector = () => {
    if (!selection) return null;

    if (selection.kind === 'planet') {
      const p = chart.planets.find((x) => x.id === selection.id);
      if (!p) return null;
      const pAspects = chart.aspects.filter((a) => a.pointA === p.id || a.pointB === p.id);
      const pStars = chart.fixedStarConjunctions.filter((c) => c.targetId === p.id);

      return (
        <div className="twk-panel rounded-lg p-3 mb-3 border-l-2 border-l-[var(--twk-gold)]">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-2">
              <span className="text-xl" style={{ color: PLANETS[p.id].color }}>{p.glyph}</span>
              <div>
                <div className="font-semibold text-sm">{p.name}</div>
                <div className="text-xs text-[var(--twk-text-muted)] font-mono-deg">
                  {p.position.formatted} · Casa {p.house} · {p.speedLon >= 0 ? 'Direto' : 'Retrógrado'} ({p.speedLon.toFixed(2)}°/d)
                </div>
              </div>
            </div>
            <button onClick={() => onSelect(null)} className="text-xs text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] cursor-pointer">
              ✕
            </button>
          </div>

          {p.essential && (
            <div className="mt-2 text-xs space-y-1">
              <div className="flex flex-wrap gap-1">
                {p.essential.labels.map((lbl) => (
                  <span key={lbl} className="px-1.5 py-0.5 rounded bg-[var(--twk-surface-3)] text-[11px]">
                    {lbl}
                  </span>
                ))}
              </div>
              <div className="text-[var(--twk-text-muted)]">
                Essencial: <strong className="text-[var(--twk-gold)]">{p.essential.score >= 0 ? `+${p.essential.score}` : p.essential.score}</strong>
                {p.accidental && (
                  <>
                    {' · '}Acidental: <strong className="text-[var(--twk-gold)]">{p.accidental.score >= 0 ? `+${p.accidental.score}` : p.accidental.score}</strong>
                    {' · '}{p.accidental.heliacalPhase}
                  </>
                )}
              </div>
              <div className="text-[11px] text-[var(--twk-text-muted)] font-mono-deg">
                Lat: {p.latitude.toFixed(2)}° · Decl: {p.declination.toFixed(2)}° · Dist. Sol: {p.accidental?.solarDistance.toFixed(1)}°
              </div>
            </div>
          )}

          {pStars.length > 0 && (
            <div className="mt-2 pt-2 border-t border-[var(--twk-border-subtle)] text-xs">
              <div className="text-[var(--twk-gold)] font-medium mb-1">
                ★ Estrelas Fixas em Conjunção{pStars.length > 1 ? ` (${pStars.length} — múltipla)` : ''}:
              </div>
              <div className="space-y-1">
                {[...pStars]
                  .sort((a, b) => Number(b.isPredominant) - Number(a.isPredominant) || a.orb - b.orb)
                  .map((s) => (
                    <div
                      key={`${s.star.id}-${s.targetId}`}
                      className={`text-[11px] flex items-center justify-between gap-2 ${
                        s.multipleCount > 1 && s.isPredominant
                          ? 'text-[var(--twk-gold)] font-semibold'
                          : ''
                      }`}
                    >
                      <span className="min-w-0 truncate">
                        {s.star.nome} ({s.star.starId} {s.star.constelacao})
                        {s.multipleCount > 1 && s.isPredominant && (
                          <span className="ml-1.5 px-1.5 py-0.2 rounded bg-amber-500/25 border border-amber-400/50 text-[9.5px] text-amber-200">
                            Predominante
                          </span>
                        )}
                      </span>
                      <span className="font-mono-deg text-[var(--twk-text-muted)] shrink-0">
                        {formatOrb(s.orb)}
                        {s.multipleCount > 1 ? ` · ${s.predominanceScore}pts` : ''}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {pAspects.length > 0 && (
            <div className="mt-2 pt-2 border-t border-[var(--twk-border-subtle)] text-xs">
              <div className="text-[var(--twk-text-muted)] font-medium mb-1">Aspectos ({pAspects.length}):</div>
              <div className="space-y-0.5">
                {pAspects.slice(0, 6).map((a) => {
                  const otherLbl = a.pointA === p.id ? `${a.glyphB} ${a.labelB}` : `${a.glyphA} ${a.labelA}`;
                  return (
                    <div key={a.id} className="text-[11px] flex justify-between">
                      <span>{ASPECT_DEFS[a.type].glyph} {otherLbl}</span>
                      <span className="font-mono-deg text-[var(--twk-text-muted)]">
                        {formatOrb(a.orb)} {a.applying ? 'Aplic.' : a.applying === false ? 'Separ.' : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      );
    }

    if (selection.kind === 'star') {
      const fs = chart.fixedStarPositions.find((x) => x.star.id === selection.id);
      if (!fs) return null;
      const conjs = chart.fixedStarConjunctions.filter((c) => c.star.id === fs.star.id);
      return (
        <div className="twk-panel rounded-lg p-3 mb-3 border-l-2 border-l-amber-400">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-semibold text-sm text-[var(--twk-gold)]">
                ★ {fs.star.nome} ({fs.star.starId})
              </div>
              <div className="text-xs text-[var(--twk-text-muted)] font-mono-deg">
                {fs.star.constelacao} · {fs.position.formattedAscii}
                {typeof fs.star.magnitude === 'number'
                  ? ` · Mag ${fs.star.magnitude > 0 ? '+' : ''}${fs.star.magnitude.toFixed(2)}`
                  : ''}
                {' · '}Orbe: {fs.star.grauDeOrbe.toFixed(2)}°
              </div>
            </div>
            <button onClick={() => onSelect(null)} className="text-xs text-[var(--twk-text-muted)] cursor-pointer">✕</button>
          </div>
          {fs.star.nature && (
            <div className="mt-1 text-[11px] text-[var(--twk-text-muted)]">Natureza clássica: {fs.star.nature}</div>
          )}
          <div className="mt-2 pt-2 border-t border-[var(--twk-border-subtle)] text-xs">
            {conjs.length === 0 ? (
              <span className="text-[var(--twk-text-muted)]">Sem conjunções dentro da orbe de {fs.star.grauDeOrbe}°.</span>
            ) : (
              conjs.map((c) => (
                <div key={`${c.star.id}-${c.targetId}`} className="flex justify-between py-0.5">
                  <span>☌ {c.targetGlyph} {c.targetLabel}</span>
                  <span className="font-mono-deg text-[var(--twk-gold)]">{formatOrb(c.orb)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      );
    }

    if (selection.kind === 'outer_star') {
      const op = chart.outerPlanetPositions.find((x) => x.id === selection.id);
      if (!op) return null;
      const hits = chart.outerMovingStars.filter((h) => h.planetId === op.id);
      return (
        <div className="twk-panel rounded-lg p-3 mb-3 border-l-2 border-l-sky-400">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-semibold text-sm" style={{ color: PLANETS[op.id].color }}>
                {op.glyph} {op.name} — Estrela Fixa Movente
              </div>
              <div className="text-xs text-[var(--twk-text-muted)] font-mono-deg">
                {op.position.formatted} · Casa {op.house} · {op.speedLon < 0 ? 'Retrógrado' : 'Direto'}
              </div>
            </div>
            <button onClick={() => onSelect(null)} className="text-xs text-[var(--twk-text-muted)] cursor-pointer">✕</button>
          </div>
          <div className="mt-2 pt-2 border-t border-[var(--twk-border-subtle)] text-xs space-y-1">
            {hits.map((h, i) => (
              <div key={i} className="flex justify-between">
                <span>
                  {h.aspectType === 'conjunction' ? '☌ Conjunção' : '☍ Oposição'} com{' '}
                  <strong>{h.targetGlyph} {h.targetLabel}</strong>
                </span>
                <span className="font-mono-deg text-sky-400">{formatOrb(h.orb)}</span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (selection.kind === 'cusp') {
      const num = Number(selection.id.replace('cusp-', ''));
      const cusp = chart.cusps[num - 1];
      if (!cusp) return null;
      return (
        <div className="twk-panel rounded-lg p-3 mb-3 border-l-2 border-l-[var(--twk-gold)]">
          <div className="flex items-center justify-between">
            <div className="font-semibold text-sm">Casa {cusp.house} — {cusp.position.formatted}</div>
            <button onClick={() => onSelect(null)} className="text-xs text-[var(--twk-text-muted)] cursor-pointer">✕</button>
          </div>
          <div className="text-xs text-[var(--twk-text-muted)] mt-1">
            Regente: <strong className="text-[var(--twk-text)]">{PLANETS[cusp.ruler].glyph} {PLANETS[cusp.ruler].namePt}</strong>
            {' · '}Almuten da Cúspide: <strong className="text-[var(--twk-gold)]">{PLANETS[cusp.almuten].glyph} {PLANETS[cusp.almuten].namePt}</strong>
          </div>
        </div>
      );
    }

    if (selection.kind === 'aspect') {
      const asp = chart.aspects.find((a) => a.id === selection.id);
      if (!asp) return null;
      return (
        <div className="twk-panel rounded-lg p-3 mb-3 border-l-2 border-l-sky-400">
          <div className="flex items-center justify-between">
            <div className="font-semibold text-sm">
              {asp.glyphA} {asp.labelA} {ASPECT_DEFS[asp.type].glyph} {asp.glyphB} {asp.labelB}
            </div>
            <button onClick={() => onSelect(null)} className="text-xs text-[var(--twk-text-muted)] cursor-pointer">✕</button>
          </div>
          <div className="text-xs text-[var(--twk-text-muted)] mt-1">
            {ASPECT_DEFS[asp.type].namePt} · Orbe {formatOrb(asp.orb)} (máx {asp.maxOrb.toFixed(1)}°) ·{' '}
            {asp.applying === true ? 'Aplicativo' : asp.applying === false ? 'Separativo' : 'Exato'}
          </div>
          {asp.reception && (
            <div className="text-xs text-[var(--twk-gold)] mt-1">{asp.reception}</div>
          )}
        </div>
      );
    }

    return null;
  };

  const tabs: Array<{ id: SidebarTab; label: string; badge?: number }> = [
    { id: 'overview', label: 'Resumo' },
    { id: 'compare', label: 'Comparar', badge: overlayCount > 0 ? overlayCount + 1 : undefined },
    { id: 'dignities', label: 'Dignidades' },
    { id: 'aspects', label: 'Aspectos', badge: chart.aspects.length },
    { id: 'stars', label: 'Estrelas', badge: chart.fixedStarConjunctions.length },
    { id: 'parts', label: 'Partes' },
    { id: 'forecasts', label: 'Previsões' },
  ];

  return (
    <aside className="flex flex-col h-full w-full overflow-hidden bg-[var(--twk-surface)] border-l border-[var(--twk-border)]">
      {/* Sidebar Tab Strip — clean wrap so all 7 tabs remain 100% readable without clipping */}
      <div className="flex flex-wrap items-center border-b border-[var(--twk-border)] px-1.5 py-1 gap-1 shrink-0 bg-[var(--twk-surface)]">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-2 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1 ${
              tab === t.id
                ? 'border-[var(--twk-gold)]/70 text-[var(--twk-gold)] bg-[var(--twk-gold-soft)] font-semibold'
                : 'border-transparent text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] hover:bg-[var(--twk-surface-2)]'
            }`}
          >
            {t.label}
            {t.badge !== undefined && t.badge > 0 && (
              <span className="px-1 py-0.2 rounded-full text-[9.5px] bg-[var(--twk-surface-3)] text-[var(--twk-gold)]">
                {t.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-3 text-xs">
        {renderSelectionInspector()}

        {/* === TAB 1: OVERVIEW === */}
        {tab === 'overview' && (
          <div className="space-y-3">
            {/* Key Traditional Cards */}
            <div className="grid grid-cols-2 gap-2">
              <div className="twk-panel rounded-lg p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">Seita do Mapa</div>
                <div className="text-sm font-semibold mt-0.5 flex items-center gap-1.5">
                  <span className="text-[var(--twk-gold)]">{chart.sect === 'diurnal' ? '☀' : '☾'}</span>
                  {chart.sect === 'diurnal' ? 'Diurno' : 'Noturno'}
                </div>
                <div className="text-[11px] text-[var(--twk-text-muted)]">
                  Regente de Seita: {PLANETS[chart.sectRuler].glyph} {PLANETS[chart.sectRuler].namePt}
                </div>
              </div>

              <div className="twk-panel rounded-lg p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">Almuten Figuris</div>
                <div className="text-sm font-semibold mt-0.5" style={{ color: PLANETS[almuten.winner].color }}>
                  {PLANETS[almuten.winner].glyph} {PLANETS[almuten.winner].namePt}
                </div>
                <div className="text-[11px] text-[var(--twk-text-muted)]">
                  {almuten.totals[almuten.winner]} pontos (Ibn Ezra)
                </div>
              </div>

              <div className="twk-panel rounded-lg p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">Dia & Hora Planetária</div>
                <div className="text-xs font-semibold mt-0.5">
                  Dia: {PLANETS[chart.planetaryHours.dayRuler].glyph} {PLANETS[chart.planetaryHours.dayRuler].namePt}
                </div>
                <div className="text-[11px] text-[var(--twk-gold)]">
                  Hora {chart.planetaryHours.hourNumber}ª ({chart.planetaryHours.isDayHour ? 'Diurna' : 'Noturna'}): {PLANETS[chart.planetaryHours.hourRuler].glyph} {PLANETS[chart.planetaryHours.hourRuler].namePt}
                </div>
              </div>

              <div className="twk-panel rounded-lg p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">Sizígia Pré-Natal</div>
                <div className="text-xs font-semibold mt-0.5 font-mono-deg">{chart.syzygy.position.formatted}</div>
                <div className="text-[11px] text-[var(--twk-text-muted)]">
                  {chart.syzygy.label} · Casa {chart.syzygy.house}
                </div>
              </div>
            </div>

            {/* Traditional Natal Temperament Card (5-Pillar Signed Calor/Umidez + Custom Default) */}
            <details className="twk-panel rounded-lg p-2.5 border-l-2" style={{ borderLeftColor: chart.temperament.color }}>
              <summary className="cursor-pointer list-none">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">
                      Temperamento ·{' '}
                      {TEMPERAMENT_METHODS.find((m) => m.id === tempCfg.method)?.shortLabel ?? '5 Pilares'}
                    </div>
                    <div className="text-sm font-bold mt-0.5 flex flex-wrap items-center gap-1.5" style={{ color: chart.temperament.color }}>
                      <span>{chart.temperament.namePt}</span>
                      {chart.temperament.secondaryNamePt && (
                        <span className="text-[10.5px] font-medium px-1.5 py-0.2 rounded bg-[var(--twk-surface-3)] text-[var(--twk-text)]">
                          Secundário: {chart.temperament.secondaryNamePt}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-[10px] text-[var(--twk-gold)] underline shrink-0">Detalhes / Config ▾</span>
                </div>

                {/* 4-Humor Stacked Percentage Bar & Breakdown */}
                <div className="mt-2 space-y-1">
                  <div className="h-2 w-full rounded-full overflow-hidden flex bg-[var(--twk-surface)]">
                    <div style={{ width: `${chart.temperament.percentages.choleric}%`, backgroundColor: '#e06c5c' }} title={`Colérico: ${chart.temperament.percentages.choleric}%`} />
                    <div style={{ width: `${chart.temperament.percentages.sanguine}%`, backgroundColor: '#64a8e8' }} title={`Sanguíneo: ${chart.temperament.percentages.sanguine}%`} />
                    <div style={{ width: `${chart.temperament.percentages.melancholic}%`, backgroundColor: '#6cb87e' }} title={`Melancólico: ${chart.temperament.percentages.melancholic}%`} />
                    <div style={{ width: `${chart.temperament.percentages.phlegmatic}%`, backgroundColor: '#7c8be8' }} title={`Fleumático: ${chart.temperament.percentages.phlegmatic}%`} />
                  </div>
                  <div className="grid grid-cols-4 gap-1 font-mono-deg text-[10px] text-center">
                    <div className="rounded bg-[#e06c5c]/15 text-[#f09285] py-0.5">
                      Col {chart.temperament.percentages.choleric}%
                    </div>
                    <div className="rounded bg-[#64a8e8]/15 text-[#8cc2f5] py-0.5">
                      San {chart.temperament.percentages.sanguine}%
                    </div>
                    <div className="rounded bg-[#6cb87e]/15 text-[#8fd4a0] py-0.5">
                      Mel {chart.temperament.percentages.melancholic}%
                    </div>
                    <div className="rounded bg-[#7c8be8]/15 text-[#a4b0f5] py-0.5">
                      Fle {chart.temperament.percentages.phlegmatic}%
                    </div>
                  </div>
                </div>

                {/* Signed Calor & Umidez Net Totals */}
                <div className="mt-1.5 grid grid-cols-2 gap-1.5 font-mono-deg text-[11px]">
                  <div className="rounded bg-[var(--twk-surface)] px-2 py-1 flex justify-between items-center">
                    <span className="text-[var(--twk-text-muted)]">Calor:</span>
                    <strong className={chart.temperament.calorTotal > 0 ? 'text-rose-300' : chart.temperament.calorTotal < 0 ? 'text-sky-300' : 'text-[var(--twk-gold)]'}>
                      {chart.temperament.calorTotal > 0 ? `+${chart.temperament.calorTotal}` : chart.temperament.calorTotal}{' '}
                      <span className="font-sans text-[10px] font-normal">
                        ({chart.temperament.calorTotal > 0 ? 'Quente' : chart.temperament.calorTotal < 0 ? 'Frio' : 'Neutro'})
                      </span>
                    </strong>
                  </div>
                  <div className="rounded bg-[var(--twk-surface)] px-2 py-1 flex justify-between items-center">
                    <span className="text-[var(--twk-text-muted)]">Umidez:</span>
                    <strong className={chart.temperament.umidezTotal > 0 ? 'text-indigo-300' : chart.temperament.umidezTotal < 0 ? 'text-amber-300' : 'text-[var(--twk-gold)]'}>
                      {chart.temperament.umidezTotal > 0 ? `+${chart.temperament.umidezTotal}` : chart.temperament.umidezTotal}{' '}
                      <span className="font-sans text-[10px] font-normal">
                        ({chart.temperament.umidezTotal > 0 ? 'Úmido' : chart.temperament.umidezTotal < 0 ? 'Seco' : 'Neutro'})
                      </span>
                    </strong>
                  </div>
                </div>
              </summary>

              <div className="mt-2.5 pt-2 border-t border-[var(--twk-border-subtle)] space-y-2.5 text-[10.5px]">
                <p className="text-[var(--twk-text-muted)]">{chart.temperament.description}</p>

                {/* Method Switcher + Customize Button */}
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <select
                      value={tempCfg.method}
                      onChange={(e) => {
                        const m = e.target.value as TemperamentMethodId;
                        patchTemperamentConfig({ method: m }, true);
                        if (m === 'custom') setShowTempCustom(true);
                      }}
                      className="flex-1 px-2 py-1 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] text-[11px] text-[var(--twk-text)]"
                    >
                      {TEMPERAMENT_METHODS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setShowTempCustom((v) => !v)}
                      className={`px-2 py-1 rounded border text-[10.5px] cursor-pointer ${
                        showTempCustom
                          ? 'border-[var(--twk-gold)] bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] font-medium'
                          : 'border-[var(--twk-border)] bg-[var(--twk-surface)] text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)]'
                      }`}
                    >
                      ⚙ Personalizar
                    </button>
                  </div>
                  <div className="text-[10px] text-[var(--twk-text-muted)] italic">
                    {TEMPERAMENT_METHODS.find((m) => m.id === tempCfg.method)?.description}
                  </div>
                </div>

                {/* Customization Panel (saved automatically as user default for future charts!) */}
                {showTempCustom && (
                  <div className="rounded-lg bg-[var(--twk-surface)] border border-[var(--twk-gold)]/40 p-2.5 space-y-2">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
                      Personalizar Cálculo (Salvo como Padrão na Conta)
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[10px] text-[var(--twk-text-muted)]">
                        Peso Maior (Variável Principal)
                        <input
                          type="number"
                          step="0.5"
                          min="0.5"
                          max="10"
                          value={tempCfg.majorWeight}
                          onChange={(e) =>
                            patchTemperamentConfig({
                              method: 'custom',
                              majorWeight: Number(e.target.value) || 2,
                            })
                          }
                          className="w-full mt-0.5 px-2 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] font-mono-deg text-[var(--twk-text)]"
                        />
                      </label>
                      <label className="text-[10px] text-[var(--twk-text-muted)]">
                        Peso Menor (Variável Secundária)
                        <input
                          type="number"
                          step="0.5"
                          min="0.25"
                          max="5"
                          value={tempCfg.minorWeight}
                          onChange={(e) =>
                            patchTemperamentConfig({
                              method: 'custom',
                              minorWeight: Number(e.target.value) || 1,
                            })
                          }
                          className="w-full mt-0.5 px-2 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] font-mono-deg text-[var(--twk-text)]"
                        />
                      </label>
                    </div>

                    <div className="space-y-1 text-[10.5px]">
                      {[
                        ['1. Ascendente', 'useAscendant', 'Planetas Casa 1', 'ascIncludeHouse1Planets'],
                        ['2. Regente do ASC', 'useAscRuler', 'Signo do Regente', 'ascRulerIncludeSign'],
                        ['   └ Aspectos ao Regente', 'ascRulerIncludeAspects', null, null],
                        ['3. Fase da Lua', 'useMoonPhase', 'Signo da Lua', 'moonIncludeSign'],
                        ['   └ Aspectos à Lua', 'moonIncludeAspects', null, null],
                        ['4. Estação do Sol', 'useSunSeason', 'Signo do Sol', 'sunIncludeSign'],
                        ['   └ Aspectos ao Sol', 'sunIncludeAspects', null, null],
                        ['5. Planeta Mais Forte', 'useStrongestPlanet', 'Signo do Planeta', 'strongestIncludeSign'],
                        ['   └ Aspectos ao Planeta', 'strongestIncludeAspects', 'Usar Almuten Figuris', 'strongestUseAlmutenInstead'],
                      ].map(([l1, k1, l2, k2], idx) => (
                        <div key={idx} className="grid grid-cols-2 gap-1">
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(tempCfg[k1 as keyof TemperamentConfig])}
                              onChange={(e) =>
                                patchTemperamentConfig({
                                  method: 'custom',
                                  [k1 as string]: e.target.checked,
                                })
                              }
                            />
                            <span>{l1}</span>
                          </label>
                          {l2 && k2 && (
                            <label className="flex items-center gap-1.5 cursor-pointer text-[var(--twk-text-muted)]">
                              <input
                                type="checkbox"
                                checked={Boolean(tempCfg[k2 as keyof TemperamentConfig])}
                                onChange={(e) =>
                                  patchTemperamentConfig({
                                    method: 'custom',
                                    [k2 as string]: e.target.checked,
                                  })
                                }
                              />
                              <span>{l2}</span>
                            </label>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-[var(--twk-border-subtle)]">
                      <button
                        type="button"
                        onClick={() => patchTemperamentConfig(DEFAULT_TEMPERAMENT_CONFIG, true)}
                        className="text-[10px] text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] underline cursor-pointer"
                      >
                        Restaurar 5 Pilares (±2/±1)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          patchTemperamentConfig(tempCfg, true);
                          setShowTempCustom(false);
                        }}
                        className="px-2.5 py-1 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold text-[10.5px] cursor-pointer"
                      >
                        Salvar como Padrão
                      </button>
                    </div>
                  </div>
                )}

                {tempSavedMsg && (
                  <div className="text-emerald-400 text-[10px] font-medium">
                    ✓ Fórmula de temperamento salva como padrão para os próximos mapas da conta!
                  </div>
                )}

                {/* Pillar-by-Pillar Signed Calor & Umidez Table */}
                {chart.temperament.consensus && (
                  <div className="rounded bg-[var(--twk-gold-soft)] border border-[var(--twk-gold)]/35 p-2 text-[10px] space-y-1">
                    <div className="font-semibold text-[var(--twk-gold)]">
                      Mediana da Maioria — Métodos Aceitos vs. Excluídos
                    </div>
                    <div className="text-[var(--twk-text-muted)]">
                      Calor: <strong>{chart.temperament.consensus.calorAcceptedCount}</strong> aceito(s) /{' '}
                      <strong>{chart.temperament.consensus.calorExcludedCount}</strong> excluído(s) · Umidez:{' '}
                      <strong>{chart.temperament.consensus.umidezAcceptedCount}</strong> aceito(s) /{' '}
                      <strong>{chart.temperament.consensus.umidezExcludedCount}</strong> excluído(s)
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {chart.temperament.consensus.methodsEvaluated.map((m) => {
                        const isOut = m.calorStatus === 'outlier' || m.umidezStatus === 'outlier';
                        return (
                          <span
                            key={m.methodId}
                            className={`px-1.5 py-0.5 rounded font-mono-deg text-[9.5px] ${
                              isOut
                                ? 'bg-rose-500/15 text-rose-300 line-through'
                                : 'bg-emerald-500/15 text-emerald-300'
                            }`}
                          >
                            {m.shortLabel}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  {chart.temperament.pillars.map((pillar) => (
                    <div key={pillar.id} className="rounded bg-[var(--twk-surface)] p-2 border border-[var(--twk-border-subtle)]">
                      <div className="flex justify-between items-center font-semibold text-[10.5px] mb-1">
                        <span className="text-[var(--twk-gold)]">{pillar.title}</span>
                        <span className="font-mono-deg text-[10px]">
                          Calor {pillar.calor > 0 ? `+${pillar.calor}` : pillar.calor} · Umidez {pillar.umidez > 0 ? `+${pillar.umidez}` : pillar.umidez}
                        </span>
                      </div>
                      <div className="space-y-0.5">
                        {pillar.factors.map((f, idx) => (
                          <div key={idx} className="flex justify-between items-center text-[10px] gap-2">
                            <span className={f.isMajor ? 'font-medium text-[var(--twk-text)]' : 'text-[var(--twk-text-muted)]'}>
                              {f.isMajor ? '★ ' : '· '}
                              {f.source}: {f.detail}
                            </span>
                            <span
                              className={`font-mono-deg shrink-0 whitespace-nowrap ${
                                !f.isMajor && pillar.minorSummary && pillar.minorSummary.count > 1 ? 'opacity-65' : ''
                              }`}
                            >
                              <span className={f.calor > 0 ? 'text-rose-300' : 'text-sky-300'}>
                                C{f.calor > 0 ? `+${f.calor}` : f.calor}
                              </span>{' '}
                              <span className={f.umidez > 0 ? 'text-indigo-300' : 'text-amber-300'}>
                                U{f.umidez > 0 ? `+${f.umidez}` : f.umidez}
                              </span>
                            </span>
                          </div>
                        ))}
                        {pillar.minorSummary && pillar.minorSummary.count > 1 && (
                          <div className="flex justify-between items-center text-[10px] gap-2 pt-1 mt-1 border-t border-dashed border-[var(--twk-border-subtle)]">
                            <span className="text-[var(--twk-gold)]/90 font-medium">
                              ↳ Média das {pillar.minorSummary.count} secundárias (máx ±{pillar.minorSummary.cap})
                              {pillar.minorSummary.capped
                                ? ` · bruto C${pillar.minorSummary.rawCalor > 0 ? `+${pillar.minorSummary.rawCalor}` : pillar.minorSummary.rawCalor} U${pillar.minorSummary.rawUmidez > 0 ? `+${pillar.minorSummary.rawUmidez}` : pillar.minorSummary.rawUmidez}`
                                : ''}
                            </span>
                            <span className="font-mono-deg shrink-0 whitespace-nowrap font-semibold">
                              <span
                                className={
                                  pillar.minorSummary.effectiveCalor > 0
                                    ? 'text-rose-300'
                                    : pillar.minorSummary.effectiveCalor < 0
                                      ? 'text-sky-300'
                                      : 'text-[var(--twk-text-muted)]'
                                }
                              >
                                C{pillar.minorSummary.effectiveCalor > 0 ? `+${pillar.minorSummary.effectiveCalor}` : pillar.minorSummary.effectiveCalor}
                              </span>{' '}
                              <span
                                className={
                                  pillar.minorSummary.effectiveUmidez > 0
                                    ? 'text-indigo-300'
                                    : pillar.minorSummary.effectiveUmidez < 0
                                      ? 'text-amber-300'
                                      : 'text-[var(--twk-text-muted)]'
                                }
                              >
                                U{pillar.minorSummary.effectiveUmidez > 0 ? `+${pillar.minorSummary.effectiveUmidez}` : pillar.minorSummary.effectiveUmidez}
                              </span>
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </details>

            {/* Traditional Physiognomy Facial Profile (Testa · Maxilar · Queixo) */}
            <PhysiognomyProfileCard chart={chart} />

            {/* Strongest Dignified Planet Card (with Traditional Tie-Breaker Rules) */}
            {chart.strongestPlanetReport.winners.length > 0 && (
              <div className="twk-panel rounded-lg p-2.5 border-l-2 border-l-[var(--twk-gold)] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)]">
                    {chart.strongestPlanetReport.stillTied
                      ? 'Disputa — Planetas Mais Fortes (Empate)'
                      : 'Planeta Mais Bem Dignificado'}
                  </span>
                  <span className="font-mono-deg text-[10.5px] text-[var(--twk-text-muted)]">
                    Essencial: {chart.strongestPlanetReport.topEssentialScore >= 0 ? `+${chart.strongestPlanetReport.topEssentialScore}` : chart.strongestPlanetReport.topEssentialScore}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {chart.strongestPlanetReport.winners.map((w) => (
                    <button
                      key={w.planetId}
                      onClick={() => onSelect({ kind: 'planet', id: w.planetId })}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--twk-gold-soft)] border border-[var(--twk-gold)]/40 font-semibold text-xs cursor-pointer"
                      style={{ color: PLANETS[w.planetId].color }}
                    >
                      <span>{w.glyph}</span>
                      <span>{w.name}</span>
                      {chart.strongestPlanetReport.tieBreakerUsed && (
                        <span className="font-mono-deg text-[10px] text-[var(--twk-gold)]">
                          (Final {w.finalScore >= 0 ? `+${w.finalScore}` : w.finalScore})
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                {chart.strongestPlanetReport.tieBreakerUsed && (
                  <div className="pt-1 mt-1 border-t border-[var(--twk-border-subtle)] space-y-0.5 text-[10.5px] text-[var(--twk-text-muted)]">
                    <div className="font-medium text-[var(--twk-text)]">
                      Critérios de desempate aplicados ({chart.strongestPlanetReport.contenders.length} planetas empatados em {chart.strongestPlanetReport.topEssentialScore}):
                    </div>
                    {chart.strongestPlanetReport.contenders.map((c) => {
                      const parts = [
                        c.elementReason,
                        c.maleficHouseReason,
                        c.combustReason,
                      ].filter(Boolean);
                      const isWinner = chart.strongestPlanetReport.winners.some((w) => w.planetId === c.planetId);
                      return (
                        <div key={c.planetId} className="flex justify-between gap-2">
                          <span className={isWinner ? 'text-[var(--twk-text)] font-medium' : ''}>
                            {c.glyph} {c.name}: {parts.join(' · ')}
                          </span>
                          <span className="font-mono-deg shrink-0 text-[var(--twk-gold)]">
                            {c.tieBreakerTotal >= 0 ? `+${c.tieBreakerTotal}` : c.tieBreakerTotal} → {c.finalScore}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Angles & Lunar Mansion */}
            <div className="twk-panel rounded-lg p-2.5 space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">Ângulos & Mansão Lunar</div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono-deg text-[11px]">
                <div><span className="text-[var(--twk-gold)]">ASC</span> {chart.ascendant.formatted}</div>
                <div><span className="text-[var(--twk-gold)]">MC</span> {chart.midheaven.formatted}</div>
                <div><span className="text-[var(--twk-text-muted)]">DSC</span> {chart.descendant.formatted}</div>
                <div><span className="text-[var(--twk-text-muted)]">IC</span> {chart.imumCoeli.formatted}</div>
              </div>
              <div className="pt-1.5 border-t border-[var(--twk-border-subtle)] text-[11px]">
                <span className="text-[var(--twk-text-muted)]">Mansão Lunar #{chart.lunarMansion.number}:</span>{' '}
                <strong>{chart.lunarMansion.arabicName}</strong> ({chart.lunarMansion.portugueseName}) —{' '}
                <span className="text-[var(--twk-text-muted)]">{chart.lunarMansion.quality}</span>
              </div>
            </div>

            {/* Compact Planets Summary Table */}
            <div className="twk-panel rounded-lg overflow-hidden">
              <div className="px-2.5 py-1.5 border-b border-[var(--twk-border-subtle)] flex justify-between items-center">
                <span className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">Posições Planetárias</span>
                <span className="text-[10px] text-[var(--twk-text-muted)] font-mono-deg">JD {chart.jdUt.toFixed(3)}</span>
              </div>
              <table className="w-full text-[11px]">
                <thead>
                  <tr className="text-[var(--twk-text-muted)] border-b border-[var(--twk-border-subtle)]">
                    <th className="text-left py-1 px-2">Astro</th>
                    <th className="text-left py-1 px-1">Posição</th>
                    <th className="text-center py-1 px-1">Casa</th>
                    <th className="text-right py-1 px-2">Ess / Acid</th>
                  </tr>
                </thead>
                <tbody>
                  {chart.planets.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => onSelect({ kind: 'planet', id: p.id })}
                      className={`border-b border-[var(--twk-border-subtle)]/50 hover:bg-[var(--twk-surface-3)] cursor-pointer ${
                        selection?.kind === 'planet' && selection.id === p.id ? 'bg-[var(--twk-gold-soft)]' : ''
                      }`}
                    >
                      <td className="py-1 px-2 font-medium whitespace-nowrap">
                        <span style={{ color: PLANETS[p.id].color }} className="mr-1.5">{p.glyph}</span>
                        {p.name}
                        {p.accidental?.retrograde && <span className="ml-1 text-rose-400 font-bold">℞</span>}
                        {p.accidental?.cazimi && <span className="ml-1 text-amber-300" title="Cazimi">☀</span>}
                        {p.accidental?.combust && <span className="ml-1 text-orange-400" title="Combusto">●</span>}
                      </td>
                      <td className="py-1 px-1 font-mono-deg whitespace-nowrap">{p.position.formatted}</td>
                      <td className="py-1 px-1 text-center font-mono-deg text-[var(--twk-text-muted)]">{p.house}</td>
                      <td className="py-1 px-2 text-right font-mono-deg whitespace-nowrap">
                        {p.essential ? (
                          <>
                            <span className={p.essential.score > 0 ? 'text-emerald-400' : p.essential.score < 0 ? 'text-rose-400' : ''}>
                              {p.essential.score > 0 ? `+${p.essential.score}` : p.essential.score}
                            </span>
                            <span className="text-[var(--twk-text-muted)]"> / </span>
                            <span className={(p.accidental?.score ?? 0) > 0 ? 'text-sky-400' : 'text-rose-400'}>
                              {(p.accidental?.score ?? 0) > 0 ? `+${p.accidental?.score}` : p.accidental?.score ?? 0}
                            </span>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Active Uranus & Neptune Moving Stars (only when Conjunct or Opposite a classical planet) */}
            {chart.outerMovingStars.length > 0 && (
              <div className="twk-panel rounded-lg p-2.5 border-l-2 border-l-sky-400">
                <div className="text-[10px] uppercase tracking-wider text-sky-400 mb-1">
                  ♅ ♆ Estrelas Fixas Moventes Ativas (Conj. / Opos.)
                </div>
                <div className="space-y-1">
                  {chart.outerMovingStars.map((o, idx) => (
                    <div
                      key={idx}
                      onClick={() => onSelect({ kind: 'outer_star', id: o.planetId })}
                      className="flex justify-between items-center text-[11px] py-0.5 px-1 rounded hover:bg-[var(--twk-surface-3)] cursor-pointer"
                    >
                      <span>
                        <strong style={{ color: PLANETS[o.planetId].color }}>{o.glyph} {o.name}</strong>{' '}
                        {o.aspectType === 'conjunction' ? '☌' : '☍'} {o.targetGlyph} {o.targetLabel}
                      </span>
                      <span className="font-mono-deg text-[var(--twk-text-muted)]">{formatOrb(o.orb)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Active Fixed Star Conjunctions Quick Preview */}
            {chart.fixedStarConjunctions.length > 0 && (
              <div className="twk-panel rounded-lg p-2.5">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)]">
                    ★ Estrelas Fixas em Conjunção ({chart.fixedStarConjunctions.length})
                  </span>
                  <button
                    onClick={() => setTab('stars')}
                    className="text-[11px] text-[var(--twk-gold)] hover:underline cursor-pointer"
                  >
                    Ver todas
                  </button>
                </div>
                <div className="space-y-1">
                  {chart.fixedStarConjunctions.slice(0, 5).map((c) => (
                    <div
                      key={`${c.star.id}-${c.targetId}`}
                      onClick={() => onSelect({ kind: 'star', id: c.star.id })}
                      className="flex justify-between items-center text-[11px] py-0.5 px-1 rounded hover:bg-[var(--twk-surface-3)] cursor-pointer"
                    >
                      <span>
                        <strong className="text-[var(--twk-gold)]">★ {c.star.nome}</strong>{' '}
                        <span className="text-[var(--twk-text-muted)]">({c.star.starId})</span> ☌ {c.targetGlyph} {c.targetLabel}
                      </span>
                      <span className="font-mono-deg text-[var(--twk-text-muted)]">{formatOrb(c.orb)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* === TAB 1.5: MULTI-CHART TRADITIONAL COMPARISON (LILLY / PTOLEMY / BONATTI) === */}
        {tab === 'compare' && (
          <ComparisonSidebarPanel
            primaryChart={chart}
            secondaryChart={secondaryChart}
            tertiaryChart={tertiaryChart}
            quaternaryChart={quaternaryChart}
            secondaryLabel={secondaryLabel}
            tertiaryLabel={tertiaryLabel}
            quaternaryLabel={quaternaryLabel}
            savedCharts={savedCharts}
            openTabs={openTabs}
            activeTabId={activeTabId}
            onAddOverlayChart={onOpenSecondaryChart}
            onRemoveOverlaySlot={(slot) => onRemoveOverlaySlot?.(slot)}
            onOpenHistoricalDb={() => onOpenHistoricalDb?.()}
            onAttachTransitsNow={() => onAttachTransitsNow?.()}
          />
        )}

        {/* === TAB 2: DIGNITIES & CONDITIONS === */}
        {tab === 'dignities' && (
          <div className="space-y-3">
            {/* Strongest Planet Tie-Breaker Summary in Dignities Tab */}
            {chart.strongestPlanetReport.winners.length > 0 && (
              <div className="twk-panel rounded-lg p-2.5 border-l-2 border-l-[var(--twk-gold)] space-y-1 text-[11px]">
                <div className="font-semibold text-[var(--twk-gold)]">
                  {chart.strongestPlanetReport.stillTied
                    ? `Empate na disputa pelo planeta mais forte: ${chart.strongestPlanetReport.winners.map((w) => `${w.glyph} ${w.name}`).join(' × ')}`
                    : `Planeta mais bem dignificado: ${chart.strongestPlanetReport.winners[0].glyph} ${chart.strongestPlanetReport.winners[0].name} (Essencial ${chart.strongestPlanetReport.topEssentialScore})`}
                </div>
                {chart.strongestPlanetReport.tieBreakerUsed && (
                  <div className="space-y-0.5 text-[10.5px] text-[var(--twk-text-muted)]">
                    {chart.strongestPlanetReport.contenders.map((c) => (
                      <div key={c.planetId} className="flex justify-between gap-2">
                        <span>
                          {c.glyph} {c.name}: {c.elementReason}
                          {c.maleficHouseReason ? ` · ${c.maleficHouseReason}` : ''}
                          {c.combustReason ? ` · ${c.combustReason}` : ''}
                        </span>
                        <span className="font-mono-deg text-[var(--twk-gold)] shrink-0">
                          {c.finalScore}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Classical Scoring Legend & Reference Table (Bonatti / Lilly / Frawley / Zoller) */}
            <details className="twk-panel rounded-lg p-2.5">
              <summary className="cursor-pointer font-semibold text-[var(--twk-gold)] flex items-center justify-between">
                <span>Tabela Clássica de Dignidades Essenciais</span>
                <span className="text-[10px] font-normal text-[var(--twk-text-muted)]">
                  Bonatti · Lilly · Frawley · Zoller
                </span>
              </summary>
              <div className="mt-2 space-y-2 text-[10.5px]">
                <div className="flex flex-wrap gap-1.5 font-mono-deg">
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">Domicílio +5</span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">Exaltação +4</span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">Triplicidade +3</span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">Termo +2</span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">Face +1</span>
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300">Exílio −5</span>
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300">Queda −4</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[10px] font-mono-deg">
                    <thead>
                      <tr className="border-b border-[var(--twk-border)] text-[var(--twk-text-muted)]">
                        <th className="text-left py-1">Sig</th>
                        <th className="text-center py-1">Dom +5</th>
                        <th className="text-center py-1">Exa +4</th>
                        <th className="text-center py-1">Tri +3 (D/N)</th>
                        <th className="text-left py-1">Termos +2</th>
                        <th className="text-center py-1">Faces +1</th>
                        <th className="text-center py-1">Exí/Que</th>
                      </tr>
                    </thead>
                    <tbody>
                      {SIGNS.map((s) => {
                        const trip = TRIPLICITIES[chart.settings.triplicitySystem][s.element];
                        const terms = TERMS[chart.settings.termSystem][s.index];
                        const faces = [
                          getFaceRuler(s.index * 30 + 1),
                          getFaceRuler(s.index * 30 + 11),
                          getFaceRuler(s.index * 30 + 21),
                        ];
                        return (
                          <tr key={s.index} className="border-b border-[var(--twk-border-subtle)]/40">
                            <td className="py-1 font-semibold" style={{ color: s.color }}>{s.glyph} {s.abbrEn}</td>
                            <td className="py-1 text-center">{PLANETS[s.domicile].glyph}</td>
                            <td className="py-1 text-center">
                              {s.exaltation ? `${PLANETS[s.exaltation].glyph}${s.exaltationDeg}°` : '—'}
                            </td>
                            <td className="py-1 text-center">
                              {PLANETS[trip[0]].glyph}/{PLANETS[trip[1]].glyph}
                            </td>
                            <td className="py-1">
                              {terms.map((t) => `${PLANETS[t.planet].glyph}${t.endDeg}`).join(' ')}
                            </td>
                            <td className="py-1 text-center">
                              {faces.map((f) => PLANETS[f].glyph).join('')}
                            </td>
                            <td className="py-1 text-center text-rose-300">
                              {PLANETS[s.detriment].glyph}/{s.fall ? PLANETS[s.fall].glyph : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </details>

            {chart.planets
              .filter((p) => p.essential !== null)
              .map((p) => (
                <div
                  key={p.id}
                  onClick={() => onSelect({ kind: 'planet', id: p.id })}
                  className="twk-panel rounded-lg p-2.5 cursor-pointer hover:border-[var(--twk-gold)]/60 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-base" style={{ color: PLANETS[p.id].color }}>{p.glyph}</span>
                      <span className="font-semibold">{p.name}</span>
                      <span className="font-mono-deg text-[var(--twk-text-muted)]">{p.position.formatted}</span>
                    </div>
                    <div className="font-mono-deg text-[11px]">
                      Ess: <strong className={p.essential!.score >= 0 ? 'text-emerald-400' : 'text-rose-400'}>{p.essential!.score}</strong>
                      {' · '}
                      Acid: <strong className={(p.accidental?.score ?? 0) >= 0 ? 'text-sky-400' : 'text-rose-400'}>{p.accidental?.score ?? 0}</strong>
                    </div>
                  </div>

                  {/* Dignity Pills */}
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {p.essential!.labels.map((l) => (
                      <span
                        key={l}
                        className={`px-1.5 py-0.5 rounded text-[10px] ${
                          l.includes('+') ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {l}
                      </span>
                    ))}
                    {p.accidental?.inJoy && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300">Júbilo</span>
                    )}
                    {p.accidental?.hayz && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300">Hayz</span>
                    )}
                    {p.accidental?.cazimi && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-yellow-500/25 text-yellow-200">Cazimi</span>
                    )}
                    {p.accidental?.combust && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-orange-500/20 text-orange-300">Combusto</span>
                    )}
                    {p.accidental?.underBeams && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-orange-500/15 text-orange-200">Sob os Raios</span>
                    )}
                    {p.accidental?.voidOfCourse && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-purple-500/20 text-purple-300">Fora de Curso</span>
                    )}
                    {p.accidental?.outOfBounds && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-sky-500/20 text-sky-300">OOB</span>
                    )}
                  </div>

                  {/* Regencies & Heliacal */}
                  <div className="mt-1.5 text-[10.5px] text-[var(--twk-text-muted)] flex flex-wrap justify-between gap-1">
                    <span>
                      Dom: {PLANETS[p.essential!.rulers.domicile].glyph} ·
                      Termo: {PLANETS[p.essential!.rulers.term].glyph} ·
                      Face: {PLANETS[p.essential!.rulers.face].glyph}
                    </span>
                    <span>{p.accidental?.heliacalPhase}</span>
                  </div>
                  <div className="text-[10px] text-[var(--twk-text-muted)] font-mono-deg mt-0.5">
                    Vel: {p.speedLon.toFixed(3)}°/d ({p.accidental?.speedState}) · Lat: {formatDegMin(p.latitude)} · Decl: {formatDegMin(p.declination)}
                  </div>
                </div>
              ))}
          </div>
        )}

        {/* === TAB 3: ASPECTS, ANTISCIA & HORARY === */}
        {tab === 'aspects' && (
          <div className="space-y-3">
            {/* Classic Astrodienst / astro.com Triangular Aspect Grid */}
            <AspectGrid chart={chart} selection={selection} onSelect={onSelect} />

            {/* Horary Dynamics */}
            <div className="twk-panel rounded-lg p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] mb-1.5">
                Dinâmicas Horárias & Considerações Clássicas
              </div>
              {chart.horaryDynamics.length === 0 ? (
                <div className="text-[11px] text-[var(--twk-text-muted)]">Nenhuma dinâmica especial detectada.</div>
              ) : (
                <div className="space-y-1.5">
                  {chart.horaryDynamics.map((d, idx) => (
                    <div
                      key={idx}
                      className={`p-2 rounded border text-[11px] ${
                        d.severity === 'warning'
                          ? 'border-amber-500/35 bg-amber-500/10'
                          : d.severity === 'positive'
                            ? 'border-emerald-500/35 bg-emerald-500/10'
                            : 'border-[var(--twk-border)] bg-[var(--twk-surface)]'
                      }`}
                    >
                      <div className="font-semibold">{d.title}</div>
                      <div className="text-[var(--twk-text-muted)] mt-0.5">{d.description}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Ptolemaic Aspects List */}
            <div className="twk-panel rounded-lg p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] mb-1.5">
                Aspectos Ptolomaicos ({chart.aspects.length})
              </div>
              <div className="space-y-1">
                {chart.aspects.map((a) => (
                  <div
                    key={a.id}
                    onClick={() => onSelect({ kind: 'aspect', id: a.id })}
                    className="p-1.5 rounded hover:bg-[var(--twk-surface-3)] cursor-pointer border-b border-[var(--twk-border-subtle)]/50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium">
                        {a.glyphA} {a.labelA}{' '}
                        <span style={{ color: ASPECT_DEFS[a.type].color }}>{ASPECT_DEFS[a.type].glyph}</span>{' '}
                        {a.glyphB} {a.labelB}
                      </span>
                      <span className="font-mono-deg text-[11px] text-[var(--twk-text-muted)]">
                        {formatOrb(a.orb)} · {a.applying === true ? 'Aplic.' : a.applying === false ? 'Separ.' : 'Exato'}
                      </span>
                    </div>
                    {a.reception && (
                      <div className={`text-[10.5px] mt-0.5 ${a.mutualReception ? 'text-[var(--twk-gold)] font-medium' : 'text-[var(--twk-text-muted)]'}`}>
                        {a.reception}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Antiscia & Contra-Antiscia */}
            <div className="twk-panel rounded-lg p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] mb-1.5">
                Antíscia & Contra-Antíscia ({chart.antiscia.length})
              </div>
              {chart.antiscia.length === 0 ? (
                <div className="text-[11px] text-[var(--twk-text-muted)]">Nenhuma antíscia dentro da orbe de 1°30'.</div>
              ) : (
                <div className="space-y-1">
                  {chart.antiscia.map((ant, idx) => (
                    <div key={idx} className="flex justify-between text-[11px]">
                      <span>
                        {ant.labelA} — <span className="text-[var(--twk-gold)]">{ant.type === 'antiscia' ? 'Antíscia' : 'Contra-Ant.'}</span> — {ant.labelB}
                      </span>
                      <span className="font-mono-deg text-[var(--twk-text-muted)]">{formatOrb(ant.orb)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Aversions */}
            {chart.aversions.length > 0 && (
              <div className="twk-panel rounded-lg p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] mb-1">
                  Aversão (Signos que não se enxergam)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {chart.aversions.map((av, idx) => (
                    <span key={idx} className="px-1.5 py-0.5 rounded bg-[var(--twk-surface-3)] text-[11px]">
                      {PLANETS[av.planetA].glyph} ⊘ {PLANETS[av.planetB].glyph}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* === TAB 4: FIXED STARS & PARANS === */}
        {tab === 'stars' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--twk-gold)]">
                ★ Conjunções Ativas ({chart.fixedStarConjunctions.length})
              </span>
              <button
                onClick={onOpenFixedStarsTab}
                className="px-2 py-1 text-[11px] rounded bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] border border-[var(--twk-gold)]/40 hover:bg-[var(--twk-gold)] hover:text-[#0b0e14] transition-colors cursor-pointer font-medium"
              >
                Gerenciar Tabela / CSV / XLSX
              </button>
            </div>

            {chart.fixedStarConjunctions.length === 0 ? (
              <div className="twk-panel rounded-lg p-4 text-center text-[var(--twk-text-muted)]">
                Nenhuma estrela fixa da sua tabela está em conjunção dentro do Grau de Orbe configurado para este mapa.
              </div>
            ) : (
              <div className="space-y-1.5">
                {chart.fixedStarConjunctions.map((c) => (
                  <div
                    key={`${c.star.id}-${c.targetId}`}
                    onClick={() => onSelect({ kind: 'star', id: c.star.id })}
                    className={`twk-panel rounded-lg p-2.5 cursor-pointer hover:border-[var(--twk-gold)] transition-colors ${
                      c.multipleCount > 1 && c.isPredominant
                        ? 'border-l-2 border-l-amber-400'
                        : c.multipleCount > 1
                          ? 'opacity-80'
                          : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[var(--twk-gold)] font-semibold">★ {c.star.nome}</span>{' '}
                        <span className="text-[var(--twk-text-muted)]">({c.star.starId} · {c.star.constelacao})</span>
                        {typeof c.star.magnitude === 'number' && (
                          <span className="ml-1.5 font-mono-deg text-[10px] text-[var(--twk-text-muted)]">
                            mv {c.star.magnitude > 0 ? '+' : ''}
                            {c.star.magnitude.toFixed(2)}
                          </span>
                        )}
                      </div>
                      <span className="font-mono-deg text-[10.5px] px-1.5 py-0.5 rounded bg-[var(--twk-surface-3)] shrink-0 whitespace-nowrap">
                        {formatOrb(c.orb)} / {c.orbLimit.toFixed(2)}°
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
                      <span className="flex flex-wrap items-center gap-1 min-w-0">
                        <span>
                          ☌ <strong>{c.targetGlyph} {c.targetLabel}</strong>
                        </span>
                        <span className="text-[10px] uppercase px-1 rounded bg-[var(--twk-surface-3)] text-[var(--twk-text-muted)]">
                          {c.targetCategory === 'planet'
                            ? 'Planeta'
                            : c.targetCategory === 'cusp'
                              ? 'Cúspide'
                              : c.targetCategory === 'part'
                                ? 'Parte'
                                : c.targetCategory === 'node'
                                  ? 'Nodo'
                                  : 'Sizígia'}
                        </span>
                        {c.multipleCount > 1 && (
                          <span
                            className={`text-[9.5px] px-1.5 py-0.2 rounded font-semibold ${
                              c.isPredominant
                                ? 'bg-amber-500/25 border border-amber-400/50 text-amber-200'
                                : 'bg-[var(--twk-surface-3)] text-[var(--twk-text-muted)]'
                            }`}
                          >
                            {c.isPredominant ? `★ Predominante (${c.predominanceScore}pts)` : `Secundária (${c.predominanceScore}pts)`}
                          </span>
                        )}
                      </span>
                      <span className="font-mono-deg text-[var(--twk-text-muted)] shrink-0">
                        {c.starPosition.formattedAscii}
                      </span>
                    </div>
                    {c.predominanceReason && (
                      <div className="mt-1 text-[10px] text-[var(--twk-text-muted)] italic">
                        {c.predominanceReason}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Active Uranus & Neptune Moving Stars (Conjunct / Opposite Classical Planets) */}
            <div className="twk-panel rounded-lg p-2.5 border-l-2 border-l-sky-400">
              <div className="text-[10px] uppercase tracking-wider text-sky-400 mb-1">
                ♅ Urano & ♆ Netuno — Estrelas Fixas Moventes (Orbe {chart.settings.outerPlanetOrb ?? 2.0}°)
              </div>
              {chart.outerMovingStars.length === 0 ? (
                <div className="text-[11px] text-[var(--twk-text-muted)]">
                  Urano e Netuno não formam conjunção nem oposição a nenhum dos 7 planetas clássicos neste mapa (permanecem ocultos na roda).
                </div>
              ) : (
                <div className="space-y-1">
                  {chart.outerMovingStars.map((o, idx) => (
                    <div
                      key={idx}
                      onClick={() => onSelect({ kind: 'outer_star', id: o.planetId })}
                      className="flex justify-between items-center text-[11px] py-0.5 px-1 rounded hover:bg-[var(--twk-surface-3)] cursor-pointer"
                    >
                      <span>
                        <strong style={{ color: PLANETS[o.planetId].color }}>{o.glyph} {o.name}</strong>{' '}
                        {o.aspectType === 'conjunction' ? '☌ Conjunção' : '☍ Oposição'} {o.targetGlyph} {o.targetLabel}
                      </span>
                      <span className="font-mono-deg text-sky-300">{formatOrb(o.orb)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Parans Section */}
            <div className="twk-panel rounded-lg p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] mb-1.5">
                Parans (Estrelas × Planetas nos Ângulos Locais — {chart.parans.length})
              </div>
              {chart.parans.length === 0 ? (
                <div className="text-[11px] text-[var(--twk-text-muted)]">Nenhum paran dentro de 1°30'.</div>
              ) : (
                <div className="space-y-1 max-h-64 overflow-y-auto">
                  {chart.parans.map((pr, idx) => (
                    <div key={idx} className="text-[11px] flex justify-between py-0.5 border-b border-[var(--twk-border-subtle)]/40">
                      <span>
                        <strong className="text-[var(--twk-gold)]">{pr.star.nome}</strong> ({pr.starAngle}) ×{' '}
                        {PLANETS[pr.planetId].glyph} {pr.planetName} ({pr.planetAngle})
                      </span>
                      <span className="font-mono-deg text-[var(--twk-text-muted)]">{formatOrb(pr.orbDegrees)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* === TAB 5: ARABIC PARTS / LOTS === */}
        {tab === 'parts' && (
          <div className="space-y-3">
            <div className="twk-panel rounded-lg overflow-hidden">
              <table className="w-full text-[11px]">
                <thead>
                  <tr className="text-[var(--twk-text-muted)] border-b border-[var(--twk-border-subtle)]">
                    <th className="text-left py-1.5 px-2">Parte / Lote</th>
                    <th className="text-left py-1.5 px-1">Posição</th>
                    <th className="text-center py-1.5 px-1">Casa</th>
                    <th className="text-right py-1.5 px-2">Reg.</th>
                  </tr>
                </thead>
                <tbody>
                  {chart.parts.map((pt) => (
                    <tr key={pt.definition.id} className="border-b border-[var(--twk-border-subtle)]/50 hover:bg-[var(--twk-surface-3)]">
                      <td className="py-1 px-2 font-medium flex items-center justify-between gap-1">
                        <span>{pt.definition.name}</span>
                        {pt.definition.isCustom && (
                          <button
                            onClick={() => onDeleteCustomPart(pt.definition.id)}
                            className="text-rose-400 hover:text-rose-300 text-[10px] cursor-pointer"
                            title="Remover parte customizada"
                          >
                            ✕
                          </button>
                        )}
                      </td>
                      <td className="py-1 px-1 font-mono-deg">{pt.position.formatted}</td>
                      <td className="py-1 px-1 text-center font-mono-deg text-[var(--twk-text-muted)]">{pt.house}</td>
                      <td className="py-1 px-2 text-right">{PLANETS[pt.ruler].glyph}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Custom Arabic Part Creator */}
            <form onSubmit={handleCreatePart} className="twk-panel rounded-lg p-2.5 space-y-2">
              <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)]">
                + Criar Parte Árabe Personalizada (A + B − C)
              </div>
              <input
                type="text"
                placeholder="Nome da Parte (ex: Parte da Vocação)"
                value={newPartName}
                onChange={(e) => setNewPartName(e.target.value)}
                className="w-full px-2 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] text-xs"
              />
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { lbl: 'A', val: newPartA, set: setNewPartA },
                  { lbl: 'B', val: newPartB, set: setNewPartB },
                  { lbl: 'C', val: newPartC, set: setNewPartC },
                ].map((f) => (
                  <label key={f.lbl} className="text-[10px] text-[var(--twk-text-muted)]">
                    Ponto {f.lbl}
                    <select
                      value={f.val}
                      onChange={(e) => f.set(e.target.value)}
                      className="w-full mt-0.5 px-1.5 py-1 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] text-[11px] text-[var(--twk-text)]"
                    >
                      <option value="asc">Ascendente</option>
                      <option value="mc">Meio do Céu</option>
                      <option value="sun">Sol</option>
                      <option value="moon">Lua</option>
                      <option value="mercury">Mercúrio</option>
                      <option value="venus">Vênus</option>
                      <option value="mars">Marte</option>
                      <option value="jupiter">Júpiter</option>
                      <option value="saturn">Saturno</option>
                      <option value="fortune">Fortuna</option>
                      <option value="spirit">Espírito</option>
                      <option value="cusp2">Cúspide 2</option>
                      <option value="cusp7">Cúspide 7</option>
                      <option value="cusp8">Cúspide 8</option>
                      <option value="cusp10">Cúspide 10</option>
                    </select>
                  </label>
                ))}
              </div>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                  <input type="checkbox" checked={newPartRev} onChange={(e) => setNewPartRev(e.target.checked)} />
                  Inverter em mapa noturno
                </label>
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold text-xs cursor-pointer"
                >
                  Adicionar
                </button>
              </div>
            </form>
          </div>
        )}

        {/* === TAB 6: ADVANCED FORECASTING & TIME LORDS === */}
        {tab === 'forecasts' && (
          <div className="space-y-3">
            {/* Sub-tab pills */}
            <div className="flex flex-wrap gap-1">
              {(
                [
                  ['profections', 'Profecções'],
                  ['firdaria', 'Firdaria'],
                  ['zr', 'Lib. Zodiacal'],
                  ['directions', 'Dir. Primárias'],
                  ['circumambulations', 'Termos (Divisor)'],
                  ['returns', 'Revoluções'],
                  ['almuten', 'Almuten/Hyleg'],
                  ['decennials', 'Decênios'],
                  ['rectification', 'Retificação'],
                ] as Array<[ForecastSubTab, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setForecastSub(id)}
                  className={`px-2 py-1 rounded text-[11px] cursor-pointer transition-colors ${
                    forecastSub === id
                      ? 'bg-[var(--twk-gold)] text-[#0b0e14] font-semibold'
                      : 'bg-[var(--twk-surface-2)] text-[var(--twk-text-muted)] hover:text-[var(--twk-text)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* 6.1 PROFECTIONS */}
            {forecastSub === 'profections' && (
              <div className="space-y-2.5">
                <div className="twk-panel rounded-lg p-2.5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold">Profecção Anual — Idade: {selectedAge} anos</span>
                    <input
                      type="number"
                      min={0}
                      max={96}
                      value={selectedAge}
                      onChange={(e) => setSelectedAge(Math.max(0, Math.min(96, Number(e.target.value) || 0)))}
                      className="w-16 px-2 py-0.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] font-mono-deg text-center"
                    />
                  </div>
                  {activeProfection && (
                    <div className="space-y-1 text-[11px]">
                      <div>
                        Período: <span className="font-mono-deg">{fmtDate(activeProfection.startDate)} → {fmtDate(activeProfection.endDate)}</span>
                      </div>
                      <div>
                        Casa Ativada: <strong className="text-[var(--twk-gold)]">Casa {activeProfection.houseNumber} ({SIGNS[activeProfection.signIndex].glyph} {SIGNS[activeProfection.signIndex].namePt})</strong>
                      </div>
                      <div>
                        Senhor do Ano:{' '}
                        <strong style={{ color: PLANETS[activeProfection.lordOfYear].color }}>
                          {PLANETS[activeProfection.lordOfYear].glyph} {PLANETS[activeProfection.lordOfYear].namePt}
                        </strong>
                      </div>
                      {activeProfection.activatedPlanets.length > 0 && (
                        <div>
                          Planetas natais no signo:{' '}
                          {activeProfection.activatedPlanets.map((id) => `${PLANETS[id].glyph} ${PLANETS[id].namePt}`).join(', ')}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Monthly Profections */}
                <div className="twk-panel rounded-lg p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] mb-1.5">
                    Profecções Mensais (Idade {selectedAge})
                  </div>
                  <div className="space-y-1">
                    {monthlyProfections.map((m) => (
                      <div key={m.monthIndex} className="flex justify-between text-[11px] py-0.5 border-b border-[var(--twk-border-subtle)]/40">
                        <span>
                          Mês {m.monthIndex}: {SIGNS[m.signIndex].glyph} {SIGNS[m.signIndex].namePt} ({PLANETS[m.ruler].glyph})
                        </span>
                        <span className="font-mono-deg text-[var(--twk-text-muted)]">{fmtDate(m.startDate)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 6.2 FIRDARIA */}
            {forecastSub === 'firdaria' && (
              <div className="space-y-2">
                <div className="text-[11px] text-[var(--twk-text-muted)]">
                  Ordem {chart.sect === 'diurnal' ? 'Diurna' : `Noturna (${chart.settings.firdariaNocturnalMode === 'abumashar' ? "Abu Ma'shar" : 'Bonatti / Al-Biruni'})`}
                </div>
                {firdaria.slice(0, 12).map((fp, idx) => (
                  <details key={idx} className="twk-panel rounded-lg p-2">
                    <summary className="cursor-pointer flex justify-between items-center font-medium">
                      <span>
                        <span style={{ color: PLANETS[fp.ruler].color }}>{PLANETS[fp.ruler].glyph}</span>{' '}
                        {PLANETS[fp.ruler].namePt} ({fp.years} anos)
                      </span>
                      <span className="font-mono-deg text-[11px] text-[var(--twk-text-muted)]">
                        {fmtDate(fp.startDate)} – {fmtDate(fp.endDate)}
                      </span>
                    </summary>
                    {fp.subPeriods.length > 0 && (
                      <div className="mt-2 pl-3 space-y-1 border-l border-[var(--twk-border)]">
                        {fp.subPeriods.map((sp, sIdx) => (
                          <div key={sIdx} className="flex justify-between text-[11px]">
                            <span>
                              {PLANETS[fp.ruler].glyph} / <strong style={{ color: PLANETS[sp.ruler].color }}>{PLANETS[sp.ruler].glyph} {PLANETS[sp.ruler].namePt}</strong>
                            </span>
                            <span className="font-mono-deg text-[var(--twk-text-muted)]">{fmtDate(sp.startDate)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </details>
                ))}
              </div>
            )}

            {/* 6.3 ZODIACAL RELEASING (L1 - L4) */}
            {forecastSub === 'zr' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[var(--twk-text-muted)]">Lote inicial:</span>
                  <select
                    value={zrLotId}
                    onChange={(e) => {
                      setZrLotId(e.target.value);
                      setSelectedZrL1(null);
                      setSelectedZrL2(null);
                      setSelectedZrL3(null);
                    }}
                    className="px-2 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-xs"
                  >
                    <option value="spirit">Parte do Espírito (Carreira/Ações)</option>
                    <option value="fortune">Parte da Fortuna (Corpo/Circunstâncias)</option>
                    <option value="eros">Parte de Eros (Relacionamentos)</option>
                  </select>
                </div>

                <div className="twk-panel rounded-lg p-2">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] mb-1">Nível 1 (L1) — Clique para expandir L2</div>
                  <div className="space-y-1">
                    {zrL1.map((p, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          setSelectedZrL1(p);
                          setSelectedZrL2(null);
                          setSelectedZrL3(null);
                        }}
                        className={`w-full text-left px-2 py-1 rounded flex justify-between items-center text-[11px] cursor-pointer ${
                          selectedZrL1 === p ? 'bg-[var(--twk-gold-soft)] border border-[var(--twk-gold)]' : 'hover:bg-[var(--twk-surface-3)]'
                        }`}
                      >
                        <span>
                          {SIGNS[p.signIndex].glyph} {SIGNS[p.signIndex].namePt} ({p.yearsOrDays}a)
                          {p.isPeak && <span className="ml-1.5 px-1 rounded bg-amber-500/20 text-amber-300 text-[9px]">PICO</span>}
                        </span>
                        <span className="font-mono-deg text-[var(--twk-text-muted)]">{fmtDate(p.startDate)} – {fmtDate(p.endDate)}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {zrL2.length > 0 && (
                  <div className="twk-panel rounded-lg p-2">
                    <div className="text-[10px] uppercase tracking-wider text-sky-400 mb-1">
                      Nível 2 (L2 dentro de {SIGNS[selectedZrL1!.signIndex].namePt}) — Clique para L3
                    </div>
                    <div className="space-y-0.5 max-h-48 overflow-y-auto">
                      {zrL2.map((p, idx) => (
                        <button
                          key={idx}
                          onClick={() => {
                            setSelectedZrL2(p);
                            setSelectedZrL3(null);
                          }}
                          className={`w-full text-left px-2 py-1 rounded flex justify-between items-center text-[11px] cursor-pointer ${
                            selectedZrL2 === p ? 'bg-sky-500/20' : 'hover:bg-[var(--twk-surface-3)]'
                          }`}
                        >
                          <span>
                            {SIGNS[p.signIndex].glyph} {SIGNS[p.signIndex].namePt}
                            {p.isLoosingOfBond && <span className="ml-1 px-1 rounded bg-rose-500/25 text-rose-300 text-[9px] font-bold">LB</span>}
                            {p.isPeak && <span className="ml-1 px-1 rounded bg-amber-500/20 text-amber-300 text-[9px]">PICO</span>}
                          </span>
                          <span className="font-mono-deg text-[var(--twk-text-muted)]">{fmtDate(p.startDate)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {zrL3.length > 0 && (
                  <div className="twk-panel rounded-lg p-2">
                    <div className="text-[10px] uppercase tracking-wider text-emerald-400 mb-1">
                      Nível 3 (L3) — Clique para L4
                    </div>
                    <div className="space-y-0.5 max-h-40 overflow-y-auto">
                      {zrL3.map((p, idx) => (
                        <button
                          key={idx}
                          onClick={() => setSelectedZrL3(p)}
                          className={`w-full text-left px-2 py-0.5 rounded flex justify-between text-[11px] cursor-pointer ${
                            selectedZrL3 === p ? 'bg-emerald-500/20' : 'hover:bg-[var(--twk-surface-3)]'
                          }`}
                        >
                          <span>
                            {SIGNS[p.signIndex].glyph} {SIGNS[p.signIndex].namePt}
                            {p.isLoosingOfBond && <span className="ml-1 text-rose-400 font-bold">LB</span>}
                            {p.isPeak && <span className="ml-1 text-amber-300">★</span>}
                          </span>
                          <span className="font-mono-deg text-[var(--twk-text-muted)]">{fmtDate(p.startDate)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {zrL4.length > 0 && (
                  <div className="twk-panel rounded-lg p-2">
                    <div className="text-[10px] uppercase tracking-wider text-purple-400 mb-1">Nível 4 (L4)</div>
                    <div className="space-y-0.5 max-h-36 overflow-y-auto">
                      {zrL4.map((p, idx) => (
                        <div key={idx} className="flex justify-between text-[10.5px] px-1">
                          <span>{SIGNS[p.signIndex].glyph} {SIGNS[p.signIndex].namePt}{p.isLoosingOfBond ? ' [LB]' : ''}</span>
                          <span className="font-mono-deg text-[var(--twk-text-muted)]">{fmtDate(p.startDate)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 6.4 PRIMARY DIRECTIONS */}
            {forecastSub === 'directions' && (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-1.5">
                  <select
                    value={dirMethod}
                    onChange={(e) => setDirMethod(e.target.value as DirectionMethod)}
                    className="px-1.5 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[11px]"
                  >
                    <option value="regiomontanus">Regiomontanus</option>
                    <option value="placidus">Placidus</option>
                    <option value="campanus">Campanus</option>
                    <option value="zodiacal">Zodiacal</option>
                  </select>
                  <select
                    value={dirKey}
                    onChange={(e) => setDirKey(e.target.value as DirectionTimeKey)}
                    className="px-1.5 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[11px]"
                  >
                    <option value="naibod">Chave Naibod</option>
                    <option value="ptolemy">Ptolomeu (1°)</option>
                    <option value="cardan">Cardan</option>
                    <option value="solar_arc">Arco Solar</option>
                  </select>
                  <select
                    value={dirFilter}
                    onChange={(e) => setDirFilter(e.target.value as 'all' | 'direct' | 'converse')}
                    className="px-1.5 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[11px]"
                  >
                    <option value="direct">Diretas</option>
                    <option value="converse">Conversas</option>
                    <option value="all">Todas</option>
                  </select>
                </div>

                <div className="twk-panel rounded-lg max-h-[380px] overflow-y-auto">
                  <table className="w-full text-[11px]">
                    <thead className="sticky top-0 bg-[var(--twk-surface-2)]">
                      <tr className="text-[var(--twk-text-muted)] border-b border-[var(--twk-border)]">
                        <th className="text-left py-1 px-2">Sig → Prom</th>
                        <th className="text-right py-1 px-1">Arco</th>
                        <th className="text-right py-1 px-2">Data</th>
                      </tr>
                    </thead>
                    <tbody>
                      {primaryDirections
                        .filter((d) => dirFilter === 'all' || d.direction === dirFilter)
                        .slice(0, 80)
                        .map((d, i) => (
                          <tr key={i} className="border-b border-[var(--twk-border-subtle)]/40">
                            <td className="py-1 px-2">
                              <span className="font-medium">{d.significator}</span> → {d.aspectLabel} {d.promissor}
                              {d.direction === 'converse' && <span className="ml-1 text-[9px] text-sky-400">(C)</span>}
                            </td>
                            <td className="py-1 px-1 text-right font-mono-deg text-[var(--twk-text-muted)]">
                              {d.arcDegrees.toFixed(1)}°
                            </td>
                            <td className="py-1 px-2 text-right font-mono-deg whitespace-nowrap">
                              {fmtDate(d.exactDate)} ({d.ageYears.toFixed(1)}a)
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 6.5 CIRCUMAMBULATIONS (DISTRIBUTIONS THROUGH THE TERMS) */}
            {forecastSub === 'circumambulations' && (
              <div className="space-y-1.5">
                <div className="text-[11px] text-[var(--twk-text-muted)]">
                  Distribuições do Ascendente pelos Termos (Divisor & Participantes):
                </div>
                {circumambulations.map((c, idx) => (
                  <div key={idx} className="twk-panel rounded-lg p-2 text-[11px]">
                    <div className="flex justify-between font-medium">
                      <span>
                        Divisor: <strong style={{ color: PLANETS[c.boundLord].color }}>{PLANETS[c.boundLord].glyph} {PLANETS[c.boundLord].namePt}</strong>{' '}
                        ({SIGNS[c.signIndex].glyph} {c.startDeg.toFixed(1)}°–{c.endDeg}°)
                      </span>
                      <span className="font-mono-deg text-[var(--twk-text-muted)]">
                        {c.startAge.toFixed(1)}–{c.endAge.toFixed(1)}a
                      </span>
                    </div>
                    <div className="text-[10.5px] text-[var(--twk-text-muted)] font-mono-deg">
                      {fmtDate(c.startDate)} → {fmtDate(c.endDate)}
                    </div>
                    {c.participants.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {c.participants.map((p, i) => (
                          <span key={i} className="px-1.5 py-0.5 rounded bg-[var(--twk-surface-3)] text-[10px]">
                            {p}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* 6.6 SOLAR & LUNAR RETURNS */}
            {forecastSub === 'returns' && (
              <div className="space-y-2.5">
                <div className="twk-panel rounded-lg p-3 space-y-2">
                  <div className="font-semibold text-[var(--twk-gold)]">Revolução Solar</div>
                  <div className="flex items-center gap-2">
                    <label className="text-[11px]">Ano:</label>
                    <input
                      type="number"
                      value={returnYear}
                      onChange={(e) => setReturnYear(Number(e.target.value) || new Date().getFullYear())}
                      className="w-24 px-2 py-1 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] font-mono-deg"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      disabled={returnBusy}
                      onClick={() => handleOpenSolarReturn(true)}
                      className="flex-1 py-1.5 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold text-xs cursor-pointer disabled:opacity-50"
                    >
                      Abrir em Bi-Roda
                    </button>
                    <button
                      disabled={returnBusy}
                      onClick={() => handleOpenSolarReturn(false)}
                      className="flex-1 py-1.5 rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] hover:border-[var(--twk-gold)] text-xs cursor-pointer"
                    >
                      Abrir em Nova Aba
                    </button>
                  </div>
                  <button
                    onClick={onOpenSolarReturnTab}
                    className="w-full py-1.5 rounded bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] border border-[var(--twk-gold)]/40 text-xs font-medium cursor-pointer"
                  >
                    Abrir Painel Completo (Idade · Profecção · Cronocrator)
                  </button>
                </div>

                <div className="twk-panel rounded-lg p-3 space-y-2">
                  <div className="font-semibold text-sky-400">Revolução Lunar (Próxima)</div>
                  <div className="flex gap-2">
                    <button
                      disabled={returnBusy}
                      onClick={() => handleOpenLunarReturn(true)}
                      className="flex-1 py-1.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/40 font-semibold text-xs cursor-pointer"
                    >
                      Abrir em Bi-Roda
                    </button>
                    <button
                      disabled={returnBusy}
                      onClick={() => handleOpenLunarReturn(false)}
                      className="flex-1 py-1.5 rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] text-xs cursor-pointer"
                    >
                      Abrir em Nova Aba
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 6.7 ALMUTEN FIGURIS, HYLEG & ALCOCHODEN */}
            {forecastSub === 'almuten' && (
              <div className="space-y-2.5">
                <div className="twk-panel rounded-lg p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] mb-1">
                    Almuten Figuris (Método Ibn Ezra)
                  </div>
                  <div className="text-sm font-bold mb-2" style={{ color: PLANETS[almuten.winner].color }}>
                    Vencedor: {PLANETS[almuten.winner].glyph} {PLANETS[almuten.winner].namePt} ({almuten.totals[almuten.winner]} pts)
                  </div>
                  <table className="w-full text-[10.5px] font-mono-deg">
                    <thead>
                      <tr className="border-b border-[var(--twk-border)] text-[var(--twk-text-muted)]">
                        <th className="text-left py-1">Ponto</th>
                        {CLASSICAL_PLANETS.map((p) => (
                          <th key={p} className="text-center py-1">{PLANETS[p].glyph}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {almuten.breakdown.map((row, idx) => (
                        <tr key={idx} className="border-b border-[var(--twk-border-subtle)]/40">
                          <td className="py-1 font-sans">{row.pointName}</td>
                          {CLASSICAL_PLANETS.map((p) => (
                            <td key={p} className="text-center py-1">{row.scores[p] || '·'}</td>
                          ))}
                        </tr>
                      ))}
                      <tr className="font-bold text-[var(--twk-gold)]">
                        <td className="py-1 font-sans">TOTAL</td>
                        {CLASSICAL_PLANETS.map((p) => (
                          <td key={p} className="text-center py-1">{almuten.totals[p]}</td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="twk-panel rounded-lg p-2.5 space-y-1.5 text-[11px]">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)]">Hyleg & Alcochoden</div>
                  <div>
                    <strong>Hyleg:</strong> {almuten.hylegCandidate.point} —{' '}
                    <span className="text-[var(--twk-text-muted)]">{almuten.hylegCandidate.reason}</span>
                  </div>
                  <div>
                    <strong>Alcochoden:</strong>{' '}
                    <span style={{ color: PLANETS[almuten.alcochodenCandidate.planet].color }}>
                      {PLANETS[almuten.alcochodenCandidate.planet].glyph} {PLANETS[almuten.alcochodenCandidate.planet].namePt}
                    </span>{' '}
                    (Anos Menores: {almuten.alcochodenCandidate.years.lesser} · Médios: {almuten.alcochodenCandidate.years.middle} · Maiores: {almuten.alcochodenCandidate.years.greater})
                  </div>
                  <div className="text-[var(--twk-text-muted)]">{almuten.alcochodenCandidate.reason}</div>
                </div>
              </div>
            )}

            {/* 6.8 DECENNIALS */}
            {forecastSub === 'decennials' && (
              <div className="space-y-1.5">
                <div className="text-[11px] text-[var(--twk-text-muted)]">
                  Decênios (Firmicus / Valens — 10 anos e 9 meses por período):
                </div>
                {decennials.map((d, idx) => (
                  <details key={idx} className="twk-panel rounded-lg p-2">
                    <summary className="cursor-pointer flex justify-between font-medium">
                      <span style={{ color: PLANETS[d.majorRuler].color }}>
                        {PLANETS[d.majorRuler].glyph} {PLANETS[d.majorRuler].namePt}
                      </span>
                      <span className="font-mono-deg text-[11px] text-[var(--twk-text-muted)]">
                        {fmtDate(d.startDate)} – {fmtDate(d.endDate)}
                      </span>
                    </summary>
                    <div className="mt-1.5 pl-3 border-l border-[var(--twk-border)] space-y-0.5">
                      {d.subPeriods.map((sp, j) => (
                        <div key={j} className="flex justify-between text-[11px]">
                          <span>
                            {PLANETS[d.majorRuler].glyph} / {PLANETS[sp.minorRuler].glyph} {PLANETS[sp.minorRuler].namePt}
                          </span>
                          <span className="font-mono-deg text-[var(--twk-text-muted)]">{fmtDate(sp.startDate)}</span>
                        </div>
                      ))}
                    </div>
                  </details>
                ))}
              </div>
            )}

            {/* 6.9 RECTIFICATION (Minute-Level Interactive Control + Animodar & Trutina Hermetis) */}
            {forecastSub === 'rectification' && (
              <div className="space-y-2.5 text-[11px]">
                {/* Minute-Level Rectification Workbench */}
                <div className="twk-panel rounded-lg p-3 border-l-2 border-l-[var(--twk-gold)] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
                      Retificação Minuto a Minuto
                    </span>
                    <span className="font-mono-deg font-bold text-xs">
                      {String(chart.input.hour).padStart(2, '0')}:{String(chart.input.minute).padStart(2, '0')}:{String(chart.input.second).padStart(2, '0')}
                    </span>
                  </div>

                  {/* Live Angles Readout */}
                  <div className="grid grid-cols-2 gap-2 font-mono-deg bg-[var(--twk-surface)] rounded p-2">
                    <div>
                      <span className="text-[var(--twk-gold)]">ASC:</span> {chart.ascendant.formatted}
                    </div>
                    <div>
                      <span className="text-[var(--twk-gold)]">MC:</span> {chart.midheaven.formatted}
                    </div>
                  </div>

                  {/* Quick Minute & Second Stepper Buttons */}
                  <div className="flex flex-wrap gap-1 justify-between">
                    {[-15, -5, -1, 1, 5, 15].map((delta) => (
                      <button
                        key={delta}
                        onClick={() => {
                          if (!rectBaseline) setRectBaseline(chart.input);
                          setRectOffsetMin((m) => m + delta);
                          onChangeChartTime(shiftChartMinutes(chart.input, delta));
                        }}
                        className={`flex-1 py-1 rounded font-mono-deg cursor-pointer border text-[11px] ${
                          Math.abs(delta) === 1
                            ? 'bg-[var(--twk-gold-soft)] border-[var(--twk-gold)]/50 text-[var(--twk-gold)] font-semibold'
                            : 'bg-[var(--twk-surface)] border-[var(--twk-border)] hover:border-[var(--twk-gold)]'
                        }`}
                      >
                        {delta > 0 ? `+${delta}m` : `${delta}m`}
                      </button>
                    ))}
                  </div>

                  {/* Fine Second Trim + Direct Minute Input */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onChangeChartTime(shiftChartSeconds(chart.input, -15))}
                        className="px-2 py-0.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] font-mono-deg text-[10px] cursor-pointer"
                      >
                        −15s
                      </button>
                      <button
                        onClick={() => onChangeChartTime(shiftChartSeconds(chart.input, 15))}
                        className="px-2 py-0.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] font-mono-deg text-[10px] cursor-pointer"
                      >
                        +15s
                      </button>
                    </div>
                    <label className="flex items-center gap-1 text-[10.5px] text-[var(--twk-text-muted)]">
                      Ajuste direto:
                      <input
                        type="time"
                        step={60}
                        value={`${String(chart.input.hour).padStart(2, '0')}:${String(chart.input.minute).padStart(2, '0')}`}
                        onChange={(e) => {
                          const [hh, mm] = e.target.value.split(':').map(Number);
                          if (Number.isFinite(hh) && Number.isFinite(mm)) {
                            if (!rectBaseline) setRectBaseline(chart.input);
                            onChangeChartTime({ ...chart.input, hour: hh, minute: mm, second: 0 });
                          }
                        }}
                        className="px-1.5 py-0.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] font-mono-deg text-[var(--twk-text)]"
                      />
                    </label>
                  </div>

                  {/* Smooth Minute-by-Minute Slider (-60m .. +60m) */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] text-[var(--twk-text-muted)] font-mono-deg">
                      <span>−60 min</span>
                      <span className="text-[var(--twk-gold)]">
                        Deslocamento: {rectOffsetMin >= 0 ? `+${rectOffsetMin}` : rectOffsetMin} min
                      </span>
                      <span>+60 min</span>
                    </div>
                    <input
                      type="range"
                      min={-60}
                      max={60}
                      step={1}
                      value={Math.max(-60, Math.min(60, rectOffsetMin))}
                      onChange={(e) => {
                        const base = rectBaseline ?? chart.input;
                        if (!rectBaseline) setRectBaseline(base);
                        const nextOffset = Number(e.target.value);
                        setRectOffsetMin(nextOffset);
                        onChangeChartTime(shiftChartMinutes(base, nextOffset));
                      }}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>

                  {/* Save / Reset */}
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={async () => {
                        await onSaveRectifiedChart();
                        setRectBaseline(chart.input);
                        setRectOffsetMin(0);
                        setRectSavedMsg('Hora retificada salva na sua conta!');
                        setTimeout(() => setRectSavedMsg(null), 2500);
                      }}
                      className="flex-1 py-1.5 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold cursor-pointer"
                    >
                      Salvar Hora Retificada
                    </button>
                    {rectBaseline && (
                      <button
                        onClick={() => {
                          onChangeChartTime(rectBaseline);
                          setRectOffsetMin(0);
                        }}
                        className="px-2.5 py-1.5 rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] cursor-pointer"
                      >
                        Restaurar
                      </button>
                    )}
                  </div>
                  {rectSavedMsg && (
                    <div className="text-emerald-400 text-[10.5px] font-medium">{rectSavedMsg}</div>
                  )}
                </div>

                {/* Animodar of Ptolemy */}
                <div className="twk-panel rounded-lg p-2.5 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)]">
                      Animodar de Ptolomeu
                    </span>
                    <span
                      className={`font-mono-deg text-[10px] px-1.5 py-0.5 rounded ${
                        rectification.animodar.diffDegrees <= 0.35
                          ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                          : 'bg-[var(--twk-surface-3)] text-[var(--twk-text-muted)]'
                      }`}
                    >
                      Δ {rectification.animodar.diffDegrees.toFixed(2)}° ({rectification.animodar.suggestedAngle})
                    </span>
                  </div>
                  <p className="text-[var(--twk-text-muted)] leading-relaxed">{rectification.animodar.explanation}</p>
                  <div className="font-mono-deg pt-1">
                    Almuten Sizígia: {PLANETS[rectification.animodar.syzygyRuler].glyph} ({rectification.animodar.rulerDegreeInSign.toFixed(2)}°) ·
                    ASC: {rectification.animodar.ascDegreeInSign.toFixed(2)}° · MC: {rectification.animodar.mcDegreeInSign.toFixed(2)}°
                  </div>
                </div>

                {/* Trutina Hermetis */}
                <div className="twk-panel rounded-lg p-2.5 space-y-1">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)]">
                    Trutina de Hermes
                  </div>
                  <p className="text-[var(--twk-text-muted)] leading-relaxed">{rectification.trutinaHermetis.explanation}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
