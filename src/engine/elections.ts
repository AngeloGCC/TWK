import { calculateChartWithSwe } from './chartCalculator';
import { getSwissEph } from './ephemeris';
import { norm360, signedAngleDiff } from './math';
import type {
  ArabicPartDefinition,
  ChartInput,
  ChartSettings,
  ElectionCandidate,
  ElectionCriteria,
  FixedStarEntry,
} from './types';

/**
 * Offline Traditional Electional Astrology Scanner.
 * Steps through a date range using Swiss Ephemeris and ranks moments by classical electional rules
 * (Moon conditions, Ascendant ruler dignity, angles, benefic applications, and optional Fixed Star conjunctions).
 */
export async function scanElectionalWindows(
  criteria: ElectionCriteria,
  settings: ChartSettings,
  fixedStars: FixedStarEntry[],
  customParts: ArabicPartDefinition[] = [],
  maxResults = 30
): Promise<ElectionCandidate[]> {
  const swe = await getSwissEph();
  const start = new Date(criteria.startDateIso);
  const end = new Date(criteria.endDateIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return [];
  }

  const stepMs = Math.max(0.5, criteria.stepHours) * 3600000;
  const maxSteps = 500; // cap scan to keep UI snappy offline
  const candidates: ElectionCandidate[] = [];

  let t = start.getTime();
  let steps = 0;

  while (t <= end.getTime() && steps < maxSteps) {
    const localDate = new Date(t + criteria.utcOffsetHours * 3600000);
    const input: ChartInput = {
      name: `Eleição ${localDate.toISOString().slice(0, 16).replace('T', ' ')}`,
      category: 'electional',
      year: localDate.getUTCFullYear(),
      month: localDate.getUTCMonth() + 1,
      day: localDate.getUTCDate(),
      hour: localDate.getUTCHours(),
      minute: localDate.getUTCMinutes(),
      second: 0,
      utcOffsetHours: criteria.utcOffsetHours,
      locationName: criteria.locationName,
      latitude: criteria.latitude,
      longitude: criteria.longitude,
      calendar: 'gregorian',
    };

    const chart = calculateChartWithSwe(swe, input, settings, fixedStars, customParts);
    const moon = chart.planets.find((p) => p.id === 'moon')!;
    const sun = chart.planets.find((p) => p.id === 'sun')!;
    const ascRulerId = chart.cusps[0].ruler;
    const ascRuler = chart.planets.find((p) => p.id === ascRulerId)!;

    let score = 0;
    let passedHardFilter = true;
    const summary: string[] = [];
    const warnings: string[] = [];

    // 1. Moon Void of Course
    if (moon.accidental?.voidOfCourse) {
      if (criteria.moonNotVoidOfCourse) passedHardFilter = false;
      warnings.push('Lua Fora de Curso');
      score -= 10;
    } else {
      score += 4;
      summary.push('Lua em curso');
    }

    // 2. Moon Waxing
    const moonElong = norm360(moon.position.longitude - sun.position.longitude);
    const isWaxing = moonElong > 12 && moonElong < 178;
    if (isWaxing) {
      score += 4;
      summary.push('Lua Crescente');
    } else {
      if (criteria.moonWaxingOnly) passedHardFilter = false;
      warnings.push('Lua Minguante ou Nova');
    }

    // 3. Moon Combust
    if (moon.accidental?.combust || moon.accidental?.underBeams) {
      if (criteria.moonNotCombust) passedHardFilter = false;
      warnings.push('Lua Combusta/Sob os Raios');
      score -= 8;
    } else {
      score += 3;
    }

    // 4. Moon Via Combusta
    if (moon.accidental?.viaCombusta) {
      if (criteria.moonNotViaCombusta) passedHardFilter = false;
      warnings.push('Lua na Via Combusta');
      score -= 5;
    }

    // 5. Ascendant Ruler Dignity & Direct
    const ascEss = ascRuler.essential?.score ?? 0;
    if (ascEss > 0) {
      score += ascEss;
      summary.push(`Reg. ASC (${ascRuler.name}) dignificado (+${ascEss})`);
    } else {
      if (criteria.ascRulerDignified) passedHardFilter = false;
      warnings.push(`Reg. ASC peregrino/debilitado (${ascEss})`);
    }

    if (ascRuler.accidental?.retrograde) {
      if (criteria.ascRulerNotRetrograde) passedHardFilter = false;
      warnings.push(`Reg. ASC retrógrado`);
      score -= 5;
    } else {
      score += 3;
    }

    // 6. Benefics / Malefics in Angles (1, 10, 7, 4)
    const angularHouses = [1, 10, 7, 4];
    const jup = chart.planets.find((p) => p.id === 'jupiter')!;
    const ven = chart.planets.find((p) => p.id === 'venus')!;
    const mars = chart.planets.find((p) => p.id === 'mars')!;
    const sat = chart.planets.find((p) => p.id === 'saturn')!;

    const hasBeneficAngular = angularHouses.includes(jup.house) || angularHouses.includes(ven.house);
    if (hasBeneficAngular) {
      score += 6;
      const names = [
        angularHouses.includes(jup.house) ? `♃ Casa ${jup.house}` : '',
        angularHouses.includes(ven.house) ? `♀ Casa ${ven.house}` : '',
      ].filter(Boolean);
      summary.push(`Benéfico angular (${names.join(', ')})`);
    } else if (criteria.beneficInAngles) {
      passedHardFilter = false;
    }

    const hasMaleficAngular = angularHouses.includes(mars.house) || angularHouses.includes(sat.house);
    if (hasMaleficAngular) {
      if (criteria.maleficNotInAngles) passedHardFilter = false;
      warnings.push('Maléfico em ângulo');
      score -= 6;
    } else {
      score += 4;
    }

    // 7. Moon applying to benefic (Venus or Jupiter)
    const moonBeneficAsp = chart.aspects.find(
      (a) =>
        a.applying === true &&
        ((a.pointA === 'moon' && (a.pointB === 'venus' || a.pointB === 'jupiter')) ||
          (a.pointB === 'moon' && (a.pointA === 'venus' || a.pointA === 'jupiter'))) &&
        (a.type === 'conjunction' || a.type === 'trine' || a.type === 'sextile')
    );
    if (moonBeneficAsp) {
      score += 7;
      summary.push(`Lua aplica a ${moonBeneficAsp.pointA === 'moon' ? moonBeneficAsp.labelB : moonBeneficAsp.labelA}`);
    } else if (criteria.moonApplyingBenefic) {
      passedHardFilter = false;
    }

    // 8. Optional Fixed Star conjunction filter
    if (criteria.requireFixedStarName && criteria.requireFixedStarName.trim()) {
      const targetName = criteria.requireFixedStarName.trim().toLowerCase();
      const starHit = chart.fixedStarConjunctions.find(
        (c) => c.star.nome.toLowerCase().includes(targetName)
      );
      if (starHit) {
        score += 10;
        summary.push(`★ ${starHit.star.nome} ☌ ${starHit.targetLabel} (${starHit.orb.toFixed(2)}°)`);
      } else {
        passedHardFilter = false;
      }
    }

    // Bonus for Moon essential dignity
    if ((moon.essential?.score ?? 0) > 0) {
      score += moon.essential!.score;
      summary.push(`Lua dignificada (+${moon.essential!.score})`);
    }

    if (passedHardFilter) {
      candidates.push({
        dateIso: new Date(t).toISOString(),
        jdUt: chart.jdUt,
        score,
        summary,
        warnings,
        input,
      });
    }

    t += stepMs;
    steps++;
  }

  void signedAngleDiff;
  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, maxResults);
}
