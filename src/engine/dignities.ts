import {
  CLASSICAL_PLANETS,
  getFaceRuler,
  PLANETS,
  SIGNS,
  TERMS,
  TRIPLICITIES,
} from './constants';
import { angularDistance, norm360, signedAngleDiff } from './math';
import type {
  AccidentalDignityInfo,
  ChartSettings,
  ClassicalPlanetId,
  ElementType,
  EssentialDignityInfo,
  PlanetData,
  PlanetId,
  SectType,
  SignIndex,
  StrongestPlanetContender,
  StrongestPlanetReport,
  TermSystemId,
  TriplicitySystemId,
} from './types';

export function getTermRuler(longitude: number, termSystem: TermSystemId): ClassicalPlanetId {
  const lon = norm360(longitude);
  const signIndex = Math.floor(lon / 30);
  const degInSign = lon - signIndex * 30;
  const slices = TERMS[termSystem][signIndex];
  for (const slice of slices) {
    if (degInSign < slice.endDeg) return slice.planet;
  }
  return slices[slices.length - 1].planet;
}

export function getTriplicityRulers(
  signIndex: SignIndex,
  triplicitySystem: TriplicitySystemId
): [ClassicalPlanetId, ClassicalPlanetId, ClassicalPlanetId] {
  const element = SIGNS[signIndex].element;
  return TRIPLICITIES[triplicitySystem][element];
}

export function computeEssentialDignity(
  planetId: PlanetId,
  longitude: number,
  sect: SectType,
  settings: ChartSettings
): EssentialDignityInfo | null {
  if (!CLASSICAL_PLANETS.includes(planetId as ClassicalPlanetId)) return null;
  const p = planetId as ClassicalPlanetId;
  const lon = norm360(longitude);
  const signIndex = Math.floor(lon / 30) as SignIndex;
  const sign = SIGNS[signIndex];

  const domicileRuler = sign.domicile;
  const exaltationRuler = sign.exaltation;
  const triplicityRulers = getTriplicityRulers(signIndex, settings.triplicitySystem);
  const termRuler = getTermRuler(lon, settings.termSystem);
  const faceRuler = getFaceRuler(lon);

  const domicile = domicileRuler === p;
  const exaltation = exaltationRuler === p;

  // Traditional triplicity dignity (+3) per Bonatti / Zoller (Dorothean) & Lilly / Frawley (Ptolemaic/Lilly):
  // The active sect ruler (diurnal by day, nocturnal by night) always holds +3.
  // In Dorothean / Bonatti / Zoller, the participating ruler (index 2) also participates in triplicity dignity.
  const sectTripRuler = sect === 'diurnal' ? triplicityRulers[0] : triplicityRulers[1];
  const triplicity =
    settings.triplicitySystem === 'dorothean'
      ? sectTripRuler === p || triplicityRulers[2] === p
      : sectTripRuler === p;

  const term = termRuler === p;
  const face = faceRuler === p;
  const detriment = sign.detriment === p;
  const fall = sign.fall === p;

  const hasAnyEssential = domicile || exaltation || triplicity || term || face;
  const peregrine = !hasAnyEssential;

  let score = 0;
  const labels: string[] = [];
  if (domicile) {
    score += 5;
    labels.push('Domicílio (+5)');
  }
  if (exaltation) {
    score += 4;
    labels.push('Exaltação (+4)');
  }
  if (triplicity) {
    score += 3;
    labels.push(
      sectTripRuler === p ? 'Triplicidade (+3)' : 'Triplicidade Part. (+3)'
    );
  }
  if (term) {
    score += 2;
    labels.push('Termo (+2)');
  }
  if (face) {
    score += 1;
    labels.push('Face (+1)');
  }
  if (detriment) {
    score -= 5;
    labels.push('Exílio (-5)');
  }
  if (fall) {
    score -= 4;
    labels.push('Queda (-4)');
  }
  if (peregrine) {
    if (settings.scorePeregrinePenalty) {
      score -= 5;
      labels.push('Peregrino (-5)');
    } else {
      labels.push('Peregrino');
    }
  }

  return {
    domicile,
    exaltation,
    triplicity,
    term,
    face,
    detriment,
    fall,
    peregrine,
    score,
    rulers: {
      domicile: domicileRuler,
      exaltation: exaltationRuler,
      triplicity: triplicityRulers,
      term: termRuler,
      face: faceRuler,
    },
    labels,
  };
}

