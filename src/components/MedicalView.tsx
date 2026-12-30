import React, { useMemo, useState } from 'react';
import type SwissEph from 'swisseph-wasm';
import { PLANETS } from '../engine/constants';
import {
  computeMedicalAstrology,
  PLANETARY_MEDICAL_TABLE,
  ZODIAC_MELOTHESIA,
} from '../engine/medical';
import { shiftChartInputBySeconds } from '../engine/timeDrag';
import type { CalculatedChart, ChartInput, ClassicalPlanetId } from '../engine/types';

interface MedicalViewProps {
  chart: CalculatedChart;
  swe: SwissEph | null;
  onOpenChartInTab: (input: ChartInput) => void;
  onOverlayChart: (input: ChartInput, label: string) => void;
}

type MedicalSubTab = 'overview' | 'decumbiture' | 'melothesia' | 'surgery';

export const MedicalView: React.FC<MedicalViewProps> = ({
  chart,
  swe,
  onOpenChartInTab,
  onOverlayChart,
}) => {
  const [subTab, setSubTab] = useState<MedicalSubTab>('overview');

  const report = useMemo(() => computeMedicalAstrology(chart, swe), [chart, swe]);

  const openCriticalDayChart = (daysAfter: number, label: string, asOverlay: boolean) => {
    const shifted = shiftChartInputBySeconds(chart.input, Math.round(daysAfter * 86400));
    const inp: ChartInput = {
      ...shifted,
      id: undefined,
      name: `${label.split(' (')[0]} — ${chart.input.name}`,
      category: 'event',
      notes: `Dia Crítico Lunar (${label}) calculado a partir de ${chart.input.name}.`,
    };
    if (asOverlay) onOverlayChart(inp, label.split(' (')[0]);
    else onOpenChartInTab(inp);
  };

  const castDecumbitureNow = () => {
    const now = new Date();
    const offset = -now.getTimezoneOffset() / 60;
    onOpenChartInTab({
      ...chart.input,
      id: undefined,
      name: `Decúbito (${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')})`,
      category: 'horary',
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
      hour: now.getHours(),
      minute: now.getMinutes(),
      second: now.getSeconds(),
      utcOffsetHours: offset,
      notes: 'Mapa de Decúbito (momento do adoecimento / consulta médica tradicional).',
    });
  };

  return (
    <div className="h-full flex flex-col p-4 gap-3 overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div>
          <h2 className="text-base font-semibold flex items-center gap-2">
            <span className="text-emerald-400">⚕</span> Astrologia Medicinal Tradicional (Galeno · Lilly · Culpeper)
          </h2>
          <p className="text-xs text-[var(--twk-text-muted)]">
            Análise humoral, Melotesia (Homem Zodiacal), Casas 1/6/12/7/10, Aforismo 20 de Ptolomeu e Dias Críticos Lunares de Decúbito para{' '}
            <strong className="text-[var(--twk-text)]">{chart.input.name}</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={castDecumbitureNow}
            className="px-3 py-1.5 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold text-xs cursor-pointer hover:opacity-90"
            title="Levantar um mapa de Decúbito para o instante exato atual"
          >
            + Novo Decúbito (Agora)
          </button>
        </div>
      </div>

      {/* Traditional study disclaimer */}
      <div className="px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200/90 shrink-0">
        <strong>Nota Histórica:</strong> Esta seção reproduz a medicina astrológica clássica (Hipócrates, Galeno, William Lilly e Nicholas Culpeper) para fins de estudo tradicional e simbólico; não substitui avaliação ou tratamento médico moderno.
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--twk-border)] pb-2 text-xs shrink-0">
        {(
          [
            ['overview', '⚖ Constituição, Humores & Casas Clínicas'],
            ['decumbiture', '☽ Decúbito & Dias Críticos Lunares'],
            ['melothesia', '🧍 Homem Zodiacal (Melotesia & Órgãos)'],
            ['surgery', '✂ Cirurgias Eletivas (Ptolomeu #20)'],
          ] as Array<[MedicalSubTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setSubTab(id)}
            className={`px-3 py-1.5 rounded-lg border cursor-pointer transition-colors ${
              subTab === id
                ? 'border-[var(--twk-gold)] bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] font-semibold'
                : 'border-[var(--twk-border)] bg-[var(--twk-surface)] text-[var(--twk-text-muted)] hover:text-[var(--twk-text)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1 text-xs">
        {/* === SUBTAB 1: HUMORAL CONSTITUTION & CLINICAL HOUSES === */}
        {subTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Humoral Diagnosis & Galenic Regimen */}
            <div className="twk-card rounded-xl p-4 space-y-3 border-l-2" style={{ borderLeftColor: chart.temperament.color }}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">
                    Constituição Humoral (Galeno & Culpeper)
                  </div>
                  <div className="text-base font-bold mt-0.5" style={{ color: chart.temperament.color }}>
                    {report.regimen.dominantTemperament}
                  </div>
                </div>
                <div className="font-mono-deg text-[11px] text-right">
                  <div>Calor: <strong>{chart.temperament.calorTotal > 0 ? `+${chart.temperament.calorTotal}` : chart.temperament.calorTotal}</strong></div>
                  <div>Umidez: <strong>{chart.temperament.umidezTotal > 0 ? `+${chart.temperament.umidezTotal}` : chart.temperament.umidezTotal}</strong></div>
                </div>
              </div>

              <div className="rounded-lg bg-[var(--twk-surface-2)] p-2.5 space-y-1">
                <div className="text-[11px]">
                  <strong className="text-[var(--twk-gold)]">Qualidade Predominante:</strong> {report.regimen.excessQuality}
                </div>
                <div className="text-[11px]">
                  <strong className="text-emerald-400">Princípio Galênico (Contraria Contrariis):</strong> {report.regimen.galenicCounterQuality}
                </div>
              </div>

              <div className="space-y-2 text-[11.5px] leading-relaxed">
                <div>
                  <strong className="text-[var(--twk-text)]">Dieta & Regime Alimentar Clássico:</strong>
                  <p className="text-[var(--twk-text-muted)] mt-0.5">{report.regimen.dietGuidance}</p>
                </div>
                <div>
                  <strong className="text-[var(--twk-text)]">As 6 Coisas Não-Naturais (Rotina & Clima):</strong>
                  <p className="text-[var(--twk-text-muted)] mt-0.5">{report.regimen.lifestyleGuidance}</p>
                </div>
                <div>
                  <strong className="text-[var(--twk-text)]">Herbalismo Astrológico (Culpeper):</strong>
                  <p className="text-[var(--twk-text-muted)] mt-0.5">{report.regimen.classicalHerbsNote}</p>
                </div>
              </div>
            </div>

            {/* Clinical Houses (1, 6, 12, 7, 10 + Part of Sickness) */}
            <div className="twk-card rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
                  Avaliação das Casas Médicas (William Lilly — Livro II)
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    report.houses.patientVitality === 'strong'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : report.houses.patientVitality === 'vulnerable'
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  Vitalidade:{' '}
                  {report.houses.patientVitality === 'strong'
                    ? 'Forte'
                    : report.houses.patientVitality === 'vulnerable'
                      ? 'Sensível'
                      : 'Moderada'}
                </span>
              </div>

              <div className="space-y-2 text-[11.5px]">
                <div className="twk-panel rounded-lg p-2.5">
                  <div className="font-semibold text-[var(--twk-gold)]">Casa 1 & Lua — O Paciente</div>
                  <p className="text-[var(--twk-text-muted)] mt-0.5">{report.houses.patientSummary}</p>
                </div>
                <div className="twk-panel rounded-lg p-2.5">
                  <div className="font-semibold text-rose-300">Casa 6 — Doenças Agudas & Natureza da Afecção</div>
                  <p className="text-[var(--twk-text-muted)] mt-0.5">{report.houses.diseaseHouse6Summary}</p>
                  <p className="text-[var(--twk-text)] mt-1">{report.houses.diseaseNature}</p>
                  <p className="text-[var(--twk-text-muted)] italic mt-1">{report.houses.diseaseDurationByModality}</p>
                </div>
                <div className="twk-panel rounded-lg p-2.5">
                  <div className="font-semibold text-amber-300">Casa 12 & Parte da Doença — Crônicos / Ocultos</div>
                  <p className="text-[var(--twk-text-muted)] mt-0.5">{report.houses.chronicHouse12Summary}</p>
                  <p className="text-[var(--twk-text-muted)] mt-0.5">{report.houses.partOfSicknessNote}</p>
                </div>
                <div className="twk-panel rounded-lg p-2.5 space-y-1">
                  <div className="font-semibold text-sky-300">Casa 7 (Médico) & Casa 10 (Remédio)</div>
                  <p className="text-[var(--twk-text-muted)]">{report.houses.physicianHouse7Summary}</p>
                  <p className="text-[var(--twk-text-muted)]">{report.houses.medicineHouse10Summary}</p>
                </div>
              </div>
            </div>

            {/* Highlighted Sensitive Body Regions in this chart */}
            <div className="lg:col-span-2 twk-card rounded-xl p-4 space-y-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
                Regiões Anatômicas Mais Sensíveis neste Mapa (por Casa 6, 12, Maléficos, Debilidades & Parte da Doença)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {report.sensitiveAreas.map((area) => (
                  <div
                    key={area.signIndex}
                    className={`twk-panel rounded-lg p-3 border-l-2 ${
                      area.severity === 'high' ? 'border-l-rose-400' : 'border-l-amber-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-[var(--twk-text)]">
                        {area.glyph} {area.signName}
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                          area.severity === 'high'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {area.severity === 'high' ? 'Atenção Alta' : 'Sensível'}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-[var(--twk-gold)] mt-1">{area.bodyParts}</div>
                    <div className="text-[11px] text-[var(--twk-text-muted)] mt-0.5">{area.organs}</div>
                    <ul className="mt-1.5 text-[10.5px] text-[var(--twk-text-muted)] list-disc pl-4 space-y-0.5">
                      {area.reasons.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* === SUBTAB 2: DECUMBITURE & CRITICAL LUNAR DAYS === */}
        {subTab === 'decumbiture' && (
          <div className="space-y-3">
            <div className="twk-card rounded-xl p-3.5 text-[11.5px] text-[var(--twk-text-muted)] leading-relaxed">
              <strong className="text-[var(--twk-gold)]">Método do Decúbito (Galeno, Ptolomeu & Culpeper):</strong>{' '}
              A partir da posição exata da Lua no momento do adoecimento ({chart.planets.find((p) => p.id === 'moon')?.position.formatted}), cada avanço de <strong>45°</strong> marca um <em>Dia Indicativo</em> e cada <strong>90° / 180° / 270°</strong> marca um <em>Dia Crítico Maior</em> (aprox. 7º, 14º e 21º dias). Aspectos de Júpiter/Vênus à Lua na crise favorecem recuperação; Saturno/Marte exigem cuidado redobrado.
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {report.criticalDays.map((cd) => (
                <div
                  key={cd.angleDeg}
                  className={`twk-panel rounded-xl p-3 border-l-2 space-y-1.5 ${
                    cd.prognosis === 'favorable'
                      ? 'border-l-emerald-400'
                      : cd.prognosis === 'critical'
                        ? 'border-l-rose-400'
                        : 'border-l-[var(--twk-gold)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-xs text-[var(--twk-text)]">{cd.phaseLabel}</div>
                      <div className="font-mono-deg text-[11px] text-[var(--twk-gold)] mt-0.5">
                        {cd.dateLocalLabel} · +{cd.daysAfterStart} dias · ☽ {cd.moonPosition.formatted}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                        cd.prognosis === 'favorable'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : cd.prognosis === 'critical'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-[var(--twk-surface-3)] text-[var(--twk-text-muted)]'
                      }`}
                    >
                      {cd.prognosis === 'favorable'
                        ? 'Crise Benéfica'
                        : cd.prognosis === 'critical'
                          ? 'Crise Severa'
                          : 'Moderado'}
                    </span>
                  </div>

                  {(cd.transitingAspects.length > 0 || cd.aspectsToNatalMoon.length > 0) && (
                    <div className="flex flex-wrap gap-1 text-[10.5px]">
                      {cd.transitingAspects.map((a, i) => (
                        <span key={`t-${i}`} className="px-1.5 py-0.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border-subtle)] font-mono-deg">
                          {a}
                        </span>
                      ))}
                      {cd.aspectsToNatalMoon.map((a, i) => (
                        <span key={`r-${i}`} className="px-1.5 py-0.5 rounded bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] font-mono-deg">
                          {a}
                        </span>
                      ))}
                    </div>
                  )}

                  <p className="text-[11px] text-[var(--twk-text-muted)]">{cd.prognosisText}</p>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => openCriticalDayChart(cd.daysAfterStart, cd.phaseLabel, false)}
                      className="px-2 py-0.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] hover:border-[var(--twk-gold)] text-[10.5px] cursor-pointer"
                    >
                      Abrir Mapa deste Dia
                    </button>
                    <button
                      onClick={() => openCriticalDayChart(cd.daysAfterStart, cd.phaseLabel, true)}
                      className="px-2 py-0.5 rounded bg-sky-500/10 border border-sky-500/35 text-sky-300 hover:bg-sky-500/20 text-[10.5px] cursor-pointer"
                    >
                      Sobrepor em Bi-Roda
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* === SUBTAB 3: MELOTHESIA & PLANETARY ORGANS === */}
        {subTab === 'melothesia' && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div className="twk-card rounded-xl overflow-hidden">
              <div className="px-3.5 py-2.5 bg-[var(--twk-surface-2)] border-b border-[var(--twk-border)] font-semibold text-xs text-[var(--twk-gold)]">
                Homem Zodiacal (Melotesia — Os 12 Signos no Corpo)
              </div>
              <table className="w-full text-[11px]">
                <thead className="bg-[var(--twk-surface)] text-[var(--twk-text-muted)] border-b border-[var(--twk-border-subtle)]">
                  <tr>
                    <th className="text-left py-1.5 px-3">Signo</th>
                    <th className="text-left py-1.5 px-2">Região Anatômica</th>
                    <th className="text-left py-1.5 px-2">Sistemas / Órgãos</th>
                  </tr>
                </thead>
                <tbody>
                  {ZODIAC_MELOTHESIA.map((m) => {
                    const stressed = report.sensitiveAreas.some((s) => s.signIndex === m.signIndex);
                    return (
                      <tr
                        key={m.signIndex}
                        className={`border-b border-[var(--twk-border-subtle)]/60 ${
                          stressed ? 'bg-rose-500/10' : ''
                        }`}
                      >
                        <td className="py-1.5 px-3 font-semibold whitespace-nowrap">
                          {m.glyph} {m.signName}
                          {stressed && <span className="ml-1 text-[9.5px] text-rose-300">●</span>}
                        </td>
                        <td className="py-1.5 px-2 font-medium text-[var(--twk-text)]">{m.bodyParts}</td>
                        <td className="py-1.5 px-2 text-[var(--twk-text-muted)]">{m.organsAndSystems}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="twk-card rounded-xl overflow-hidden">
              <div className="px-3.5 py-2.5 bg-[var(--twk-surface-2)] border-b border-[var(--twk-border)] font-semibold text-xs text-[var(--twk-gold)]">
                Regências Médicas dos 7 Planetas Clássicos (Culpeper & Lilly)
              </div>
              <div className="divide-y divide-[var(--twk-border-subtle)]/60">
                {(['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn'] as ClassicalPlanetId[]).map(
                  (pid) => {
                    const entry = PLANETARY_MEDICAL_TABLE[pid];
                    const meta = PLANETS[pid];
                    return (
                      <div key={pid} className="p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-xs" style={{ color: meta.color }}>
                            {meta.glyph} {meta.namePt}
                          </span>
                          <span className="text-[10.5px] text-[var(--twk-text-muted)]">{entry.humor}</span>
                        </div>
                        <div className="text-[11px]">
                          <strong>Órgãos:</strong> <span className="text-[var(--twk-text-muted)]">{entry.organs}</span>
                        </div>
                        <div className="text-[11px]">
                          <strong>Afecções típicas:</strong>{' '}
                          <span className="text-[var(--twk-text-muted)]">{entry.diseaseTypes}</span>
                        </div>
                        <div className="text-[10.5px] text-emerald-300/90 italic">{entry.herbsAndRegimen}</div>
                      </div>
                    );
                  }
                )}
              </div>
            </div>
          </div>
        )}

        {/* === SUBTAB 4: ELECTIVE SURGERY / PTOLEMY APHORISM 20 === */}
        {subTab === 'surgery' && (
          <div className="twk-card rounded-xl p-4 space-y-3 max-w-3xl">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
                  Aforismo 20 do Centiloquium de Ptolomeu — Cirurgias & Procedimentos Eletivos
                </div>
                <div className="text-base font-bold mt-0.5">
                  Lua em {report.surgeryWarning.moonSignGlyph} {report.surgeryWarning.moonSignName} — Evitar:{' '}
                  <span className="text-rose-300">{report.surgeryWarning.avoidBodyArea}</span>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${
                  report.surgeryWarning.overallCaution === 'avoid'
                    ? 'bg-rose-500/20 text-rose-300'
                    : report.surgeryWarning.overallCaution === 'caution'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {report.surgeryWarning.overallCaution === 'avoid'
                  ? 'Cautela Alta'
                  : report.surgeryWarning.overallCaution === 'caution'
                    ? 'Atenção Moderada'
                    : 'Mais Favorável'}
              </span>
            </div>

            <p className="text-xs text-[var(--twk-text)] leading-relaxed">{report.surgeryWarning.summary}</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div className="twk-panel rounded-lg p-3 space-y-1">
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">Fase & Condição da Lua</div>
                <div className="font-medium text-xs">{report.surgeryWarning.moonPhaseLabel}</div>
                <div className="text-[11px] text-[var(--twk-text-muted)]">
                  Lua Fora de Curso: <strong>{report.surgeryWarning.isVoidOfCourse ? 'Sim (evitar)' : 'Não'}</strong>
                </div>
              </div>
              <div className="twk-panel rounded-lg p-3 space-y-1">
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">Aspectos Atuais à Lua</div>
                {report.surgeryWarning.maleficAfflictions.length > 0 && (
                  <div className="text-rose-300 text-[11px]">
                    Aflições: {report.surgeryWarning.maleficAfflictions.join(' · ')}
                  </div>
                )}
                {report.surgeryWarning.beneficSupports.length > 0 && (
                  <div className="text-emerald-300 text-[11px]">
                    Apoios: {report.surgeryWarning.beneficSupports.join(' · ')}
                  </div>
                )}
                {report.surgeryWarning.maleficAfflictions.length === 0 &&
                  report.surgeryWarning.beneficSupports.length === 0 && (
                    <div className="text-[11px] text-[var(--twk-text-muted)]">Sem aspectos exatos de benéficos ou maléficos.</div>
                  )}
              </div>
            </div>

            <div className="text-[11px] text-[var(--twk-text-muted)] italic pt-1 border-t border-[var(--twk-border-subtle)]">
              "Não toque com ferro a parte do corpo regida pelo signo que a Lua atravessa no momento." — Pseudo-Ptolomeu, <em>Centiloquium</em> §20; William Lilly & Culpeper.
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
