import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type SwissEph from 'swisseph-wasm';
import { ASPECT_DEFS, PLANETS, SIGNS, TERMS } from '../engine/constants';
import { DEG2RAD, norm360, RAD2DEG, signedAngleDiff } from '../engine/math';
import {
  formatDeltaDurationPt,
  solveTimeForBodyDrag,
  type DraggableBodyId,
} from '../engine/timeDrag';
import type {
  AspectData,
  CalculatedChart,
  ChartInput,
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
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  swe?: SwissEph | null;
  onDragChartTime?: (updated: ChartInput) => void;
  onDragStart?: () => void;
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const SYMBOL_FONT =
  "'DejaVu Sans', 'Segoe UI Symbol', 'Apple Symbols', 'FreeSans', 'Noto Sans Symbols 2', sans-serif";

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
function spreadAngles<T extends { rawLon: number }>(
  items: T[],
  minGapDeg = 10.5
): Array<T & { displayLon: number }> {
  if (items.length === 0) return [];
  const sorted = [...items]
    .sort((a, b) => a.rawLon - b.rawLon)
    .map((item) => ({ ...item, displayLon: item.rawLon }));

  for (let pass = 0; pass < 16; pass++) {
    let moved = false;
    for (let i = 0; i < sorted.length; i++) {
      const nextIdx = (i + 1) % sorted.length;
      const a = sorted[i];
      const b = sorted[nextIdx];
      if (sorted.length === 1) break;
      const diff = norm360(b.displayLon - a.displayLon);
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
  sidebarCollapsed = false,
  onToggleSidebar,
  swe,
  onDragChartTime,
  onDragStart,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState<number>(1);

  // Interactive visual planet / angle dragging state
  const canDragTime = Boolean(swe && onDragChartTime);
  const [dragHud, setDragHud] = useState<{
    bodyId: DraggableBodyId;
    label: string;
    glyph: string;
    color: string;
    startLon: number;
    deltaDeg: number;
    deltaSeconds: number;
    fineMode: boolean;
  } | null>(null);

  const dragRef = useRef<{
    bodyId: DraggableBodyId;
    label: string;
    glyph: string;
    color: string;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    active: boolean;
    prevPointerAngleSvg: number;
    accumulatedDeltaDeg: number;
    startInput: ChartInput;
    startJdUt: number;
    startLon: number;
    startSpeed: number;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const pendingDragUpdateRef = useRef<{ input: ChartInput; deltaDeg: number; deltaSeconds: number; fineMode: boolean } | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Landscape-fitted viewBox: maximizes wheel vertical diameter (~88% of viewport height)
  // while preserving generous left/right wings for Fixed Star labels without shrinking the wheel!
  const vbWidth = 920;
  const vbHeight = 760;
  const cx = vbWidth / 2;
  const cy = vbHeight / 2;

  const clientToSvgAngle = useCallback(
    (clientX: number, clientY: number): number => {
      const svg = svgRef.current;
      if (!svg) return 0;
      const ctm = svg.getScreenCTM();
      if (!ctm) return 0;
      const inv = ctm.inverse();
      const svgX = clientX * inv.a + clientY * inv.c + inv.e;
      const svgY = clientX * inv.b + clientY * inv.d + inv.f;
      return norm360(Math.atan2(svgY - cy, svgX - cx) * RAD2DEG);
    },
    [cx, cy]
  );

  const beginBodyPointerDown = (
    e: React.PointerEvent<SVGGElement>,
    bodyId: DraggableBodyId,
    label: string,
    glyph: string,
    color: string,
    startLon: number,
    startSpeed: number
  ) => {
    if (!canDragTime || e.button !== 0) return;
    e.stopPropagation();
    const angle = clientToSvgAngle(e.clientX, e.clientY);
    dragRef.current = {
      bodyId,
      label,
      glyph,
      color,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      active: false,
      prevPointerAngleSvg: angle,
      accumulatedDeltaDeg: 0,
      startInput: chart.input,
      startJdUt: chart.jdUt,
      startLon,
      startSpeed,
    };
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const st = dragRef.current;
    if (!st || !swe || !onDragChartTime) return;
    if (e.pointerId !== st.pointerId) return;

    if (!st.active) {
      const dist = Math.hypot(e.clientX - st.startClientX, e.clientY - st.startClientY);
      if (dist < 4) return;
      st.active = true;
      suppressClickRef.current = true;
      onDragStart?.();
      try {
        svgRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // ignore capture errors on synthetic events
      }
      // Re-anchor angle at activation moment for zero initial jump
      st.prevPointerAngleSvg = clientToSvgAngle(e.clientX, e.clientY);
      setDragHud({
        bodyId: st.bodyId,
        label: st.label,
        glyph: st.glyph,
        color: st.color,
        startLon: st.startLon,
        deltaDeg: 0,
        deltaSeconds: 0,
        fineMode: e.shiftKey,
      });
      return;
    }

    const curAngle = clientToSvgAngle(e.clientX, e.clientY);
    const stepSvg = signedAngleDiff(st.prevPointerAngleSvg, curAngle);
    st.prevPointerAngleSvg = curAngle;

    // Counter-clockwise in SVG (negative stepSvg) increases zodiac longitude (+)
    const sensitivity = e.shiftKey ? 0.1 : 1;
    st.accumulatedDeltaDeg += -stepSvg * sensitivity;

    const sol = solveTimeForBodyDrag(
      swe,
      st.startInput,
      st.startJdUt,
      chart.settings,
      st.bodyId,
      st.startLon,
      st.startSpeed,
      st.accumulatedDeltaDeg
    );

    pendingDragUpdateRef.current = {
      input: sol.input,
      deltaDeg: st.accumulatedDeltaDeg,
      deltaSeconds: sol.deltaSeconds,
      fineMode: e.shiftKey,
    };

    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const pending = pendingDragUpdateRef.current;
        const activeDrag = dragRef.current;
        if (!pending || !activeDrag) return;
        onDragChartTime(pending.input);
        setDragHud({
          bodyId: activeDrag.bodyId,
          label: activeDrag.label,
          glyph: activeDrag.glyph,
          color: activeDrag.color,
          startLon: activeDrag.startLon,
          deltaDeg: pending.deltaDeg,
          deltaSeconds: pending.deltaSeconds,
          fineMode: pending.fineMode,
        });
      });
    }
  };

  const endBodyDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    const st = dragRef.current;
    if (!st || e.pointerId !== st.pointerId) return;
    if (st.active) {
      try {
        svgRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
    }
    dragRef.current = null;
    pendingDragUpdateRef.current = null;
    setDragHud(null);
  };

  const isMultiWheel = Boolean(secondaryChart);
  const ascLon = chart.ascendant.longitude;

  // Generous radii for effortless, high-legibility reading
  const rOuter = 330;
  const rZodiacInner = 282;
  const rTermsInner = chart.settings.showTermsRing ? 256 : rZodiacInner;
  const rOuterRing3 = quaternaryChart ? 236 : rTermsInner;
  const rOuterRing2 = tertiaryChart ? 212 : rOuterRing3;
  const rSecondaryRing = secondaryChart ? 224 : rTermsInner;
  const rPlanetTrack = secondaryChart ? 174 : rTermsInner - 36;
  const rPartTrack = rPlanetTrack - 46;
  const rHouseInner = isMultiWheel ? 116 : 136;
  const rStarRim = 352;

  const palette = useMemo(
    () =>
      theme === 'dark'
        ? {
            bg: '#0e131d',
            ringBg: '#151c2c',
            termBg: '#111827',
            innerBg: '#0b0f18',
            line: '#3a4a6e',
            lineSubtle: '#26334f',
            axis: '#e4b960',
            text: '#f0f4fc',
            muted: '#a2b0cc',
            starGold: '#f7d174',
            starSubtle: '#7b8aa8',
          }
        : {
            bg: '#fdfcf9',
            ringBg: '#f2ede2',
            termBg: '#e9e2d2',
            innerBg: '#ffffff',
            line: '#aba085',
            lineSubtle: '#cfc7b4',
            axis: '#996a12',
            text: '#141821',
            muted: '#4d5566',
            starGold: '#a8700e',
            starSubtle: '#7e8594',
          },
    [theme]
  );

  // Planets spread on primary ring (generous spacing for bold glyphs)
  const placedPlanets = useMemo(() => {
    return spreadAngles(
      chart.planets.map((p) => ({ rawLon: p.position.longitude, planet: p })),
      11.0
    );
  }, [chart.planets]);

  const placedSecondaryPlanets = useMemo(() => {
    if (!secondaryChart) return [];
    return spreadAngles(
      secondaryChart.planets.map((p) => ({ rawLon: p.position.longitude, planet: p })),
      9.5
    );
  }, [secondaryChart]);

  const placedTertiaryPlanets = useMemo(() => {
    if (!tertiaryChart) return [];
    return spreadAngles(
      tertiaryChart.planets.map((p) => ({ rawLon: p.position.longitude, planet: p })),
      8.8
    );
  }, [tertiaryChart]);

  const placedQuaternaryPlanets = useMemo(() => {
    if (!quaternaryChart) return [];
    return spreadAngles(
      quaternaryChart.planets.map((p) => ({ rawLon: p.position.longitude, planet: p })),
      8.8
    );
  }, [quaternaryChart]);

  const keyParts = useMemo(() => {
    if (!chart.settings.showLotsOnWheel) return [];
    return chart.parts.filter((p) => p.definition.id === 'fortune' || p.definition.id === 'spirit');
  }, [chart.parts, chart.settings.showLotsOnWheel]);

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
      9.5
    );
  }, [chart.fixedStarPositions, chart.settings.showAllFixedStars, chart.settings.showFixedStarsInConjunction]);

  const conjByStarId = useMemo(() => {
    const map = new Map<string, FixedStarConjunction[]>();
    for (const c of chart.fixedStarConjunctions) {
      const arr = map.get(c.star.id) ?? [];
      arr.push(c);
      map.set(c.star.id, arr);
    }
    return map;
  }, [chart.fixedStarConjunctions]);

  const planetLonMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of chart.planets) m.set(p.id, p.position.longitude);
    return m;
  }, [chart.planets]);

  const describeSector = (rIn: number, rOut: number, startLon: number, endLon: number) => {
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
      canvas.width = 1840;
      canvas.height = 1520;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = palette.bg;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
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
      <circle cx={cx} cy={cy} r={radius + 15} fill="none" stroke={ringColor} strokeWidth={1} strokeDasharray="3 3" opacity={0.55} />
      {items.map(({ rawLon, displayLon, planet }) => {
        const tickA = lonToSvgAngle(rawLon, ascLon);
        const dispA = lonToSvgAngle(displayLon, ascLon);
        const pTick1 = polar(cx, cy, radius + 15, tickA);
        const pTick2 = polar(cx, cy, radius + 9, tickA);
        const pPos = polar(cx, cy, radius, dispA);
        return (
          <g key={`ext-${radius}-${planet.id}`}>
            <line x1={pTick1.x} y1={pTick1.y} x2={pTick2.x} y2={pTick2.y} stroke={ringColor} strokeWidth={1.5} />
            <text
              x={pPos.x}
              y={pPos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={20}
              fontFamily={SYMBOL_FONT}
              fill={ringColor}
              fontWeight={700}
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
    <div className="relative flex flex-col items-center justify-center w-full h-full select-none overflow-hidden">
      {/* Floating zoom, fullscreen-stage & export controls */}
      <div className="no-print absolute top-1.5 right-1.5 z-10 flex items-center gap-1">
        {secondaryLabel && (
          <span className="px-2 py-0.5 text-[11px] rounded-full border border-sky-500/40 bg-sky-500/10 text-sky-400 font-medium">
            Bi-Roda: {secondaryLabel}
          </span>
        )}
        <div className="flex items-center rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] overflow-hidden text-[11px]">
          <button
            onClick={() => setZoom((z) => Math.max(0.85, Math.round((z - 0.15) * 100) / 100))}
            title="Diminuir zoom do mapa"
            className="px-1.5 py-0.5 text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] cursor-pointer"
          >
            −
          </button>
          <button
            onClick={() => setZoom(1)}
            title="Resetar zoom para 100%"
            className="px-1.5 py-0.5 font-mono-deg text-[10px] text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] cursor-pointer border-x border-[var(--twk-border-subtle)]"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            onClick={() => setZoom((z) => Math.min(1.6, Math.round((z + 0.15) * 100) / 100))}
            title="Ampliar mapa"
            className="px-1.5 py-0.5 text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] cursor-pointer"
          >
            +
          </button>
        </div>
        {onToggleSidebar && (
          <button
            onClick={onToggleSidebar}
            title={sidebarCollapsed ? 'Mostrar painel lateral' : 'Expandir mapa em tela ampla'}
            className={`px-2 py-0.5 text-[11px] rounded border transition-colors cursor-pointer ${
              sidebarCollapsed
                ? 'border-[var(--twk-gold)] bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] font-medium'
                : 'border-[var(--twk-border)] bg-[var(--twk-surface)] text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)]'
            }`}
          >
            {sidebarCollapsed ? 'Painel' : 'Expandir'}
          </button>
        )}
        <button
          onClick={exportSvg}
          title="Exportar roda vetorial (SVG)"
          className="px-2 py-0.5 text-[11px] rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] hover:border-[var(--twk-gold)] transition-colors cursor-pointer"
        >
          SVG
        </button>
        <button
          onClick={exportPng}
          title="Exportar imagem em alta resolução (PNG)"
          className="px-2 py-0.5 text-[11px] rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] hover:border-[var(--twk-gold)] transition-colors cursor-pointer"
        >
          PNG
        </button>
      </div>

      {/* Live HUD overlay while visually dragging a planet or angle */}
      {dragHud && (() => {
        const curPos =
          dragHud.bodyId === 'asc'
            ? chart.ascendant
            : dragHud.bodyId === 'mc'
              ? chart.midheaven
              : chart.planets.find((p) => p.id === dragHud.bodyId)?.position;
        return (
          <div className="no-print pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-[var(--twk-surface)]/95 border border-[var(--twk-gold)] shadow-lg flex items-center gap-2 text-xs whitespace-nowrap">
            <span className="font-bold" style={{ color: dragHud.color }}>
              {dragHud.glyph} {dragHud.label}
            </span>
            <span className="font-mono-deg text-[var(--twk-gold)] font-semibold">
              Δ {dragHud.deltaDeg >= 0 ? '+' : ''}
              {dragHud.deltaDeg.toFixed(1)}°
            </span>
            {curPos && (
              <span className="font-mono-deg text-[var(--twk-text)]">{curPos.formatted}</span>
            )}
            <span className="font-mono-deg text-sky-300 font-semibold">
              {formatDeltaDurationPt(dragHud.deltaSeconds)}
            </span>
            {dragHud.fineMode && (
              <span className="px-1.5 py-0.2 rounded bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] text-[10px]">
                Fino 10×
              </span>
            )}
          </div>
        );
      })()}

      {/* Discreet hint for visual dragging */}
      {canDragTime && !dragHud && (
        <div className="no-print pointer-events-none absolute bottom-1.5 left-2 z-10 text-[10px] text-[var(--twk-text-muted)]/80 bg-[var(--twk-surface)]/75 px-2 py-0.5 rounded border border-[var(--twk-border-subtle)]/60 hidden sm:block">
          Arraste qualquer astro (ou AC/MC) para mover o tempo · Shift = ajuste fino
        </div>
      )}

      {/* Scrollable container when zoomed in > 100% */}
      <div className={`w-full h-full flex items-center justify-center ${zoom > 1 ? 'overflow-auto' : 'overflow-hidden'}`}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbWidth} ${vbHeight}`}
          preserveAspectRatio="xMidYMid meet"
          style={{
            ...(zoom === 1
              ? {}
              : {
                  width: `${zoom * 100}%`,
                  height: `${zoom * 100}%`,
                  minWidth: `${zoom * 100}%`,
                  minHeight: `${zoom * 100}%`,
                }),
            touchAction: canDragTime ? 'none' : undefined,
          }}
          className={`${zoom === 1 ? 'w-full h-full' : 'shrink-0'} ${dragHud ? 'cursor-grabbing' : ''}`}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={endBodyDrag}
          onPointerCancel={endBodyDrag}
          onClick={(e) => {
            if (suppressClickRef.current) return;
            if (e.target === e.currentTarget) onSelect(null);
          }}
        >
          {/* Canvas background */}
          <circle cx={cx} cy={cy} r={rOuter + 6} fill={palette.bg} />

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
                  strokeWidth={1.1}
                />
                <path
                  d={describeSector(rOuter - 5, rOuter, startLon, endLon)}
                  fill={sign.color}
                  opacity={theme === 'dark' ? 0.72 : 0.8}
                />
                <text
                  x={glyphPos.x}
                  y={glyphPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={25}
                  fontFamily={SYMBOL_FONT}
                  fill={sign.color}
                  fontWeight={700}
                >
                  {sign.glyph}
                </text>
              </g>
            );
          })}

          {/* Degree ticks */}
          {Array.from({ length: 360 }).map((_, deg) => {
            if (deg % 30 === 0) return null;
            const isTen = deg % 10 === 0;
            const isFive = deg % 5 === 0;
            if (!isFive && deg % 2 !== 0) return null;
            const angle = lonToSvgAngle(deg, ascLon);
            const len = isTen ? 8 : isFive ? 5.5 : 3;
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
                strokeWidth={isTen ? 1.1 : 0.65}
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
                      strokeWidth={0.75}
                    />
                    <text
                      x={pPos.x}
                      y={pPos.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={12.5}
                      fontFamily={SYMBOL_FONT}
                      fill={meta.color}
                      fontWeight={600}
                    >
                      {meta.glyph}
                    </text>
                  </g>
                );
              });
            })}

          {/* House rings */}
          <circle cx={cx} cy={cy} r={rTermsInner} fill={palette.bg} stroke={palette.line} strokeWidth={1.2} />
          <circle cx={cx} cy={cy} r={rHouseInner} fill={palette.innerBg} stroke={palette.line} strokeWidth={1.2} />

          {/* House Cusp Lines & Roman Numerals */}
          {chart.cusps.map((cusp, idx) => {
            const isAngle = idx === 0 || idx === 3 || idx === 6 || idx === 9;
            const angle = lonToSvgAngle(cusp.position.longitude, ascLon);
            const pInner = polar(cx, cy, rHouseInner, angle);
            const pOuter = polar(cx, cy, isAngle ? rOuter + 14 : rTermsInner, angle);

            const nextLon = chart.cusps[(idx + 1) % 12].position.longitude;
            const span = norm360(nextLon - cusp.position.longitude);
            const midLon = norm360(cusp.position.longitude + span / 2);
            const numPos = polar(cx, cy, rHouseInner + 15, lonToSvgAngle(midLon, ascLon));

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
                  stroke={isSelected ? '#f7d174' : isAngle ? palette.axis : palette.line}
                  strokeWidth={isAngle ? 2.1 : 1.0}
                  opacity={isAngle ? 0.98 : 0.8}
                />
                <text
                  x={numPos.x}
                  y={numPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={12.5}
                  fill={isSelected ? palette.axis : palette.muted}
                  fontWeight={isAngle ? 700 : 600}
                >
                  {ROMAN[idx]}
                </text>
                {isAngle && (() => {
                  const lbl = idx === 0 ? 'AC' : idx === 3 ? 'IC' : idx === 6 ? 'DC' : 'MC';
                  const lblPos = polar(cx, cy, rOuter + 24, angle);
                  const draggableAngle: DraggableBodyId | null =
                    idx === 0 ? 'asc' : idx === 9 ? 'mc' : null;
                  const isDraggedAngle = dragHud?.bodyId === draggableAngle;
                  return (
                    <g
                      className={draggableAngle && canDragTime ? (isDraggedAngle ? 'cursor-grabbing' : 'cursor-grab') : undefined}
                      onPointerDown={
                        draggableAngle && canDragTime
                          ? (e) =>
                              beginBodyPointerDown(
                                e,
                                draggableAngle,
                                draggableAngle === 'asc' ? 'Ascendente' : 'Meio do Céu',
                                lbl,
                                palette.axis,
                                cusp.position.longitude,
                                360.9856
                              )
                          : undefined
                      }
                    >
                      {draggableAngle && canDragTime && (
                        <circle
                          cx={lblPos.x}
                          cy={lblPos.y}
                          r={isDraggedAngle ? 17 : 14}
                          fill={isDraggedAngle ? 'rgba(212,168,83,0.28)' : 'transparent'}
                          stroke={isDraggedAngle ? palette.axis : 'none'}
                          strokeWidth={1.6}
                        />
                      )}
                      <text
                        x={lblPos.x}
                        y={lblPos.y}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={14}
                        fontWeight={800}
                        fill={palette.axis}
                      >
                        {lbl}
                      </text>
                      {draggableAngle && canDragTime && (
                        <title>{`Arraste ${lbl} para girar o mapa no tempo (~4 min por grau)`}</title>
                      )}
                    </g>
                  );
                })()}
              </g>
            );
          })}

          {/* Ptolemaic Aspect Lines */}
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
                  strokeWidth={isExactSel ? 2.8 : highlighted ? 1.5 + asp.exactness * 1.1 : 0.8}
                  strokeDasharray={asp.applying === false ? '5 3.5' : undefined}
                  opacity={selection ? (highlighted ? 0.98 : 0.14) : 0.55 + asp.exactness * 0.42}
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

          {/* Primary Chart Planets — Large, Crisp, Unmistakable & Visually Draggable */}
          {placedPlanets.map(({ rawLon, displayLon, planet }) => {
            const exactA = lonToSvgAngle(rawLon, ascLon);
            const dispA = lonToSvgAngle(displayLon, ascLon);
            const tickOut = polar(cx, cy, rTermsInner, exactA);
            const tickIn = polar(cx, cy, rTermsInner - 9, exactA);
            const pPos = polar(cx, cy, rPlanetTrack, dispA);
            const degPos = polar(cx, cy, rPlanetTrack - 28, dispA);
            const meta = PLANETS[planet.id];
            const selected = isPlanetHighlighted(planet.id);
            const isDragged = dragHud?.bodyId === planet.id;
            const hasStarConj = chart.fixedStarConjunctions.some((c) => c.targetId === planet.id);

            return (
              <g
                key={planet.id}
                className={canDragTime ? (isDragged ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-pointer'}
                onPointerDown={(e) =>
                  beginBodyPointerDown(
                    e,
                    planet.id,
                    planet.name,
                    planet.glyph,
                    meta.color,
                    planet.position.longitude,
                    planet.speedLon
                  )
                }
                onClick={(e) => {
                  e.stopPropagation();
                  if (suppressClickRef.current) return;
                  onSelect({ kind: 'planet', id: planet.id });
                }}
              >
                <line
                  x1={tickOut.x}
                  y1={tickOut.y}
                  x2={tickIn.x}
                  y2={tickIn.y}
                  stroke={meta.color}
                  strokeWidth={isDragged ? 3.2 : 2.4}
                />
                <line
                  x1={tickIn.x}
                  y1={tickIn.y}
                  x2={pPos.x}
                  y2={pPos.y}
                  stroke={meta.color}
                  strokeWidth={isDragged ? 1.5 : 0.9}
                  opacity={isDragged ? 0.9 : 0.5}
                />

                {/* Backing disc for crisp separation from house lines */}
                <circle
                  cx={pPos.x}
                  cy={pPos.y}
                  r={isDragged ? 24 : selected ? 21 : 18.5}
                  fill={isDragged ? 'rgba(212,168,83,0.32)' : selected ? 'rgba(212,168,83,0.22)' : palette.bg}
                  stroke={isDragged || selected || hasStarConj ? palette.starGold : palette.lineSubtle}
                  strokeWidth={isDragged ? 2.6 : selected ? 2 : hasStarConj ? 1.3 : 0.7}
                  strokeDasharray={hasStarConj && !selected && !isDragged ? '3 2.5' : undefined}
                  opacity={0.94}
                />

                {/* Bold planet glyph */}
                <text
                  x={pPos.x}
                  y={pPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={29}
                  fontFamily={SYMBOL_FONT}
                  fill={meta.color}
                  fontWeight={700}
                >
                  {planet.glyph}
                </text>

                {planet.accidental?.retrograde && (
                  <text
                    x={pPos.x + 17}
                    y={pPos.y - 11}
                    fontSize={12.5}
                    fill="#f06868"
                    fontWeight={800}
                  >
                    ℞
                  </text>
                )}
                {planet.accidental?.cazimi && (
                  <circle cx={pPos.x - 16} cy={pPos.y - 11} r={3.6} fill="#f7d174" />
                )}

                {/* Crisp readable degree & minute */}
                <text
                  x={degPos.x}
                  y={degPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={12}
                  fontWeight={600}
                  fill={palette.text}
                  className="font-mono-deg"
                >
                  {planet.position.deg}°{String(planet.position.min).padStart(2, '0')}
                </text>

                <title>
                  {`${planet.name} ${planet.position.formatted} · Casa ${planet.house}${planet.essential ? ` · Essencial: ${planet.essential.score}` : ''}${canDragTime ? '\n(Arraste para mover o tempo · Shift = ajuste fino)' : ''}`}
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
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={selected ? 12.5 : 10}
                  fill={palette.bg}
                  stroke={selected ? palette.axis : 'none'}
                  opacity={0.85}
                />
                <text
                  x={pos.x}
                  y={pos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={18}
                  fontFamily={SYMBOL_FONT}
                  fill={isFortune ? palette.axis : '#9cb4e8'}
                  fontWeight={700}
                >
                  {isFortune ? '⊗' : '⊕'}
                </text>
                <title>{`${part.definition.name}: ${part.position.formatted} (Casa ${part.house})`}</title>
              </g>
            );
          })}

          {/* ACTIVE MODERN PLANETS AS "ESTRELAS FIXAS MOVENTES" (Uranus & Neptune only when Conjunct/Opposite) */}
          {(chart.settings.outerPlanetMode ?? 'moving_stars') === 'moving_stars' &&
            chart.outerPlanetPositions
              .filter((op) => op.active)
              .map((op) => {
                const a = lonToSvgAngle(op.position.longitude, ascLon);
                const pTickOut = polar(cx, cy, rOuter + 1, a);
                const pTickIn = polar(cx, cy, rOuter + 13, a);
                const pGlyph = polar(cx, cy, rStarRim - 10, a);
                const pLbl = polar(cx, cy, rStarRim + 10, a);
                const hits = chart.outerMovingStars.filter((h) => h.planetId === op.id);
                const meta = PLANETS[op.id];
                const isSelected = selection?.kind === 'outer_star' && selection.id === op.id;
                const anchor = pLbl.x > cx + 22 ? 'start' : pLbl.x < cx - 22 ? 'end' : 'middle';

                return (
                  <g
                    key={`outer-moving-${op.id}`}
                    className="cursor-pointer"
                    onClick={() => onSelect({ kind: 'outer_star', id: op.id })}
                  >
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
                          strokeWidth={1.3}
                          strokeDasharray="3 3"
                          opacity={0.75}
                        />
                      );
                    })}

                    <line x1={pTickOut.x} y1={pTickOut.y} x2={pTickIn.x} y2={pTickIn.y} stroke={meta.color} strokeWidth={2} />
                    <circle
                      cx={pGlyph.x}
                      cy={pGlyph.y}
                      r={isSelected ? 15 : 13}
                      fill={palette.bg}
                      stroke={meta.color}
                      strokeWidth={isSelected ? 2 : 1.3}
                      strokeDasharray="2.5 2"
                    />
                    <text
                      x={pGlyph.x}
                      y={pGlyph.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={18}
                      fontFamily={SYMBOL_FONT}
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
                      fontSize={11.5}
                      fill={meta.color}
                      fontWeight={700}
                    >
                      {op.name} ({hits.map((h) => (h.aspectType === 'conjunction' ? '☌' : '☍') + h.targetGlyph).join(' ')})
                    </text>
                  </g>
                );
              })}

          {/* FIXED STARS ON WHEEL RIM */}
          {visibleStars.map(({ rawLon, displayLon, star, position, inConjunction }, starIdx) => {
            const exactA = lonToSvgAngle(rawLon, ascLon);
            const dispA = lonToSvgAngle(displayLon, ascLon);
            const pRim1 = polar(cx, cy, rOuter + 1, exactA);
            const pRim2 = polar(cx, cy, rOuter + 10, exactA);
            const nearVertical = Math.abs(Math.cos(dispA * DEG2RAD)) < 0.35;
            const extraStagger = nearVertical && starIdx % 2 === 1 ? 14 : 0;
            const pStar = polar(cx, cy, rStarRim - 7, dispA);
            const pLabel = polar(cx, cy, rStarRim + 9 + extraStagger, dispA);

            const selected = selection?.kind === 'star' && selection.id === star.id;
            const conjs = conjByStarId.get(star.id) ?? [];
            const textAnchor =
              pLabel.x > cx + 24 ? 'start' : pLabel.x < cx - 24 ? 'end' : 'middle';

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
                  strokeWidth={inConjunction ? 1.8 : 0.9}
                  opacity={inConjunction ? 0.95 : 0.55}
                />
                <line
                  x1={pRim2.x}
                  y1={pRim2.y}
                  x2={pStar.x}
                  y2={pStar.y}
                  stroke={inConjunction ? palette.starGold : palette.starSubtle}
                  strokeWidth={0.85}
                  strokeDasharray="2.5 2"
                  opacity={inConjunction ? 0.75 : 0.4}
                />

                <text
                  x={pStar.x}
                  y={pStar.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={inConjunction || selected ? 16 : 11}
                  fill={inConjunction || selected ? palette.starGold : palette.starSubtle}
                >
                  ★
                </text>

                {(inConjunction || selected) && (
                  <text
                    x={pLabel.x}
                    y={pLabel.y}
                    textAnchor={textAnchor}
                    dominantBaseline="central"
                    fontSize={11.5}
                    fontWeight={selected ? 800 : 600}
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

          {/* Subtle Center Emblem */}
          <g opacity={0.6} pointerEvents="none">
            <circle cx={cx} cy={cy} r={24} fill={palette.innerBg} stroke={palette.lineSubtle} strokeWidth={0.9} />
            <text
              x={cx}
              y={cy - 4}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={13}
              fontFamily={SYMBOL_FONT}
              fill={palette.axis}
            >
              {chart.sect === 'diurnal' ? '☀' : '☾'}
            </text>
            <text
              x={cx}
              y={cy + 11}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={8}
              fill={palette.muted}
              letterSpacing={1.4}
            >
              TWK
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
};
