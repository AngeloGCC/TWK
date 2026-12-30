import React, { useMemo, useState } from 'react';
import type SwissEph from 'swisseph-wasm';
import { PLANETS } from '../engine/constants';
import {
  computeMedicalAstrology,
  MEDICAL_METHODS,
  PLANETARY_MEDICAL_TABLE,
  ZODIAC_MELOTHESIA,
  type MedicalMethodId,
} from '../engine/medical';
import { shiftChartInputBySeconds } from '../engine/timeDrag';
import type { CalculatedChart, ChartInput, ClassicalPlanetId } from '../engine/types';

const METHOD_STORAGE_KEY = 'twk_medical_method_v1';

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
  const [method, setMethod] = useState<MedicalMethodId>(() => {
    try {
      const saved = localStorage.getItem(METHOD_STORAGE_KEY) as MedicalMethodId | null;
      if (saved && MEDICAL_METHODS.some((m) => m.id === saved)) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'classic_galen';
  });

  const handleSelectMethod = (id: MedicalMethodId) => {
    setMethod(id);
    try {
      localStorage.setItem(METHOD_STORAGE_KEY, id);
    } catch {
      // ignore
    }
  };

  const activeMethodMeta = MEDICAL_METHODS.find((m) => m.id === method) ?? MEDICAL_METHODS[0];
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
            <span className="text-emerald-400">⚕</span> Astrologia Medicinal Tradicional ({activeMethodMeta.shortLabel})
          </h2>
          <p className="text-xs text-[var(--twk-text-muted)]">
            {activeMethodMeta.description} Mapa ativo:{' '}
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

      {/* Selectable Methodology Bar (Clássicos Históricos & Contemporâneos Tradicionais) */}
      <div className="space-y-1 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] w-28 shrink-0">
            Clássicos:
          </span>
          {MEDICAL_METHODS.filter((m) => m.group === 'classic').map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => handleSelectMethod(m.id)}
              title={`${m.label} (${m.year})`}
              className={`px-2 py-0.5 rounded-md border text-[11px] cursor-pointer transition-colors ${
                method === m.id
                  ? 'border-[var(--twk-gold)] bg-[var(--twk-gold)] text-[#0b0e14] font-semibold'
                  : 'border-[var(--twk-border)] bg-[var(--twk-surface-2)] text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] hover:border-[var(--twk-gold)]/60'
              }`}
            >
              {m.shortLabel}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] w-28 shrink-0">
            Contemporâneos:
          </span>
          {MEDICAL_METHODS.filter((m) => m.group === 'contemporary').map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => handleSelectMethod(m.id)}
              title={`${m.label} (${m.year})`}
              className={`px-2 py-0.5 rounded-md border text-[11px] cursor-pointer transition-colors ${
                method === m.id
                  ? 'border-[var(--twk-gold)] bg-[var(--twk-gold)] text-[#0b0e14] font-semibold'
                  : 'border-[var(--twk-border)] bg-[var(--twk-surface-2)] text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] hover:border-[var(--twk-gold)]/60'
              }`}
            >
              {m.shortLabel}
            </button>
          ))}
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
        {/* === SUBTAB 1: BLAGRAVE (1671) === */}
        {subTab === 'overview' && method === 'blagrave_1671' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="twk-card rounded-xl p-4 space-y-2.5 border-l-2 border-l-[var(--twk-gold)]">
              <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
                Joseph Blagrave (1671) · Hora Planetária, Fase Lunar & Sizígia
              </div>
              <div className="twk-panel rounded-lg p-2.5 text-[11.5px] space-y-1">
                <div>
                  <strong>Planeta Ofensor:</strong>{' '}
                  <span style={{ color: PLANETS[report.blagrave.offendingPlanet.id].color }}>
                    {report.blagrave.offendingPlanet.glyph} {report.blagrave.offendingPlanet.name}
                  </span>{' '}
                  ({report.blagrave.offendingPlanet.signName}, Casa {report.blagrave.offendingPlanet.house})
                </div>
                <div className="text-[var(--twk-text-muted)]">{report.blagrave.planetaryHourTiming}</div>
              </div>
              <div className="twk-panel rounded-lg p-2.5 text-[11.5px] space-y-1">
                <div className="font-semibold text-[var(--twk-text)]">Coleta pela Fase da Lua</div>
                <p className="text-[var(--twk-text-muted)]">{report.blagrave.moonPhaseCollection}</p>
              </div>
              <div className="twk-panel rounded-lg p-2.5 text-[11px] text-[var(--twk-text-muted)]">
                <strong className="text-[var(--twk-text)]">Sizígia Anterior:</strong> {report.blagrave.syzygyNote}
              </div>
            </div>

            <div className="twk-card rounded-xl p-4 space-y-3">
              <div className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">
                Regra Prática de Simpatia & Antipatia Herbal
              </div>
              <div className="twk-panel rounded-lg p-3 border-l-2 border-l-emerald-400 text-[11.5px] space-y-1">
                <div className="font-semibold text-emerald-300">Por Antipatia (expulsar o excesso)</div>
                <p className="text-[var(--twk-text-muted)]">{report.blagrave.antipathyRule}</p>
              </div>
              <div className="twk-panel rounded-lg p-3 border-l-2 border-l-sky-400 text-[11.5px] space-y-1">
                <div className="font-semibold text-sky-300">Por Simpatia (fortalecer a faculdade)</div>
                <p className="text-[var(--twk-text-muted)]">{report.blagrave.sympathyRule}</p>
              </div>
            </div>
          </div>
        )}

        {/* === SUBTAB 1: PTOLEMY TETRABIBLOS III.12 === */}
        {subTab === 'overview' && method === 'ptolemy_tetrabiblos' && (
          <div className="space-y-4">
            <div className="twk-card rounded-xl p-4 space-y-2 border-l-2 border-l-[var(--twk-gold)]">
              <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
                Cláudio Ptolomeu · Tetrabiblos (Livro III, cap. 12)
              </div>
              <div className="text-base font-bold text-[var(--twk-text)]">{report.ptolemy.distinctionTitle}</div>
              <p className="text-[11.5px] text-[var(--twk-text-muted)]">{report.ptolemy.distinctionSummary}</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {report.ptolemy.maleficsHorizon.map((m) => (
                <div key={m.planetId} className="twk-card rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm" style={{ color: PLANETS[m.planetId].color }}>
                      {m.glyph} {m.name} — {m.signName} (Casa {m.house})
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--twk-surface-2)] text-[var(--twk-text-muted)]">
                      {m.positionVsHorizon === 'rising_oriental'
                        ? 'Oriental (ASC)'
                        : m.positionVsHorizon === 'setting_occidental'
                          ? 'Ocidental (DSC)'
                          : 'Intermediário'}
                    </span>
                  </div>
                  <div className="text-[11px] font-medium text-[var(--twk-gold)]">{m.classification}</div>
                  <p className="text-[11px] text-[var(--twk-text-muted)]">{m.bodyNote}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="twk-card rounded-xl p-4 space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
                  Avaliação dos Luminares (Sol & Lua)
                </div>
                <ul className="list-disc pl-4 text-[11.5px] text-[var(--twk-text-muted)] space-y-1">
                  {report.ptolemy.lightsAssessment.map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ul>
              </div>
              <div className="twk-card rounded-xl p-4 space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider text-rose-300 font-semibold">
                  Estrelas Nebulosas / Críticas nos Luminares ou ASC
                </div>
                {report.ptolemy.nebulousStarsHits.length === 0 ? (
                  <p className="text-[11.5px] text-[var(--twk-text-muted)]">
                    Nenhuma estrela nebulosa clássica (Plêiades, Antares, Facies, Copula, Spiculum, Algol, Praesepe) em conjunção aos luminares ou Ascendente.
                  </p>
                ) : (
                  <ul className="list-disc pl-4 text-[11px] text-rose-300 space-y-1">
                    {report.ptolemy.nebulousStarsHits.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {/* === SUBTAB 1: MARSILIO FICINO — DE VITA TRIPLICI === */}
        {subTab === 'overview' && method === 'ficino_devita' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="twk-card rounded-xl p-4 space-y-3 border-l-2 border-l-indigo-300">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-indigo-300 font-semibold">
                    Marsilio Ficino (1489) · Tríade da Melancolia (♄ · ☿ · ☽)
                  </div>
                  <div className="text-sm font-bold text-[var(--twk-text)] mt-0.5">{report.ficino.levelLabel}</div>
                </div>
                <span className="font-mono-deg text-xs px-2 py-0.5 rounded bg-[var(--twk-surface-2)] text-[var(--twk-gold)]">
                  Índice {report.ficino.strainScore}
                </span>
              </div>
              <div className="space-y-2">
                {report.ficino.triadNotes.map((t) => (
                  <div key={t.planetId} className="twk-panel rounded-lg p-2.5 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold" style={{ color: PLANETS[t.planetId].color }}>
                        {t.glyph} {t.name}
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                          t.status === 'Sobrecarga'
                            ? 'bg-rose-500/20 text-rose-300'
                            : t.status === 'Atenção'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <p className="text-[var(--twk-text-muted)] mt-0.5">{t.note}</p>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-[var(--twk-text)] italic">{report.ficino.vitalSpiritsNote}</p>
            </div>

            <div className="twk-card rounded-xl p-4 space-y-2 border-l-2 border-l-[var(--twk-gold)]">
              <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
                Remédios Solares & Jovianos (De Vita Libri Tres)
              </div>
              <div className="space-y-2 text-[11.5px]">
                <div className="twk-panel rounded-lg p-2.5">
                  <strong className="text-[var(--twk-gold)]">Luz & Ar Livre:</strong>{' '}
                  <span className="text-[var(--twk-text-muted)]">{report.ficino.remedies.solarAndLight}</span>
                </div>
                <div className="twk-panel rounded-lg p-2.5">
                  <strong className="text-[var(--twk-gold)]">Música & Harmonia:</strong>{' '}
                  <span className="text-[var(--twk-text-muted)]">{report.ficino.remedies.musicAndHarmony}</span>
                </div>
                <div className="twk-panel rounded-lg p-2.5">
                  <strong className="text-[var(--twk-gold)]">Aromas & Ervas:</strong>{' '}
                  <span className="text-emerald-300 italic">{report.ficino.remedies.aromasAndHerbs}</span>
                </div>
                <div className="twk-panel rounded-lg p-2.5">
                  <strong className="text-[var(--twk-gold)]">Movimento & Repouso:</strong>{' '}
                  <span className="text-[var(--twk-text-muted)]">{report.ficino.remedies.movementAndRest}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* === SUBTAB 1: J. LEE LEHMAN — TRADITIONAL MATRIX === */}
        {subTab === 'overview' && method === 'lehman_traditional' && (
          <div className="space-y-3">
            <div className="twk-card rounded-xl p-4 border-l-2 border-l-[var(--twk-gold)] space-y-1">
              <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
                J. Lee Lehman · Auditoria Iatromatemática em Múltiplas Camadas
              </div>
              <p className="text-xs text-[var(--twk-text)]">{report.lehman.convergenceSummary}</p>
            </div>

            <div className="twk-card rounded-xl overflow-hidden">
              <table className="w-full text-[11px]">
                <thead className="bg-[var(--twk-surface-2)] text-[var(--twk-text-muted)] border-b border-[var(--twk-border)]">
                  <tr>
                    <th className="text-left py-2 px-3">Camada / Fator</th>
                    <th className="text-left py-2 px-2">Astro / Ponto</th>
                    <th className="text-left py-2 px-2">Signo & Casa</th>
                    <th className="text-left py-2 px-2">Ess.</th>
                    <th className="text-left py-2 px-2">Indicadores</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--twk-border-subtle)]/60">
                  {report.lehman.rows.map((r, i) => (
                    <tr
                      key={i}
                      className={
                        r.concern === 'high'
                          ? 'bg-rose-500/10'
                          : r.concern === 'moderate'
                            ? 'bg-amber-500/8'
                            : ''
                      }
                    >
                      <td className="py-2 px-3 font-medium text-[var(--twk-text)]">{r.factor}</td>
                      <td className="py-2 px-2 font-mono-deg">{r.planetOrPoint}</td>
                      <td className="py-2 px-2 text-[var(--twk-text-muted)]">{r.houseAndSign}</td>
                      <td className="py-2 px-2 font-mono-deg">{r.essentialScore}</td>
                      <td className="py-2 px-2 text-[var(--twk-text-muted)]">{r.flags.join(' · ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {report.lehman.fixedStarClinicalAlerts.length > 0 && (
              <div className="twk-card rounded-xl p-3.5 space-y-1">
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
                  Estrelas Fixas nos Significadores Clínicos
                </div>
                <ul className="list-disc pl-4 text-[11px] text-[var(--twk-text-muted)] space-y-0.5">
                  {report.lehman.fixedStarClinicalAlerts.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* === SUBTAB 1: JUDITH HILL — PLANETARY PATHOLOGY === */}
        {subTab === 'overview' && method === 'hill_pathology' && (
          <div className="space-y-3">
            <div className="twk-card rounded-xl p-4 border-l-2 border-l-emerald-400 space-y-1">
              <div className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">
                Judith Hill · Mapeamento de Patologia Planetária
              </div>
              <p className="text-xs font-medium text-[var(--twk-text)]">{report.hill.dominantPattern}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {report.hill.markers.map((m) => (
                <div
                  key={m.planetId}
                  className={`twk-panel rounded-xl p-3 border-l-2 space-y-1 ${
                    m.severity === 'high'
                      ? 'border-l-rose-400'
                      : m.severity === 'moderate'
                        ? 'border-l-amber-400'
                        : 'border-l-emerald-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs" style={{ color: PLANETS[m.planetId].color }}>
                      {m.glyph} {m.name}
                    </span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                        m.severity === 'high'
                          ? 'bg-rose-500/20 text-rose-300'
                          : m.severity === 'moderate'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {m.categoryLabel}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-[var(--twk-gold)]">{m.signAndHouse}</div>
                  <div className="text-[10.5px] text-[var(--twk-text-muted)]">{m.organs}</div>
                  <div className="text-[10.5px] text-[var(--twk-text)] pt-0.5">
                    {m.markers.join(' · ')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* === SUBTAB 1: OVERVIEW (ADAPTS TO SELECTED METHOD) === */}
        {subTab === 'overview' && method === 'saunders_1677' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Locus Morbi */}
            <div className="twk-card rounded-xl p-4 space-y-2.5 border-l-2 border-l-[var(--twk-gold)]">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
                  Richard Saunders (1677) · Sede da Doença (Locus Morbi)
                </div>
                <div className="text-base font-bold mt-0.5 text-[var(--twk-text)]">
                  {report.saunders.locusMorbi.glyph} {report.saunders.locusMorbi.signName} · Casa {report.saunders.locusMorbi.houseNumber} ({report.saunders.locusMorbi.decanNumber}º Decanato)
                </div>
              </div>

              <div className="twk-panel rounded-lg p-2.5 space-y-1 text-[11.5px]">
                <div>
                  <strong className="text-[var(--twk-gold)]">Região Anatômica:</strong> {report.saunders.locusMorbi.bodyRegion}
                </div>
                <div className="text-[var(--twk-text-muted)]">
                  <strong>Sistemas / Órgãos:</strong> {report.saunders.locusMorbi.organs}
                </div>
                <div className="text-[var(--twk-text-muted)]">
                  <strong>Face/Decanato ({report.saunders.locusMorbi.decanRange}):</strong> Regência de{' '}
                  <strong className="text-[var(--twk-text)]">
                    {report.saunders.locusMorbi.faceRulerGlyph} {report.saunders.locusMorbi.faceRulerName}
                  </strong>
                </div>
              </div>

              <ul className="text-[11px] text-[var(--twk-text-muted)] list-disc pl-4 space-y-1">
                {report.saunders.locusMorbi.contributingFactors.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>

            {/* Corrupted Humor & Prognosis */}
            <div className="twk-card rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
                    Humor Corrompido & Julgamento de Evolução
                  </div>
                  <div className="text-sm font-bold text-[var(--twk-text)] mt-0.5">
                    {report.saunders.corruptedHumor.namePt} ({report.saunders.corruptedHumor.qualityLabel})
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                    report.saunders.prognosis.lean === 'recovery'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : report.saunders.prognosis.lean === 'chronic'
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {report.saunders.prognosis.label}
                </span>
              </div>

              <div className="twk-panel rounded-lg p-2.5 text-[11px] space-y-1">
                <div>
                  <strong>Fonte:</strong> {report.saunders.corruptedHumor.sourceLabel}
                </div>
                <p className="text-[var(--twk-text-muted)]">{report.saunders.corruptedHumor.description}</p>
              </div>

              <div className="space-y-1">
                <div className="text-[10.5px] uppercase tracking-wider text-[var(--twk-text-muted)] font-semibold">
                  Critérios de Prognóstico (Saunders)
                </div>
                <ul className="text-[11px] text-[var(--twk-text-muted)] list-disc pl-4 space-y-1">
                  {report.saunders.prognosis.criteria.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
              <p className="text-[10.5px] text-[var(--twk-text-muted)] italic border-t border-[var(--twk-border-subtle)] pt-1.5">
                {report.saunders.prognosis.decumbitureNote}
              </p>
            </div>

            {/* Sympathy & Antipathy Table */}
            <div className="lg:col-span-2 twk-card rounded-xl p-4 space-y-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
                Simpatias & Antipatias Planetárias (Saunders — Terapia Clássica por Oposição)
              </div>
              <p className="text-[11.5px] text-[var(--twk-text-muted)]">{report.saunders.sympathyAntipathy.remedyRule}</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="twk-panel rounded-lg p-3 space-y-1.5 border-l-2 border-l-rose-400">
                  <div className="font-semibold text-xs text-rose-300">
                    Planeta da Doença: {report.saunders.sympathyAntipathy.diseasePlanetGlyph} {report.saunders.sympathyAntipathy.diseasePlanetName}
                  </div>
                  <div className="text-[11px] text-[var(--twk-text-muted)]">
                    Natureza: {report.saunders.sympathyAntipathy.diseaseHumor}
                  </div>
                  <div className="text-[11px] text-[var(--twk-text)]">
                    <strong>Apoio por Simpatia:</strong> {report.saunders.sympathyAntipathy.sympathySupport}
                  </div>
                </div>

                <div className="twk-panel rounded-lg p-3 space-y-1.5 border-l-2 border-l-emerald-400">
                  <div className="font-semibold text-xs text-emerald-300">
                    Planetas em Antipatia (Para Resistir ao Humor Excessivo)
                  </div>
                  <ul className="space-y-1 text-[11px]">
                    {report.saunders.sympathyAntipathy.antipathyPlanets.map((ap) => (
                      <li key={ap.id} className="text-[var(--twk-text)]">
                        <strong className="text-[var(--twk-gold)]">
                          {ap.glyph} {ap.name}:
                        </strong>{' '}
                        <span className="text-[var(--twk-text-muted)]">{ap.reason}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="text-[10.5px] text-emerald-300/90 italic pt-1 border-t border-[var(--twk-border-subtle)]">
                    Ervas clássicas em antipatia: {report.saunders.sympathyAntipathy.antipathyHerbs}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {subTab === 'overview' && method === 'hofman_elements' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Separation: Natal Temperament vs Disease Element */}
            <div className="twk-card rounded-xl p-4 space-y-3 border-l-2 border-l-sky-400">
              <div className="text-[10px] uppercase tracking-wider text-sky-400 font-semibold">
                Oscar Hofman · Separação Temperamento Natal vs. Doença
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="twk-panel rounded-lg p-2.5">
                  <div className="text-[10px] uppercase text-[var(--twk-text-muted)]">Temperamento Natal</div>
                  <div className="font-bold text-xs text-[var(--twk-text)] mt-0.5">
                    {report.hofman.natalTemperament.primaryLabel}
                  </div>
                  <div className="font-mono-deg text-[10.5px] text-[var(--twk-text-muted)] mt-0.5">
                    Calor {report.hofman.natalTemperament.calor > 0 ? `+${report.hofman.natalTemperament.calor}` : report.hofman.natalTemperament.calor} · Umidez {report.hofman.natalTemperament.umidez > 0 ? `+${report.hofman.natalTemperament.umidez}` : report.hofman.natalTemperament.umidez}
                  </div>
                </div>
                <div className="twk-panel rounded-lg p-2.5">
                  <div className="text-[10px] uppercase text-[var(--twk-text-muted)]">Elemento da Doença</div>
                  <div className="font-bold text-xs text-[var(--twk-gold)] mt-0.5">
                    {report.hofman.diseaseElement.elementPt} ({report.hofman.diseaseElement.qualitiesPt})
                  </div>
                  <div className="text-[10.5px] text-[var(--twk-text-muted)] mt-0.5">
                    Via {report.hofman.diseaseSignificator.glyph} {report.hofman.diseaseSignificator.name} (C{report.hofman.diseaseSignificator.house})
                  </div>
                </div>
              </div>
              <p
                className={`text-[11.5px] rounded-lg p-2.5 border ${
                  report.hofman.natalTemperament.reinforcesDisease
                    ? 'bg-rose-500/10 border-rose-500/35 text-rose-300'
                    : 'bg-sky-500/10 border-sky-500/30 text-[var(--twk-text)]'
                }`}
              >
                {report.hofman.natalTemperament.separationNote}
              </p>

              {/* Elemental Balance Bars */}
              <div className="space-y-1.5 pt-1">
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] font-semibold">
                  Balanço dos 4 Elementos (7 Planetas + ASC + Cúspide C6)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {report.hofman.elementBalance.map((eb) => (
                    <div key={eb.element} className="twk-panel rounded-lg p-2 text-center">
                      <div className="text-[10px] text-[var(--twk-text-muted)]">{eb.label.split(' ')[0]}</div>
                      <div className="text-base font-bold font-mono-deg text-[var(--twk-text)]">{eb.count}</div>
                      <div
                        className={`text-[9.5px] font-semibold ${
                          eb.status === 'excess'
                            ? 'text-rose-300'
                            : eb.status === 'deficiency'
                              ? 'text-amber-300'
                              : 'text-emerald-300'
                        }`}
                      >
                        {eb.status === 'excess' ? 'Excesso' : eb.status === 'deficiency' ? 'Falta' : 'Equilibrado'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Therapeutic Elemental Plan */}
            <div className="twk-card rounded-xl p-4 space-y-2.5 border-l-2 border-l-emerald-400">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">
                  {report.hofman.therapeuticPlan.strategyTitle}
                </div>
                <div className="text-sm font-bold text-[var(--twk-text)] mt-0.5">
                  Alvo Elemental: {report.hofman.therapeuticPlan.targetElementPt}
                </div>
              </div>

              <div className="space-y-1.5 text-[11px]">
                <div className="twk-panel rounded-lg p-2">
                  <strong className="text-[var(--twk-gold)]">Alimentos:</strong>{' '}
                  <span className="text-[var(--twk-text-muted)]">{report.hofman.therapeuticPlan.foods}</span>
                </div>
                <div className="twk-panel rounded-lg p-2">
                  <strong className="text-[var(--twk-gold)]">Temperos & Bebidas:</strong>{' '}
                  <span className="text-[var(--twk-text-muted)]">{report.hofman.therapeuticPlan.spicesAndDrinks}</span>
                </div>
                <div className="twk-panel rounded-lg p-2">
                  <strong className="text-[var(--twk-gold)]">Clima & Rotina:</strong>{' '}
                  <span className="text-[var(--twk-text-muted)]">{report.hofman.therapeuticPlan.climateAndRoutine}</span>
                </div>
                <div className="twk-panel rounded-lg p-2">
                  <strong className="text-[var(--twk-gold)]">Ervas do Elemento:</strong>{' '}
                  <span className="text-emerald-300 italic">{report.hofman.therapeuticPlan.herbsByElement}</span>
                </div>
                <div className="twk-panel rounded-lg p-2">
                  <strong className="text-[var(--twk-gold)]">Equilíbrio Emocional:</strong>{' '}
                  <span className="text-[var(--twk-text-muted)]">{report.hofman.therapeuticPlan.emotionalBalance}</span>
                </div>
              </div>
            </div>

            {/* Significator Election Ranking */}
            <div className="twk-card rounded-xl p-4 space-y-2">
              <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
                Protocolo de Eleição do Significador da Doença
              </div>
              <div className="space-y-1.5">
                {report.hofman.candidates.map((cand, idx) => (
                  <div
                    key={cand.planetId}
                    className={`twk-panel rounded-lg p-2 flex flex-wrap items-center justify-between gap-2 ${
                      idx === 0 ? 'border border-[var(--twk-gold)]/55' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-xs flex items-center gap-1.5">
                        <span style={{ color: PLANETS[cand.planetId].color }}>
                          {cand.glyph} {cand.name}
                        </span>
                        <span className="text-[10.5px] font-normal text-[var(--twk-text-muted)]">
                          {cand.signName} ({cand.elementPt}) · C{cand.house}
                        </span>
                        {idx === 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] text-[9.5px]">
                            Eleito
                          </span>
                        )}
                      </div>
                      <div className="text-[10.5px] text-[var(--twk-text-muted)] mt-0.5">
                        {cand.reasons.join(' · ')}
                      </div>
                    </div>
                    <span className="font-mono-deg text-xs font-bold text-[var(--twk-gold)] shrink-0">
                      {cand.score} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Medical Timing via Profection */}
            <div className="twk-card rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
                  Temporização Médica (Profecção Anual)
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    report.hofman.medicalTiming.alertLevel === 'high'
                      ? 'bg-rose-500/20 text-rose-300'
                      : report.hofman.medicalTiming.alertLevel === 'moderate'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                  }`}
                >
                  Casa {report.hofman.medicalTiming.profectedHouse} · {report.hofman.medicalTiming.chronocratorGlyph} {report.hofman.medicalTiming.chronocratorName}
                </span>
              </div>
              <p className="text-[11.5px] text-[var(--twk-text)] leading-relaxed">
                {report.hofman.medicalTiming.detail}
              </p>
              {!report.hofman.medicalTiming.isNatalApplicable && (
                <div className="text-[10.5px] text-[var(--twk-text-muted)] italic">
                  Nota: este mapa não está marcado como Natal; para prevenção anual, abra um mapa natal na aba atual.
                </div>
              )}
            </div>
          </div>
        )}

        {/* === SUBTAB 1: HUMORAL CONSTITUTION & CLINICAL HOUSES (CLASSIC GALEN/LILLY/CULPEPER) === */}
        {subTab === 'overview' && method === 'classic_galen' && (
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

        {/* Compact bibliographic reference strip */}
        <details className="twk-card rounded-xl px-4 py-2.5 text-[11px]">
          <summary className="cursor-pointer font-semibold text-[var(--twk-gold)]">
            📚 Obras e autores clássicos na mesma linha de Astrologia Médica
          </summary>
          <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2 text-[var(--twk-text-muted)]">
            <div>
              <strong className="text-[var(--twk-text)]">Clássicos históricos (séc. II–XVII):</strong>
              <ul className="list-disc pl-4 mt-1 space-y-0.5">
                <li><strong>Joseph Blagrave</strong> — <em>Astrological Practice of Physick</em> (1671): decúbito, simpatias/antipatias e receitas herbais.</li>
                <li><strong>Nicholas Culpeper</strong> — <em>Semeiotica Uranica</em> (1651) &amp; <em>Complete Herbal</em>: referência direta para decúbito e ervas.</li>
                <li><strong>William Lilly</strong> — <em>Christian Astrology</em> (1647, Livro II): julgamento das casas clínicas e perguntas de doença.</li>
                <li><strong>Cláudio Ptolomeu</strong> — <em>Tetrabiblos</em> III.12 &amp; <em>Centilóquio</em> §20.</li>
                <li><strong>Galeno</strong> — <em>De Diebus Decretoriis</em> (base dos Dias Críticos Lunares).</li>
                <li><strong>Marsilio Ficino</strong> — <em>De Vita Triplici</em>: melancolia e regime astral dos humores.</li>
              </ul>
            </div>
            <div>
              <strong className="text-[var(--twk-text)]">Referências contemporâneas tradicionais:</strong>
              <ul className="list-disc pl-4 mt-1 space-y-0.5">
                <li><strong>Oscar Hofman</strong> — <em>Classical Medical Astrology: Healing with the Elements</em> (selecionável acima).</li>
                <li><strong>J. Lee Lehman</strong> — <em>Traditional Medical Astrology</em>: compilação acadêmica das fontes árabes, medievais e renascentistas.</li>
                <li><strong>Judith Hill</strong> — <em>Medical Astrology: A Guide to Planetary Pathology</em>: prática clínica e correspondências anatômicas.</li>
                <li><strong>Richard Saunders</strong> — <em>The Astrological Judgment and Practice of Physick</em> (1677, selecionável acima).</li>
              </ul>
            </div>
          </div>
        </details>
      </div>
    </div>
  );
};
