import React, { useMemo, useRef } from 'react';
import { ASPECT_DEFS, PLANETS, SIGNS, TERMS } from '../engine/constants';
import { DEG2RAD, norm360 } from '../engine/math';
import type {
  AspectData,
  CalculatedChart,
  FixedStarConjunction,
  PlanetData,
} from '../engine/types';

export interface WheelSelection {
  kind: 'planet' | 'star' | 'cusp' | 'part' | 'aspect' | 'outer_star';
  id: string;
}

interface ChartWheelProps {
  chart: CalculatedChart;
  secondaryChart?: CalculatedChart | null;
  secondaryLabel?: string;
  tertiaryChart?: CalculatedChart | null;
  quaternaryChart?: CalculatedChart | null;
  selection: WheelSelection | null;
  onSelect: (sel: WheelSelection | null) => void;
  theme: 'dark' | 'light';
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

/**
 * Converts ecliptic longitude to SVG angle (in degrees) where the Ascendant is fixed at 180° (9 o'clock left)
 * and zodiac signs increase counter-clockwise (standard western traditional wheel).
 */
function lonToSvgAngle(lon: number, ascLon: number): number {
  return norm360(180 - (lon - ascLon));
}

function polar(cx: number, cy: number, r: number, svgAngleDeg: number) {
  const rad = svgAngleDeg * DEG2RAD;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

/**
 * Spreads angular positions slightly when two markers are too close (< minGapDeg)
 * so glyphs never collide on the wheel.
 */
function spreadAngles<T extends { rawLon: number }>(items: T[], minGapDeg = 6.5): Array<T & { displayLon: number }> {
  if (items.length === 0) return [];
  const sorted = [...items]
    .sort((a, b) => a.rawLon - b.rawLon)
    .map((item) => ({ ...item, displayLon: item.rawLon }));

  for (let pass = 0; pass < 14; pass++) {
    let moved = false;
    for (let i = 0; i < sorted.length; i++) {
      const nextIdx = (i + 1) % sorted.length;
      const a = sorted[i];
      const b = sorted[nextIdx];
      let diff = norm360(b.displayLon - a.displayLon);
      if (sorted.length === 1) break;
      if (diff < minGapDeg) {
        const push = (minGapDeg - diff) / 2;
        a.displayLon = norm360(a.displayLon - push);
        b.displayLon = norm360(b.displayLon + push);
        moved = true;
      }
    }
    if (!moved) break;
  }
  return sorted;
}

export const ChartWheel: React.FC<ChartWheelProps> = ({
  chart,
  secondaryChart,
  secondaryLabel,
  tertiaryChart,
  quaternaryChart,
  selection,
  onSelect,
  theme,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  const size = 860;
  const cx = size / 2;
  const cy = size / 2;

  const isMultiWheel = Boolean(secondaryChart);
  const ascLon = chart.ascendant.longitude;

  // Radii tuned for razor-sharp Aspectarian geometry with generous margin for Fixed Stars
  const rStarRim = 350;
  const rOuter = 310;
  const rZodiacInner = 270;
  const rTermsInner = chart.settings.showTermsRing ? 248 : rZodiacInner;
  const rOuterRing3 = quaternaryChart ? 230 : rTermsInner;
  const rOuterRing2 = tertiaryChart ? 210 : rOuterRing3;
  const rSecondaryRing = secondaryChart ? 222 : rTermsInner;
  const rPlanetTrack = secondaryChart ? 182 : rTermsInner - 28;
  const rPartTrack = rPlanetTrack - 24;
  const rHouseInner = isMultiWheel ? 132 : 148;

  const palette = useMemo(
    () =>
      theme === 'dark'
        ? {
            bg: '#0e131d',
            ringBg: '#131926',
            termBg: '#101622',
            innerBg: '#0b0f18',
            line: '#28344e',
            lineSubtle: '#1d263b',
            axis: '#d4a853',
            text: '#e6ecf7',
            muted: '#7f8ca8',
            starGold: '#f5cc6c',
            starSubtle: '#6c7a96',
          }
        : {
            bg: '#fdfcf9',
            ringBg: '#f3efe6',
            termBg: '#ebe5d8',
            innerBg: '#ffffff',
            line: '#c4ba9f',
            lineSubtle: '#ddd6c6',
            axis: '#9e7018',
            text: '#1c202a',
            muted: '#666e80',
            starGold: '#b87d14',
            starSubtle: '#8c92a0',
          },
    [theme]
  );

  // Planets spread on primary ring
  const placedPlanets = useMemo(() => {
    return spreadAngles(
      chart.planets.map((p) => ({ rawLon: p.position.longitude, planet: p })),
      7.2
    );
  }, [chart.planets]);

  // Secondary ring planets (Bi-Wheel)
  const placedSecondaryPlanets = useMemo(() => {
    if (!secondaryChart) return [];
    return spreadAngles(
      secondaryChart.planets.map((p) => ({ rawLon: p.position.longitude, planet: p })),
      6.8
    );
  }, [secondaryChart]);

  // Tertiary & Quaternary rings if active
  const placedTertiaryPlanets = useMemo(() => {
    if (!tertiaryChart) return [];
    return spreadAngles(
      tertiaryChart.planets.map((p) => ({ rawLon: p.position.longitude, planet: p })),
      6.5
    );
  }, [tertiaryChart]);

  const placedQuaternaryPlanets = useMemo(() => {
    if (!quaternaryChart) return [];
    return spreadAngles(
      quaternaryChart.planets.map((p) => ({ rawLon: p.position.longitude, planet: p })),
      6.5
    );
  }, [quaternaryChart]);

  // Key Arabic Parts to show on wheel (Fortuna & Spirit)
  const keyParts = useMemo(() => {
    if (!chart.settings.showLotsOnWheel) return [];
    return chart.parts.filter((p) => p.definition.id === 'fortune' || p.definition.id === 'spirit');
  }, [chart.parts, chart.settings.showLotsOnWheel]);

  // Fixed stars to plot on outer rim
  const visibleStars = useMemo(() => {
    const list = chart.fixedStarPositions.filter((fs) => {
      if (chart.settings.showAllFixedStars) return true;
      return chart.settings.showFixedStarsInConjunction && fs.inConjunction;
    });
    return spreadAngles(
      list.map((fs) => ({
        rawLon: fs.position.longitude,
        star: fs.star,
        position: fs.position,
        inConjunction: fs.inConjunction,
      })),
      9.2
    );
  }, [chart.fixedStarPositions, chart.settings.showAllFixedStars, chart.settings.showFixedStarsInConjunction]);

  // Quick lookup for star conjunctions by star id
  const conjByStarId = useMemo(() => {
    const map = new Map<string, FixedStarConjunction[]>();
    for (const c of chart.fixedStarConjunctions) {
      const arr = map.get(c.star.id) ?? [];
      arr.push(c);
      map.set(c.star.id, arr);
    }
    return map;
  }, [chart.fixedStarConjunctions]);

  // Planet longitude lookup for aspect lines
  const planetLonMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of chart.planets) m.set(p.id, p.position.longitude);
    return m;
  }, [chart.planets]);

