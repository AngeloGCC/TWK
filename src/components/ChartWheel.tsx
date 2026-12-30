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
  ChartSettings,
  FixedStarConjunction,
  PlanetData,
  PlanetId,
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
  tertiaryLabel?: string;
  quaternaryChart?: CalculatedChart | null;
  quaternaryLabel?: string;
  selection: WheelSelection | null;
  onSelect: (sel: WheelSelection | null) => void;
  onUpdateSettings?: (patch: Partial<ChartSettings>) => void;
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
  tertiaryLabel,
  quaternaryChart,
  quaternaryLabel,
  selection,
  onSelect,
  onUpdateSettings,
  theme,
  sidebarCollapsed = false,
  onToggleSidebar,
  swe,
  onDragChartTime,
  onDragStart,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [showLayersMenu, setShowLayersMenu] = useState<boolean>(false);

  const showHouses = chart.settings.showHousesOnWheel !== false;
  const showAspects = chart.settings.showAspectsOnWheel !== false;
  const hiddenPlanetSet = useMemo(
    () => new Set<PlanetId>(chart.settings.hiddenPlanetIds ?? []),
    [chart.settings.hiddenPlanetIds]
  );
  const visiblePartIds = useMemo(
    () => chart.settings.visiblePartIds ?? ['fortune', 'spirit'],
    [chart.settings.visiblePartIds]
  );

  // Ctrl key locks the outer zodiac ring stationary so planets & houses move inside a fixed zodiac!
  const [lockedAscLon, setLockedAscLon] = useState<number | null>(null);
  const lockedAscLonRef = useRef<number | null>(null);
  const latestAscLonRef = useRef<number>(chart.ascendant.longitude);
  latestAscLonRef.current = chart.ascendant.longitude;

  const lockZodiac = useCallback(() => {
    if (lockedAscLonRef.current === null) {
      lockedAscLonRef.current = latestAscLonRef.current;
      setLockedAscLon(latestAscLonRef.current);
    }
  }, []);

  const unlockZodiac = useCallback(() => {
    if (lockedAscLonRef.current !== null) {
      lockedAscLonRef.current = null;
      setLockedAscLon(null);
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Control') lockZodiac();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Control') unlockZodiac();
    };
    const onBlur = () => unlockZodiac();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [lockZodiac, unlockZodiac]);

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
    zodiacLocked: boolean;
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
  const pendingDragUpdateRef = useRef<{
    input: ChartInput;
    deltaDeg: number;
    deltaSeconds: number;
    fineMode: boolean;
    zodiacLocked: boolean;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Spacious viewBox with dedicated wings so star/angle labels never clip or overlap
  const vbWidth = 1020;
  const vbHeight = 820;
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
      if (e.ctrlKey) lockZodiac();
      setDragHud({
        bodyId: st.bodyId,
        label: st.label,
        glyph: st.glyph,
        color: st.color,
        startLon: st.startLon,
        deltaDeg: 0,
        deltaSeconds: 0,
        fineMode: e.shiftKey,
        zodiacLocked: e.ctrlKey || lockedAscLonRef.current !== null,
      });
      return;
    }

    if (e.ctrlKey) lockZodiac();
    else unlockZodiac();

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
      zodiacLocked: e.ctrlKey || lockedAscLonRef.current !== null,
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
          zodiacLocked: pending.zodiacLocked,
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
  // When Ctrl is held, freeze the zodiac wheel orientation so signs stay stationary
  const ascLon = lockedAscLon ?? chart.ascendant.longitude;

  // Carefully separated concentric tracks — zero overlap between signs, planets, degrees, parts, house numbers & stars
  const rOuter = 314;
  const rZodiacInner = 268;
  const rTermsInner = chart.settings.showTermsRing ? 244 : rZodiacInner;
  const rOuterRing3 = quaternaryChart ? 228 : rTermsInner;
  const rOuterRing2 = tertiaryChart ? 204 : rOuterRing3;
  const rSecondaryRing = secondaryChart ? 216 : rTermsInner;
  const rPlanetTrack = secondaryChart ? 174 : rTermsInner - 32;
  const rHouseInner = isMultiWheel ? 98 : 112;
  const rHouseNumOuter = rHouseInner + 22;
  const rPartTrack = rHouseNumOuter + 15;
  const rAngleBadge = rOuter + 18;
  const rStarRim = rOuter + 44;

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

  // Planets spread on primary ring (filtering any hidden planets selected in Camadas)
  const placedPlanets = useMemo(() => {
    const visible = chart.planets.filter((p) => !hiddenPlanetSet.has(p.id));
    return spreadAngles(
      visible.map((p) => ({ rawLon: p.position.longitude, planet: p })),
      isMultiWheel ? 15.0 : 13.5
    );
  }, [chart.planets, hiddenPlanetSet, isMultiWheel]);

  const placedSecondaryPlanets = useMemo(() => {
    if (!secondaryChart) return [];
    return spreadAngles(
      secondaryChart.planets.map((p) => ({ rawLon: p.position.longitude, planet: p })),
      10.5
    );
  }, [secondaryChart]);

  const placedTertiaryPlanets = useMemo(() => {
    if (!tertiaryChart) return [];
    return spreadAngles(
      tertiaryChart.planets.map((p) => ({ rawLon: p.position.longitude, planet: p })),
      9.5
    );
  }, [tertiaryChart]);

  const placedQuaternaryPlanets = useMemo(() => {
    if (!quaternaryChart) return [];
    return spreadAngles(
      quaternaryChart.planets.map((p) => ({ rawLon: p.position.longitude, planet: p })),
      9.5
    );
  }, [quaternaryChart]);

  const keyParts = useMemo(() => {
    if (!chart.settings.showLotsOnWheel) return [];
    const allowed = new Set(visiblePartIds);
    const list = chart.parts.filter((p) => allowed.has(p.definition.id));
    return spreadAngles(
      list.map((part) => ({ rawLon: part.position.longitude, part })),
      list.length > 5 ? 11.0 : 13.0
    );
  }, [chart.parts, chart.settings.showLotsOnWheel, visiblePartIds]);

  const conjByStarId = useMemo(() => {
    const map = new Map<string, FixedStarConjunction[]>();
    for (const c of chart.fixedStarConjunctions) {
      const arr = map.get(c.star.id) ?? [];
      arr.push(c);
      map.set(c.star.id, arr);
    }
    return map;
  }, [chart.fixedStarConjunctions]);

  // Unified outer rim layout for Fixed Stars + Active Moving Outer Stars (Uranus/Neptune)
  // Prevents collisions with AC/DC/MC/IC badges and vertically relaxes overlapping text labels!
  const placedRimItems = useMemo(() => {
    type RimEntry =
      | {
          kind: 'star';
          key: string;
          rawLon: number;
          star: (typeof chart.fixedStarPositions)[number]['star'];
          position: (typeof chart.fixedStarPositions)[number]['position'];
          inConjunction: boolean;
          isPredominant: boolean;
          showLabel: boolean;
        }
      | {
          kind: 'outer_star';
          key: string;
          rawLon: number;
          op: (typeof chart.outerPlanetPositions)[number];
          showLabel: boolean;
        };

    const rawItems: RimEntry[] = [];

    if ((chart.settings.outerPlanetMode ?? 'moving_stars') === 'moving_stars') {
      for (const op of chart.outerPlanetPositions.filter((x) => x.active)) {
        rawItems.push({
          kind: 'outer_star',
          key: `outer-moving-${op.id}`,
          rawLon: op.position.longitude,
          op,
          showLabel: true,
        });
      }
    }

    for (const fs of chart.fixedStarPositions) {
      const visible =
        chart.settings.showAllFixedStars ||
        (chart.settings.showFixedStarsInConjunction && fs.inConjunction);
      if (!visible) continue;
      const conjs = conjByStarId.get(fs.star.id) ?? [];
      const isPredominant = conjs.some((c) => c.isPredominant);
      const isSelected = selection?.kind === 'star' && selection.id === fs.star.id;
      rawItems.push({
        kind: 'star',
        key: fs.star.id,
        rawLon: fs.position.longitude,
        star: fs.star,
        position: fs.position,
        inConjunction: fs.inConjunction,
        isPredominant,
        showLabel: fs.inConjunction || isSelected,
      });
    }

    const spread = spreadAngles(rawItems, 11.5);

    // Push rim markers slightly clear of AC / IC / DC / MC angle longitudes so they don't cover angle badges
    const angleLons = [0, 3, 6, 9]
      .map((i) => chart.cusps[i]?.position.longitude)
      .filter((v): v is number => v !== undefined);

    for (const item of spread) {
      for (const aLon of angleLons) {
        const d = signedAngleDiff(aLon, item.displayLon);
        if (Math.abs(d) < 5.5) {
          item.displayLon = norm360(aLon + (d >= 0 ? 5.5 : -5.5));
        }
      }
    }

    // Compute label anchor positions and run vertical Y-relaxation on left & right columns so labels never overlap
    const positioned = spread.map((item) => {
      const dispA = lonToSvgAngle(item.displayLon, ascLon);
      const markerPos = polar(cx, cy, rStarRim - 6, dispA);
      const baseLbl = polar(cx, cy, rStarRim + 12, dispA);
      const side: 'right' | 'left' = baseLbl.x >= cx ? 'right' : 'left';
      return {
        ...item,
        dispA,
        markerPos,
        labelX: side === 'right' ? Math.max(baseLbl.x, markerPos.x + 12) : Math.min(baseLbl.x, markerPos.x - 12),
        labelY: baseLbl.y,
        side,
      };
    });

    const minLabelGap = 15;
    const minY = 22;
    const maxY = vbHeight - 22;
    for (const side of ['left', 'right'] as const) {
      const col = positioned
        .filter((p) => p.showLabel && p.side === side)
        .sort((a, b) => a.labelY - b.labelY);
      for (let pass = 0; pass < 8; pass++) {
        for (let i = 1; i < col.length; i++) {
          const overlap = minLabelGap - (col[i].labelY - col[i - 1].labelY);
          if (overlap > 0) {
            col[i - 1].labelY = Math.max(minY, col[i - 1].labelY - overlap / 2);
            col[i].labelY = Math.min(maxY, col[i].labelY + overlap / 2);
          }
        }
      }
      // Forward & backward clamp pass
      for (let i = 1; i < col.length; i++) {
        if (col[i].labelY - col[i - 1].labelY < minLabelGap) {
          col[i].labelY = Math.min(maxY, col[i - 1].labelY + minLabelGap);
        }
      }
      for (let i = col.length - 2; i >= 0; i--) {
        if (col[i + 1].labelY - col[i].labelY < minLabelGap) {
          col[i].labelY = Math.max(minY, col[i + 1].labelY - minLabelGap);
        }
      }
    }

    return positioned;
  }, [
    chart.fixedStarPositions,
    chart.outerPlanetPositions,
    chart.settings.showAllFixedStars,
    chart.settings.showFixedStarsInConjunction,
    chart.settings.outerPlanetMode,
    chart.cusps,
    conjByStarId,
    selection,
    ascLon,
    cx,
    cy,
    rStarRim,
    vbHeight,
  ]);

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
      {/* Multi-Wheel Ring Color Legend (top-left, zero overlap with right toolbar) */}
      {isMultiWheel && (
        <div className="no-print absolute top-1.5 left-1.5 z-10 flex flex-wrap items-center gap-1 max-w-[55%]">
          <span className="px-2 py-0.5 text-[10px] rounded-full border border-[var(--twk-gold)]/50 bg-[var(--twk-surface)]/90 text-[var(--twk-gold)] font-semibold truncate max-w-[140px]">
            A: {chart.input.name}
          </span>
          {secondaryChart && (
            <span className="px-2 py-0.5 text-[10px] rounded-full border border-sky-400/50 bg-[var(--twk-surface)]/90 text-sky-300 font-semibold truncate max-w-[140px]">
              B: {secondaryLabel || secondaryChart.input.name}
            </span>
          )}
          {tertiaryChart && (
            <span className="px-2 py-0.5 text-[10px] rounded-full border border-emerald-400/50 bg-[var(--twk-surface)]/90 text-emerald-300 font-semibold truncate max-w-[140px]">
              C: {tertiaryLabel || tertiaryChart.input.name}
            </span>
          )}
          {quaternaryChart && (
            <span className="px-2 py-0.5 text-[10px] rounded-full border border-purple-400/50 bg-[var(--twk-surface)]/90 text-purple-300 font-semibold truncate max-w-[140px]">
              D: {quaternaryLabel || quaternaryChart.input.name}
            </span>
          )}
        </div>
      )}

      {/* Floating Layers, Zoom, Expand & Export Controls */}
      <div className="no-print absolute top-1.5 right-1.5 z-20 flex items-center gap-1">
        {onUpdateSettings && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowLayersMenu((v) => !v)}
              title="Mostrar/ocultar planetas, partes árabes, casas, aspectos e estrelas fixas"
              className={`px-2 py-0.5 text-[11px] rounded border transition-colors cursor-pointer font-medium ${
                showLayersMenu
                  ? 'border-[var(--twk-gold)] bg-[var(--twk-gold-soft)] text-[var(--twk-gold)]'
                  : 'border-[var(--twk-border)] bg-[var(--twk-surface)] text-[var(--twk-text)] hover:border-[var(--twk-gold)] hover:text-[var(--twk-gold)]'
              }`}
            >
              👁 Camadas
            </button>

            {showLayersMenu && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setShowLayersMenu(false)}
                />
                <div className="absolute right-0 top-full mt-1.5 w-72 rounded-xl twk-card shadow-2xl z-30 p-3 space-y-2.5 text-[11px] max-h-[80vh] overflow-y-auto">
                  <div className="flex items-center justify-between border-b border-[var(--twk-border-subtle)] pb-1.5">
                    <span className="font-semibold text-[var(--twk-gold)] text-xs">
                      Camadas Visuais do Mapa
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowLayersMenu(false)}
                      className="text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>

                  {/* General toggles */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showHouses}
                        onChange={(e) =>
                          onUpdateSettings({ showHousesOnWheel: e.target.checked })
                        }
                      />
                      Casas & Cúspides
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showAspects}
                        onChange={(e) =>
                          onUpdateSettings({ showAspectsOnWheel: e.target.checked })
                        }
                      />
                      Aspectos
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={chart.settings.showTermsRing}
                        onChange={(e) =>
                          onUpdateSettings({ showTermsRing: e.target.checked })
                        }
                      />
                      Anel de Termos
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={chart.settings.showLotsOnWheel}
                        onChange={(e) =>
                          onUpdateSettings({ showLotsOnWheel: e.target.checked })
                        }
                      />
                      Partes na Roda
                    </label>
                  </div>

                  {/* Fixed Stars 3-state selector */}
                  <div className="pt-1.5 border-t border-[var(--twk-border-subtle)] space-y-1">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] font-semibold">
                      Estrelas Fixas ({chart.fixedStarPositions.length})
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          {
                            id: 'none',
                            label: 'Ocultas',
                            active:
                              !chart.settings.showFixedStarsInConjunction &&
                              !chart.settings.showAllFixedStars,
                            patch: {
                              showFixedStarsInConjunction: false,
                              showAllFixedStars: false,
                            },
                          },
                          {
                            id: 'conj',
                            label: 'Conjunção',
                            active:
                              chart.settings.showFixedStarsInConjunction &&
                              !chart.settings.showAllFixedStars,
                            patch: {
                              showFixedStarsInConjunction: true,
                              showAllFixedStars: false,
                            },
                          },
                          {
                            id: 'all',
                            label: 'Todas',
                            active: chart.settings.showAllFixedStars,
                            patch: {
                              showFixedStarsInConjunction: true,
                              showAllFixedStars: true,
                            },
                          },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdateSettings(opt.patch)}
                          className={`py-1 rounded border text-[10.5px] cursor-pointer ${
                            opt.active
                              ? 'border-[var(--twk-gold)] bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] font-semibold'
                              : 'border-[var(--twk-border)] bg-[var(--twk-surface)] text-[var(--twk-text-muted)] hover:text-[var(--twk-text)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Planets individual visibility */}
                  <div className="pt-1.5 border-t border-[var(--twk-border-subtle)] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] font-semibold">
                        Planetas na Roda
                      </span>
                      <div className="flex gap-2 text-[10px]">
                        <button
                          type="button"
                          onClick={() => onUpdateSettings({ hiddenPlanetIds: [] })}
                          className="text-[var(--twk-gold)] hover:underline cursor-pointer"
                        >
                          Todos
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              hiddenPlanetIds: chart.planets.map((p) => p.id),
                            })
                          }
                          className="text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] cursor-pointer"
                        >
                          Nenhum
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {chart.planets.map((p) => {
                        const visible = !hiddenPlanetSet.has(p.id);
                        return (
                          <label
                            key={p.id}
                            className="flex items-center gap-1.5 cursor-pointer py-0.5"
                          >
                            <input
                              type="checkbox"
                              checked={visible}
                              onChange={(e) => {
                                const cur = new Set<PlanetId>(
                                  chart.settings.hiddenPlanetIds ?? []
                                );
                                if (e.target.checked) cur.delete(p.id);
                                else cur.add(p.id);
                                onUpdateSettings({ hiddenPlanetIds: Array.from(cur) });
                              }}
                            />
                            <span style={{ color: PLANETS[p.id].color }}>{p.glyph}</span>
                            <span className="truncate">{p.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Arabic Parts selector */}
                  {chart.settings.showLotsOnWheel && (
                    <div className="pt-1.5 border-t border-[var(--twk-border-subtle)] space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] font-semibold">
                          Partes Árabes ({visiblePartIds.length})
                        </span>
                        <div className="flex gap-2 text-[10px]">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSettings({
                                visiblePartIds: ['fortune', 'spirit'],
                              })
                            }
                            className="text-[var(--twk-gold)] hover:underline cursor-pointer"
                          >
                            Padrão
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSettings({
                                visiblePartIds: chart.parts.map((x) => x.definition.id),
                              })
                            }
                            className="text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] cursor-pointer"
                          >
                            Todas
                          </button>
                        </div>
                      </div>
                      <div className="max-h-36 overflow-y-auto space-y-0.5 pr-1">
                        {chart.parts.map((pt) => {
                          const checked = visiblePartIds.includes(pt.definition.id);
                          return (
                            <label
                              key={pt.definition.id}
                              className="flex items-center gap-1.5 cursor-pointer py-0.5 text-[10.5px]"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const next = new Set(visiblePartIds);
                                  if (e.target.checked) next.add(pt.definition.id);
                                  else next.delete(pt.definition.id);
                                  onUpdateSettings({ visiblePartIds: Array.from(next) });
                                }}
                              />
                              <span className="truncate">{pt.definition.name}</span>
                              <span className="ml-auto font-mono-deg text-[9.5px] text-[var(--twk-text-muted)] shrink-0">
                                {pt.position.deg}°{SIGNS[pt.position.signIndex].glyph}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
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

      {/* Live HUD overlay while visually dragging a planet or angle (or holding Ctrl) */}
      {dragHud ? (() => {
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
            {dragHud.zodiacLocked && (
              <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-semibold">
                🔒 Signos Parados (Ctrl)
              </span>
            )}
            {dragHud.fineMode && (
              <span className="px-1.5 py-0.2 rounded bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] text-[10px]">
                Fino 10×
              </span>
            )}
          </div>
        );
      })() : lockedAscLon !== null ? (
        <div className="no-print pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-[var(--twk-surface)]/95 border border-emerald-400/70 text-emerald-300 shadow-lg text-xs font-semibold whitespace-nowrap">
          🔒 Anel dos Signos Parado (Ctrl pressionado)
        </div>
      ) : null}

      {/* Discreet hint for visual dragging */}
      {canDragTime && !dragHud && lockedAscLon === null && (
        <div className="no-print pointer-events-none absolute bottom-1.5 left-2 z-10 text-[10px] text-[var(--twk-text-muted)]/80 bg-[var(--twk-surface)]/75 px-2 py-0.5 rounded border border-[var(--twk-border-subtle)]/60 hidden sm:block">
          Arraste um astro (ou AC/MC) · Ctrl = parar anel dos signos · Shift = fino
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

          {/* House rings (with dedicated inner Roman numeral band so numerals never touch planets or parts) */}
          <circle cx={cx} cy={cy} r={rTermsInner} fill={palette.bg} stroke={palette.line} strokeWidth={1.2} />
          {showHouses && (
            <circle cx={cx} cy={cy} r={rHouseNumOuter} fill={palette.ringBg} stroke={palette.lineSubtle} strokeWidth={0.9} opacity={0.6} />
          )}
          <circle cx={cx} cy={cy} r={rHouseInner} fill={palette.innerBg} stroke={palette.line} strokeWidth={1.2} />

          {/* House Cusp Lines & Roman Numerals (toggleable via Camadas) */}
          {chart.cusps.map((cusp, idx) => {
            const isAngle = idx === 0 || idx === 3 || idx === 6 || idx === 9;
            if (!showHouses && !isAngle) return null;
            const angle = lonToSvgAngle(cusp.position.longitude, ascLon);
            const pInner = polar(cx, cy, rHouseInner, angle);
            const pOuter = polar(cx, cy, isAngle ? rOuter + 8 : rTermsInner, angle);

            const nextLon = chart.cusps[(idx + 1) % 12].position.longitude;
            const span = norm360(nextLon - cusp.position.longitude);
            const midLon = norm360(cusp.position.longitude + span / 2);
            const numPos = polar(cx, cy, (rHouseInner + rHouseNumOuter) / 2, lonToSvgAngle(midLon, ascLon));

            const isSelected = selection?.kind === 'cusp' && selection.id === `cusp-${cusp.house}`;

            return (
              <g
                key={`cusp-${cusp.house}`}
                className="cursor-pointer"
                onClick={() => onSelect({ kind: 'cusp', id: `cusp-${cusp.house}` })}
              >
                {showHouses && (
                  <>
                    <line
                      x1={pInner.x}
                      y1={pInner.y}
                      x2={pOuter.x}
                      y2={pOuter.y}
                      stroke={isSelected ? '#f7d174' : isAngle ? palette.axis : palette.line}
                      strokeWidth={isAngle ? 2.1 : 0.95}
                      opacity={isAngle ? 0.98 : 0.78}
                    />
                    <text
                      x={numPos.x}
                      y={numPos.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={11}
                      fill={isSelected ? palette.axis : palette.muted}
                      fontWeight={isAngle ? 700 : 600}
                    >
                      {ROMAN[idx]}
                    </text>
                  </>
                )}
                {isAngle && (() => {
                  const lbl = idx === 0 ? 'AC' : idx === 3 ? 'IC' : idx === 6 ? 'DC' : 'MC';
                  const lblPos = polar(cx, cy, rAngleBadge, angle);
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
                      <circle
                        cx={lblPos.x}
                        cy={lblPos.y}
                        r={isDraggedAngle ? 16 : 13.5}
                        fill={isDraggedAngle ? 'rgba(212,168,83,0.32)' : palette.bg}
                        stroke={palette.axis}
                        strokeWidth={isDraggedAngle ? 2 : 1.1}
                        opacity={0.96}
                      />
                      <text
                        x={lblPos.x}
                        y={lblPos.y}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={11.5}
                        fontWeight={800}
                        fill={palette.axis}
                      >
                        {lbl}
                      </text>
                      {draggableAngle && canDragTime && (
                        <title>{`Arraste ${lbl} para girar o mapa no tempo (~4 min por grau · Ctrl = travar signos)`}</title>
                      )}
                    </g>
                  );
                })()}
              </g>
            );
          })}

          {/* Ptolemaic Aspect Lines (toggleable via Camadas & respects hidden planets) */}
          {showAspects && (
            <g>
              {chart.aspects.map((asp) => {
                if (
                  hiddenPlanetSet.has(asp.pointA as PlanetId) ||
                  hiddenPlanetSet.has(asp.pointB as PlanetId)
                ) {
                  return null;
                }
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
          )}

          {/* Optional Multi-Wheel outer planet rings */}
          {secondaryChart && renderOuterPlanetRing(placedSecondaryPlanets, rSecondaryRing, '#5eb5f7')}
          {tertiaryChart && renderOuterPlanetRing(placedTertiaryPlanets, rOuterRing2, '#6bd4a5')}
          {quaternaryChart && renderOuterPlanetRing(placedQuaternaryPlanets, rOuterRing3, '#c892f5')}

          {/* Primary Chart Planets — Large, Crisp, Unmistakable & Visually Draggable */}
          {placedPlanets.map(({ rawLon, displayLon, planet }, pIdx) => {
            const exactA = lonToSvgAngle(rawLon, ascLon);
            const dispA = lonToSvgAngle(displayLon, ascLon);
            const tickOut = polar(cx, cy, rTermsInner, exactA);
            const tickIn = polar(cx, cy, rTermsInner - 8, exactA);
            const pPos = polar(cx, cy, rPlanetTrack, dispA);
            // Stagger degree label slightly inward on alternating crowded neighbors so labels never collide
            const prevPlanet = placedPlanets[(pIdx - 1 + placedPlanets.length) % placedPlanets.length];
            const crowded =
              placedPlanets.length > 1 &&
              Math.abs(signedAngleDiff(prevPlanet.displayLon, displayLon)) < 16.5;
            const degRadius = rPlanetTrack - (crowded && pIdx % 2 === 1 ? 37 : 28);
            const degPos = polar(cx, cy, Math.max(rPartTrack + 12, degRadius), dispA);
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
                  strokeWidth={isDragged ? 3.2 : 2.3}
                />
                <line
                  x1={tickIn.x}
                  y1={tickIn.y}
                  x2={pPos.x}
                  y2={pPos.y}
                  stroke={meta.color}
                  strokeWidth={isDragged ? 1.5 : 0.9}
                  opacity={isDragged ? 0.9 : 0.45}
                />

                {/* Backing disc for crisp separation from house lines */}
                <circle
                  cx={pPos.x}
                  cy={pPos.y}
                  r={isDragged ? 22 : selected ? 19.5 : 17.5}
                  fill={isDragged ? 'rgba(212,168,83,0.32)' : selected ? 'rgba(212,168,83,0.22)' : palette.bg}
                  stroke={isDragged || selected || hasStarConj ? palette.starGold : palette.lineSubtle}
                  strokeWidth={isDragged ? 2.5 : selected ? 2 : hasStarConj ? 1.3 : 0.7}
                  strokeDasharray={hasStarConj && !selected && !isDragged ? '3 2.5' : undefined}
                  opacity={0.95}
                />

                {/* Bold planet glyph */}
                <text
                  x={pPos.x}
                  y={pPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={26}
                  fontFamily={SYMBOL_FONT}
                  fill={meta.color}
                  fontWeight={700}
                >
                  {planet.glyph}
                </text>

                {planet.accidental?.retrograde && (
                  <text
                    x={pPos.x + 15}
                    y={pPos.y - 11}
                    fontSize={11.5}
                    fill="#f06868"
                    stroke={palette.bg}
                    strokeWidth={3}
                    paintOrder="stroke"
                    fontWeight={800}
                  >
                    ℞
                  </text>
                )}
                {planet.accidental?.cazimi && (
                  <circle cx={pPos.x - 15} cy={pPos.y - 11} r={3.5} fill="#f7d174" stroke={palette.bg} strokeWidth={1.2} />
                )}

                {/* Crisp readable degree & minute with background halo so cusp lines never cut text */}
                <text
                  x={degPos.x}
                  y={degPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={11}
                  fontWeight={600}
                  fill={palette.text}
                  stroke={palette.bg}
                  strokeWidth={3.6}
                  paintOrder="stroke"
                  className="font-mono-deg"
                >
                  {planet.position.deg}°{String(planet.position.min).padStart(2, '0')}
                </text>

                <title>
                  {`${planet.name} ${planet.position.formatted} · Casa ${planet.house}${planet.essential ? ` · Essencial: ${planet.essential.score}` : ''}${canDragTime ? '\n(Arraste para mover o tempo · Ctrl = parar signos · Shift = fino)' : ''}`}
                </title>
              </g>
            );
          })}

          {/* Arabic Parts on wheel (Fortuna, Spirit & any selected Parts in Camadas!) */}
          {keyParts.map(({ rawLon, displayLon, part }) => {
            const exactA = lonToSvgAngle(rawLon, ascLon);
            const a = lonToSvgAngle(displayLon, ascLon);
            const pos = polar(cx, cy, rPartTrack, a);
            const tickOut = polar(cx, cy, rHouseNumOuter + 5, exactA);
            const tickIn = polar(cx, cy, rHouseNumOuter, exactA);
            const id = part.definition.id;
            const isFortune = id === 'fortune';
            const isSpirit = id === 'spirit';
            const glyph = isFortune ? '⊗' : isSpirit ? '⊕' : '◇';
            const col = isFortune ? palette.axis : isSpirit ? '#88b4f5' : '#94d6b5';
            const selected = selection?.kind === 'part' && selection.id === id;
            const shortCode = isFortune
              ? 'PF'
              : isSpirit
                ? 'PE'
                : part.definition.name
                    .replace(/^Parte\s+(d[ao]s?\s+)?/i, '')
                    .slice(0, 3)
                    .toUpperCase();
            return (
              <g
                key={id}
                className="cursor-pointer"
                onClick={() => onSelect({ kind: 'part', id })}
              >
                <line
                  x1={tickOut.x}
                  y1={tickOut.y}
                  x2={tickIn.x}
                  y2={tickIn.y}
                  stroke={col}
                  strokeWidth={1.2}
                  opacity={0.75}
                />
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={selected ? 13 : 11}
                  fill={palette.bg}
                  stroke={selected ? palette.axis : col}
                  strokeWidth={selected ? 1.8 : 0.9}
                  opacity={0.96}
                />
                <text
                  x={pos.x}
                  y={pos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={isFortune || isSpirit ? 15 : 9}
                  fontFamily={isFortune || isSpirit ? SYMBOL_FONT : undefined}
                  fill={col}
                  fontWeight={700}
                >
                  {isFortune || isSpirit ? glyph : shortCode}
                </text>
                <title>{`${part.definition.name}: ${part.position.formatted} (Casa ${part.house})`}</title>
              </g>
            );
          })}

          {/* UNIFIED OUTER RIM: FIXED STARS + ACTIVE MOVING OUTER STARS (collision-free labels!) */}
          {placedRimItems.map((item) => {
            const exactA = lonToSvgAngle(item.rawLon, ascLon);
            const pRim1 = polar(cx, cy, rOuter + 1, exactA);
            const pRim2 = polar(cx, cy, rOuter + 8, exactA);
            const textAnchor = item.side === 'right' ? 'start' : 'end';

            if (item.kind === 'outer_star') {
              const op = item.op;
              const hits = chart.outerMovingStars.filter((h) => h.planetId === op.id);
              const meta = PLANETS[op.id];
              const isSelected = selection?.kind === 'outer_star' && selection.id === op.id;

              return (
                <g
                  key={item.key}
                  className="cursor-pointer"
                  onClick={() => onSelect({ kind: 'outer_star', id: op.id })}
                >
                  {hits.map((h, idx) => {
                    const tLon = planetLonMap.get(h.targetId);
                    if (tLon === undefined) return null;
                    const pFrom = polar(cx, cy, rHouseInner - 3, exactA);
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

                  <line x1={pRim1.x} y1={pRim1.y} x2={pRim2.x} y2={pRim2.y} stroke={meta.color} strokeWidth={2} />
                  <line
                    x1={pRim2.x}
                    y1={pRim2.y}
                    x2={item.markerPos.x}
                    y2={item.markerPos.y}
                    stroke={meta.color}
                    strokeWidth={0.9}
                    strokeDasharray="2.5 2"
                    opacity={0.75}
                  />
                  <circle
                    cx={item.markerPos.x}
                    cy={item.markerPos.y}
                    r={isSelected ? 14 : 12}
                    fill={palette.bg}
                    stroke={meta.color}
                    strokeWidth={isSelected ? 2 : 1.3}
                    strokeDasharray="2.5 2"
                  />
                  <text
                    x={item.markerPos.x}
                    y={item.markerPos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={16}
                    fontFamily={SYMBOL_FONT}
                    fill={meta.color}
                    fontWeight={700}
                  >
                    {op.glyph}
                  </text>
                  <text
                    x={item.labelX}
                    y={item.labelY}
                    textAnchor={textAnchor}
                    dominantBaseline="central"
                    fontSize={11}
                    fill={meta.color}
                    stroke={palette.bg}
                    strokeWidth={3.2}
                    paintOrder="stroke"
                    fontWeight={700}
                  >
                    {op.name} ({hits.map((h) => (h.aspectType === 'conjunction' ? '☌' : '☍') + h.targetGlyph).join(' ')})
                  </text>
                </g>
              );
            }

            const { star, position, inConjunction, isPredominant, showLabel } = item;
            const selected = selection?.kind === 'star' && selection.id === star.id;
            const conjs = conjByStarId.get(star.id) ?? [];
            const starColor = inConjunction
              ? isPredominant
                ? palette.starGold
                : palette.muted
              : palette.starSubtle;

            return (
              <g
                key={item.key}
                className="cursor-pointer"
                onClick={() => onSelect({ kind: 'star', id: star.id })}
              >
                <line
                  x1={pRim1.x}
                  y1={pRim1.y}
                  x2={pRim2.x}
                  y2={pRim2.y}
                  stroke={starColor}
                  strokeWidth={inConjunction ? 1.8 : 0.9}
                  opacity={inConjunction ? 0.95 : 0.55}
                />
                <line
                  x1={pRim2.x}
                  y1={pRim2.y}
                  x2={item.markerPos.x}
                  y2={item.markerPos.y}
                  stroke={starColor}
                  strokeWidth={0.85}
                  strokeDasharray="2.5 2"
                  opacity={inConjunction ? 0.75 : 0.4}
                />
                {showLabel && Math.abs(item.labelY - item.markerPos.y) > 8 && (
                  <line
                    x1={item.markerPos.x}
                    y1={item.markerPos.y}
                    x2={item.labelX + (item.side === 'right' ? -3 : 3)}
                    y2={item.labelY}
                    stroke={starColor}
                    strokeWidth={0.75}
                    opacity={0.55}
                  />
                )}

                <text
                  x={item.markerPos.x}
                  y={item.markerPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={inConjunction || selected ? (isPredominant ? 15 : 13) : 10.5}
                  fill={starColor}
                >
                  ★
                </text>

                {showLabel && (
                  <text
                    x={item.labelX}
                    y={item.labelY}
                    textAnchor={textAnchor}
                    dominantBaseline="central"
                    fontSize={11}
                    fontWeight={selected || isPredominant ? 700 : 500}
                    fill={starColor}
                    stroke={palette.bg}
                    strokeWidth={3.2}
                    paintOrder="stroke"
                  >
                    {star.nome}
                    {star.starId ? ` (${star.starId})` : ''}
                  </text>
                )}

                <title>
                  {`★ ${star.nome} (${star.starId} ${star.constelacao}) · ${position.formattedAscii}${typeof star.magnitude === 'number' ? ` · Mag ${star.magnitude.toFixed(2)}` : ''} · Orbe ${star.grauDeOrbe}°` +
                    (conjs.length > 0
                      ? `\nConjunções: ${conjs.map((c) => `${c.targetLabel} (${c.orb.toFixed(2)}°${c.multipleCount > 1 ? (c.isPredominant ? ' · PREDOMINANTE' : ' · secundária') : ''})`).join(', ')}`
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
