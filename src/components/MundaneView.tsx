import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  loadFullOfflineAtlas,
  searchOfflineCities,
  WORLD_CAPITALS,
  type CapitalEntry,
} from '../data/cities';
import { PLANETS, SIGNS } from '../engine/constants';
import {
  computeBonattiMundaneYear,
  computeEclipsesForYear,
  computeGreatConjunctions,
  type BonattiMundaneReport,
  type EclipseEvent,
} from '../engine/returnsAndMundane';
import type {
  ArabicPartDefinition,
  CalculatedChart,
  ChartInput,
  ChartSettings,
  FixedStarEntry,
  ZodiacPosition,
} from '../engine/types';
import { ChartWheel, type WheelSelection } from './ChartWheel';

interface MundaneViewProps {
  chart: CalculatedChart;
  settings: ChartSettings;
  fixedStars: FixedStarEntry[];
  customParts: ArabicPartDefinition[];
  theme: 'dark' | 'light';
  onOpenChart: (input: ChartInput) => void;
  onSaveChartToAccount: (input: ChartInput) => Promise<void>;
}

export const MundaneView: React.FC<MundaneViewProps> = ({
  chart,
  settings,
  fixedStars,
  customParts,
  theme,
  onOpenChart,
  onSaveChartToAccount,
}) => {
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [capital, setCapital] = useState<CapitalEntry>(WORLD_CAPITALS[0]); // Brasil — Brasília
  const [customCityQuery, setCustomCityQuery] = useState('');
  const [showCustomCities, setShowCustomCities] = useState(false);
  const [atlasCount, setAtlasCount] = useState(0);
  const [bonatti, setBonatti] = useState<BonattiMundaneReport | null>(null);
  const customCityBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    loadFullOfflineAtlas().then((l) => setAtlasCount(l.length));
  }, []);

  useEffect(() => {
    if (!showCustomCities) return;
    const onDown = (e: MouseEvent) => {
      if (customCityBoxRef.current && !customCityBoxRef.current.contains(e.target as Node)) {
        setShowCustomCities(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [showCustomCities]);

  const customCityMatches = useMemo(() => {
    void atlasCount;
    return customCityQuery.trim().length >= 2 ? searchOfflineCities(customCityQuery).slice(0, 8) : [];
  }, [customCityQuery, atlasCount]);
  const [selection, setSelection] = useState<WheelSelection | null>(null);
  const [eclipses, setEclipses] = useState<EclipseEvent[]>([]);
  const [greatConj, setGreatConj] = useState<
    Array<{ year: number; date: Date; jdUt: number; position: ZodiacPosition }>
  >([]);
  const [loading, setLoading] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      computeBonattiMundaneYear(year, capital, settings, fixedStars, customParts),
      computeEclipsesForYear(year),
      computeGreatConjunctions(Math.max(1800, year - 60), Math.min(2390, year + 60)),
    ])
      .then(([bon, e, gc]) => {
        if (!active) return;
        setBonatti(bon);
        setEclipses(e);
        setGreatConj(gc);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [year, capital, settings, fixedStars, customParts]);

  const openFromDate = (date: Date, title: string) => {
    const offset = capital.defaultUtcOffset;
    const local = new Date(date.getTime() + offset * 3600000);
    onOpenChart({
      name: title,
      category: 'mundane',
      year: local.getUTCFullYear(),
      month: local.getUTCMonth() + 1,
      day: local.getUTCDate(),
      hour: local.getUTCHours(),
      minute: local.getUTCMinutes(),
      second: local.getUTCSeconds(),
      utcOffsetHours: offset,
      timezone: capital.timezone,
      locationName: `${capital.capital} — ${capital.country}`,
      latitude: capital.latitude,
      longitude: capital.longitude,
      calendar: 'gregorian',
    });
  };

  const handleSaveBonatti = async () => {
    if (!bonatti) return;
    await onSaveChartToAccount(bonatti.ariesIngressInput);
    setSavedMsg(`Mapa Mundano de ${bonatti.capital.country} (${bonatti.year}) salvo na sua conta!`);
    setTimeout(() => setSavedMsg(null), 3500);
  };

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--twk-gold)]">
            Astrologia Mundana — Método de Guido Bonatti (Ingresso em 0°00'00" ♈)
          </h2>
          <p className="text-xs text-[var(--twk-text-muted)]">
            Levanta as casas para a <strong>Capital do País</strong> no instante EXATO em que o Sol entra em 0°00'00" de Áries, aplicando as regras do <em>Liber Astronomiae</em>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1.5">
            <span className="text-[var(--twk-text-muted)]">País / Capital:</span>
            <select
              value={WORLD_CAPITALS.some((c) => c.capital === capital.capital) ? capital.country : '__custom__'}
              onChange={(e) => {
                const found = WORLD_CAPITALS.find((c) => c.country === e.target.value);
                if (found) setCapital(found);
              }}
              className="px-2.5 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
            >
              {WORLD_CAPITALS.map((c) => (
                <option key={c.country} value={c.country}>
                  {c.country} — {c.capital}
                </option>
              ))}
              {!WORLD_CAPITALS.some((c) => c.capital === capital.capital) && (
                <option value="__custom__">{capital.country} — {capital.capital}</option>
              )}
            </select>
          </label>

          <div ref={customCityBoxRef} className="relative">
            <input
              type="text"
              placeholder="Ou buscar outra cidade..."
              value={customCityQuery}
              onFocus={() => setShowCustomCities(true)}
              onChange={(e) => {
                setCustomCityQuery(e.target.value);
                setShowCustomCities(true);
              }}
              className="w-44 px-2.5 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
            />
            {showCustomCities && customCityMatches.length > 0 && (
              <div className="absolute right-0 mt-1 w-64 max-h-48 overflow-y-auto rounded-lg twk-card shadow-xl z-30">
                {customCityMatches.map((c, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setCapital({
                        country: c.country,
                        capital: c.region ? `${c.name}, ${c.region}` : c.name,
                        latitude: c.latitude,
                        longitude: c.longitude,
                        timezone: c.timezone,
                        defaultUtcOffset: c.defaultUtcOffset,
                      });
                      setCustomCityQuery('');
                      setShowCustomCities(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 hover:bg-[var(--twk-surface-3)] cursor-pointer text-[11px]"
                  >
                    {c.name}{c.region ? `, ${c.region}` : ''} — {c.country}
                  </button>
                ))}
              </div>
            )}
          </div>

          <label className="flex items-center gap-1.5">
            <span className="text-[var(--twk-text-muted)]">Ano:</span>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(Number(e.target.value) || new Date().getFullYear())}
              className="w-20 px-2 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-gold)]/50 font-mono-deg text-center font-semibold"
            />
          </label>
        </div>
      </div>

      {savedMsg && (
        <div className="px-3 py-1.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs">
          {savedMsg}
        </div>
      )}
      {loading && <div className="text-xs text-[var(--twk-text-muted)]">Calculando Revolução do Ano Mundano (Bonatti)...</div>}

      {/* === GUIDO BONATTI MUNDANE YEAR HERO PANEL === */}
      {bonatti && (
        <div className="twk-card rounded-xl p-4 grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Live Wheel of 0° Aries Ingress for the Country Capital */}
          <div className="xl:col-span-6 min-h-[420px] flex items-center justify-center">
            <ChartWheel
              chart={bonatti.ariesIngressChart}
              selection={selection}
              onSelect={setSelection}
              theme={theme}
            />
          </div>

          {/* Bonatti Traditional Breakdown */}
          <div className="xl:col-span-6 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)]">
                  Revolução do Ano Mundano {bonatti.year} — {bonatti.capital.country}
                </div>
                <div className="text-sm font-bold">
                  Capital: {bonatti.capital.capital} ({bonatti.capital.latitude.toFixed(2)}°, {bonatti.capital.longitude.toFixed(2)}°)
                </div>
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={handleSaveBonatti}
                  className="px-2.5 py-1.5 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold cursor-pointer"
                >
                  Salvar Mapa
                </button>
                <button
                  onClick={() => onOpenChart(bonatti.ariesIngressInput)}
                  className="px-2.5 py-1.5 rounded border border-[var(--twk-border)] bg-[var(--twk-surface-2)] hover:border-[var(--twk-gold)] cursor-pointer"
                >
                  Abrir em Aba
                </button>
              </div>
            </div>

            {/* Exact 0°00'00" Aries Timestamp */}
            <div className="twk-panel rounded-lg p-3 space-y-1">
              <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">
                Ingresso Exato do Sol em 0° 00' 00" de Áries (♈)
              </div>
              <div className="font-mono-deg text-sm font-bold text-[var(--twk-gold)]">
                {bonatti.exactLocalLabel}
              </div>
              <div className="font-mono-deg text-[11px] text-[var(--twk-text-muted)]">
                {bonatti.exactUtcLabel} · JD {bonatti.ariesIngressJdUt.toFixed(6)} · ASC {bonatti.ariesIngressChart.ascendant.formatted}
              </div>
            </div>

            {/* Bonatti Ascendant Modality Rule */}
            <div className="twk-panel rounded-lg p-3 border-l-2 border-l-[var(--twk-gold)] space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--twk-gold)]">
                  Regra de Validade de Guido Bonatti
                </span>
                <span className="px-2 py-0.5 rounded bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] font-semibold">
                  Validade: {bonatti.validityMonths} meses
                </span>
              </div>
              <p className="text-[11px] text-[var(--twk-text-muted)] leading-relaxed">
                {bonatti.bonattiValidityRule}
              </p>
            </div>

            {/* Lord of the Year & House Rulers */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <div className="twk-panel rounded-lg p-2.5">
                <div className="text-[10px] text-[var(--twk-text-muted)]">Senhor do Ano (Dominus)</div>
                <div className="font-bold text-sm mt-0.5" style={{ color: PLANETS[bonatti.lordOfYear].color }}>
                  {PLANETS[bonatti.lordOfYear].glyph} {PLANETS[bonatti.lordOfYear].namePt}
                </div>
                <div className="text-[10px] text-[var(--twk-text-muted)]">{bonatti.lordOfYearAlmutenScore} pts</div>
              </div>
              <div className="twk-panel rounded-lg p-2.5">
                <div className="text-[10px] text-[var(--twk-text-muted)]">Casa 1 (Povo / País)</div>
                <div className="font-semibold mt-0.5">
                  {SIGNS[bonatti.ariesIngressChart.ascendant.signIndex].glyph} Reg: {PLANETS[bonatti.ascRuler].glyph} {PLANETS[bonatti.ascRuler].namePt}
                </div>
              </div>
              <div className="twk-panel rounded-lg p-2.5">
                <div className="text-[10px] text-[var(--twk-text-muted)]">Casa 10 (Governo)</div>
                <div className="font-semibold mt-0.5">
                  {SIGNS[bonatti.ariesIngressChart.midheaven.signIndex].glyph} Reg: {PLANETS[bonatti.mcRuler].glyph} {PLANETS[bonatti.mcRuler].namePt}
                </div>
              </div>
            </div>

            {/* Traditional Key Points */}
            <div className="twk-panel rounded-lg p-3 space-y-1">
              <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">
                Características Tradicionais do Ano
              </div>
              <ul className="space-y-1 text-[11px] list-disc pl-4">
                {bonatti.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>

            {/* Required Ingresses & Pre-Ingressional Lunation Buttons */}
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">
                Mapas Exigidos pelo Método de Bonatti ({bonatti.year})
              </div>
              <div className="space-y-1">
                <div className="twk-panel rounded p-2 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-sky-400">
                      Lunação Pré-Ingressional ({bonatti.ariesIngressChart.syzygy.label})
                    </div>
                    <div className="text-[10.5px] font-mono-deg text-[var(--twk-text-muted)]">
                      {bonatti.ariesIngressChart.syzygy.position.formatted} · Casa {bonatti.ariesIngressChart.syzygy.house}
                    </div>
                  </div>
                  <button
                    onClick={() => onOpenChart(bonatti.preIngressLunationInput)}
                    className="px-2 py-1 rounded border border-sky-500/40 text-sky-400 hover:bg-sky-500/15 text-[11px] cursor-pointer"
                  >
                    Abrir Mapa
                  </button>
                </div>

                {bonatti.requiredIngresses.map((ing, i) => (
                  <div key={i} className="twk-panel rounded p-2 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-medium">{ing.name}</div>
                      <div className="text-[10.5px] font-mono-deg text-[var(--twk-text-muted)]">
                        {ing.exactLocalLabel}
                      </div>
                    </div>
                    <button
                      onClick={() => onOpenChart(ing.input)}
                      className="px-2 py-1 rounded border border-[var(--twk-border)] hover:border-[var(--twk-gold)] text-[11px] cursor-pointer"
                    >
                      Abrir Mapa
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Secondary Mundane Tools: Eclipses, Great Conjunctions & Planetary Hours */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Eclipses */}
        <div className="twk-card rounded-lg p-3 space-y-2">
          <div className="text-xs font-semibold text-[var(--twk-gold)]">
            Eclipses Solares & Lunares ({year})
          </div>
          <div className="space-y-1.5 text-xs">
            {eclipses.map((ev, i) => (
              <div key={i} className="twk-panel rounded p-2 flex items-center justify-between gap-2">
                <div>
                  <div className="font-medium">
                    {ev.kind === 'solar' ? '🌑 Solar' : '🌕 Lunar'} {ev.subtype} —{' '}
                    <span className="font-mono-deg text-[var(--twk-gold)]">{ev.position.formatted}</span>
                  </div>
                  <div className="text-[10.5px] text-[var(--twk-text-muted)] font-mono-deg">
                    {ev.date.toLocaleString('pt-BR')}
                  </div>
                </div>
                <button
                  onClick={() => openFromDate(ev.date, `Eclipse ${ev.kind === 'solar' ? 'Solar' : 'Lunar'} ${year} — ${capital.country}`)}
                  className="px-2 py-1 rounded border border-[var(--twk-border)] hover:border-[var(--twk-gold)] text-[11px] cursor-pointer"
                >
                  Mapa
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Great Conjunctions */}
        <div className="twk-card rounded-lg p-3 space-y-2">
          <div className="text-xs font-semibold text-[var(--twk-gold)]">
            Grandes Conjunções (♃ ☌ ♄)
          </div>
          <div className="space-y-1.5 text-xs">
            {greatConj.map((gc, i) => (
              <div key={i} className="twk-panel rounded p-2 flex items-center justify-between gap-2">
                <div>
                  <div className="font-medium">
                    ♃ ☌ ♄ ({gc.year}) — <span className="font-mono-deg text-[var(--twk-gold)]">{gc.position.formatted}</span>
                  </div>
                  <div className="text-[10.5px] text-[var(--twk-text-muted)] font-mono-deg">
                    {gc.date.toLocaleString('pt-BR')}
                  </div>
                </div>
                <button
                  onClick={() => openFromDate(gc.date, `Grande Conjunção ${gc.year} — ${capital.country}`)}
                  className="px-2 py-1 rounded border border-[var(--twk-border)] hover:border-[var(--twk-gold)] text-[11px] cursor-pointer"
                >
                  Mapa
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* 24 Planetary Hours */}
        <div className="twk-card rounded-lg p-3 space-y-2">
          <div className="text-xs font-semibold text-[var(--twk-gold)]">
            Horas Planetárias — Dia de {PLANETS[chart.planetaryHours.dayRuler].glyph} {PLANETS[chart.planetaryHours.dayRuler].namePt}
          </div>
          <div className="grid grid-cols-2 gap-1 max-h-64 overflow-y-auto text-[11px]">
            {chart.planetaryHours.hours.map((h, i) => (
              <div
                key={i}
                className={`px-2 py-1 rounded flex justify-between items-center ${
                  h.isCurrent
                    ? 'bg-[var(--twk-gold-soft)] border border-[var(--twk-gold)] font-semibold'
                    : 'bg-[var(--twk-surface-2)]'
                }`}
              >
                <span>
                  {h.isDay ? '☀' : '☾'} {h.number}ª{' '}
                  <span style={{ color: PLANETS[h.ruler].color }}>
                    {PLANETS[h.ruler].glyph}
                  </span>
                </span>
                <span className="font-mono-deg text-[10px] text-[var(--twk-text-muted)]">
                  {new Date(h.startIso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