  // Helper to render SVG arc path
  const describeSector = (rIn: number, rOut: number, startLon: number, endLon: number) => {
    // Remember SVG angles go clockwise when positive, while our zodiac goes counter-clockwise (decreasing SVG angle)
    const a1 = lonToSvgAngle(startLon, ascLon);
    const a2 = lonToSvgAngle(endLon, ascLon);
    const p1 = polar(cx, cy, rOut, a1);
    const p2 = polar(cx, cy, rOut, a2);
    const p3 = polar(cx, cy, rIn, a2);
    const p4 = polar(cx, cy, rIn, a1);
    return `M ${p1.x} ${p1.y} A ${rOut} ${rOut} 0 0 0 ${p2.x} ${p2.y} L ${p3.x} ${p3.y} A ${rIn} ${rIn} 0 0 1 ${p4.x} ${p4.y} Z`;
  };

  const isPlanetHighlighted = (pid: string) => {
    if (!selection) return false;
    if (selection.kind === 'planet' && selection.id === pid) return true;
    if (selection.kind === 'aspect') {
      const asp = chart.aspects.find((a) => a.id === selection.id);
      return asp ? asp.pointA === pid || asp.pointB === pid : false;
    }
    if (selection.kind === 'star') {
      const conjs = conjByStarId.get(selection.id) ?? [];
      return conjs.some((c) => c.targetId === pid);
    }
    return false;
  };

  const isAspectHighlighted = (asp: AspectData) => {
    if (!selection) return true;
    if (selection.kind === 'aspect') return selection.id === asp.id;
    if (selection.kind === 'planet') return asp.pointA === selection.id || asp.pointB === selection.id;
    return false;
  };