/**
 * Scores every classical planet's essential dignity at a given ecliptic degree
 * and returns the degree's Almuten (highest essential dignity points).
 */
export function computeAlmutenOfDegree(
  longitude: number,
  sect: SectType,
  settings: ChartSettings
): { almuten: ClassicalPlanetId; scores: Record<ClassicalPlanetId, number> } {
  const lon = norm360(longitude);
  const signIndex = Math.floor(lon / 30) as SignIndex;
  const sign = SIGNS[signIndex];
  const triplicityRulers = getTriplicityRulers(signIndex, settings.triplicitySystem);
  const termRuler = getTermRuler(lon, settings.termSystem);
  const faceRuler = getFaceRuler(lon);

  const scores: Record<ClassicalPlanetId, number> = {
    sun: 0, moon: 0, mercury: 0, venus: 0, mars: 0, jupiter: 0, saturn: 0,
  };

  scores[sign.domicile] += 5;
  if (sign.exaltation) scores[sign.exaltation] += 4;
  if (settings.triplicitySystem === 'dorothean') {
    const primary = sect === 'diurnal' ? triplicityRulers[0] : triplicityRulers[1];
    scores[primary] += 3;
    // Participating/secondary get dignity only if distinct from primary
    const secondary = sect === 'diurnal' ? triplicityRulers[1] : triplicityRulers[0];
    if (secondary !== primary) scores[secondary] += 3;
    if (triplicityRulers[2] !== primary && triplicityRulers[2] !== secondary) {
      scores[triplicityRulers[2]] += 3;
    }
  } else {
    const primary = sect === 'diurnal' ? triplicityRulers[0] : triplicityRulers[1];
    scores[primary] += 3;
  }
  scores[termRuler] += 2;
  scores[faceRuler] += 1;

  let best: ClassicalPlanetId = sign.domicile;
  let bestScore = scores[best];
  for (const p of CLASSICAL_PLANETS) {
    if (scores[p] > bestScore) {
      best = p;
      bestScore = scores[p];
    }
  }

  return { almuten: best, scores };
}

/**
 * Determine heliacal phase description relative to the Sun.
 */
function describeHeliacalPhase(
  planetId: ClassicalPlanetId,
  sunLon: number,
  planetLon: number,
  speedLon: number
): string {
  if (planetId === 'sun') return 'Luminary Solar';
  const signed = signedAngleDiff(sunLon, planetLon); // + = planet ahead (evening/occidental), - = planet behind (morning/oriental)
  const dist = Math.abs(signed);

  if (planetId === 'moon') {
    if (dist < 12) return 'Lua Nova / Balsâmica (Sob os Raios)';
    if (signed > 0 && signed < 90) return 'Crescente Inicial';
    if (signed >= 90 && signed < 168) return 'Crescente Gibosa';
    if (dist >= 168) return 'Lua Cheia';
    if (signed < 0 && signed > -90) return 'Minguante Balsâmica';
    return 'Minguante Gibosa';
  }

  const isInferior = planetId === 'mercury' || planetId === 'venus';
  const visibilityLimit = planetId === 'mercury' ? 12 : planetId === 'venus' ? 8 : 15;

  if (dist <= 0.2833) return 'Cazimi (No Coração do Sol)';
  if (dist <= 8.5) return 'Combusto (Invisível)';
  if (dist <= visibilityLimit) {
    return signed < 0 ? 'Nascimento Helíaco (Manhã)' : 'Ocaso Helíaco (Tarde)';
  }
  if (Math.abs(speedLon) < 0.04) {
    return speedLon >= 0 ? 'Estacionário Direto' : 'Estacionário Retrógrado';
  }
  if (speedLon < 0) return 'Fase Retrógrada';

  if (isInferior) {
    return signed < 0 ? 'Estrela da Manhã (Oriental)' : 'Estrela da Tarde (Ocidental)';
  }
  if (dist > 160) return 'Acrônico (Oposição ao Sol)';
  return signed < 0 ? 'Oriental (Visível ao Amanhecer)' : 'Ocidental (Visível ao Entardecer)';
}

