import { ASPECT_DEFS, CLASSICAL_PLANETS, PLANETS, SIGNS, TERMS } from './constants';
import { computeAlmutenOfDegree } from './dignities';
import {
  addYearsToDate,
  angularDistance,
  DEG2RAD,
  eclipticToEquatorial,
  jdToDate,
  norm360,
  RAD2DEG,
  signedAngleDiff,
} from './math';
import type {
  AlmutenFigurisResult,
  AlmutenScoreRow,
  CalculatedChart,
  CircumambulationEntry,
  ClassicalPlanetId,
  PrimaryDirectionEntry,
  SignIndex,
} from './types';

export type DirectionMethod = 'regiomontanus' | 'placidus' | 'campanus' | 'zodiacal';
export type DirectionTimeKey = 'naibod' | 'ptolemy' | 'cardan' | 'solar_arc';

const TIME_KEY_DEG_PER_YEAR: Record<DirectionTimeKey, number> = {
  naibod: 0.98564736, // 59'08.33" per year (mean solar motion)
  ptolemy: 1.0,       // 1° per year
  cardan: 0.98630137, // 59'10.68" per year
  solar_arc: 0.9856,  // adjusted dynamically by chart's Sun speed when selected
};

/**
 * Computes Oblique Ascension (OA) of an ecliptic degree at given geographic latitude & obliquity.
 */
function obliqueAscension(lonDeg: number, latDeg: number, geoLatDeg: number, epsDeg: number): number {
  const { ra, dec } = eclipticToEquatorial(lonDeg, latDeg, epsDeg);
  const x = Math.tan(geoLatDeg * DEG2RAD) * Math.tan(dec * DEG2RAD);
  if (Math.abs(x) >= 0.9999) return ra;
  const ascDiff = Math.asin(x) * RAD2DEG;
  return norm360(ra - ascDiff);
}

/**
 * Computes Regiomontanus Mundane Position (Regiomontanus circle of position pole & oblique ascension)
 * or Placidus Semi-Arc proportionate RA for a body.
 */
function mundanePositionArc(
  lonDeg: number,
  latDeg: number,
  geoLatDeg: number,
  epsDeg: number,
  ramcDeg: number,
  method: DirectionMethod,
  isAscSignificator: boolean
): number {
  if (method === 'zodiacal') {
    return norm360(lonDeg);
  }
  const { ra, dec } = eclipticToEquatorial(lonDeg, latDeg, epsDeg);
  if (!isAscSignificator) {
    // MC significator directs along the meridian in Right Ascension
    return ra;
  }

  // For ASC significator, Regiomontanus and Placidus both align on the horizon (Oblique Ascension)
  const oa = obliqueAscension(lonDeg, latDeg, geoLatDeg, epsDeg);
  if (method === 'campanus') {
    // Prime vertical projection adjustment
    const md = signedAngleDiff(ramcDeg, ra);
    const phi = geoLatDeg * DEG2RAD;
    const d = dec * DEG2RAD;
    const campPole = Math.atan(Math.sin(md * DEG2RAD) * Math.tan(phi));
    const adCamp = Math.asin(Math.max(-0.999, Math.min(0.999, Math.tan(campPole) * Math.tan(d)))) * RAD2DEG;
    return norm360(ra - adCamp);
  }
  return oa;
}

/**
 * Computes Primary Directions from major Significators (ASC, MC, Sun, Moon, Fortuna)
 * to Promissors (7 Classical Planets & their Ptolemaic aspects) up to maxAge.
 */
