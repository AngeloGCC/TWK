import React, { useMemo, useState } from 'react';
import { PLANETS, SIGNS } from '../engine/constants';
import { jdToDate } from '../engine/math';
import { computeCircumambulations, computePrimaryDirections } from '../engine/primaryDirections';
import {
  computeAnnualProfections,
  computeFirdaria,
  computeZodiacalReleasingL1,
} from '../engine/timeLords';
import type { CalculatedChart } from '../engine/types';

interface TimelineViewProps {
  chart: CalculatedChart;
}

const fmtDate = (d: Date) =>
  d.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });

export const TimelineView: React.FC<TimelineViewProps> = ({ chart }) => {
  const birthDate = useMemo(() => jdToDate(chart.jdUt), [chart.jdUt]);
  const birthYear = birthDate.getUTCFullYear();
  const defaultAge = Math.max(0, Math.min(84, new Date().getFullYear() - birthYear));
  const [focusAge, setFocusAge] = useState<number>(defaultAge);

  const profections = useMemo(() => computeAnnualProfections(chart, 84), [chart]);
  const firdaria = useMemo(
    () => computeFirdaria(chart, chart.settings.firdariaNocturnalMode, 2),
    [chart]
  );
  const spirit = chart.parts.find((p) => p.definition.id === 'spirit');
  const zrSpirit = useMemo(
    () => computeZodiacalReleasingL1(chart, spirit ? spirit.position.signIndex : chart.ascendant.signIndex, 90),
    [chart, spirit]
  );
  const circum = useMemo(() => computeCircumambulations(chart, 'asc', 'naibod', 85), [chart]);
  const directions = useMemo(
    () => computePrimaryDirections(chart, 'regiomontanus', 'naibod', 85).filter((d) => d.direction === 'direct'),
    [chart]
  );

  const focusDate = useMemo(() => {
    const d = new Date(birthDate.getTime());
    d.setUTCFullYear(birthYear + focusAge);
    return d;
  }, [birthDate, birthYear, focusAge]);

  const activeProf = profections[focusAge];
  const activeFird = firdaria.find((f) => focusDate >= f.startDate && focusDate < f.endDate);
  const activeSubFird = activeFird?.subPeriods.find((s) => focusDate >= s.startDate && focusDate < s.endDate);
  const activeZr = zrSpirit.find((z) => focusDate >= z.startDate && focusDate < z.endDate);
  const activeDivisor = circum.find((c) => focusAge >= c.startAge && focusAge < c.endAge);
  const nearbyDirections = directions.filter((d) => Math.abs(d.ageYears - focusAge) <= 1.2);

  const maxSpanYears = 84;
  const pct = (d: Date) => {
    const years = (d.getTime() - birthDate.getTime()) / (365.24219 * 86400000);
    return Math.max(0, Math.min(100, (years / maxSpanYears) * 100));
  };

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[var(--twk-gold)]">
            Linha do Tempo Integrada — Senhores do Tempo
          </h2>
          <p className="text-xs text-[var(--twk-text-muted)]">
            Sobreposição simultânea de Profecções, Firdaria, Liberação Zodiacal (Espírito), Divisores pelos Termos e Direções Primárias para <strong>{chart.input.name}</strong>.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <label className="flex items-center gap-2">
            Idade foco: <strong className="font-mono-deg text-[var(--twk-gold)]">{focusAge} anos ({birthYear + focusAge})</strong>
            <input
              type="range"
              min={0}
              max={84}
              value={focusAge}
              onChange={(e) => setFocusAge(Number(e.target.value))}
              className="w-44 accent-amber-400 cursor-pointer"
            />
          </label>
        </div>
      </div>

      {/* Snapshot Summary for Focused Age */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="twk-card rounded-lg p-3">
          <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">Profecção Anual</div>
          {activeProf && (
            <>
              <div className="text-sm font-bold mt-1" style={{ color: PLANETS[activeProf.lordOfYear].color }}>
                {PLANETS[activeProf.lordOfYear].glyph} {PLANETS[activeProf.lordOfYear].namePt}
              </div>
              <div className="text-[11px] text-[var(--twk-text-muted)]">
                Casa {activeProf.houseNumber} · {SIGNS[activeProf.signIndex].glyph} {SIGNS[activeProf.signIndex].namePt}
              </div>
            </>
          )}
        </div>

        <div className="twk-card rounded-lg p-3">
          <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">Firdaria (Maior / Menor)</div>
          {activeFird ? (
            <>
              <div className="text-sm font-bold mt-1">
                <span style={{ color: PLANETS[activeFird.ruler].color }}>
                  {PLANETS[activeFird.ruler].glyph} {PLANETS[activeFird.ruler].namePt}
                </span>
                {activeSubFird && (
                  <span className="text-[var(--twk-text-muted)]">
                    {' / '}
                    <span style={{ color: PLANETS[activeSubFird.ruler].color }}>
                      {PLANETS[activeSubFird.ruler].glyph} {PLANETS[activeSubFird.ruler].namePt}
                    </span>
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[var(--twk-text-muted)] font-mono-deg">
                {fmtDate(activeFird.startDate)} – {fmtDate(activeFird.endDate)}
              </div>
            </>
          ) : (
            <div className="mt-1 text-[var(--twk-text-muted)]">—</div>
          )}
        </div>

        <div className="twk-card rounded-lg p-3">
          <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">Liberação Zodiacal (L1)</div>
          {activeZr && (
            <>
              <div className="text-sm font-bold mt-1 text-[var(--twk-gold)]">
                {SIGNS[activeZr.signIndex].glyph} {SIGNS[activeZr.signIndex].namePt}
                {activeZr.isPeak && <span className="ml-1.5 text-[10px] px-1 rounded bg-amber-500/20">PICO</span>}
              </div>
              <div className="text-[11px] text-[var(--twk-text-muted)] font-mono-deg">
                Reg: {PLANETS[activeZr.ruler].glyph} · {fmtDate(activeZr.startDate)} – {fmtDate(activeZr.endDate)}
              </div>
            </>
          )}
        </div>

        <div className="twk-card rounded-lg p-3">
          <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">Divisor pelos Termos (ASC)</div>
          {activeDivisor ? (
            <>
              <div className="text-sm font-bold mt-1" style={{ color: PLANETS[activeDivisor.boundLord].color }}>
                {PLANETS[activeDivisor.boundLord].glyph} {PLANETS[activeDivisor.boundLord].namePt}
              </div>
              <div className="text-[11px] text-[var(--twk-text-muted)]">
                {SIGNS[activeDivisor.signIndex].glyph} {activeDivisor.startDeg.toFixed(1)}°–{activeDivisor.endDeg}°
              </div>
            </>
          ) : (
            <div className="mt-1 text-[var(--twk-text-muted)]">—</div>
          )}
        </div>
      </div>

      {/* Visual Multi-Track Gantt Timeline (0 to 84 years) */}
      <div className="twk-card rounded-lg p-4 space-y-4 relative overflow-x-auto">
        <div className="min-w-[680px] space-y-3 relative">
          {/* Age Cursor Vertical Line */}
          <div
            className="absolute top-6 bottom-0 w-0.5 bg-[var(--twk-gold)] z-20 pointer-events-none"
            style={{ left: `${(focusAge / maxSpanYears) * 100}%` }}
          />

          {/* Age Ruler */}
          <div className="flex justify-between text-[10px] font-mono-deg text-[var(--twk-text-muted)] border-b border-[var(--twk-border)] pb-1">
            {[0, 12, 24, 36, 48, 60, 72, 84].map((a) => (
              <button
                key={a}
                onClick={() => setFocusAge(a)}
                className="hover:text-[var(--twk-gold)] cursor-pointer"
              >
                {a}a ({birthYear + a})
              </button>
            ))}
          </div>

          {/* Track 1: Firdaria */}
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] mb-1">Firdaria</div>
            <div className="relative h-7 rounded bg-[var(--twk-surface-2)] overflow-hidden">
              {firdaria.map((f, idx) => {
                const left = pct(f.startDate);
                const right = pct(f.endDate);
                if (left >= 100) return null;
                return (
                  <div
                    key={idx}
                    title={`${PLANETS[f.ruler].namePt} (${fmtDate(f.startDate)} – ${fmtDate(f.endDate)})`}
                    className="absolute top-0 bottom-0 flex items-center justify-center text-[11px] font-semibold border-r border-[var(--twk-bg)] overflow-hidden"
                    style={{
                      left: `${left}%`,
                      width: `${Math.max(0.5, right - left)}%`,
                      backgroundColor: `${PLANETS[f.ruler].color}28`,
                      color: PLANETS[f.ruler].color,
                    }}
                  >
                    {PLANETS[f.ruler].glyph}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Track 2: Zodiacal Releasing L1 (Spirit) */}
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] mb-1">
              Liberação Zodiacal — Espírito (L1)
            </div>
            <div className="relative h-7 rounded bg-[var(--twk-surface-2)] overflow-hidden">
              {zrSpirit.map((z, idx) => {
                const left = pct(z.startDate);
                const right = pct(z.endDate);
                if (left >= 100) return null;
                return (
                  <div
                    key={idx}
                    title={`${SIGNS[z.signIndex].namePt} (${z.yearsOrDays}a)${z.isPeak ? ' · PICO' : ''}`}
                    className="absolute top-0 bottom-0 flex items-center justify-center text-[11px] font-semibold border-r border-[var(--twk-bg)] overflow-hidden"
                    style={{
                      left: `${left}%`,
                      width: `${Math.max(0.5, right - left)}%`,
                      backgroundColor: z.isPeak ? 'rgba(212,168,83,0.3)' : `${SIGNS[z.signIndex].color}24`,
                      color: z.isPeak ? '#f5cc6c' : SIGNS[z.signIndex].color,
                    }}
                  >
                    {SIGNS[z.signIndex].glyph} {z.isPeak ? '★' : ''}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Track 3: Circumambulations (Terms / Bounds) */}
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] mb-1">
              Distribuições pelos Termos (Divisor do ASC)
            </div>
            <div className="relative h-7 rounded bg-[var(--twk-surface-2)] overflow-hidden">
              {circum.map((c, idx) => {
                const left = (c.startAge / maxSpanYears) * 100;
                const right = Math.min(100, (c.endAge / maxSpanYears) * 100);
                if (left >= 100) return null;
                return (
                  <div
                    key={idx}
                    title={`Divisor ${PLANETS[c.boundLord].namePt} (${c.startAge.toFixed(1)}–${c.endAge.toFixed(1)}a)`}
                    className="absolute top-0 bottom-0 flex items-center justify-center text-[11px] font-semibold border-r border-[var(--twk-bg)] overflow-hidden"
                    style={{
                      left: `${left}%`,
                      width: `${Math.max(0.5, right - left)}%`,
                      backgroundColor: `${PLANETS[c.boundLord].color}26`,
                      color: PLANETS[c.boundLord].color,
                    }}
                  >
                    {PLANETS[c.boundLord].glyph}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Primary Directions active around focused age */}
      <div className="twk-card rounded-lg p-3">
        <div className="text-xs font-semibold text-[var(--twk-gold)] mb-2">
          Direções Primárias Ativas Próximas à Idade {focusAge} (±1.2 anos)
        </div>
        {nearbyDirections.length === 0 ? (
          <div className="text-xs text-[var(--twk-text-muted)]">Nenhuma direção primária direta exata nesta janela.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-xs">
            {nearbyDirections.map((d, i) => (
              <div key={i} className="twk-panel rounded px-2.5 py-1.5 flex justify-between items-center">
                <span>
                  <strong>{d.significator}</strong> → {d.aspectLabel} {d.promissor}
                </span>
                <span className="font-mono-deg text-[11px] text-[var(--twk-text-muted)]">
                  {d.exactDate.toLocaleDateString('pt-BR')} ({d.ageYears.toFixed(1)}a)
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
