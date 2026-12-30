import React, { useMemo, useState } from 'react';
import {
  computePhysiognomy,
  type FourHumor,
  type PhysiognomySegmentReport,
} from '../engine/physiognomy';
import { TEMPERAMENT_METHODS } from '../engine/temperament';
import type { CalculatedChart } from '../engine/types';

interface PhysiognomyProfileCardProps {
  chart: CalculatedChart;
}

type PaletteMode = 'print' | 'twk' | 'silhouette';
type DrawMode = 'interpolated' | 'discrete';
type ViewMode = 'composite' | 'global';

const PRINT_COLORS: Record<FourHumor, string> = {
  sanguine: '#e04f4f',    // Red (matches uploaded diagram)
  choleric: '#3b82f6',    // Blue
  phlegmatic: '#22c55e',  // Green
  melancholic: '#c026d3', // Magenta
};

const TWK_COLORS: Record<FourHumor, string> = {
  sanguine: '#63c7b2',
  choleric: '#e06c5c',
  phlegmatic: '#6fa4f5',
  melancholic: '#a68b6b',
};

/** Cubic Bezier control points (x1,y1, x2,y2, x3,y3) from fixed anchor */
type BezierPts = [number, number, number, number, number, number];

// Anchor for Forehead: start (92, 26) -> end (132, 74)
const FOREHEAD_SHAPES: Record<FourHumor, BezierPts> = {
  sanguine:    [110, 27, 120, 44, 132, 74], // sloped diagonally back
  choleric:    [122, 25, 130, 44, 132, 74], // crisp upright / tight top curve
  phlegmatic:  [134, 22, 144, 48, 132, 74], // rounded / protruding brow
  melancholic: [112, 28, 124, 46, 135, 70], // angled forward slope
};

// Anchor for Jaw: start (66, 105) -> end (116, 148)
const JAW_SHAPES: Record<FourHumor, BezierPts> = {
  sanguine:    [66, 146, 66, 146, 116, 148],   // bold 90° square jaw
  choleric:    [70, 136, 92, 143, 116, 148],   // sharp, dry ascending angle
  phlegmatic:  [68, 152, 92, 162, 118, 150],   // soft, full, rounded curve
  melancholic: [84, 122, 102, 138, 116, 148],  // steep diagonal / narrow
};

// Anchor for Chin: start (130, 126) -> end (116, 148)
const CHIN_SHAPES: Record<FourHumor, BezierPts> = {
  sanguine:    [146, 130, 144, 148, 116, 148], // rounded, projecting outward
  choleric:    [136, 134, 135, 147, 116, 148], // vertical, firm, straight
  phlegmatic:  [133, 136, 129, 150, 116, 148], // soft, retracted, rounded
  melancholic: [134, 138, 126, 148, 116, 148], // narrow, tapered
};

function bilinearPts(
  shapes: Record<FourHumor, BezierPts>,
  calorNorm: number, // -1 (Cold) .. +1 (Hot)
  umidezNorm: number // -1 (Dry) .. +1 (Wet)
): BezierPts {
  const h = (calorNorm + 1) / 2; // 0 = Cold, 1 = Hot
  const w = (umidezNorm + 1) / 2; // 0 = Dry, 1 = Wet

  const wSang = h * w;
  const wChol = h * (1 - w);
  const wPhle = (1 - h) * w;
  const wMela = (1 - h) * (1 - w);

  const out: BezierPts = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 6; i++) {
    out[i] =
      shapes.sanguine[i] * wSang +
      shapes.choleric[i] * wChol +
      shapes.phlegmatic[i] * wPhle +
      shapes.melancholic[i] * wMela;
  }
  return out;
}

function ptsToCubic(startX: number, startY: number, p: BezierPts): string {
  return `M ${startX} ${startY} C ${p[0].toFixed(1)} ${p[1].toFixed(1)} ${p[2].toFixed(1)} ${p[3].toFixed(1)} ${p[4].toFixed(1)} ${p[5].toFixed(1)}`;
}

