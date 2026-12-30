import { CLASSICAL_PLANETS, PLANETS } from './constants';
import {
  angularDistance,
  DEG2RAD,
  eclipticToEquatorial,
  norm360,
  parseZodiacString,
  precessLongitude,
  RAD2DEG,
  toZodiacPosition,
} from './math';
import type {
  ArabicPartData,
  ChartSettings,
  ClassicalPlanetId,
  FixedStarConjunction,
  FixedStarEntry,
  HouseCusp,
  ParanMatch,
  PlanetData,
  SyzygyInfo,
  ZodiacPosition,
} from './types';

export const SIRIUS_MAGNITUDE = -1.46;
export const TEREBELLUM_MAGNITUDE = 4.7;
export const MAX_STAR_ORB = 2.5;
export const MIN_STAR_ORB = 0.75;

export interface EvaluatedFixedStar {
  star: FixedStarEntry;
  position: ZodiacPosition;
  inConjunction: boolean;
}

/**
 * Finds the apparent visual magnitude bounds for proportional orb scaling.
 * Anchor brightest: Sirius (-1.46) -> 2.50°.
 * Anchor faintest: Terebellum (ω Sagittarii, +4.70) -> 0.75°.
 * Objects fainter than Terebellum (e.g., Copula 8.40, Spiculum 6.00, Facies 5.10)
 * are clamped to the 0.75° floor so intermediate star orbs remain balanced.
 */
export function getCatalogMagnitudeBounds(stars: FixedStarEntry[]): {
  minMag: number;
  maxMag: number;
} {
  const mags = stars
    .map((s) => s.magnitude)
    .filter((m): m is number => typeof m === 'number' && Number.isFinite(m));

  if (mags.length === 0) {
    return { minMag: SIRIUS_MAGNITUDE, maxMag: TEREBELLUM_MAGNITUDE };
  }

  const catalogMin = Math.min(...mags);
  const minMag = Math.min(SIRIUS_MAGNITUDE, catalogMin);
  // Clamp faintest anchor at Terebellum (+4.70) so deep-sky objects stay at 0.75°
  return { minMag, maxMag: TEREBELLUM_MAGNITUDE };
}

/**
 * Proportional fixed-star orb from apparent visual magnitude (mv):
 * - Sirius (brightest, -1.46) -> 2.50°
 * - Terebellum (+4.70) or fainter -> clamped at 0.75°
 * - Intermediate stars scale linearly between 0.75° and 2.50°.
 */
export function computeProportionalStarOrb(
  magnitude: number,
  minMag = SIRIUS_MAGNITUDE,
  maxMag = TEREBELLUM_MAGNITUDE
): number {
  if (!Number.isFinite(magnitude)) return 1.5;
  const clampedMax = Math.min(maxMag, TEREBELLUM_MAGNITUDE);
  if (magnitude >= clampedMax) return MIN_STAR_ORB;
  if (magnitude <= minMag) return MAX_STAR_ORB;
  const span = clampedMax - minMag;
  if (span <= 1e-6) return MAX_STAR_ORB;
  const ratio = Math.max(0, Math.min(1, (clampedMax - magnitude) / span));
  const orb = MIN_STAR_ORB + ratio * (MAX_STAR_ORB - MIN_STAR_ORB);
  return Math.round(orb * 100) / 100;
}

/** Normalizes a star name for duplicate detection (ignores accents, case, parenthetical aliases, punctuation). */
export function normalizeStarKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

/** Normalizes a Bayer/Messier/Flamsteed star ID preserving Greek letters and digits. */
function normalizeStarId(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
}

