import { PLANETS, SIGNS } from './constants';
import { addDaysToDate, jdToDate } from './math';
import type {
  CalculatedChart,
  ClassicalPlanetId,
  DecennialPeriod,
  FirdariaNocturnalMode,
  FirdariaPeriod,
  FirdariaSubPeriod,
  PlanetId,
  ProfectionPeriod,
  SignIndex,
  ZodiacalReleasingPeriod,
} from './types';

// --- 1. PROFECTIONS (Annual, Monthly, Daily) ---

export function computeAnnualProfections(
  chart: CalculatedChart,
  maxAge = 96
): ProfectionPeriod[] {
  const birthDate = jdToDate(chart.jdUt);
  const ascSign = chart.ascendant.signIndex;
  const periods: ProfectionPeriod[] = [];

  for (let age = 0; age <= maxAge; age++) {
    const startDate = new Date(birthDate.getTime());
    startDate.setUTCFullYear(birthDate.getUTCFullYear() + age);
    const endDate = new Date(birthDate.getTime());
    endDate.setUTCFullYear(birthDate.getUTCFullYear() + age + 1);

    const houseNumber = (age % 12) + 1;
    const signIndex = ((ascSign + age) % 12) as SignIndex;
    const lordOfYear = SIGNS[signIndex].domicile;
    const activatedPlanets = chart.planets
      .filter((p) => p.position.signIndex === signIndex)
      .map((p) => p.id);

    periods.push({
      age,
      startDate,
      endDate,
      houseNumber,
      signIndex,
      lordOfYear,
      activatedPlanets,
    });
  }

  return periods;
}

export function computeMonthlyProfections(annual: ProfectionPeriod): Array<{
  monthIndex: number;
  signIndex: SignIndex;
  ruler: ClassicalPlanetId;
  startDate: Date;
  endDate: Date;
}> {
  const monthDays = (annual.endDate.getTime() - annual.startDate.getTime()) / (12 * 86400000);
  const res = [];
  for (let m = 0; m < 12; m++) {
    const signIndex = ((annual.signIndex + m) % 12) as SignIndex;
    res.push({
      monthIndex: m + 1,
      signIndex,
      ruler: SIGNS[signIndex].domicile,
      startDate: addDaysToDate(annual.startDate, m * monthDays),
      endDate: addDaysToDate(annual.startDate, (m + 1) * monthDays),
    });
  }
  return res;
}

// --- 2. FIRDARIA ---

const DIURNAL_FIRDARIA: Array<{ ruler: PlanetId; years: number }> = [
  { ruler: 'sun', years: 10 },
  { ruler: 'venus', years: 8 },
  { ruler: 'mercury', years: 13 },
  { ruler: 'moon', years: 9 },
  { ruler: 'saturn', years: 11 },
  { ruler: 'jupiter', years: 12 },
  { ruler: 'mars', years: 7 },
  { ruler: 'northNode', years: 3 },
  { ruler: 'southNode', years: 2 },
];

// Bonatti / Al-Biruni nocturnal sequence: nodes at the end after Mars
const NOCTURNAL_FIRDARIA_BONATTI: Array<{ ruler: PlanetId; years: number }> = [
  { ruler: 'moon', years: 9 },
  { ruler: 'saturn', years: 11 },
  { ruler: 'jupiter', years: 12 },
  { ruler: 'mars', years: 7 },
  { ruler: 'sun', years: 10 },
  { ruler: 'venus', years: 8 },
  { ruler: 'mercury', years: 13 },
  { ruler: 'northNode', years: 3 },
  { ruler: 'southNode', years: 2 },
];

// Abu Ma'shar nocturnal sequence: nodes after Mars, before Sun
const NOCTURNAL_FIRDARIA_ABUMASHAR: Array<{ ruler: PlanetId; years: number }> = [
  { ruler: 'moon', years: 9 },
  { ruler: 'saturn', years: 11 },
  { ruler: 'jupiter', years: 12 },
  { ruler: 'mars', years: 7 },
  { ruler: 'northNode', years: 3 },
  { ruler: 'southNode', years: 2 },
  { ruler: 'sun', years: 10 },
  { ruler: 'venus', years: 8 },
  { ruler: 'mercury', years: 13 },
];