export const PhysiognomyProfileCard: React.FC<PhysiognomyProfileCardProps> = ({ chart }) => {
  const [viewMode, setViewMode] = useState<ViewMode>('composite');
  const [drawMode, setDrawMode] = useState<DrawMode>('interpolated');
  const [paletteMode, setPaletteMode] = useState<PaletteMode>('print');
  const [forceMedian, setForceMedian] = useState(false);
  const [selectedSeg, setSelectedSeg] = useState<'forehead' | 'jaw' | 'chin'>('forehead');

  const report = useMemo(
    () => computePhysiognomy(chart, forceMedian),
    [chart, forceMedian]
  );

  const methodLabel =
    TEMPERAMENT_METHODS.find((m) => m.id === report.activeMethod)?.shortLabel ??
    report.activeMethod;

  const getColor = (humor: FourHumor) => {
    if (paletteMode === 'silhouette') return 'var(--twk-text)';
    return paletteMode === 'print' ? PRINT_COLORS[humor] : TWK_COLORS[humor];
  };

  const getSegmentPath = (
    segId: 'forehead' | 'jaw' | 'chin',
    seg: PhysiognomySegmentReport | null
  ) => {
    const shapes =
      segId === 'forehead' ? FOREHEAD_SHAPES : segId === 'jaw' ? JAW_SHAPES : CHIN_SHAPES;
    const start =
      segId === 'forehead' ? [92, 26] : segId === 'jaw' ? [66, 105] : [130, 126];

    const cNorm = viewMode === 'global' ? report.global.calorNorm : (seg?.calorNorm ?? 0);
    const uNorm = viewMode === 'global' ? report.global.umidezNorm : (seg?.umidezNorm ?? 0);
    const dom = viewMode === 'global' ? report.global.dominant : (seg?.dominant ?? 'sanguine');

    const pts =
      drawMode === 'discrete' ? shapes[dom] : bilinearPts(shapes, cNorm, uNorm);

    return { d: ptsToCubic(start[0], start[1], pts), humor: dom };
  };

  const foreheadPath = getSegmentPath('forehead', report.forehead);
  const jawPath = getSegmentPath('jaw', report.jaw);
  const chinPath = getSegmentPath('chin', report.chin);

  const activeSegReport =
    selectedSeg === 'forehead'
      ? report.forehead
      : selectedSeg === 'jaw'
        ? report.jaw
        : report.chin;

  // Map (-1..+1) -> SVG quadrant coords (12..108). Left = Wet (+1), Right = Dry (-1), Top = Hot (+1), Bottom = Cold (-1)
  const plotX = (umidezNorm: number) => 60 - umidezNorm * 44;
  const plotY = (calorNorm: number) => 60 - calorNorm * 44;

  const isGlobalMedian = chart.temperament.method === 'consensus_median';

  return (
    <details className="twk-panel rounded-lg overflow-hidden text-xs">
      <summary className="px-2.5 py-2 cursor-pointer flex items-center justify-between gap-2 hover:bg-[var(--twk-surface-3)]/40 select-none">
        <span className="font-semibold text-[var(--twk-gold)] text-[11px] flex items-center gap-1.5">
          Perfil Facial (Fisiognomia)
        </span>
        <span className="text-[10px] text-[var(--twk-text-muted)] truncate">
          {viewMode === 'global' ? `Geral: ${report.global.namePt}` : report.summaryPt}
        </span>
      </summary>

      <div className="p-2.5 space-y-2.5 border-t border-[var(--twk-border-subtle)] text-[10.5px]">
        {/* Sync badge + Controls */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="text-[10px] text-[var(--twk-text-muted)]">
            Base: <strong className="text-[var(--twk-text)]">{methodLabel}</strong>
          </span>
          <label className="inline-flex items-center gap-1 cursor-pointer text-[10px] text-[var(--twk-text-muted)] hover:text-[var(--twk-text)]">
            <input
              type="checkbox"
              checked={forceMedian || isGlobalMedian}
              disabled={isGlobalMedian}
              onChange={(e) => setForceMedian(e.target.checked)}
              className="accent-[var(--twk-gold)]"
            />
            Mediana (exclui contrários)
          </label>
        </div>

        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setViewMode(viewMode === 'composite' ? 'global' : 'composite')}
            className="px-2 py-0.5 rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] hover:border-[var(--twk-gold)] cursor-pointer text-[10px]"
          >
            {viewMode === 'composite' ? 'Modo: 3 Áreas' : 'Modo: Geral'}
          </button>
          <button
            type="button"
            onClick={() => setDrawMode(drawMode === 'interpolated' ? 'discrete' : 'interpolated')}
            className="px-2 py-0.5 rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] hover:border-[var(--twk-gold)] cursor-pointer text-[10px]"
          >
            {drawMode === 'interpolated' ? 'Traço: Interpolado' : 'Traço: Discreto'}
          </button>
          <button
            type="button"
            onClick={() =>
              setPaletteMode((p) =>
                p === 'print' ? 'twk' : p === 'twk' ? 'silhouette' : 'print'
              )
            }
            className="px-2 py-0.5 rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] hover:border-[var(--twk-gold)] cursor-pointer text-[10px]"
          >
            Cor:{' '}
            {paletteMode === 'print'
              ? 'Print'
              : paletteMode === 'twk'
                ? 'TWK'
                : 'Silhueta'}
          </button>
        </div>

        {/* Visual SVG Row: Composite Facial Profile + 2x2 Quadrant Map */}
        <div className="grid grid-cols-[1.25fr_1fr] gap-2 items-center">
          {/* Facial Profile SVG */}
          <div className="rounded-lg bg-[var(--twk-surface)] border border-[var(--twk-border-subtle)] p-1.5 flex items-center justify-center">
            <svg
              viewBox="0 0 170 175"
              className="w-full max-w-[155px] h-auto"
              role="img"
              aria-label={`Perfil facial: ${report.summaryPt}`}
            >
              {/* Neutral base head (skull back, neck, ear, eye, nose, lips) */}
              <g
                fill="none"
                stroke="var(--twk-text)"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.78"
              >
                {/* Crown to back of neck */}
                <path d="M 92 26 C 58 26 38 52 38 86 C 38 110 44 128 46 164" />
                {/* Ear */}
                <path d="M 65 78 C 56 76 54 92 60 102 C 63 107 68 106 68 100" />
                <path d="M 63 85 C 60 88 61 96 64 98" strokeWidth="1.2" opacity="0.6" />
                {/* Eyebrow & Eye */}
                <path d="M 110 77 C 117 73 124 75 129 77" strokeWidth="2.1" />
                <path d="M 113 84 C 117 81 122 81 126 84" strokeWidth="1.5" />
                <circle cx="121" cy="84" r="1.7" fill="var(--twk-text)" />
                {/* Nose bridge -> tip -> base */}
                <path d="M 132 74 L 146 102 C 147 105 144 108 139 108 L 132 108" />
                {/* Upper & lower lip */}
                <path d="M 132 108 C 135 112 135 114 137 117 C 134 119 131 119 127 119" />
                <path d="M 133 119 C 135 122 134 125 130 126" />
                {/* Small cheek hint */}
                <path d="M 116 94 C 118 101 118 106 114 110" strokeWidth="1.1" opacity="0.35" />
              </g>

              {/* Segment 1: FOREHEAD (Testa) */}
              <path
                d={foreheadPath.d}
                fill="none"
                stroke={getColor(foreheadPath.humor)}
                strokeWidth={selectedSeg === 'forehead' ? 4.2 : 3.2}
                strokeLinecap="round"
                className="cursor-pointer transition-all duration-300"
                onClick={() => setSelectedSeg('forehead')}
              />

              {/* Segment 2: JAW (Maxilar) */}
              <path
                d={jawPath.d}
                fill="none"
                stroke={getColor(jawPath.humor)}
                strokeWidth={selectedSeg === 'jaw' ? 4.2 : 3.2}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="cursor-pointer transition-all duration-300"
                onClick={() => setSelectedSeg('jaw')}
              />

              {/* Segment 3: CHIN (Queixo) */}
              <path
                d={chinPath.d}
                fill="none"
                stroke={getColor(chinPath.humor)}
                strokeWidth={selectedSeg === 'chin' ? 4.2 : 3.2}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="cursor-pointer transition-all duration-300"
                onClick={() => setSelectedSeg('chin')}
              />

              {/* Subtle connecting line from jaw to underside if melancholic gap */}
              {paletteMode !== 'silhouette' && (
                <text
                  x="8"
                  y="168"
                  fontSize="8.5"
                  fill="var(--twk-text-muted)"
                  fontFamily="monospace"
                >
                  {drawMode === 'interpolated' ? 'INTERPOLADO' : 'DISCRETO'}
                </text>
              )}
            </svg>
          </div>

          {/* 2x2 Quadrant Reference Map (matches uploaded print layout: Wet left, Dry right, Hot top, Cold bottom) */}
          <div className="rounded-lg bg-[var(--twk-surface)] border border-[var(--twk-border-subtle)] p-1.5 flex flex-col items-center">
            <svg viewBox="0 0 120 120" className="w-full max-w-[125px] h-auto">
              {/* Subtle quadrant tints */}
              <rect x="14" y="14" width="46" height="46" fill={PRINT_COLORS.sanguine} opacity="0.09" />
              <rect x="60" y="14" width="46" height="46" fill={PRINT_COLORS.choleric} opacity="0.09" />
              <rect x="14" y="60" width="46" height="46" fill={PRINT_COLORS.phlegmatic} opacity="0.09" />
              <rect x="60" y="60" width="46" height="46" fill={PRINT_COLORS.melancholic} opacity="0.09" />

              {/* Cross axes */}
              <line x1="60" y1="12" x2="60" y2="108" stroke="var(--twk-border)" strokeWidth="1.4" />
              <line x1="12" y1="60" x2="108" y2="60" stroke="var(--twk-border)" strokeWidth="1.4" />

              {/* Axis labels */}
              <text x="60" y="9" textAnchor="middle" fontSize="6.5" fill="var(--twk-text-muted)">QUENTE</text>
              <text x="60" y="116" textAnchor="middle" fontSize="6.5" fill="var(--twk-text-muted)">FRIO</text>
              <text x="3" y="62" textAnchor="start" fontSize="5.5" fill="var(--twk-text-muted)">ÚM.</text>
              <text x="117" y="62" textAnchor="end" fontSize="5.5" fill="var(--twk-text-muted)">SEC.</text>

              {/* Corner initials */}
              <text x="18" y="22" fontSize="6" fill={getColor('sanguine')} fontWeight="700">Sang</text>
              <text x="102" y="22" textAnchor="end" fontSize="6" fill={getColor('choleric')} fontWeight="700">Col</text>
              <text x="18" y="102" fontSize="6" fill={getColor('phlegmatic')} fontWeight="700">Fleum</text>
              <text x="102" y="102" textAnchor="end" fontSize="6" fill={getColor('melancholic')} fontWeight="700">Mel</text>

              {viewMode === 'global' ? (
                <g transform={`translate(${plotX(report.global.umidezNorm)}, ${plotY(report.global.calorNorm)})`}>
                  <circle r="6" fill={getColor(report.global.dominant)} stroke="var(--twk-bg)" strokeWidth="1.2" />
                  <text y="2.3" textAnchor="middle" fontSize="6.5" fill="#fff" fontWeight="700">G</text>
                </g>
              ) : (
                <>
                  {[
                    { key: 'T', seg: report.forehead },
                    { key: 'M', seg: report.jaw },
                    { key: 'Q', seg: report.chin },
                  ].map(({ key, seg }) => (
                    <g
                      key={key}
                      transform={`translate(${plotX(seg.umidezNorm)}, ${plotY(seg.calorNorm)})`}
                      className="cursor-pointer"
                      onClick={() => setSelectedSeg(seg.id)}
                    >
                      <circle
                        r={selectedSeg === seg.id ? 7 : 5.5}
                        fill={getColor(seg.dominant)}
                        stroke="var(--twk-bg)"
                        strokeWidth="1.2"
                      />
                      <text y="2.3" textAnchor="middle" fontSize="6.5" fill="#fff" fontWeight="700">
                        {key}
                      </text>
                    </g>
                  ))}
                </>
              )}
            </svg>
            <div className="text-[9px] text-[var(--twk-text-muted)] text-center leading-tight">
              T=Testa · M=Maxilar · Q=Queixo
            </div>
          </div>
        </div>

        {/* 3 Clickable Segment Selector Pills */}
        <div className="grid grid-cols-3 gap-1">
          {([report.forehead, report.jaw, report.chin] as PhysiognomySegmentReport[]).map((seg) => {
            const active = selectedSeg === seg.id;
            const col = getColor(seg.dominant);
            return (
              <button
                key={seg.id}
                type="button"
                onClick={() => setSelectedSeg(seg.id)}
                className={`p-1.5 rounded border text-left cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--twk-surface)] border-[var(--twk-gold)]'
                    : 'bg-[var(--twk-surface)]/60 border-[var(--twk-border-subtle)] hover:border-[var(--twk-border)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-semibold text-[10px]">{seg.namePt}</span>
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: col }}
                  />
                </div>
                <div className="text-[9.5px] font-medium truncate" style={{ color: paletteMode === 'silhouette' ? 'var(--twk-text)' : col }}>
                  {seg.dominantNamePt}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Segment Explanation + Factors (or Median Outliers) */}
        <div className="rounded bg-[var(--twk-surface)] border border-[var(--twk-border-subtle)] p-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[var(--twk-gold)]">
              {activeSegReport.namePt} — {activeSegReport.areaPt}
            </span>
            <span className="font-mono-deg text-[10px] text-[var(--twk-text-muted)]">
              C{activeSegReport.calor > 0 ? `+${activeSegReport.calor}` : activeSegReport.calor} · U{activeSegReport.umidez > 0 ? `+${activeSegReport.umidez}` : activeSegReport.umidez}
            </span>
          </div>
          <p className="text-[10.5px] text-[var(--twk-text)] leading-snug">
            {activeSegReport.meaningPt}
          </p>

          {activeSegReport.consensusMeta && (
            <div className="text-[9.5px] rounded bg-[var(--twk-gold-soft)] px-2 py-1 text-[var(--twk-gold)]">
              Mediana: Calor ({activeSegReport.consensusMeta.acceptedCalor} aceitos /{' '}
              {activeSegReport.consensusMeta.excludedCalor} excluídos) · Umidez (
              {activeSegReport.consensusMeta.acceptedUmidez} aceitos /{' '}
              {activeSegReport.consensusMeta.excludedUmidez} excluídos)
              {activeSegReport.consensusMeta.excludedMethods.length > 0 && (
                <span>
                  {' '}
                  · Fora da maioria: <strong>{activeSegReport.consensusMeta.excludedMethods.join(', ')}</strong>
                </span>
              )}
            </div>
          )}

          <div className="space-y-0.5 pt-0.5">
            {activeSegReport.factors.map((f, i) => (
              <div key={i} className="flex justify-between items-center text-[9.5px] text-[var(--twk-text-muted)] gap-2">
                <span className="truncate">
                  {f.label}: <span className="text-[var(--twk-text)]/80">{f.detail}</span>
                </span>
                <span className="font-mono-deg shrink-0">
                  C{f.calor > 0 ? `+${f.calor}` : f.calor} U{f.umidez > 0 ? `+${f.umidez}` : f.umidez}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Consensus breakdown of global Temperament when consensus_median is active */}
        {chart.temperament.consensus && (
          <div className="rounded bg-[var(--twk-surface)] border border-[var(--twk-gold)]/35 p-2 space-y-1 text-[9.5px]">
            <div className="font-semibold text-[var(--twk-gold)]">
              Consenso Global (Mediana dos 7 Métodos)
            </div>
            <div className="text-[var(--twk-text-muted)]">
              Calor: {chart.temperament.consensus.calorAcceptedCount} aceitos /{' '}
              {chart.temperament.consensus.calorExcludedCount} excluídos · Umidez:{' '}
              {chart.temperament.consensus.umidezAcceptedCount} aceitos /{' '}
              {chart.temperament.consensus.umidezExcludedCount} excluídos
            </div>
            <div className="flex flex-wrap gap-1 pt-0.5">
              {chart.temperament.consensus.methodsEvaluated.map((m) => {
                const excl = m.calorStatus === 'outlier' || m.umidezStatus === 'outlier';
                return (
                  <span
                    key={m.methodId}
                    className={`px-1.5 py-0.5 rounded font-mono-deg ${
                      excl
                        ? 'bg-rose-500/15 text-rose-300 line-through'
                        : 'bg-emerald-500/15 text-emerald-300'
                    }`}
                    title={`Calor: ${m.calorStatus} · Umidez: ${m.umidezStatus}`}
                  >
                    {m.shortLabel}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        <div className="text-[9.5px] text-[var(--twk-text-muted)] italic">
          Representação simbólica tradicional (Ptolomeu, Cardano, Della Porta &amp; teoria dos 4 humores) — não é previsão genética literal.
        </div>
      </div>
    </details>
  );
};