/** Checks whether `candidate` duplicates any star already present in `existing`. */
export function findDuplicateStar(
  candidate: Pick<FixedStarEntry, 'nome' | 'starId' | 'constelacao'>,
  existing: FixedStarEntry[],
  ignoreId?: string
): FixedStarEntry | undefined {
  const candName = normalizeStarKey(candidate.nome);
  const candId = normalizeStarId(candidate.starId || '');
  const candConst = normalizeStarKey(candidate.constelacao || '');

  return existing.find((s) => {
    if (ignoreId && s.id === ignoreId) return false;
    const sName = normalizeStarKey(s.nome);
    if (candName && sName && candName === sName) return true;
    const sId = normalizeStarId(s.starId || '');
    const sConst = normalizeStarKey(s.constelacao || '');
    if (
      candId &&
      candId !== '★' &&
      candConst &&
      sId &&
      sConst &&
      candId === sId &&
      candConst === sConst
    ) {
      return true;
    }
    return false;
  });
}

/** Deduplicates a star list, keeping the first occurrence and reporting how many duplicates were skipped. */
export function mergeUniqueStars(
  existing: FixedStarEntry[],
  incoming: FixedStarEntry[]
): { merged: FixedStarEntry[]; addedCount: number; skippedCount: number } {
  const merged = [...existing];
  let addedCount = 0;
  let skippedCount = 0;
  for (const s of incoming) {
    if (findDuplicateStar(s, merged)) {
      skippedCount++;
    } else {
      merged.push(s);
      addedCount++;
    }
  }
  return { merged, addedCount, skippedCount };
}

/**
 * Recomputes proportional `grauDeOrbe` across a catalog of stars.
 * When `forceAll` is false, preserves manually overridden orbs (`orbAuto === false`).
 */
export function applyProportionalOrbsToStars(
  stars: FixedStarEntry[],
  forceAll = false
): FixedStarEntry[] {
  const { minMag, maxMag } = getCatalogMagnitudeBounds(stars);
  return stars.map((s) => {
    const hasMag = typeof s.magnitude === 'number' && Number.isFinite(s.magnitude);
    if (!hasMag) return s;
    if (!forceAll && s.orbAuto === false) return s;
    return {
      ...s,
      orbAuto: true,
      grauDeOrbe: computeProportionalStarOrb(s.magnitude!, minMag, maxMag),
    };
  });
}

/**
 * Evaluates all manually entered Fixed Stars from the user's table
 * and finds every conjunction with planets, house cusps, Arabic parts, nodes, and Syzygy
 * respecting each star's individual `grauDeOrbe`.
 */