/**
 * Checks if a planet is besieged between Saturn and Mars (within sign or immediate neighboring bodies).
 */
function checkBesiegement(
  planet: PlanetData,
  mars: PlanetData | undefined,
  saturn: PlanetData | undefined
): boolean {
  if (planet.id === 'mars' || planet.id === 'saturn' || !mars || !saturn) return false;
  const dMars = signedAngleDiff(planet.position.longitude, mars.position.longitude);
  const dSat = signedAngleDiff(planet.position.longitude, saturn.position.longitude);
  // One malefic behind (within 8°) and the other ahead (within 8°)
  const marsBehindSatAhead = dMars < 0 && dMars > -8.5 && dSat > 0 && dSat < 8.5;
  const satBehindMarsAhead = dSat < 0 && dSat > -8.5 && dMars > 0 && dMars < 8.5;
  return marsBehindSatAhead || satBehindMarsAhead;
}

/**
 * Checks whether the Moon is Void of Course (makes no Ptolemaic aspect before leaving its current sign).
 */
export function isMoonVoidOfCourse(planets: PlanetData[]): boolean {
  const moon = planets.find((p) => p.id === 'moon');
  if (!moon) return false;
  const moonLon = moon.position.longitude;
  const moonDegInSign = moon.position.degreeInSign;
  const remainingDeg = 30 - moonDegInSign;

  const ptolemaicAngles = [0, 60, 90, 120, 180];
  for (const other of planets) {
    if (other.id === 'moon' || !other.isClassical || other.id === 'northNode' || other.id === 'southNode') {
      continue;
    }
    const oDegInSign = other.position.degreeInSign;
    // If other planet's degree in its sign is ahead of Moon's degree in its sign
    if (oDegInSign > moonDegInSign && oDegInSign < 30) {
      // Check if signs form a Ptolemaic aspect (0, 2, 3, 4, 6 signs apart)
      const signDiff = Math.abs(other.position.signIndex - moon.position.signIndex);
      const minSignDiff = Math.min(signDiff, 12 - signDiff);
      if ([0, 2, 3, 4, 6].includes(minSignDiff)) {
        // Verify Moon catches it before leaving sign
        const relSpeed = moon.speedLon - other.speedLon;
        if (relSpeed > 0) {
          const degNeeded = oDegInSign - moonDegInSign;
          const days = degNeeded / relSpeed;
          const moonTravel = days * moon.speedLon;
          if (moonTravel <= remainingDeg + 0.05) {
            return false; // Moon will perfect an aspect before sign ingress!
          }
        }
      }
    }
    // Also check exact angle gap within current sign
    for (const angle of ptolemaicAngles) {
      const target1 = norm360(other.position.longitude + angle);
      const target2 = norm360(other.position.longitude - angle);
      for (const t of [target1, target2]) {
        const diffAhead = norm360(t - moonLon);
        if (diffAhead > 0.01 && diffAhead < remainingDeg) {
          return false;
        }
      }
    }
  }
  return true;
}