  const exportSvg = () => {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TWK-${chart.input.name.replace(/[^a-z0-9]/gi, '_')}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const exportPng = () => {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const img = new Image();
    const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1600;
      canvas.height = 1600;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = palette.bg;
        ctx.fillRect(0, 0, 1600, 1600);
        ctx.drawImage(img, 0, 0, 1600, 1600);
        canvas.toBlob((blob) => {
          if (!blob) return;
          const pngUrl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = pngUrl;
          a.download = `TWK-${chart.input.name.replace(/[^a-z0-9]/gi, '_')}.png`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
        }, 'image/png');
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const renderOuterPlanetRing = (
    items: Array<{ rawLon: number; displayLon: number; planet: PlanetData }>,
    radius: number,
    ringColor: string
  ) => (
    <g>
      <circle cx={cx} cy={cy} r={radius + 14} fill="none" stroke={ringColor} strokeWidth={0.8} strokeDasharray="3 3" opacity={0.5} />
      {items.map(({ rawLon, displayLon, planet }) => {
        const tickA = lonToSvgAngle(rawLon, ascLon);
        const dispA = lonToSvgAngle(displayLon, ascLon);
        const pTick1 = polar(cx, cy, radius + 14, tickA);
        const pTick2 = polar(cx, cy, radius + 9, tickA);
        const pPos = polar(cx, cy, radius, dispA);
        return (
          <g key={`ext-${radius}-${planet.id}`}>
            <line x1={pTick1.x} y1={pTick1.y} x2={pTick2.x} y2={pTick2.y} stroke={ringColor} strokeWidth={1.2} />
            <text
              x={pPos.x}
              y={pPos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={13}
              fill={ringColor}
              fontWeight={600}
            >
              {planet.glyph}
              {planet.accidental?.retrograde ? '℞' : ''}
            </text>
          </g>
        );
      })}
    </g>
  );

  return (
    <div className="relative flex flex-col items-center justify-center w-full h-full select-none">
      {/* Floating quick export controls */}
      <div className="no-print absolute top-2 right-2 z-10 flex items-center gap-1.5">
        {secondaryLabel && (
          <span className="px-2 py-0.5 text-[11px] rounded-full border border-sky-500/40 bg-sky-500/10 text-sky-400 font-medium">
            Bi-Roda: {secondaryLabel}
          </span>
        )}
        <button
          onClick={exportSvg}
          title="Exportar roda vetorial (SVG)"
          className="px-2 py-1 text-[11px] rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] hover:border-[var(--twk-gold)] transition-colors cursor-pointer"
        >
          SVG
        </button>
        <button
          onClick={exportPng}
          title="Exportar imagem em alta resolução (PNG)"
          className="px-2 py-1 text-[11px] rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] hover:border-[var(--twk-gold)] transition-colors cursor-pointer"
        >
          PNG
        </button>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${size} ${size}`}
        className="w-full h-full max-w-[740px] max-h-[740px]"
        onClick={(e) => {
          if (e.target === e.currentTarget) onSelect(null);
        }}
      >
        {/* Canvas background */}
        <circle cx={cx} cy={cy} r={rOuter + 10} fill={palette.bg} />

        {/* Outer Zodiac Ring (12 Signs) */}
        {SIGNS.map((sign) => {
          const startLon = sign.index * 30;
          const endLon = startLon + 30;
          const midAngle = lonToSvgAngle(startLon + 15, ascLon);
          const glyphPos = polar(cx, cy, (rOuter + rZodiacInner) / 2, midAngle);
          return (
            <g key={sign.index}>
              <path
                d={describeSector(rZodiacInner, rOuter, startLon, endLon)}
                fill={palette.ringBg}
                stroke={palette.line}
                strokeWidth={0.9}
              />
              {/* Subtle element tint band along outer edge */}
              <path
                d={describeSector(rOuter - 4, rOuter, startLon, endLon)}
                fill={sign.color}
                opacity={theme === 'dark' ? 0.55 : 0.7}
              />
              <text
                x={glyphPos.x}
                y={glyphPos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={18}
                fill={sign.color}
                fontWeight={600}
              >
                {sign.glyph}
              </text>
            </g>
          );
        })}

        {/* 1-degree and 5-degree precision ticks */}
        {Array.from({ length: 360 }).map((_, deg) => {
          if (deg % 30 === 0) return null;
          const isTen = deg % 10 === 0;
          const isFive = deg % 5 === 0;
          if (!isFive && deg % 2 !== 0) return null; // crisp density
          const angle = lonToSvgAngle(deg, ascLon);
          const len = isTen ? 7 : isFive ? 5 : 2.5;
          const p1 = polar(cx, cy, rZodiacInner, angle);
          const p2 = polar(cx, cy, rZodiacInner + len, angle);
          return (
            <line
              key={deg}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={isTen ? palette.line : palette.lineSubtle}
              strokeWidth={isTen ? 0.9 : 0.5}
            />
          );
        })}

        {/* Optional Terms / Bounds Ring */}
        {chart.settings.showTermsRing &&
          SIGNS.map((sign) => {
            const slices = TERMS[chart.settings.termSystem][sign.index];
            let prev = 0;
            return slices.map((slice, idx) => {
              const sLon = sign.index * 30 + prev;
              const eLon = sign.index * 30 + slice.endDeg;
              const midLon = (sLon + eLon) / 2;
              prev = slice.endDeg;
              const pPos = polar(cx, cy, (rZodiacInner + rTermsInner) / 2, lonToSvgAngle(midLon, ascLon));
              const meta = PLANETS[slice.planet];
              return (
                <g key={`term-${sign.index}-${idx}`}>
                  <path
                    d={describeSector(rTermsInner, rZodiacInner, sLon, eLon)}
                    fill={palette.termBg}
                    stroke={palette.lineSubtle}
                    strokeWidth={0.6}
                  />
                  <text
                    x={pPos.x}
                    y={pPos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={9.5}
                    fill={meta.color}
                    opacity={0.85}
                  >
                    {meta.glyph}
                  </text>
                </g>
              );
            });
          })}

        {/* House sector ring background */}
        <circle cx={cx} cy={cy} r={rTermsInner} fill={palette.bg} stroke={palette.line} strokeWidth={1} />
        <circle cx={cx} cy={cy} r={rHouseInner} fill={palette.innerBg} stroke={palette.line} strokeWidth={1} />

        {/* House Cusp Lines & Numbers */}
        {chart.cusps.map((cusp, idx) => {
          const isAngle = idx === 0 || idx === 3 || idx === 6 || idx === 9;
          const angle = lonToSvgAngle(cusp.position.longitude, ascLon);
          const pInner = polar(cx, cy, rHouseInner, angle);
          const pOuter = polar(cx, cy, isAngle ? rOuter + 12 : rTermsInner, angle);

          const nextLon = chart.cusps[(idx + 1) % 12].position.longitude;
          const span = norm360(nextLon - cusp.position.longitude);
          const midLon = norm360(cusp.position.longitude + span / 2);
          const numPos = polar(cx, cy, rHouseInner + 14, lonToSvgAngle(midLon, ascLon));

          const isSelected = selection?.kind === 'cusp' && selection.id === `cusp-${cusp.house}`;

          return (
            <g
              key={`cusp-${cusp.house}`}
              className="cursor-pointer"
              onClick={() => onSelect({ kind: 'cusp', id: `cusp-${cusp.house}` })}
            >
              <line
                x1={pInner.x}
                y1={pInner.y}
                x2={pOuter.x}
                y2={pOuter.y}
                stroke={isSelected ? '#f5cc6c' : isAngle ? palette.axis : palette.line}
                strokeWidth={isAngle ? 1.8 : 0.85}
                strokeDasharray={isAngle ? undefined : 'none'}
                opacity={isAngle ? 0.95 : 0.75}
              />
              <text
                x={numPos.x}
                y={numPos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={10}
                fill={isSelected ? palette.axis : palette.muted}
                fontWeight={isAngle ? 700 : 500}
              >
                {ROMAN[idx]}
              </text>
              {/* Angle Labels: ASC, MC, DSC, IC */}
              {isAngle && (() => {
                const lbl = idx === 0 ? 'AC' : idx === 3 ? 'IC' : idx === 6 ? 'DC' : 'MC';
                const lblPos = polar(cx, cy, rOuter + 21, angle);
                return (
                  <text
                    x={lblPos.x}
                    y={lblPos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={11}
                    fontWeight={700}
                    fill={palette.axis}
                  >
                    {lbl}
                  </text>
                );
              })()}
            </g>
          );
        })}

        {/* Ptolemaic Aspect Lines inside inner circle */}
        <g>
          {chart.aspects.map((asp) => {
            const lonA = planetLonMap.get(asp.pointA);
            const lonB = planetLonMap.get(asp.pointB);
            if (lonA === undefined || lonB === undefined || asp.type === 'conjunction') return null;

            const pA = polar(cx, cy, rHouseInner - 3, lonToSvgAngle(lonA, ascLon));
            const pB = polar(cx, cy, rHouseInner - 3, lonToSvgAngle(lonB, ascLon));
            const def = ASPECT_DEFS[asp.type];
            const highlighted = isAspectHighlighted(asp);
            const isExactSel = selection?.kind === 'aspect' && selection.id === asp.id;

            return (
              <line
                key={asp.id}
                x1={pA.x}
                y1={pA.y}
                x2={pB.x}
                y2={pB.y}
                stroke={def.color}
                strokeWidth={isExactSel ? 2.4 : highlighted ? 1.2 + asp.exactness * 0.9 : 0.7}
                strokeDasharray={asp.applying === false ? '4 3' : undefined}
                opacity={selection ? (highlighted ? 0.95 : 0.14) : 0.45 + asp.exactness * 0.45}
                className="cursor-pointer transition-opacity"
                onClick={() => onSelect({ kind: 'aspect', id: asp.id })}
              >
                <title>
                  {`${asp.labelA} ${def.namePt} ${asp.labelB} (orbe ${asp.orb.toFixed(2)}°)${asp.applying ? ' · Aplicativo' : asp.applying === false ? ' · Separativo' : ''}`}
                </title>
              </line>
            );
          })}
        </g>

        {/* Optional Multi-Wheel outer planet rings */}
        {secondaryChart && renderOuterPlanetRing(placedSecondaryPlanets, rSecondaryRing, '#5eb5f7')}
        {tertiaryChart && renderOuterPlanetRing(placedTertiaryPlanets, rOuterRing2, '#6bd4a5')}
        {quaternaryChart && renderOuterPlanetRing(placedQuaternaryPlanets, rOuterRing3, '#c892f5')}

        {/* Primary Chart Planets */}
        {placedPlanets.map(({ rawLon, displayLon, planet }) => {
          const exactA = lonToSvgAngle(rawLon, ascLon);
          const dispA = lonToSvgAngle(displayLon, ascLon);
          const tickOut = polar(cx, cy, rTermsInner, exactA);
          const tickIn = polar(cx, cy, rTermsInner - 7, exactA);
          const pPos = polar(cx, cy, rPlanetTrack, dispA);
          const degPos = polar(cx, cy, rPlanetTrack - 19, dispA);
          const meta = PLANETS[planet.id];
          const selected = isPlanetHighlighted(planet.id);
          const hasStarConj = chart.fixedStarConjunctions.some((c) => c.targetId === planet.id);

          return (
            <g
              key={planet.id}
              className="cursor-pointer"
              onClick={() => onSelect({ kind: 'planet', id: planet.id })}
            >
              {/* Exact ecliptic degree tick & leader line */}
              <line
                x1={tickOut.x}
                y1={tickOut.y}
                x2={tickIn.x}
                y2={tickIn.y}
                stroke={meta.color}
                strokeWidth={1.6}
              />
              <line
                x1={tickIn.x}
                y1={tickIn.y}
                x2={pPos.x}
                y2={pPos.y}
                stroke={meta.color}
                strokeWidth={0.6}
                opacity={0.4}
              />

              {/* Highlight halo if selected or in fixed-star conjunction */}
              {(selected || hasStarConj) && (
                <circle
                  cx={pPos.x}
                  cy={pPos.y}
                  r={selected ? 15 : 13}
                  fill={selected ? 'rgba(212,168,83,0.18)' : 'none'}
                  stroke={palette.starGold}
                  strokeWidth={selected ? 1.6 : 0.9}
                  strokeDasharray={selected ? undefined : '2 2'}
                />
              )}

              {/* Planet glyph */}
              <text
                x={pPos.x}
                y={pPos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={18}
                fill={meta.color}
                fontWeight={600}
              >
                {planet.glyph}
              </text>

              {/* Retrograde / Combust micro-badge */}
              {planet.accidental?.retrograde && (
                <text
                  x={pPos.x + 11}
                  y={pPos.y - 7}
                  fontSize={8.5}
                  fill="#e85d5d"
                  fontWeight={700}
                >
                  ℞
                </text>
              )}
              {planet.accidental?.cazimi && (
                <circle cx={pPos.x - 10} cy={pPos.y - 8} r={2.5} fill="#f5cc6c" />
              )}

              {/* Degree in sign */}
              <text
                x={degPos.x}
                y={degPos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={8.5}
                fill={palette.muted}
                className="font-mono-deg"
              >
                {planet.position.deg}°{String(planet.position.min).padStart(2, '0')}
              </text>

              <title>
                {`${planet.name} ${planet.position.formatted} · Casa ${planet.house}${planet.essential ? ` · Essencial: ${planet.essential.score}` : ''}`}
              </title>
            </g>
          );
        })}

        {/* Key Arabic Parts on wheel (Fortuna & Spirit) */}
        {keyParts.map((part) => {
          const a = lonToSvgAngle(part.position.longitude, ascLon);
          const pos = polar(cx, cy, rPartTrack, a);
          const isFortune = part.definition.id === 'fortune';
          const selected = selection?.kind === 'part' && selection.id === part.definition.id;
          return (
            <g
              key={part.definition.id}
              className="cursor-pointer"
              onClick={() => onSelect({ kind: 'part', id: part.definition.id })}
            >
              {selected && (
                <circle cx={pos.x} cy={pos.y} r={10} fill="rgba(212,168,83,0.2)" stroke={palette.axis} />
              )}
              <text
                x={pos.x}
                y={pos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={12.5}
                fill={isFortune ? palette.axis : '#9cb4e8'}
              >
                {isFortune ? '⊗' : '⊕'}
              </text>
              <title>{`${part.definition.name}: ${part.position.formatted} (Casa ${part.house})`}</title>
            </g>
          );
        })}

        {/* ACTIVE MODERN PLANETS AS "ESTRELAS FIXAS MOVENTES" (Uranus & Neptune only when Conjunct or Opposite a classical planet) */}
        {(chart.settings.outerPlanetMode ?? 'moving_stars') === 'moving_stars' &&
          chart.outerPlanetPositions
            .filter((op) => op.active)
            .map((op) => {
              const a = lonToSvgAngle(op.position.longitude, ascLon);
              const pTickOut = polar(cx, cy, rOuter + 1, a);
              const pTickIn = polar(cx, cy, rOuter + 13, a);
              const pGlyph = polar(cx, cy, rStarRim - 16, a);
              const pLbl = polar(cx, cy, rStarRim + 4, a);
              const hits = chart.outerMovingStars.filter((h) => h.planetId === op.id);
              const meta = PLANETS[op.id];
              const isSelected = selection?.kind === 'outer_star' && selection.id === op.id;
              const anchor = pLbl.x > cx + 18 ? 'start' : pLbl.x < cx - 18 ? 'end' : 'middle';

              return (
                <g
                  key={`outer-moving-${op.id}`}
                  className="cursor-pointer"
                  onClick={() => onSelect({ kind: 'outer_star', id: op.id })}
                >
                  {/* Opposition/Conjunction indicator line to target classical planet */}
                  {hits.map((h, idx) => {
                    const tLon = planetLonMap.get(h.targetId);
                    if (tLon === undefined) return null;
                    const pFrom = polar(cx, cy, rHouseInner - 3, a);
                    const pTo = polar(cx, cy, rHouseInner - 3, lonToSvgAngle(tLon, ascLon));
                    return (
                      <line
                        key={`om-line-${idx}`}
                        x1={pFrom.x}
                        y1={pFrom.y}
                        x2={pTo.x}
                        y2={pTo.y}
                        stroke={meta.color}
                        strokeWidth={1.1}
                        strokeDasharray="2 3"
                        opacity={0.7}
                      />
                    );
                  })}

                  <line x1={pTickOut.x} y1={pTickOut.y} x2={pTickIn.x} y2={pTickIn.y} stroke={meta.color} strokeWidth={1.8} />
                  <circle
                    cx={pGlyph.x}
                    cy={pGlyph.y}
                    r={isSelected ? 12 : 10}
                    fill={palette.bg}
                    stroke={meta.color}
                    strokeWidth={isSelected ? 1.8 : 1.1}
                    strokeDasharray="2 2"
                  />
                  <text
                    x={pGlyph.x}
                    y={pGlyph.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={12.5}
                    fill={meta.color}
                    fontWeight={700}
                  >
                    {op.glyph}
                  </text>
                  <text
                    x={pLbl.x}
                    y={pLbl.y}
                    textAnchor={anchor}
                    dominantBaseline="central"
                    fontSize={9}
                    fill={meta.color}
                    fontWeight={600}
                  >
                    {op.name} ({hits.map((h) => (h.aspectType === 'conjunction' ? '☌' : '☍') + h.targetGlyph).join(' ')})
                  </text>
                  <title>
                    {`${op.name} (Estrela Fixa Movente) · ${op.position.formatted}\n` +
                      hits
                        .map(
                          (h) =>
                            `${h.aspectType === 'conjunction' ? 'Conjunção' : 'Oposição'} com ${h.targetLabel} (orbe ${h.orb.toFixed(2)}°)`
                        )
                        .join('\n')}
                  </title>
                </g>
              );
            })}

        {/* FIXED STARS ON WHEEL RIM (Conjunctions highlighted with golden star & label) */}
        {visibleStars.map(({ rawLon, displayLon, star, position, inConjunction }, starIdx) => {
          const exactA = lonToSvgAngle(rawLon, ascLon);
          const dispA = lonToSvgAngle(displayLon, ascLon);
          const pRim1 = polar(cx, cy, rOuter + 1, exactA);
          const pRim2 = polar(cx, cy, rOuter + 11, exactA);
          const nearVertical = Math.abs(Math.cos(dispA * DEG2RAD)) < 0.35;
          const extraStagger = nearVertical && starIdx % 2 === 1 ? 15 : 0;
          const pStar = polar(cx, cy, rStarRim - 12, dispA);
          const pLabel = polar(cx, cy, rStarRim + 6 + extraStagger, dispA);

          const selected = selection?.kind === 'star' && selection.id === star.id;
          const conjs = conjByStarId.get(star.id) ?? [];
          const textAnchor =
            pLabel.x > cx + 18 ? 'start' : pLabel.x < cx - 18 ? 'end' : 'middle';

          return (
            <g
              key={star.id}
              className="cursor-pointer"
              onClick={() => onSelect({ kind: 'star', id: star.id })}
            >
              <line
                x1={pRim1.x}
                y1={pRim1.y}
                x2={pRim2.x}
                y2={pRim2.y}
                stroke={inConjunction ? palette.starGold : palette.starSubtle}
                strokeWidth={inConjunction ? 1.5 : 0.8}
                opacity={inConjunction ? 0.95 : 0.5}
              />
              <line
                x1={pRim2.x}
                y1={pRim2.y}
                x2={pStar.x}
                y2={pStar.y}
                stroke={inConjunction ? palette.starGold : palette.starSubtle}
                strokeWidth={0.7}
                strokeDasharray="2 2"
                opacity={inConjunction ? 0.7 : 0.35}
              />

              {/* Star symbol */}
              <text
                x={pStar.x}
                y={pStar.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={inConjunction || selected ? 13 : 9}
                fill={inConjunction || selected ? palette.starGold : palette.starSubtle}
              >
                ★
              </text>

              {/* Star name + Bayer Id */}
              {(inConjunction || selected) && (
                <text
                  x={pLabel.x}
                  y={pLabel.y}
                  textAnchor={textAnchor}
                  dominantBaseline="central"
                  fontSize={9.5}
                  fontWeight={selected ? 700 : 600}
                  fill={palette.starGold}
                >
                  {star.nome} {star.starId ? `(${star.starId})` : ''}
                </text>
              )}

              <title>
                {`★ ${star.nome} (${star.starId} ${star.constelacao}) · ${position.formattedAscii} · Orbe ${star.grauDeOrbe}°` +
                  (conjs.length > 0
                    ? `\nConjunções: ${conjs.map((c) => `${c.targetLabel} (${c.orb.toFixed(2)}°)`).join(', ')}`
                    : '')}
              </title>
            </g>
          );
        })}

        {/* Subtle Center Emblem (Sect + House System) */}
        <g opacity={0.55} pointerEvents="none">
          <circle cx={cx} cy={cy} r={24} fill={palette.innerBg} stroke={palette.lineSubtle} strokeWidth={0.8} />
          <text
            x={cx}
            y={cy - 4}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={12}
            fill={palette.axis}
          >
            {chart.sect === 'diurnal' ? '☀' : '☾'}
          </text>
          <text
            x={cx}
            y={cy + 10}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={7.5}
            fill={palette.muted}
            letterSpacing={1.2}
          >
            TWK
          </text>
        </g>
      </svg>
    </div>
  );
};