export function computeFixedStarConjunctions(
  stars: FixedStarEntry[],
  planets: PlanetData[],
  cusps: HouseCusp[],
  parts: ArabicPartData[],
  syzygy: SyzygyInfo,
  chartYear: number,
  settings: ChartSettings
): {
  conjunctions: FixedStarConjunction[];
  positions: EvaluatedFixedStar[];
} {
  interface TargetPoint {
    id: string;
    label: string;
    glyph: string;
    category: FixedStarConjunction['targetCategory'];
    longitude: number;
  }

  const targets: TargetPoint[] = [];

  for (const p of planets) {
    const isNode = p.id === 'northNode' || p.id === 'southNode';
    targets.push({
      id: p.id,
      label: p.name,
      glyph: p.glyph,
      category: isNode ? 'node' : 'planet',
      longitude: p.position.longitude,
    });
  }

  for (const c of cusps) {
    const angleLabel =
      c.house === 1
        ? 'Ascendente (C1)'
        : c.house === 4
          ? 'Fundo do Céu (C4)'
          : c.house === 7
            ? 'Descendente (C7)'
            : c.house === 10
              ? 'Meio do Céu (C10)'
              : `Cúspide Casa ${c.house}`;
    const angleGlyph =
      c.house === 1 ? 'AC' : c.house === 4 ? 'IC' : c.house === 7 ? 'DC' : c.house === 10 ? 'MC' : `C${c.house}`;
    targets.push({
      id: `cusp-${c.house}`,
      label: angleLabel,
      glyph: angleGlyph,
      category: 'cusp',
      longitude: c.position.longitude,
    });
  }

  for (const part of parts) {
    targets.push({
      id: `part-${part.definition.id}`,
      label: part.definition.name,
      glyph: part.definition.id === 'fortune' ? '⊗' : '⊕',
      category: 'part',
      longitude: part.position.longitude,
    });
  }

  targets.push({
    id: 'syzygy',
    label: `Sizígia (${syzygy.label})`,
    glyph: syzygy.type === 'conjunction' ? '🌑' : '🌕',
    category: 'syzygy',
    longitude: syzygy.position.longitude,
  });

  const { minMag, maxMag } = getCatalogMagnitudeBounds(stars);
  const magSpan = Math.max(0.1, maxMag - minMag);

  const conjunctions: FixedStarConjunction[] = [];
  const positions: EvaluatedFixedStar[] = [];

  for (const star of stars) {
    const rawLon = parseZodiacString(star.posicao);
    if (rawLon === null) continue;

    const effectiveLon = settings.applyFixedStarPrecession
      ? precessLongitude(rawLon, settings.fixedStarEpochYear, chartYear)
      : rawLon;

    const starPos = toZodiacPosition(effectiveLon);
    const hasMag = typeof star.magnitude === 'number' && Number.isFinite(star.magnitude);
    const autoOrb = hasMag ? computeProportionalStarOrb(star.magnitude!, minMag, maxMag) : null;
    const orbLimit = Math.max(
      0.05,
      star.orbAuto === true && autoOrb !== null
        ? autoOrb
        : Number(star.grauDeOrbe) || autoOrb || 1.0
    );
    let hasConj = false;

    for (const target of targets) {
      const dist = angularDistance(effectiveLon, target.longitude);
      if (dist <= orbLimit) {
        hasConj = true;
        // Predominance score (0..100):
        //  50% relative exactness inside its own orb (1 - orb / orbLimit)
        //  35% visual brightness normalized between Sirius & dimmest star
        //  15% closeness to the ecliptic plane (|latitude| -> 0° = corporeal conjunction)
        const exactnessRatio = Math.max(0, 1 - dist / orbLimit);
        const starMag = hasMag ? star.magnitude! : (minMag + maxMag) / 2;
        const brightnessRatio = Math.max(0, Math.min(1, (maxMag - starMag) / magSpan));
        const eclipticRatio =
          typeof star.latitude === 'number' && Number.isFinite(star.latitude)
            ? Math.max(0, 1 - Math.abs(star.latitude) / 60)
            : 0.5;
        const score = Math.round(
          (exactnessRatio * 0.5 + brightnessRatio * 0.35 + eclipticRatio * 0.15) * 100
        );

        conjunctions.push({
          star,
          starLongitude: effectiveLon,
          starPosition: starPos,
          targetId: target.id,
          targetLabel: target.label,
          targetGlyph: target.glyph,
          targetCategory: target.category,
          targetLongitude: target.longitude,
          orb: dist,
          orbLimit,
          isPredominant: true,
          multipleCount: 1,
          predominanceScore: score,
        });
      }
    }

    positions.push({
      star,
      position: starPos,
      inConjunction: hasConj,
    });
  }

  // Resolve predominant star whenever a planet / point is in conjunction with 2+ fixed stars
  const byTarget = new Map<string, FixedStarConjunction[]>();
  for (const c of conjunctions) {
    const arr = byTarget.get(c.targetId) ?? [];
    arr.push(c);
    byTarget.set(c.targetId, arr);
  }

  for (const group of byTarget.values()) {
    const count = group.length;
    if (count <= 1) continue;
    group.sort((a, b) => {
      if (b.predominanceScore !== a.predominanceScore) {
        return b.predominanceScore - a.predominanceScore;
      }
      if (Math.abs(a.orb - b.orb) > 1e-6) return a.orb - b.orb;
      const magA = a.star.magnitude ?? 99;
      const magB = b.star.magnitude ?? 99;
      return magA - magB;
    });
    group.forEach((c, idx) => {
      c.multipleCount = count;
      c.isPredominant = idx === 0;
      const magTxt =
        typeof c.star.magnitude === 'number'
          ? `mag ${c.star.magnitude >= 0 ? '+' : ''}${c.star.magnitude.toFixed(2)}`
          : 'mag —';
      c.predominanceReason =
        idx === 0
          ? `Predominante entre ${count} estrelas (${c.predominanceScore} pts · exatidão, ${magTxt} e proximidade da eclíptica)`
          : `Secundária na conjunção múltipla (${c.predominanceScore} pts · predomina ${group[0].star.nome})`;
    });
  }

  conjunctions.sort((a, b) => {
    if (a.targetId === b.targetId && a.isPredominant !== b.isPredominant) {
      return a.isPredominant ? -1 : 1;
    }
    return a.orb - b.orb;
  });
  return { conjunctions, positions };
}