export function computeAccidentalDignities(
  planets: PlanetData[],
  sect: SectType,
  obliquity: number
): void {
  const sun = planets.find((p) => p.id === 'sun');
  const mars = planets.find((p) => p.id === 'mars');
  const saturn = planets.find((p) => p.id === 'saturn');
  const moonVoc = isMoonVoidOfCourse(planets);

  const sunLon = sun ? sun.position.longitude : 0;

  // House strength according to William Lilly (Christian Astrology)
  const houseScores: Record<number, number> = {
    1: 5, 10: 5, 7: 4, 4: 4, 11: 4, 5: 3, 2: 3, 9: 2, 3: 1, 8: -2, 6: -3, 12: -5,
  };

  for (const p of planets) {
    if (!CLASSICAL_PLANETS.includes(p.id as ClassicalPlanetId)) {
      p.accidental = null;
      continue;
    }
    const pid = p.id as ClassicalPlanetId;
    const meta = PLANETS[pid];
    const reasons: string[] = [];
    let score = 0;

    // House placement score
    const hScore = houseScores[p.house] ?? 0;
    score += hScore;
    reasons.push(`Casa ${p.house} (${hScore >= 0 ? '+' : ''}${hScore})`);

    // Planetary Joy
    const inJoy = meta.joyHouse === p.house;
    if (inJoy) {
      score += 2;
      reasons.push(`Júbilo na Casa ${p.house} (+2)`);
    }

    // Solar conditions
    const solarDistance = pid === 'sun' ? 0 : angularDistance(p.position.longitude, sunLon);
    const cazimi = pid !== 'sun' && solarDistance <= 17 / 60; // <= 0°17'
    const combust = pid !== 'sun' && !cazimi && solarDistance <= 8.5;
    const underBeams = pid !== 'sun' && !cazimi && !combust && solarDistance <= 15;

    if (cazimi) {
      score += 5;
      reasons.push('Cazimi (+5)');
    } else if (combust) {
      score -= 5;
      reasons.push('Combusto (-5)');
    } else if (underBeams) {
      score -= 4;
      reasons.push('Sob os Raios (-4)');
    } else if (pid !== 'sun') {
      score += 5;
      reasons.push('Livre de Combustão (+5)');
    }

    // Oriental / Occidental
    const signedFromSun = signedAngleDiff(sunLon, p.position.longitude);
    const oriental = pid !== 'sun' && signedFromSun < 0;
    // Superior planets rejoice oriental; inferior/Moon rejoice occidental
    if (pid === 'saturn' || pid === 'jupiter' || pid === 'mars') {
      if (oriental) {
        score += 2;
        reasons.push('Oriental ao Sol (+2)');
      } else {
        score -= 2;
        reasons.push('Ocidental ao Sol (-2)');
      }
    } else if (pid === 'venus' || pid === 'mercury' || pid === 'moon') {
      if (!oriental) {
        score += 2;
        reasons.push('Ocidental ao Sol (+2)');
      } else {
        score -= 2;
        reasons.push('Oriental ao Sol (-2)');
      }
    }

    // Motion & Speed
    const stationaryThreshold = pid === 'saturn' ? 0.008 : pid === 'jupiter' ? 0.015 : 0.05;
    const stationary = pid !== 'sun' && pid !== 'moon' && Math.abs(p.speedLon) < stationaryThreshold;
    const retrograde = !stationary && p.speedLon < 0;
    const direct = !retrograde;

    let speedState: AccidentalDignityInfo['speedState'] = 'average';
    if (stationary) {
      speedState = 'stationary';
    } else if (retrograde) {
      speedState = 'retrograde';
      score -= 5;
      reasons.push('Retrógrado (-5)');
    } else {
      score += 4;
      reasons.push('Movimento Direto (+4)');
      if (p.speedLon > meta.meanDailyMotion * 1.05) {
        speedState = 'fast';
        score += 2;
        reasons.push('Rápido (+2)');
      } else if (p.speedLon < meta.meanDailyMotion * 0.92) {
        speedState = 'slow';
        score -= 2;
        reasons.push('Lento (-2)');
      }
    }

    // Sect, Halb & Hayz
    const isPlanetDiurnal =
      meta.sect === 'diurnal' || (pid === 'mercury' && oriental);
    const inSect = (sect === 'diurnal' && isPlanetDiurnal) || (sect === 'nocturnal' && !isPlanetDiurnal);
    const aboveHorizon = p.house >= 7 && p.house <= 12;
    const inProperHemisphere =
      (sect === 'diurnal' && ((isPlanetDiurnal && aboveHorizon) || (!isPlanetDiurnal && !aboveHorizon))) ||
      (sect === 'nocturnal' && ((!isPlanetDiurnal && aboveHorizon) || (isPlanetDiurnal && !aboveHorizon)));
    const halb = inSect && inProperHemisphere;
    const signPolarity = SIGNS[p.position.signIndex].polarity;
    const properGenderSign = (isPlanetDiurnal && signPolarity === 'masculine') || (!isPlanetDiurnal && signPolarity === 'feminine');
    const hayz = halb && properGenderSign;

    if (hayz) {
      score += 2;
      reasons.push('Em Hayz (+2)');
    } else if (halb) {
      score += 1;
      reasons.push('Em Halb (+1)');
    }

    // Via Combusta: 15° Libra (195°) to 15° Scorpio (225°)
    const viaCombusta = p.position.longitude >= 195 && p.position.longitude <= 225;
    if (viaCombusta && pid === 'moon') {
      score -= 3;
      reasons.push('Via Combusta (-3)');
    }

    // Besiegement
    const besieged = checkBesiegement(p, mars, saturn);
    if (besieged) {
      score -= 5;
      reasons.push('Cercado por Maléficos (-5)');
    }

    // Void of Course (Moon)
    const voidOfCourse = pid === 'moon' && moonVoc;
    if (voidOfCourse) {
      score -= 2;
      reasons.push('Lua Fora de Curso (-2)');
    }

    // Out of Bounds (|declination| > obliquity)
    const outOfBounds = Math.abs(p.declination) > obliquity;
    if (outOfBounds) {
      reasons.push('Fora de Limites (OOB)');
    }

    const heliacalPhase = describeHeliacalPhase(pid, sunLon, p.position.longitude, p.speedLon);

    p.accidental = {
      house: p.house,
      inJoy,
      cazimi,
      combust,
      underBeams,
      solarDistance,
      oriental,
      speedState,
      direct,
      retrograde,
      stationary,
      inSect,
      hayz,
      halb,
      viaCombusta,
      besieged,
      voidOfCourse,
      outOfBounds,
      heliacalPhase,
      score,
      reasons,
    };
  }
}