export function computePrimaryDirections(
  chart: CalculatedChart,
  method: DirectionMethod = 'regiomontanus',
  timeKey: DirectionTimeKey = 'naibod',
  maxAge = 85
): PrimaryDirectionEntry[] {
  const birthDate = jdToDate(chart.jdUt);
  const eps = chart.obliquity;
  const geoLat = chart.input.latitude;
  const ramc = norm360(chart.siderealTimeHours * 15 + chart.input.longitude);

  const sun = chart.planets.find((p) => p.id === 'sun');
  const degPerYear =
    timeKey === 'solar_arc' && sun && sun.speedLon > 0.8
      ? sun.speedLon
      : TIME_KEY_DEG_PER_YEAR[timeKey];

  const fortuna = chart.parts.find((p) => p.definition.id === 'fortune');
  const moon = chart.planets.find((p) => p.id === 'moon');

  const significators: Array<{ name: string; lon: number; lat: number; isAsc: boolean }> = [
    { name: 'Ascendente', lon: chart.ascendant.longitude, lat: 0, isAsc: true },
    { name: 'Meio do Céu', lon: chart.midheaven.longitude, lat: 0, isAsc: false },
  ];
  if (sun) significators.push({ name: '☉ Sol', lon: sun.position.longitude, lat: sun.latitude, isAsc: true });
  if (moon) significators.push({ name: '☽ Lua', lon: moon.position.longitude, lat: moon.latitude, isAsc: true });
  if (fortuna) significators.push({ name: '⊗ Fortuna', lon: fortuna.position.longitude, lat: 0, isAsc: true });

  const classical = chart.planets.filter((p) => CLASSICAL_PLANETS.includes(p.id as ClassicalPlanetId));

  const aspectOffsets: Array<{ label: string; offset: number }> = [
    { label: '☌ Conj.', offset: 0 },
    { label: '⚹ Sextil', offset: 60 },
    { label: '□ Quad.', offset: 90 },
    { label: '△ Tríg.', offset: 120 },
    { label: '☍ Opos.', offset: 180 },
    { label: '△ Tríg.', offset: 240 },
    { label: '□ Quad.', offset: 270 },
    { label: '⚹ Sextil', offset: 300 },
  ];

  const entries: PrimaryDirectionEntry[] = [];

  for (const sig of significators) {
    const sigCoord = mundanePositionArc(sig.lon, sig.lat, geoLat, eps, ramc, method, sig.isAsc);

    for (const prom of classical) {
      for (const asp of aspectOffsets) {
        if (asp.offset === 0 && sig.name.includes(prom.name)) continue;

        const targetLon = norm360(prom.position.longitude + asp.offset);
        const targetLat = asp.offset === 0 ? prom.latitude : 0;
        const promCoord = mundanePositionArc(targetLon, targetLat, geoLat, eps, ramc, method, sig.isAsc);

        // Direct direction: Promissor advances onto Significator (arc = promCoord - sigCoord)
        const directArc = norm360(promCoord - sigCoord);
        if (directArc > 0.05 && directArc <= maxAge * degPerYear) {
          const ageYears = directArc / degPerYear;
          entries.push({
            significator: sig.name,
            promissor: `${prom.glyph} ${prom.name}`,
            aspectLabel: asp.label,
            direction: 'direct',
            arcDegrees: directArc,
            ageYears,
            exactDate: addYearsToDate(birthDate, ageYears),
            method,
          });
        }

        // Converse direction: Significator moves backward onto Promissor (arc = sigCoord - promCoord)
        const converseArc = norm360(sigCoord - promCoord);
        if (converseArc > 0.05 && converseArc <= maxAge * degPerYear) {
          const ageYears = converseArc / degPerYear;
          entries.push({
            significator: sig.name,
            promissor: `${prom.glyph} ${prom.name}`,
            aspectLabel: asp.label,
            direction: 'converse',
            arcDegrees: converseArc,
            ageYears,
            exactDate: addYearsToDate(birthDate, ageYears),
            method,
          });
        }
      }
    }
  }

  entries.sort((a, b) => a.ageYears - b.ageYears);
  return entries;
}

/**
 * Computes Circumambulations (Distributions through the Terms / Bounds — Divisor & Participant)
 * directing the Ascendant (or Sun/MC) through the Terms in Oblique Ascension!
 */