/**
 * Computes Parans (simultaneous rising/culminating/setting/anti-culminating)
 * between the user's fixed stars and classical planets at the chart's geographic latitude.
 * Uses Oblique Ascension (OA = RA - AD), Oblique Descension (OD = RA + AD), RA (MC), RA+180 (IC).
 */
export function computeParans(
  stars: FixedStarEntry[],
  planets: PlanetData[],
  latitudeDeg: number,
  obliquityDeg: number,
  chartYear: number,
  settings: ChartSettings,
  orbDeg = 1.5
): ParanMatch[] {
  const matches: ParanMatch[] = [];
  const tanPhi = Math.tan(latitudeDeg * DEG2RAD);

  const calcAngles = (ra: number, dec: number) => {
    const x = tanPhi * Math.tan(dec * DEG2RAD);
    const circumpolar = Math.abs(x) >= 1;
    const ascDiff = circumpolar ? null : Math.asin(x) * RAD2DEG;
    return {
      mc: norm360(ra),
      ic: norm360(ra + 180),
      asc: ascDiff === null ? null : norm360(ra - ascDiff),
      desc: ascDiff === null ? null : norm360(ra + ascDiff + 180),
    };
  };

  type AngleKey = 'asc' | 'mc' | 'desc' | 'ic';
  const angleLabels: Record<AngleKey, ParanMatch['starAngle']> = {
    asc: 'Ascendendo',
    mc: 'Culminando',
    desc: 'Ocaso',
    ic: 'Anti-Culminante',
  };

  const classical = planets.filter((p) => CLASSICAL_PLANETS.includes(p.id as ClassicalPlanetId));
  const planetAngles = classical.map((p) => ({
    planet: p,
    angles: calcAngles(p.rightAscension, p.declination),
  }));

  for (const star of stars) {
    const rawLon = parseZodiacString(star.posicao);
    if (rawLon === null) continue;
    const lon = settings.applyFixedStarPrecession
      ? precessLongitude(rawLon, settings.fixedStarEpochYear, chartYear)
      : rawLon;
    const lat = star.latitude ?? 0;
    const eq = eclipticToEquatorial(lon, lat, obliquityDeg);
    const sAngles = calcAngles(eq.ra, eq.dec);

    for (const pa of planetAngles) {
      for (const sKey of ['asc', 'mc', 'desc', 'ic'] as AngleKey[]) {
        const sVal = sAngles[sKey];
        if (sVal === null) continue;
        for (const pKey of ['asc', 'mc', 'desc', 'ic'] as AngleKey[]) {
          const pVal = pa.angles[pKey];
          if (pVal === null) continue;
          const d = angularDistance(sVal, pVal);
          if (d <= orbDeg) {
            matches.push({
              star,
              planetId: pa.planet.id as ClassicalPlanetId,
              planetName: PLANETS[pa.planet.id as ClassicalPlanetId].namePt,
              starAngle: angleLabels[sKey],
              planetAngle: angleLabels[pKey],
              orbDegrees: d,
            });
          }
        }
      }
    }
  }

  matches.sort((a, b) => a.orbDegrees - b.orbDegrees);
  return matches.slice(0, 60);
}