// Traditional planetary elemental temperaments (Bonatti, Lilly, Frawley, Zoller):
// Fire (Hot & Dry) <-> opposite Water (Cold & Moist)
// Air (Hot & Moist) <-> opposite Earth (Cold & Dry)
// Mercury is convertible/common in classical temperament.
const PLANET_ELEMENT: Record<ClassicalPlanetId, ElementType | 'common'> = {
  sun: 'fire',
  mars: 'fire',
  jupiter: 'air',
  saturn: 'earth',
  moon: 'water',
  venus: 'water',
  mercury: 'common',
};

const OPPOSITE_ELEMENT: Record<ElementType, ElementType> = {
  fire: 'water',
  water: 'fire',
  air: 'earth',
  earth: 'air',
};

const ELEMENT_LABEL_PT: Record<ElementType, string> = {
  fire: 'Fogo',
  earth: 'Terra',
  air: 'Ar',
  water: 'Água',
};

/**
 * Determines the most dignified classical planet in the chart.
 * When multiple planets tie on essential dignity score, applies the exact tie-breaking rules:
 *  1. Sign of the same element as the planet: +1 (comfortable); opposite temperament: -1 (uncomfortable).
 *  2. Malefic house for that planet (Houses 6, 8, 12 — respecting Planetary Joy: Mars in H6, Saturn in H12): -1.
 *  3. Combust (within 8°30' of Sun, not Cazimi): -1.
 *  4. If still tied, returns ALL planets still disputing the strongest position.
 */