export function computeCircumambulations(
  chart: CalculatedChart,
  startPoint: 'asc' | 'mc' | 'sun' = 'asc',
  timeKey: DirectionTimeKey = 'naibod',
  maxAge = 90
): CircumambulationEntry[] {
  const birthDate = jdToDate(chart.jdUt);
  const eps = chart.obliquity;
  const geoLat = chart.input.latitude;
  const degPerYear = TIME_KEY_DEG_PER_YEAR[timeKey];

  const startLon =
    startPoint === 'mc'
      ? chart.midheaven.longitude
      : startPoint === 'sun'
        ? chart.planets.find((p) => p.id === 'sun')?.position.longitude ?? chart.ascendant.longitude
        : chart.ascendant.longitude;

  const coordOf = (lon: number) =>
    startPoint === 'mc'
      ? eclipticToEquatorial(lon, 0, eps).ra
      : obliqueAscension(lon, 0, geoLat, eps);

  const startCoord = coordOf(startLon);
  const termTable = TERMS[chart.settings.termSystem];
  const classical = chart.planets.filter((p) => CLASSICAL_PLANETS.includes(p.id as ClassicalPlanetId));

  // Build ordered list of term slices starting at startLon
  const startSign = Math.floor(startLon / 30);
  const startDegInSign = startLon - startSign * 30;

  const entries: CircumambulationEntry[] = [];
  let currentAge = 0;

  for (let signStep = 0; signStep < 6 && currentAge < maxAge; signStep++) {
    const signIdx = ((startSign + signStep) % 12) as SignIndex;
    const slices = termTable[signIdx];
    let prevDeg = 0;

    for (const slice of slices) {
      const segStartDeg = signStep === 0 ? Math.max(prevDeg, startDegInSign) : prevDeg;
      const segEndDeg = slice.endDeg;
      prevDeg = slice.endDeg;
      if (segEndDeg <= segStartDeg) continue;

      const lonStart = signIdx * 30 + segStartDeg;
      const lonEnd = signIdx * 30 + segEndDeg;

      const arcStart = norm360(coordOf(lonStart) - startCoord);
      let arcEnd = norm360(coordOf(lonEnd) - startCoord);
      if (arcEnd < arcStart) arcEnd += 360;

      const startAge = arcStart / degPerYear;
      const endAge = arcEnd / degPerYear;
      if (startAge >= maxAge) break;

      // Find Participating planets whose body or Ptolemaic ray falls within [lonStart, lonEnd]
      const participants: string[] = [];
      for (const p of classical) {
        for (const [aspName, aspDef] of Object.entries(ASPECT_DEFS)) {
          const targets =
            aspDef.angle === 0 || aspDef.angle === 180
              ? [norm360(p.position.longitude + aspDef.angle)]
              : [
                  norm360(p.position.longitude + aspDef.angle),
                  norm360(p.position.longitude - aspDef.angle),
                ];
          for (const t of targets) {
            const relT = norm360(t - lonStart);
            if (relT >= 0 && relT <= segEndDeg - segStartDeg) {
              const label = `${p.glyph} ${aspDef.glyph} (${aspName === 'conjunction' ? 'Corpo' : aspDef.namePt})`;
              if (!participants.includes(label)) participants.push(label);
            }
          }
        }
      }

      entries.push({
        boundLord: slice.planet,
        signIndex: signIdx,
        startDeg: segStartDeg,
        endDeg: segEndDeg,
        startAge,
        endAge: Math.min(endAge, maxAge),
        startDate: addYearsToDate(birthDate, startAge),
        endDate: addYearsToDate(birthDate, Math.min(endAge, maxAge)),
        participants,
      });

      currentAge = endAge;
    }
  }

  return entries;
}

// --- ALMUTEN FIGURIS (Ibn Ezra) & HYLEG / ALCOCHODEN ---