// Descending Chaldean order for Firdaria sub-periods
const SUB_ORDER: ClassicalPlanetId[] = [
  'sun', 'venus', 'mercury', 'moon', 'saturn', 'jupiter', 'mars',
];

export function computeFirdaria(
  chart: CalculatedChart,
  nocturnalMode: FirdariaNocturnalMode = 'bonatti',
  cycles = 2
): FirdariaPeriod[] {
  const birthDate = jdToDate(chart.jdUt);
  const seq =
    chart.sect === 'diurnal'
      ? DIURNAL_FIRDARIA
      : nocturnalMode === 'abumashar'
        ? NOCTURNAL_FIRDARIA_ABUMASHAR
        : NOCTURNAL_FIRDARIA_BONATTI;

  const periods: FirdariaPeriod[] = [];
  let cursor = new Date(birthDate.getTime());

  for (let c = 0; c < cycles; c++) {
    for (const item of seq) {
      const startDate = new Date(cursor.getTime());
      const endDate = addDaysToDate(startDate, item.years * 365.24219);

      const subPeriods: FirdariaSubPeriod[] = [];
      if (item.ruler !== 'northNode' && item.ruler !== 'southNode') {
        const startIdx = SUB_ORDER.indexOf(item.ruler as ClassicalPlanetId);
        const subDays = (item.years * 365.24219) / 7;
        for (let s = 0; s < 7; s++) {
          const subRuler = SUB_ORDER[(startIdx + s) % 7];
          subPeriods.push({
            ruler: subRuler,
            startDate: addDaysToDate(startDate, s * subDays),
            endDate: addDaysToDate(startDate, (s + 1) * subDays),
          });
        }
      }

      periods.push({
        ruler: item.ruler,
        years: item.years,
        startDate,
        endDate,
        subPeriods,
      });

      cursor = endDate;
    }
  }

  return periods;
}

// --- 3. ZODIACAL RELEASING (Vettius Valens) ---

// Traditional Hellenistic minor years of sign rulers
const ZR_SIGN_YEARS: number[] = [
  15, // Ari (Mars)
  8,  // Tau (Venus)
  20, // Gem (Mercury)
  25, // Can (Moon)
  19, // Leo (Sun)
  20, // Vir (Mercury)
  8,  // Lib (Venus)
  15, // Sco (Mars)
  12, // Sag (Jupiter)
  27, // Cap (Saturn)
  30, // Aqu (Saturn)
  12, // Pis (Jupiter)
];

function isPeakSign(signIdx: SignIndex, fortunaSign: SignIndex): boolean {
  const diff = (signIdx - fortunaSign + 12) % 12;
  return diff === 0 || diff === 3 || diff === 6 || diff === 9;
}

/**
 * Computes Level 1 Zodiacal Releasing periods from a chosen Lot sign (Fortuna, Spirit, Eros, etc.).
 * Uses traditional 360-day prophetic/Egyptian years (Vettius Valens Anthology IV).
 */
export function computeZodiacalReleasingL1(
  chart: CalculatedChart,
  lotSignIndex: SignIndex,
  maxYears = 100
): ZodiacalReleasingPeriod[] {
  const birthDate = jdToDate(chart.jdUt);
  const fortuna = chart.parts.find((p) => p.definition.id === 'fortune');
  const fortunaSign = fortuna ? fortuna.position.signIndex : chart.ascendant.signIndex;

  const periods: ZodiacalReleasingPeriod[] = [];
  let cursor = new Date(birthDate.getTime());
  let elapsedYears = 0;
  let step = 0;

  while (elapsedYears < maxYears) {
    const signIndex = ((lotSignIndex + step) % 12) as SignIndex;
    const years = ZR_SIGN_YEARS[signIndex];
    const startDate = new Date(cursor.getTime());
    const endDate = addDaysToDate(startDate, years * 360);

    periods.push({
      level: 1,
      signIndex,
      ruler: SIGNS[signIndex].domicile,
      startDate,
      endDate,
      yearsOrDays: years,
      isLoosingOfBond: false,
      isPeak: isPeakSign(signIndex, fortunaSign),
      isForeshadowing: false,
    });

    cursor = endDate;
    elapsedYears += years;
    step++;
  }

  return periods;
}