export function computeStrongestDignifiedPlanets(planets: PlanetData[]): StrongestPlanetReport {
  const classical = planets.filter(
    (p) => CLASSICAL_PLANETS.includes(p.id as ClassicalPlanetId) && p.essential !== null
  );

  if (classical.length === 0) {
    return {
      topEssentialScore: 0,
      tieBreakerUsed: false,
      stillTied: false,
      winners: [],
      contenders: [],
    };
  }

  let topEssentialScore = -Infinity;
  for (const p of classical) {
    if (p.essential!.score > topEssentialScore) {
      topEssentialScore = p.essential!.score;
    }
  }

  const tiedPlanets = classical.filter((p) => p.essential!.score === topEssentialScore);
  const tieBreakerUsed = tiedPlanets.length > 1;

  const evaluateContender = (p: PlanetData): StrongestPlanetContender => {
    const pid = p.id as ClassicalPlanetId;
    const signElement = SIGNS[p.position.signIndex].element;
    const pElem = PLANET_ELEMENT[pid];

    // 1. Elemental temperament comfort (+1 same element, -1 opposite temperament)
    let elementBonus: -1 | 0 | 1 = 0;
    let elementReason = `Temperamento neutro (${ELEMENT_LABEL_PT[signElement]})`;
    if (pElem !== 'common') {
      if (signElement === pElem) {
        elementBonus = 1;
        elementReason = `Confortável no próprio elemento ${ELEMENT_LABEL_PT[pElem]} (+1)`;
      } else if (signElement === OPPOSITE_ELEMENT[pElem]) {
        elementBonus = -1;
        elementReason = `Desconfortável em elemento oposto ${ELEMENT_LABEL_PT[signElement]} (−1)`;
      } else {
        elementReason = `Elemento compatível/neutro (${ELEMENT_LABEL_PT[signElement]}, 0)`;
      }
    }

    // 2. Malefic house for this specific planet (-1 for Houses 6, 8, 12 unless planet has Joy there: Mars H6, Saturn H12)
    const isMaleficHouse =
      p.house === 8 ||
      (p.house === 6 && pid !== 'mars') ||
      (p.house === 12 && pid !== 'saturn');
    const maleficHousePenalty: -1 | 0 = isMaleficHouse ? -1 : 0;
    const maleficHouseReason = isMaleficHouse
      ? `Casa maléfica (Casa ${p.house}, −1)`
      : null;

    // 3. Combust (-1)
    const isCombust = Boolean(p.accidental?.combust);
    const combustPenalty: -1 | 0 = isCombust ? -1 : 0;
    const combustReason = isCombust ? 'Combusto (−1)' : null;

    const tieBreakerTotal = tieBreakerUsed
      ? elementBonus + maleficHousePenalty + combustPenalty
      : 0;

    return {
      planetId: pid,
      name: p.name,
      glyph: p.glyph,
      essentialScore: p.essential!.score,
      elementBonus,
      elementReason,
      maleficHousePenalty,
      maleficHouseReason,
      combustPenalty,
      combustReason,
      tieBreakerTotal,
      finalScore: p.essential!.score + tieBreakerTotal,
    };
  };

  const contenders = tiedPlanets
    .map(evaluateContender)
    .sort((a, b) => b.finalScore - a.finalScore);

  const bestFinal = contenders[0].finalScore;
  const winners = contenders.filter((c) => c.finalScore === bestFinal);

  return {
    topEssentialScore,
    tieBreakerUsed,
    stillTied: winners.length > 1,
    winners,
    contenders,
  };
}
