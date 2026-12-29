import React, { useEffect, useMemo, useState } from 'react';
import { computeTimezoneOffsetHours, loadFullOfflineAtlas, searchOfflineCities } from '../data/cities';
import { PLANETS, SIGNS } from '../engine/constants';
import { formatOrb } from '../engine/math';
import { computeSolarReturn, type SolarReturnPackage } from '../engine/returnsAndMundane';
import type {
  ArabicPartDefinition,
  CalculatedChart,
  ChartInput,
  FixedStarEntry,
} from '../engine/types';
import { ChartWheel, type WheelSelection } from './ChartWheel';
import { SquareChart } from './SquareChart';

interface SolarReturnViewProps {
  natalChart: CalculatedChart;
  fixedStars: FixedStarEntry[];
  customParts: ArabicPartDefinition[];
  theme: 'dark' | 'light';
  onOpenNewTabChart: (input: ChartInput) => void;
  onOpenAsBiWheel: (secondary: ChartInput, label: string) => void;
  onSaveChartToAccount: (input: ChartInput) => Promise<void>;
}

export const SolarReturnView: React.FC<SolarReturnViewProps> = ({
  natalChart,
  fixedStars,
  customParts,
  theme,
  onOpenNewTabChart,
  onOpenAsBiWheel,
  onSaveChartToAccount,
}) => {
  const defaultYear = Math.max(natalChart.input.year, new Date().getFullYear());
  const [targetYear, setTargetYear] = useState<number>(defaultYear);
  const [viewMode, setViewMode] = useState<'return' | 'biwheel' | 'square'>('return');
  const [useNatalLocation, setUseNatalLocation] = useState(true);
  const [relocCityQuery, setRelocCityQuery] = useState('');
  const [relocLoc, setRelocLoc] = useState({
    name: natalChart.input.locationName,
    latitude: natalChart.input.latitude,
    longitude: natalChart.input.longitude,
    utcOffsetHours: natalChart.input.utcOffsetHours,
  });

  const [srPkg, setSrPkg] = useState<SolarReturnPackage | null>(null);
  const [selection, setSelection] = useState<WheelSelection | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [atlasLoaded, setAtlasLoaded] = useState(0);

  useEffect(() => {
    loadFullOfflineAtlas().then((l) => setAtlasLoaded(l.length));
  }, []);

  const cityMatches = useMemo(() => {
    void atlasLoaded;
    return searchOfflineCities(relocCityQuery);
  }, [relocCityQuery, atlasLoaded]);

  useEffect(() => {
    let active = true;
    const loc = useNatalLocation ? undefined : relocLoc;
    computeSolarReturn(natalChart, targetYear, loc, fixedStars, customParts)
      .then((res) => {
        if (active) setSrPkg(res);
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [natalChart, targetYear, useNatalLocation, relocLoc, fixedStars, customParts]);

  const handleSave = async () => {
    if (!srPkg) return;
    setSaving(true);
    try {
      await onSaveChartToAccount(srPkg.input);
      setSavedToast(`Revolução Solar ${srPkg.targetYear} salva na memória da sua conta!`);
      setTimeout(() => setSavedToast(null), 3500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Top Control Bar */}
      <div className="p-3 border-b border-[var(--twk-border)] bg-[var(--twk-surface)] flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
        <div>
          <h2 className="text-sm font-semibold text-[var(--twk-gold)]">
            Revolução Solar Automática & Profecção Anual — {natalChart.input.name}
          </h2>
          <p className="text-[11px] text-[var(--twk-text-muted)]">
            Calcula a idade, a Casa Profectada, o Cronocrator (Senhor do Ano) e o instante EXATO em que o Sol retorna ao grau natal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setTargetYear((y) => Math.max(natalChart.input.year, y - 1))}
            className="px-2 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] hover:border-[var(--twk-gold)] cursor-pointer"
          >
            ◀ Ano Anterior
          </button>
          <input
            type="number"
            value={targetYear}
            onChange={(e) => setTargetYear(Number(e.target.value) || defaultYear)}
            className="w-20 px-2 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-gold)]/50 font-mono-deg text-center font-semibold"
          />
          <button
            onClick={() => setTargetYear((y) => y + 1)}
            className="px-2 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] hover:border-[var(--twk-gold)] cursor-pointer"
          >
            Próximo Ano ▶
          </button>

          <div className="flex rounded border border-[var(--twk-border)] overflow-hidden">
            {(
              [
                ['return', 'Mapa RS'],
                ['biwheel', 'Bi-Roda'],
                ['square', 'Quadrado'],
              ] as const
            ).map(([m, lbl]) => (
              <button
                key={m}
                onClick={() => setViewMode(m)}
                className={`px-2 py-1 cursor-pointer ${
                  viewMode === m
                    ? 'bg-[var(--twk-gold)] text-[#0b0e14] font-semibold'
                    : 'bg-[var(--twk-surface-2)] text-[var(--twk-text-muted)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {savedToast && (
        <div className="mx-4 mt-2 px-3 py-1.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs">
          {savedToast}
        </div>
      )}

      {!srPkg ? (
        <div className="flex-1 flex items-center justify-center text-xs text-[var(--twk-text-muted)]">
          Calculando Revolução Solar exata...
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left: Interactive Solar Return Wheel */}
          <div className="flex-1 min-h-[380px] flex items-center justify-center p-2 overflow-hidden">
            {viewMode === 'square' ? (
              <SquareChart
                chart={srPkg.returnChart}
                selection={selection}
                onSelect={setSelection}
                theme={theme}
              />
            ) : viewMode === 'biwheel' ? (
              <ChartWheel
                chart={natalChart}
                secondaryChart={srPkg.returnChart}
                secondaryLabel={`Rev. Solar ${srPkg.targetYear}`}
                selection={selection}
                onSelect={setSelection}
                theme={theme}
              />
            ) : (
              <ChartWheel
                chart={srPkg.returnChart}
                selection={selection}
                onSelect={setSelection}
                theme={theme}
              />
            )}
          </div>

          {/* Right: Traditional Solar Return Report & Chronocrator Panel */}
          <aside className="w-full lg:w-[440px] border-t lg:border-t-0 lg:border-l border-[var(--twk-border)] bg-[var(--twk-surface)] overflow-y-auto p-4 space-y-3 text-xs shrink-0">
            {/* Core Highlight Cards */}
            <div className="grid grid-cols-2 gap-2">
              <div className="twk-panel rounded-lg p-3">
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">Idade Completada</div>
                <div className="text-lg font-bold font-mono-deg text-[var(--twk-gold)]">
                  {srPkg.age} anos
                </div>
                <div className="text-[11px] text-[var(--twk-text-muted)]">Ano da RS: {srPkg.targetYear}</div>
              </div>

              <div className="twk-panel rounded-lg p-3">
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">Casa Profectada</div>
                <div className="text-base font-bold text-[var(--twk-gold)]">
                  Casa {srPkg.profectedHouse} · {SIGNS[srPkg.profectedSignIndex].glyph} {SIGNS[srPkg.profectedSignIndex].namePt}
                </div>
                <div className="text-[11px] text-[var(--twk-text-muted)]">
                  {srPkg.profectedSignAscending
                    ? '★ Signo profectado ascende na RS!'
                    : `ASC da RS cai na Casa ${srPkg.ascInNatalHouse} natal`}
                </div>
              </div>
            </div>

            {/* Chronocrator (Senhor do Ano) */}
            <div className="twk-panel rounded-lg p-3 border-l-2 border-l-[var(--twk-gold)] space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)]">
                Cronocrator (Senhor do Ano)
              </div>
              <div className="text-base font-bold flex items-center gap-2" style={{ color: PLANETS[srPkg.chronocrator].color }}>
                <span className="text-xl">{PLANETS[srPkg.chronocrator].glyph}</span>
                {PLANETS[srPkg.chronocrator].namePt}
                <span className="text-[11px] font-normal text-[var(--twk-text-muted)]">
                  (Regente de {SIGNS[srPkg.profectedSignIndex].namePt})
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                <div className="p-2 rounded bg-[var(--twk-surface)]">
                  <div className="text-[10px] text-[var(--twk-text-muted)]">No Mapa Natal</div>
                  <div className="font-mono-deg font-semibold">{srPkg.chronocratorInNatal.position.formatted}</div>
                  <div>Casa {srPkg.chronocratorInNatal.house} · Ess: <strong>{srPkg.chronocratorInNatal.essential?.score ?? 0}</strong></div>
                </div>
                <div className="p-2 rounded bg-[var(--twk-surface)]">
                  <div className="text-[10px] text-[var(--twk-text-muted)]">Na Revolução Solar</div>
                  <div className="font-mono-deg font-semibold">{srPkg.chronocratorInReturn.position.formatted}</div>
                  <div>Casa {srPkg.chronocratorInReturn.house} · Ess: <strong>{srPkg.chronocratorInReturn.essential?.score ?? 0}</strong></div>
                </div>
              </div>
            </div>

            {/* Exact Astronomical Moment */}
            <div className="twk-panel rounded-lg p-3 space-y-1">
              <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">
                Instante Exato do Retorno Solar (Swiss Ephemeris)
              </div>
              <div className="font-mono-deg text-sm font-semibold text-[var(--twk-gold)]">
                {srPkg.exactLocalLabel}
              </div>
              <div className="font-mono-deg text-[11px] text-[var(--twk-text-muted)]">
                {srPkg.exactUtcLabel} · JD {srPkg.jdUt.toFixed(6)}
              </div>
              <div className="text-[11px] font-mono-deg pt-1 border-t border-[var(--twk-border-subtle)] flex justify-between">
                <span>☉ Sol Natal: {srPkg.natalSunPosition.formatted}</span>
                <span>☉ Sol RS: {srPkg.returnSunPosition.formatted}</span>
              </div>
            </div>

            {/* Optional Relocation */}
            <div className="twk-panel rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Local da Revolução Solar</span>
                <label className="flex items-center gap-1.5 cursor-pointer text-[11px]">
                  <input
                    type="checkbox"
                    checked={useNatalLocation}
                    onChange={(e) => setUseNatalLocation(e.target.checked)}
                  />
                  Usar local natal
                </label>
              </div>
              <div className="text-[11px] text-[var(--twk-text-muted)]">
                Atual: <strong>{useNatalLocation ? natalChart.input.locationName : relocLoc.name}</strong>
              </div>
              {!useNatalLocation && (
                <div className="space-y-1.5">
                  <input
                    type="text"
                    placeholder="Buscar cidade onde passará o aniversário..."
                    value={relocCityQuery}
                    onChange={(e) => setRelocCityQuery(e.target.value)}
                    className="w-full px-2 py-1 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)]"
                  />
                  {relocCityQuery.trim() && (
                    <div className="max-h-32 overflow-y-auto rounded border border-[var(--twk-border)] bg-[var(--twk-surface)]">
                      {cityMatches.map((c) => (
                        <button
                          key={`${c.name}-${c.country}`}
                          onClick={() => {
                            const off = computeTimezoneOffsetHours(
                              c.timezone,
                              targetYear,
                              natalChart.input.month,
                              natalChart.input.day,
                              12,
                              0,
                              c.longitude,
                              c.defaultUtcOffset
                            );
                            setRelocLoc({
                              name: `${c.name}, ${c.region} — ${c.country}`,
                              latitude: c.latitude,
                              longitude: c.longitude,
                              utcOffsetHours: off,
                            });
                            setRelocCityQuery('');
                          }}
                          className="w-full text-left px-2 py-1 hover:bg-[var(--twk-surface-3)] cursor-pointer text-[11px]"
                        >
                          {c.name}, {c.region} — {c.country}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Active Fixed Stars & Moving Outer Stars in Solar Return */}
            {(srPkg.returnChart.fixedStarConjunctions.length > 0 || srPkg.returnChart.outerMovingStars.length > 0) && (
              <div className="twk-panel rounded-lg p-3 space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)]">
                  Estrelas Fixas & Moventes Ativas na RS
                </div>
                {srPkg.returnChart.outerMovingStars.map((o, i) => (
                  <div key={`o-${i}`} className="flex justify-between text-[11px] text-sky-300">
                    <span>
                      {o.glyph} {o.name} {o.aspectType === 'conjunction' ? '☌' : '☍'} {o.targetGlyph} {o.targetLabel}
                    </span>
                    <span className="font-mono-deg">{formatOrb(o.orb)}</span>
                  </div>
                ))}
                {srPkg.returnChart.fixedStarConjunctions.slice(0, 5).map((c, i) => (
                  <div key={`s-${i}`} className="flex justify-between text-[11px]">
                    <span>★ {c.star.nome} ☌ {c.targetGlyph} {c.targetLabel}</span>
                    <span className="font-mono-deg text-[var(--twk-text-muted)]">{formatOrb(c.orb)}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                disabled={saving}
                onClick={handleSave}
                className="flex-1 py-2 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold cursor-pointer disabled:opacity-50"
              >
                Salvar na Conta
              </button>
              <button
                onClick={() => onOpenNewTabChart(srPkg.input)}
                className="flex-1 py-2 rounded border border-[var(--twk-border)] bg-[var(--twk-surface-2)] hover:border-[var(--twk-gold)] cursor-pointer"
              >
                Abrir em Aba
              </button>
              <button
                onClick={() => onOpenAsBiWheel(srPkg.input, `Rev. Solar ${srPkg.targetYear}`)}
                className="w-full py-1.5 rounded border border-sky-500/40 bg-sky-500/10 text-sky-400 hover:bg-sky-500/20 cursor-pointer font-medium"
              >
                Abrir sobre o Natal em Bi-Roda
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