/**
 * Computes sub-periods (L2, L3, or L4) within any parent Zodiacal Releasing period,
 * accurately implementing Loosing of the Bond (after 12 signs, jumping to the opposite sign).
 */
export function computeZodiacalReleasingSubLevel(
  parent: ZodiacalReleasingPeriod,
  fortunaSign: SignIndex
): ZodiacalReleasingPeriod[] {
  const nextLevel = (parent.level + 1) as 2 | 3 | 4;
  if (nextLevel > 4) return [];

  // Duration unit per level in Valens' system (360-day year):
  // L1 = years * 360d; L2 = years * 30d (months); L3 = years * 2.5d; L4 = years * (2.5/12)d
  const unitDays = nextLevel === 2 ? 30 : nextLevel === 3 ? 2.5 : 2.5 / 12;

  const periods: ZodiacalReleasingPeriod[] = [];
  let cursor = new Date(parent.startDate.getTime());
  let signIdx = parent.signIndex;
  let count = 0;

  while (cursor.getTime() < parent.endDate.getTime() - 1000) {
    let isLB = false;
    if (count === 12) {
      // Loosing of the Bond! Jump to the sign opposite the starting sign of this sub-sequence
      signIdx = ((parent.signIndex + 6) % 12) as SignIndex;
      isLB = true;
    }

    const durDays = ZR_SIGN_YEARS[signIdx] * unitDays;
    const rawEnd = addDaysToDate(cursor, durDays);
    const endDate = rawEnd.getTime() > parent.endDate.getTime() ? new Date(parent.endDate.getTime()) : rawEnd;

    periods.push({
      level: nextLevel,
      signIndex: signIdx,
      ruler: SIGNS[signIdx].domicile,
      startDate: new Date(cursor.getTime()),
      endDate,
      yearsOrDays: durDays,
      isLoosingOfBond: isLB,
      isPeak: isPeakSign(signIdx, fortunaSign),
      isForeshadowing: count === 0 && nextLevel === 2,
    });

    cursor = endDate;
    signIdx = ((signIdx + 1) % 12) as SignIndex;
    count++;
    if (count > 36) break;
  }

  return periods;
}

// --- 4. DECENNIALS (Firmicus / Valens — 10 years 9 months = 129 Egyptian months) ---

export function computeDecennials(chart: CalculatedChart, maxPeriods = 9): DecennialPeriod[] {
  const birthDate = jdToDate(chart.jdUt);
  // Sort the 7 classical planets in zodiacal order starting from the Sect Light (Sun by day, Moon by night)
  const sectLightId: ClassicalPlanetId = chart.sect === 'diurnal' ? 'sun' : 'moon';
  const classical = chart.planets.filter(
    (p) => p.isClassical && p.id !== 'northNode' && p.id !== 'southNode'
  );
  const startPlanet = classical.find((p) => p.id === sectLightId) ?? classical[0];
  const startLon = startPlanet.position.longitude;

  const ordered = [...classical].sort((a, b) => {
    const da = (a.position.longitude - startLon + 360) % 360;
    const db = (b.position.longitude - startLon + 360) % 360;
    return da - db;
  });

  const orderIds = ordered.map((p) => p.id as ClassicalPlanetId);
  const periods: DecennialPeriod[] = [];
  let cursor = new Date(birthDate.getTime());

  // Total 129 months (each minor planet gets its lesser years in months: sum = 19+25+20+8+15+12+30 = 129!)
  for (let i = 0; i < maxPeriods; i++) {
    const majorIdx = i % orderIds.length;
    const majorRuler = orderIds[majorIdx];
    const startDate = new Date(cursor.getTime());
    const subPeriods: DecennialPeriod['subPeriods'] = [];
    let subCursor = new Date(startDate.getTime());

    for (let j = 0; j < orderIds.length; j++) {
      const minorRuler = orderIds[(majorIdx + j) % orderIds.length];
      const months = PLANETS[minorRuler].lesserYears;
      const subEnd = addDaysToDate(subCursor, months * 30); // 30-day Egyptian months
      subPeriods.push({
        minorRuler,
        startDate: new Date(subCursor.getTime()),
        endDate: subEnd,
      });
      subCursor = subEnd;
    }

    periods.push({
      majorRuler,
      startDate,
      endDate: subCursor,
      subPeriods,
    });
    cursor = subCursor;
  }

  return periods;
}