export function computeAlmutenFiguris(chart: CalculatedChart): AlmutenFigurisResult {
  const sun = chart.planets.find((p) => p.id === 'sun')!;
  const moon = chart.planets.find((p) => p.id === 'moon')!;
  const fortuna = chart.parts.find((p) => p.definition.id === 'fortune')!;

  const places = [
    { name: '☉ Sol', position: sun.position },
    { name: '☽ Lua', position: moon.position },
    { name: 'ASC Ascendente', position: chart.ascendant },
    { name: '⊗ Parte da Fortuna', position: fortuna.position },
    { name: 'Sizígia Pré-Natal', position: chart.syzygy.position },
  ];

  const totals: Record<ClassicalPlanetId, number> = {
    sun: 0, moon: 0, mercury: 0, venus: 0, mars: 0, jupiter: 0, saturn: 0,
  };

  const breakdown: AlmutenScoreRow[] = [];

  for (const place of places) {
    const { scores } = computeAlmutenOfDegree(place.position.longitude, chart.sect, chart.settings);
    for (const p of CLASSICAL_PLANETS) {
      totals[p] += scores[p];
    }
    breakdown.push({
      pointName: place.name,
      position: place.position,
      scores,
    });
  }

  // Ibn Ezra house placement points (1=12, 10=11, 7=10, 4=9, 11=8, 5=7, 2=6, 9=5, 8=4, 3=3, 12=2, 6=1)
  const ibnEzraHousePts: Record<number, number> = {
    1: 12, 10: 11, 7: 10, 4: 9, 11: 8, 5: 7, 2: 6, 9: 5, 8: 4, 3: 3, 12: 2, 6: 1,
  };
  const houseScores: Record<ClassicalPlanetId, number> = {
    sun: 0, moon: 0, mercury: 0, venus: 0, mars: 0, jupiter: 0, saturn: 0,
  };
  for (const p of CLASSICAL_PLANETS) {
    const pd = chart.planets.find((x) => x.id === p);
    const pts = pd ? ibnEzraHousePts[pd.house] ?? 0 : 0;
    houseScores[p] = pts;
    totals[p] += pts;
  }
  breakdown.push({
    pointName: 'Força de Casa (Ibn Ezra)',
    position: chart.ascendant,
    scores: houseScores,
  });

  // Day ruler (+7) & Hour ruler (+6)
  const dayRuler = chart.planetaryHours.dayRuler;
  const hourRuler = chart.planetaryHours.hourRuler;
  const dhScores: Record<ClassicalPlanetId, number> = {
    sun: 0, moon: 0, mercury: 0, venus: 0, mars: 0, jupiter: 0, saturn: 0,
  };
  dhScores[dayRuler] += 7;
  dhScores[hourRuler] += 6;
  totals[dayRuler] += 7;
  totals[hourRuler] += 6;

  breakdown.push({
    pointName: `Regente do Dia (+7) e Hora (+6)`,
    position: chart.ascendant,
    scores: dhScores,
  });

  let winner: ClassicalPlanetId = 'sun';
  for (const p of CLASSICAL_PLANETS) {
    if (totals[p] > totals[winner]) winner = p;
  }

  // Hyleg (Ptolemy / Bonatti aphetic houses: 1, 10, 11, 7, 9)
  const apheticHouses = [1, 10, 11, 7, 9];
  let hylegLon = chart.ascendant.longitude;
  let hylegCandidate = {
    point: 'Ascendente',
    reason: 'Nenhum luminares em casa afética (1, 10, 11, 7, 9) — recorre-se ao Ascendente ou Sizígia.',
  };

  if (chart.sect === 'diurnal') {
    if (apheticHouses.includes(sun.house)) {
      hylegLon = sun.position.longitude;
      hylegCandidate = { point: '☉ Sol', reason: `Mapa diurno com o Sol em casa afética (Casa ${sun.house}).` };
    } else if (apheticHouses.includes(moon.house)) {
      hylegLon = moon.position.longitude;
      hylegCandidate = { point: '☽ Lua', reason: `Sol fora de casa afética; Lua qualificada na Casa ${moon.house}.` };
    }
  } else {
    if (apheticHouses.includes(moon.house)) {
      hylegLon = moon.position.longitude;
      hylegCandidate = { point: '☽ Lua', reason: `Mapa noturno com a Lua em casa afética (Casa ${moon.house}).` };
    } else if (apheticHouses.includes(sun.house)) {
      hylegLon = sun.position.longitude;
      hylegCandidate = { point: '☉ Sol', reason: `Lua fora de casa afética; Sol qualificado na Casa ${sun.house}.` };
    }
  }

  // Alcochoden: planet with most essential dignity in Hyleg's degree that aspects the Hyleg
  const hylegDignity = computeAlmutenOfDegree(hylegLon, chart.sect, chart.settings);
  let alcochoden: ClassicalPlanetId = hylegDignity.almuten;
  let alcoScore = -1;
  for (const p of CLASSICAL_PLANETS) {
    const pd = chart.planets.find((x) => x.id === p);
    if (!pd) continue;
    const dist = angularDistance(pd.position.longitude, hylegLon);
    const aspectsHyleg = [0, 60, 90, 120, 180].some((a) => Math.abs(dist - a) <= 9);
    if (aspectsHyleg && hylegDignity.scores[p] > alcoScore) {
      alcoScore = hylegDignity.scores[p];
      alcochoden = p;
    }
  }

  const meta = PLANETS[alcochoden];
  return {
    winner,
    dayRuler,
    hourRuler,
    totals,
    breakdown,
    hylegCandidate,
    alcochodenCandidate: {
      planet: alcochoden,
      years: {
        lesser: meta.lesserYears,
        middle: meta.middleYears,
        greater: meta.greaterYears,
      },
      reason: `Maior dignidade no grau do Hyleg (${hylegDignity.scores[alcochoden]} pts) com aspecto ao grau afético.`,
    },
  };
}

