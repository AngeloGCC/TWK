import React, { useMemo, useState } from 'react';
import {
  COMPARISON_CONTEXTS,
  compareTraditionalCharts,
  computeMultiChartSummary,
  type ComparisonContext,
} from '../engine/comparison';
import { ASPECT_DEFS } from '../engine/constants';
import { formatOrb } from '../engine/math';
import type {
  CalculatedChart,
  ChartInput,
  SavedChartRecord,
  WorkspaceTab,
} from '../engine/types';

interface ComparisonSidebarPanelProps {
  primaryChart: CalculatedChart;
  secondaryChart?: CalculatedChart | null;
  tertiaryChart?: CalculatedChart | null;
  quaternaryChart?: CalculatedChart | null;
  secondaryLabel?: string;
  tertiaryLabel?: string;
  quaternaryLabel?: string;
  savedCharts: SavedChartRecord[];
  openTabs: WorkspaceTab[];
  activeTabId: string;
  onAddOverlayChart: (input: ChartInput, label: string) => void;
  onRemoveOverlaySlot: (slot: 'secondary' | 'tertiary' | 'quaternary') => void;
  onOpenHistoricalDb: () => void;
  onAttachTransitsNow: () => void;
}

const RING_COLORS = ['#e4b960', '#5eb5f7', '#6bd4a5', '#c892f5'];
const RING_TAGS = ['A', 'B', 'C', 'D'];

