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

export interface EvaluatedFixedStar {
  star: FixedStarEntry;
  position: ZodiacPosition;
  inConjunction: boolean;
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

  const conjunctions: FixedStarConjunction[] = [];
  const positions: EvaluatedFixedStar[] = [];

  for (const star of stars) {
    const rawLon = parseZodiacString(star.posicao);
    if (rawLon === null) continue;

    const effectiveLon = settings.applyFixedStarPrecession
      ? precessLongitude(rawLon, settings.fixedStarEpochYear, chartYear)
      : rawLon;

    const starPos = toZodiacPosition(effectiveLon);
    const orbLimit = Math.max(0.05, Number(star.grauDeOrbe) || 1.0);
    let hasConj = false;

    for (const target of targets) {
      const dist = angularDistance(effectiveLon, target.longitude);
      if (dist <= orbLimit) {
        hasConj = true;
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
        });
      }
    }

    positions.push({
      star,
      position: starPos,
      inConjunction: hasConj,
    });
  }

  conjunctions.sort((a, b) => a.orb - b.orb);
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