// --- TRADITIONAL RECTIFICATION HELPERS (Animodar & Trutina Hermetis) ---

export function computeRectificationHints(chart: CalculatedChart): {
  animodar: {
    syzygyRuler: ClassicalPlanetId;
    rulerDegreeInSign: number;
    ascDegreeInSign: number;
    mcDegreeInSign: number;
    suggestedAngle: 'ASC' | 'MC';
    diffDegrees: number;
    explanation: string;
  };
  trutinaHermetis: {
    moonHouse: number;
    moonAboveHorizon: boolean;
    estimatedGestationDays: number;
    conceptionDateEstimate: Date;
    explanation: string;
  };
} {
  const { almuten: syzAlmuten } = computeAlmutenOfDegree(
    chart.syzygy.position.longitude,
    chart.sect,
    chart.settings
  );
  const rulerPlanet = chart.planets.find((p) => p.id === syzAlmuten)!;
  const rDeg = rulerPlanet.position.degreeInSign;
  const ascDeg = chart.ascendant.degreeInSign;
  const mcDeg = chart.midheaven.degreeInSign;
  const diffAsc = Math.abs(rDeg - ascDeg);
  const diffMc = Math.abs(rDeg - mcDeg);
  const suggestedAngle = diffAsc <= diffMc ? 'ASC' : 'MC';

  // Trutina Hermetis (Hermes' Balance): ~273.2 days adjusted by Moon's distance from horizon
  const moon = chart.planets.find((p) => p.id === 'moon')!;
  const moonAbove = moon.house >= 7 && moon.house <= 12;
  const distFromAsc = norm360(moon.position.longitude - chart.ascendant.longitude);
  const offsetDays = moonAbove ? -((360 - distFromAsc) / 13.1764) : distFromAsc / 13.1764;
  const estDays = Math.round((273.2166 + offsetDays) * 10) / 10;
  const birthDate = jdToDate(chart.jdUt);
  const conceptionDate = new Date(birthDate.getTime() - estDays * 86400000);

  return {
    animodar: {
      syzygyRuler: syzAlmuten,
      rulerDegreeInSign: rDeg,
      ascDegreeInSign: ascDeg,
      mcDegreeInSign: mcDeg,
      suggestedAngle,
      diffDegrees: Math.min(diffAsc, diffMc),
      explanation: `Pelo Animodar de Ptolomeu, o Almuten da Sizígia Pré-Natal (${PLANETS[syzAlmuten].namePt}, em ${rDeg.toFixed(2)}° do signo) tende a igualar o grau do ${suggestedAngle} (diferença atual de ${Math.min(diffAsc, diffMc).toFixed(2)}°).`,
    },
    trutinaHermetis: {
      moonHouse: moon.house,
      moonAboveHorizon: moonAbove,
      estimatedGestationDays: estDays,
      conceptionDateEstimate: conceptionDate,
      explanation: `Pela Trutina de Hermes, a Lua natal na Casa ${moon.house} (${moonAbove ? 'acima' : 'abaixo'} do horizonte) aponta uma gestação estimada de ${estDays} dias (concepção por volta de ${conceptionDate.toLocaleDateString('pt-BR')}), quando a Lua de concepção estaria no grau do Ascendente/Descendente natal.`,
    },
  };
}