export const ComparisonSidebarPanel: React.FC<ComparisonSidebarPanelProps> = ({
  primaryChart,
  secondaryChart,
  tertiaryChart,
  quaternaryChart,
  secondaryLabel,
  tertiaryLabel,
  quaternaryLabel,
  savedCharts,
  openTabs,
  activeTabId,
  onAddOverlayChart,
  onRemoveOverlaySlot,
  onOpenHistoricalDb,
  onAttachTransitsNow,
}) => {
  const [context, setContext] = useState<ComparisonContext>('marriage');
  const [pairIndices, setPairIndices] = useState<[number, number]>([0, 1]);
  const [overlayDir, setOverlayDir] = useState<'bInA' | 'aInB'>('bInA');
  const [showAddPicker, setShowAddPicker] = useState(false);

  const chartsList = useMemo(() => {
    const arr: Array<{
      slot: 'primary' | 'secondary' | 'tertiary' | 'quaternary';
      label: string;
      chart: CalculatedChart;
      color: string;
      tag: string;
    }> = [
      {
        slot: 'primary',
        label: primaryChart.input.name,
        chart: primaryChart,
        color: RING_COLORS[0],
        tag: RING_TAGS[0],
      },
    ];
    if (secondaryChart) {
      arr.push({
        slot: 'secondary',
        label: secondaryLabel || secondaryChart.input.name,
        chart: secondaryChart,
        color: RING_COLORS[1],
        tag: RING_TAGS[1],
      });
    }
    if (tertiaryChart) {
      arr.push({
        slot: 'tertiary',
        label: tertiaryLabel || tertiaryChart.input.name,
        chart: tertiaryChart,
        color: RING_COLORS[2],
        tag: RING_TAGS[2],
      });
    }
    if (quaternaryChart) {
      arr.push({
        slot: 'quaternary',
        label: quaternaryLabel || quaternaryChart.input.name,
        chart: quaternaryChart,
        color: RING_COLORS[3],
        tag: RING_TAGS[3],
      });
    }
    return arr;
  }, [
    primaryChart,
    secondaryChart,
    tertiaryChart,
    quaternaryChart,
    secondaryLabel,
    tertiaryLabel,
    quaternaryLabel,
  ]);

  const safeIdxA = pairIndices[0] < chartsList.length ? pairIndices[0] : 0;
  const safeIdxB =
    pairIndices[1] < chartsList.length && pairIndices[1] !== safeIdxA
      ? pairIndices[1]
      : chartsList.length > 1
        ? 1
        : 0;

  const activePairReport = useMemo(() => {
    if (chartsList.length < 2) return null;
    return compareTraditionalCharts(
      chartsList[safeIdxA].chart,
      chartsList[safeIdxB].chart,
      context
    );
  }, [chartsList, safeIdxA, safeIdxB, context]);

  const multiSummary = useMemo(() => {
    if (chartsList.length < 3) return null;
    return computeMultiChartSummary(
      chartsList.map((x) => x.chart),
      context
    );
  }, [chartsList, context]);

  const otherTabs = openTabs.filter((t) => t.id !== activeTabId);
  const canAddMore = chartsList.length < 4;

  return (
    <div className="space-y-3">
      {/* Active Overlaid Charts Manager (2, 3, or 4 rings!) */}
      <div className="twk-panel rounded-lg p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
            Mapas Sobrepostos ({chartsList.length}/4 Rodas)
          </span>
          {canAddMore && (
            <button
              type="button"
              onClick={() => setShowAddPicker((v) => !v)}
              className="px-2 py-0.5 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold text-[10.5px] cursor-pointer hover:opacity-90"
            >
              + Sobrepor Mapa
            </button>
          )}
        </div>

        <div className="space-y-1">
          {chartsList.map((item) => (
            <div
              key={item.slot}
              className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[var(--twk-surface)] border border-[var(--twk-border-subtle)] text-[11px]"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 text-[#0b0e14]"
                  style={{ backgroundColor: item.color }}
                >
                  {item.tag}
                </span>
                <span className="truncate font-medium">{item.label}</span>
              </div>
              {item.slot !== 'primary' ? (
                <button
                  type="button"
                  onClick={() => onRemoveOverlaySlot(item.slot as 'secondary' | 'tertiary' | 'quaternary')}
                  className="text-[10px] text-[var(--twk-text-muted)] hover:text-rose-400 cursor-pointer shrink-0"
                  title="Remover desta sobreposição"
                >
                  ✕
                </button>
              ) : (
                <span className="text-[9.5px] text-[var(--twk-text-muted)] shrink-0">Base</span>
              )}
            </div>
          ))}
        </div>

        {/* Add chart picker drawer */}
        {(showAddPicker || chartsList.length < 2) && canAddMore && (
          <div className="rounded-lg bg-[var(--twk-surface)] border border-[var(--twk-gold)]/35 p-2 space-y-2 text-[11px]">
            <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] font-semibold">
              Escolha um mapa para sobrepor (Roda {RING_TAGS[chartsList.length]}):
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onAttachTransitsNow();
                  setShowAddPicker(false);
                }}
                className="px-2 py-1 rounded border border-sky-500/40 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20 text-[10.5px] cursor-pointer"
              >
                + Trânsitos Agora
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddPicker(false);
                  onOpenHistoricalDb();
                }}
                className="px-2 py-1 rounded border border-[var(--twk-gold)]/45 bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] hover:bg-[var(--twk-gold)] hover:text-[#0b0e14] text-[10.5px] cursor-pointer font-medium"
              >
                ★ Acervo Histórico (Famosos/Eventos)
              </button>
            </div>

            {otherTabs.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] text-[var(--twk-text-muted)]">De outra aba aberta:</div>
                <div className="max-h-24 overflow-y-auto space-y-1">
                  {otherTabs.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        onAddOverlayChart(t.chartInput, t.title);
                        setShowAddPicker(false);
                      }}
                      className="w-full text-left px-2 py-1 rounded bg-[var(--twk-surface-2)] hover:border-[var(--twk-gold)] border border-transparent truncate cursor-pointer text-[11px]"
                    >
                      + {t.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {savedCharts.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] text-[var(--twk-text-muted)]">Da memória da sua conta:</div>
                <div className="max-h-36 overflow-y-auto space-y-1">
                  {savedCharts.map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => {
                        onAddOverlayChart(rec.input, rec.input.name);
                        setShowAddPicker(false);
                      }}
                      className="w-full text-left px-2 py-1 rounded bg-[var(--twk-surface-2)] hover:bg-[var(--twk-surface-3)] flex items-center justify-between gap-2 cursor-pointer text-[11px]"
                    >
                      <span className="truncate font-medium">+ {rec.input.name}</span>
                      <span className="font-mono-deg text-[10px] text-[var(--twk-text-muted)] shrink-0">
                        {rec.input.day}/{rec.input.month}/{rec.input.year}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* When at least 2 charts are overlaid, render the full Lilly / Ptolemy / Bonatti comparison */}
      {chartsList.length >= 2 && activePairReport && (
        <>
          {/* Context Switcher (Noivos, Amizade, Sociedade, Geral) */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-4 gap-1 text-[10.5px]">
              {COMPARISON_CONTEXTS.map((ctx) => (
                <button
                  key={ctx.id}
                  type="button"
                  onClick={() => setContext(ctx.id)}
                  className={`py-1 px-1.5 rounded border cursor-pointer transition-colors ${
                    context === ctx.id
                      ? 'border-[var(--twk-gold)] bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] font-semibold'
                      : 'border-[var(--twk-border)] bg-[var(--twk-surface)] text-[var(--twk-text-muted)] hover:text-[var(--twk-text)]'
                  }`}
                >
                  {ctx.shortLabel}
                </button>
              ))}
            </div>
            <div className="text-[10px] text-[var(--twk-text-muted)] italic">
              {COMPARISON_CONTEXTS.find((c) => c.id === context)?.authorities}
            </div>
          </div>

          {/* Multi-Chart Matrix (when 3 or 4 charts are overlaid!) */}
          {multiSummary && (
            <div className="twk-panel rounded-lg p-2.5 space-y-2 border-l-2 border-l-emerald-400">
              <div className="text-[10px] uppercase tracking-wider text-emerald-300 font-semibold">
                Matriz Multi-Mapas ({multiSummary.chartCount} Mapas) — Clique em um par para detalhar
              </div>
              <div className="space-y-1">
                {multiSummary.pairs.map((pr) => {
                  const selected = safeIdxA === pr.indexA && safeIdxB === pr.indexB;
                  return (
                    <button
                      key={`${pr.indexA}-${pr.indexB}`}
                      type="button"
                      onClick={() => setPairIndices([pr.indexA, pr.indexB])}
                      className={`w-full text-left px-2 py-1.5 rounded border flex items-center justify-between gap-2 text-[11px] cursor-pointer ${
                        selected
                          ? 'border-[var(--twk-gold)] bg-[var(--twk-gold-soft)]'
                          : 'border-[var(--twk-border-subtle)] bg-[var(--twk-surface)] hover:border-[var(--twk-gold)]/50'
                      }`}
                    >
                      <span className="truncate font-medium">
                        <strong style={{ color: RING_COLORS[pr.indexA] }}>{RING_TAGS[pr.indexA]}</strong> ×{' '}
                        <strong style={{ color: RING_COLORS[pr.indexB] }}>{RING_TAGS[pr.indexB]}</strong>:{' '}
                        {pr.nameA} × {pr.nameB}
                      </span>
                      <span className="font-mono-deg font-bold text-[var(--twk-gold)] shrink-0">
                        {pr.score}/100
                      </span>
                    </button>
                  );
                })}
              </div>

              {multiSummary.sharedHotSigns.length > 0 && (
                <div className="pt-1 border-t border-[var(--twk-border-subtle)] text-[10.5px]">
                  <div className="text-[var(--twk-text-muted)] mb-1">Signos concentrados entre os mapas:</div>
                  <div className="flex flex-wrap gap-1">
                    {multiSummary.sharedHotSigns.map((sh) => (
                      <span key={sh.signIndex} className="px-1.5 py-0.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border-subtle)] font-mono-deg text-[10px]">
                        {sh.glyph} {sh.signName}: {sh.planets.join(' ')}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Concord Score Card */}
          <div className="twk-panel rounded-lg p-3 border-l-2 border-l-[var(--twk-gold)] space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">
                  Par {RING_TAGS[safeIdxA]} × {RING_TAGS[safeIdxB]} · Julgamento Tradicional
                </div>
                <div className="text-sm font-bold text-[var(--twk-gold)] mt-0.5">
                  {activePairReport.concordGrade}
                </div>
              </div>
              <div
                className={`px-2.5 py-1 rounded-lg font-mono-deg text-sm font-bold shrink-0 ${
                  activePairReport.concordScore >= 70
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : activePairReport.concordScore >= 50
                      ? 'bg-[var(--twk-gold-soft)] text-[var(--twk-gold)]'
                      : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {activePairReport.concordScore}/100
              </div>
            </div>
            <p className="text-[11px] text-[var(--twk-text-muted)] leading-relaxed">
              {activePairReport.verdictSummary}
            </p>
          </div>

          {/* Traditional Findings (Lilly, Ptolemy, Dorotheus, Bonatti) */}
          <div className="space-y-1.5">
            <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
              Testemunhos Clássicos (Lilly · Ptolomeu · Bonatti)
            </div>
            {activePairReport.findings.map((f) => (
              <div
                key={f.id}
                className={`rounded-lg p-2 border text-[11px] space-y-0.5 ${
                  f.verdict === 'concord'
                    ? 'bg-emerald-500/10 border-emerald-500/30'
                    : f.verdict === 'friction'
                      ? 'bg-rose-500/10 border-rose-500/30'
                      : 'bg-amber-500/10 border-amber-500/30'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-[var(--twk-text)]">{f.title}</span>
                  <span
                    className={`font-mono-deg text-[10px] font-bold shrink-0 ${
                      f.points > 0 ? 'text-emerald-300' : f.points < 0 ? 'text-rose-300' : 'text-amber-300'
                    }`}
                  >
                    {f.points > 0 ? `+${f.points}` : f.points}
                  </span>
                </div>
                <div className="text-[10px] text-[var(--twk-gold)]/90">{f.authority}</div>
                <p className="text-[10.5px] text-[var(--twk-text-muted)] leading-relaxed">{f.detail}</p>
              </div>
            ))}
          </div>

          {/* Inter-Chart Mutual Receptions */}
          {activePairReport.mutualReceptions.length > 0 && (
            <div className="twk-panel rounded-lg p-2.5 space-y-1">
              <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)] font-semibold">
                Recepções Mútuas Inter-Mapas ({activePairReport.mutualReceptions.length})
              </div>
              {activePairReport.mutualReceptions.map((mr, i) => (
                <div key={i} className="text-[11px] text-emerald-300">
                  ⇄ {mr.description}
                </div>
              ))}
            </div>
          )}

          {/* House Overlays (B in A's houses / A in B's houses) */}
          <div className="twk-panel rounded-lg p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] font-semibold">
                Sobreposição de Casas
              </span>
              <div className="flex rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] p-0.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => setOverlayDir('bInA')}
                  className={`px-1.5 py-0.5 rounded cursor-pointer ${
                    overlayDir === 'bInA'
                      ? 'bg-[var(--twk-gold)] text-[#0b0e14] font-semibold'
                      : 'text-[var(--twk-text-muted)]'
                  }`}
                >
                  {RING_TAGS[safeIdxB]} nas Casas de {RING_TAGS[safeIdxA]}
                </button>
                <button
                  type="button"
                  onClick={() => setOverlayDir('aInB')}
                  className={`px-1.5 py-0.5 rounded cursor-pointer ${
                    overlayDir === 'aInB'
                      ? 'bg-[var(--twk-gold)] text-[#0b0e14] font-semibold'
                      : 'text-[var(--twk-text-muted)]'
                  }`}
                >
                  {RING_TAGS[safeIdxA]} nas Casas de {RING_TAGS[safeIdxB]}
                </button>
              </div>
            </div>

            <div className="space-y-1">
              {(overlayDir === 'bInA' ? activePairReport.bInAHouses : activePairReport.aInBHouses).map(
                (h) => (
                  <div
                    key={h.planetId}
                    className="flex items-start justify-between gap-2 text-[11px] py-1 border-b border-[var(--twk-border-subtle)]/50"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold" style={{ color: h.planetColor }}>
                        {h.planetGlyph} {h.planetName}
                      </span>{' '}
                      <span className="font-mono-deg text-[10px] text-[var(--twk-text-muted)]">
                        ({h.signFormatted})
                      </span>
                      <div className="text-[10px] text-[var(--twk-text-muted)]">{h.note}</div>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded font-mono-deg text-[10px] font-semibold shrink-0 ${
                        h.tone === 'benefic'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : h.tone === 'malefic'
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-[var(--twk-surface-3)] text-[var(--twk-text)]'
                      }`}
                    >
                      Casa {h.houseInOther}
                    </span>
                  </div>
                )
              )}
            </div>
          </div>

          {/* Complete Classical Inter-Aspects Table */}
          <div className="twk-panel rounded-lg p-2.5 space-y-1.5">
            <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] font-semibold">
              Inter-Aspectos Ptolomaicos ({activePairReport.interAspects.length})
            </div>
            {activePairReport.interAspects.length === 0 ? (
              <div className="text-[11px] text-[var(--twk-text-muted)]">
                Nenhum inter-aspecto ptolomaico dentro das orbes clássicas.
              </div>
            ) : (
              <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
                {activePairReport.interAspects.map((a) => (
                  <div
                    key={a.id}
                    className="p-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border-subtle)]/70 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">
                        {a.pointAGlyph} {a.pointALabel} ({RING_TAGS[safeIdxA]}){' '}
                        <span style={{ color: ASPECT_DEFS[a.type].color }}>
                          {ASPECT_DEFS[a.type].glyph}
                        </span>{' '}
                        {a.pointBGlyph} {a.pointBLabel} ({RING_TAGS[safeIdxB]})
                      </span>
                      <span className="font-mono-deg text-[10px] text-[var(--twk-text-muted)] shrink-0">
                        {formatOrb(a.orb)}
                      </span>
                    </div>
                    {a.reception && (
                      <div className={`text-[10px] mt-0.5 ${a.mutualReception ? 'text-[var(--twk-gold)] font-medium' : 'text-[var(--twk-text-muted)]'}`}>
                        {a.reception}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
