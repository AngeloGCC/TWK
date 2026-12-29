import { computeTimezoneOffsetHours, type CapitalEntry } from '../data/cities';
import { calculateChartWithSwe } from './chartCalculator';
import { PLANETS, SIGNS } from './constants';
import { getSwissEph } from './ephemeris';
import { getHouseForLongitude, jdToDate, norm360, toZodiacPosition } from './math';
import { computeAlmutenFiguris } from './primaryDirections';
import type {
  ArabicPartDefinition,
  CalculatedChart,
  ChartInput,
  ChartSettings,
  ClassicalPlanetId,
  FixedStarEntry,
  PlanetData,
  SignIndex,
  ZodiacPosition,
} from './types';

function jdToChartInput(
  jdUt: number,
  utcOffsetHours: number,
  template: ChartInput,
  name: string,
  category: ChartInput['category']
): ChartInput {
  const localMs = jdToDate(jdUt).getTime() + utcOffsetHours * 3600000;
  const d = new Date(localMs);
  return {
    ...template,
    id: undefined,
    name,
    category,
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
    utcOffsetHours,
    calendar: 'gregorian',
  };
}

function formatExactDateTime(input: ChartInput): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const off = input.utcOffsetHours >= 0 ? `+${input.utcOffsetHours}` : `${input.utcOffsetHours}`;
  return `${p(input.day)}/${p(input.month)}/${input.year} ${p(input.hour)}:${p(input.minute)}:${p(input.second)} (UTC${off})`;
}

export interface SolarReturnPackage {
  targetYear: number;
  age: number;
  profectedHouse: number;
  profectedSignIndex: SignIndex;
  chronocrator: ClassicalPlanetId;
  jdUt: number;
  exactDateUtc: Date;
  exactLocalLabel: string;
  exactUtcLabel: string;
  natalSunPosition: ZodiacPosition;
  returnSunPosition: ZodiacPosition;
  ascInNatalHouse: number;
  profectedSignAscending: boolean;
  chronocratorInNatal: PlanetData;
  chronocratorInReturn: PlanetData;
  input: ChartInput;
  returnChart: CalculatedChart;
}

/**
 * Computes the complete Traditional Solar Return (Revolução Solar) for a given year:
 * - Exact date & time (to the second) when the Sun reaches its exact natal zodiacal degree.
 * - Person's completed age in that year.
 * - Profected House (1..12) and Profected Sign.
 * - Chronocrator (Senhor do Ano = traditional domicile ruler of the profected house).
 * - Full calculated Solar Return chart with traditional analysis.
 */
export async function computeSolarReturn(
  natalChart: CalculatedChart,
  targetYear: number,
  locationOverride?: { name: string; latitude: number; longitude: number; utcOffsetHours: number },
  fixedStars: FixedStarEntry[] = [],
  customParts: ArabicPartDefinition[] = []
): Promise<SolarReturnPackage> {
  const swe = await getSwissEph();
  const sun = natalChart.planets.find((p) => p.id === 'sun')!;
  const natalSunLon = sun.position.longitude;
  const flags =
    natalChart.settings.zodiac === 'tropical'
      ? swe.SEFLG_SWIEPH
      : swe.SEFLG_SWIEPH | swe.SEFLG_SIDEREAL;

  // Start searching 15 days before nominal birthday in targetYear (handles Jan 1–15 across year boundary)
  const approxBirthdayJd = swe.julday(targetYear, natalChart.input.month, natalChart.input.day, 0);
  const startJd = approxBirthdayJd - 15;
  const returnJd = swe.solcross_ut(natalSunLon, startJd, flags);

  const loc = locationOverride ?? {
    name: natalChart.input.locationName,
    latitude: natalChart.input.latitude,
    longitude: natalChart.input.longitude,
    utcOffsetHours: natalChart.input.utcOffsetHours,
  };

  const age = Math.max(0, targetYear - natalChart.input.year);
  const profectedHouse = (age % 12) + 1;
  const profectedSignIndex = ((natalChart.ascendant.signIndex + age) % 12) as SignIndex;
  const chronocrator = SIGNS[profectedSignIndex].domicile;

  const input = jdToChartInput(
    returnJd,
    loc.utcOffsetHours,
    {
      ...natalChart.input,
      locationName: loc.name,
      latitude: loc.latitude,
      longitude: loc.longitude,
      notes: `Revolução Solar ${targetYear} (Idade ${age} · Casa Profectada ${profectedHouse} · Cronocrator: ${PLANETS[chronocrator].namePt})`,
    },
    `Rev. Solar ${targetYear} — ${natalChart.input.name}`,
    'return'
  );

  const returnChart = calculateChartWithSwe(
    swe,
    input,
    natalChart.settings,
    fixedStars,
    customParts
  );

  const returnSun = returnChart.planets.find((p) => p.id === 'sun')!;
  const natalCuspsLon = natalChart.cusps.map((c) => c.position.longitude);
  const ascInNatalHouse = getHouseForLongitude(
    returnChart.ascendant.longitude,
    natalCuspsLon,
    natalChart.settings.houseSystem === 'wholesign'
  );
  const profectedSignAscending = returnChart.ascendant.signIndex === profectedSignIndex;

  const chronocratorInNatal = natalChart.planets.find((p) => p.id === chronocrator)!;
  const chronocratorInReturn = returnChart.planets.find((p) => p.id === chronocrator)!;

  const exactDateUtc = jdToDate(returnJd);
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const exactUtcLabel = `${pad2(exactDateUtc.getUTCDate())}/${pad2(exactDateUtc.getUTCMonth() + 1)}/${exactDateUtc.getUTCFullYear()} ${pad2(exactDateUtc.getUTCHours())}:${pad2(exactDateUtc.getUTCMinutes())}:${pad2(exactDateUtc.getUTCSeconds())} UTC`;

  return {
    targetYear,
    age,
    profectedHouse,
    profectedSignIndex,
    chronocrator,
    jdUt: returnJd,
    exactDateUtc,
    exactLocalLabel: formatExactDateTime(input),
    exactUtcLabel,
    natalSunPosition: sun.position,
    returnSunPosition: returnSun.position,
    ascInNatalHouse,
    profectedSignAscending,
    chronocratorInNatal,
    chronocratorInReturn,
    input,
    returnChart,
  };
}

/**
 * Computes the next Lunar Return (Revolução Lunar) starting from a given JS Date.
 */
export async function computeLunarReturn(
  natalChart: CalculatedChart,
  fromDate: Date
): Promise<{ jdUt: number; input: ChartInput }> {
  const swe = await getSwissEph();
  const moon = natalChart.planets.find((p) => p.id === 'moon')!;
  const flags =
    natalChart.settings.zodiac === 'tropical'
      ? swe.SEFLG_SWIEPH
      : swe.SEFLG_SWIEPH | swe.SEFLG_SIDEREAL;

  const startJd = swe.julday(
    fromDate.getUTCFullYear(),
    fromDate.getUTCMonth() + 1,
    fromDate.getUTCDate(),
    fromDate.getUTCHours()
  );
  const returnJd = swe.mooncross_ut(moon.position.longitude, startJd, flags);

  const input = jdToChartInput(
    returnJd,
    natalChart.input.utcOffsetHours,
    natalChart.input,
    `Rev. Lunar — ${natalChart.input.name}`,
    'return'
  );
  return { jdUt: returnJd, input };
}

export interface BonattiMundaneReport {
  year: number;
  capital: CapitalEntry;
  ariesIngressJdUt: number;
  exactUtcLabel: string;
  exactLocalLabel: string;
  ariesIngressInput: ChartInput;
  ariesIngressChart: CalculatedChart;
  preIngressLunationInput: ChartInput;
  ascModality: 'cardinal' | 'fixed' | 'mutable';
  validityMonths: 3 | 6 | 12;
  bonattiValidityRule: string;
  requiredIngresses: Array<{ name: string; degree: number; jdUt: number; exactLocalLabel: string; input: ChartInput }>;
  lordOfYear: ClassicalPlanetId;
  lordOfYearAlmutenScore: number;
  ascRuler: ClassicalPlanetId;
  mcRuler: ClassicalPlanetId;
  house7Ruler: ClassicalPlanetId;
  house2Ruler: ClassicalPlanetId;
  highlights: string[];
}

/**
 * Guido Bonatti's Method for Revolutions of the World Year (Liber Astronomiae, Tractatus IV):
 * - Uses the Country's Capital coordinates to cast the houses.
 * - Finds the EXACT date & time (to the second) when the Sun enters 0° 00' 00" Aries.
 * - Applies Bonatti's Ascendant Modality Rule (Fixed = 12 months, Mutable = 6 months + Libra, Cardinal = 3 months + all 4 ingresses).
 * - Calculates the Pre-Ingressional Lunation (New/Full Moon before 0° Aries) and Lord of the Year (Dominus Anni).
 */
export async function computeBonattiMundaneYear(
  year: number,
  capital: CapitalEntry,
  settings: ChartSettings,
  fixedStars: FixedStarEntry[],
  customParts: ArabicPartDefinition[] = []
): Promise<BonattiMundaneReport> {
  const swe = await getSwissEph();
  const flags = swe.SEFLG_SWIEPH;

  const ingressDefs = [
    { name: 'Ingresso em Áries (0°00\'00" ♈)', degree: 0, startMonth: 3 },
    { name: 'Ingresso em Câncer (0°00\'00" ♋)', degree: 90, startMonth: 6 },
    { name: 'Ingresso em Libra (0°00\'00" ♎)', degree: 180, startMonth: 9 },
    { name: 'Ingresso em Capricórnio (0°00\'00" ♑)', degree: 270, startMonth: 12 },
  ];

  const makeIngress = (def: (typeof ingressDefs)[number]) => {
    const startJd = swe.julday(year, def.startMonth, 1, 0);
    const jdUt = swe.solcross_ut(def.degree, startJd, flags);
    const utcDate = jdToDate(jdUt);
    const offset = computeTimezoneOffsetHours(
      capital.timezone,
      utcDate.getUTCFullYear(),
      utcDate.getUTCMonth() + 1,
      utcDate.getUTCDate(),
      utcDate.getUTCHours(),
      utcDate.getUTCMinutes(),
      capital.longitude,
      capital.defaultUtcOffset
    );
    const baseTemplate: ChartInput = {
      name: `${def.name} — ${capital.country} (${year})`,
      category: 'mundane',
      year,
      month: def.startMonth,
      day: 20,
      hour: 0,
      minute: 0,
      second: 0,
      utcOffsetHours: offset,
      timezone: capital.timezone,
      locationName: `${capital.capital} — ${capital.country}`,
      latitude: capital.latitude,
      longitude: capital.longitude,
      calendar: 'gregorian',
      notes: `Revolução do Ano Mundano ${year} pelo método de Guido Bonatti (${capital.capital}, ${capital.country}).`,
    };
    const input = jdToChartInput(jdUt, offset, baseTemplate, baseTemplate.name, 'mundane');
    return {
      name: def.name,
      degree: def.degree,
      jdUt,
      exactLocalLabel: formatExactDateTime(input),
      input,
    };
  };

  const allIngresses = ingressDefs.map(makeIngress);
  const aries = allIngresses[0];
  const ariesIngressChart = calculateChartWithSwe(swe, aries.input, settings, fixedStars, customParts);

  const ascSign = SIGNS[ariesIngressChart.ascendant.signIndex];
  const ascModality = ascSign.modality;

  let validityMonths: 3 | 6 | 12 = 12;
  let bonattiValidityRule = '';
  let requiredIngresses = [aries];

  if (ascModality === 'fixed') {
    validityMonths = 12;
    bonattiValidityRule = `Ascendente em signo Fixo (${ascSign.glyph} ${ascSign.namePt}): segundo Guido Bonatti, este único mapa do Ingresso em 0°00'00" de Áries governa o ANO INTEIRO (12 meses).`;
    requiredIngresses = [aries];
  } else if (ascModality === 'mutable') {
    validityMonths = 6;
    bonattiValidityRule = `Ascendente em signo Mutável (${ascSign.glyph} ${ascSign.namePt}): segundo Guido Bonatti, este mapa governa os primeiros 6 meses; é necessário avaliar também o Ingresso em 0°00'00" de Libra para o 2º semestre.`;
    requiredIngresses = [aries, allIngresses[2]];
  } else {
    validityMonths = 3;
    bonattiValidityRule = `Ascendente em signo Cardinal (${ascSign.glyph} ${ascSign.namePt}): segundo Guido Bonatti, o mapa rege apenas o 1º trimestre (3 meses); devem ser levantados todos os 4 ingressos cardinais (Áries, Câncer, Libra e Capricórnio).`;
    requiredIngresses = allIngresses;
  }

  // Pre-Ingressional Lunation (New or Full Moon immediately preceding 0° Aries)
  const syzJd = ariesIngressChart.syzygy.jd;
  const syzDate = jdToDate(syzJd);
  const syzOffset = computeTimezoneOffsetHours(
    capital.timezone,
    syzDate.getUTCFullYear(),
    syzDate.getUTCMonth() + 1,
    syzDate.getUTCDate(),
    syzDate.getUTCHours(),
    syzDate.getUTCMinutes(),
    capital.longitude,
    capital.defaultUtcOffset
  );
  const preIngressLunationInput = jdToChartInput(
    syzJd,
    syzOffset,
    aries.input,
    `Lunação Pré-Ingressional (${ariesIngressChart.syzygy.label}) ${year} — ${capital.country}`,
    'mundane'
  );

  const almuten = computeAlmutenFiguris(ariesIngressChart);
  const ascRuler = ariesIngressChart.cusps[0].ruler;
  const mcRuler = ariesIngressChart.cusps[9].ruler;
  const house7Ruler = ariesIngressChart.cusps[6].ruler;
  const house2Ruler = ariesIngressChart.cusps[1].ruler;

  const ascRulerData = ariesIngressChart.planets.find((p) => p.id === ascRuler)!;
  const mcRulerData = ariesIngressChart.planets.find((p) => p.id === mcRuler)!;
  const lordData = ariesIngressChart.planets.find((p) => p.id === almuten.winner)!;

  const highlights: string[] = [
    `Senhor do Ano (Dominus Anni): ${PLANETS[almuten.winner].glyph} ${PLANETS[almuten.winner].namePt} (${almuten.totals[almuten.winner]} pts), posicionado na Casa ${lordData.house} em ${lordData.position.formatted}.`,
    `Povo & Nação (Regente da Casa 1): ${PLANETS[ascRuler].glyph} ${PLANETS[ascRuler].namePt} na Casa ${ascRulerData.house} (${ascRulerData.position.formatted}, dignidade essencial ${ascRulerData.essential?.score ?? 0}).`,
    `Governo & Autoridade (Regente da Casa 10): ${PLANETS[mcRuler].glyph} ${PLANETS[mcRuler].namePt} na Casa ${mcRulerData.house} (${mcRulerData.position.formatted}, dignidade essencial ${mcRulerData.essential?.score ?? 0}).`,
    `Lunação Pré-Ingressional (${ariesIngressChart.syzygy.label}): ${ariesIngressChart.syzygy.position.formatted} na Casa ${ariesIngressChart.syzygy.house}.`,
  ];

  if (ariesIngressChart.fixedStarConjunctions.length > 0) {
    const topStar = ariesIngressChart.fixedStarConjunctions[0];
    highlights.push(
      `Estrela Fixa em destaque: ★ ${topStar.star.nome} (${topStar.star.starId}) ☌ ${topStar.targetLabel} (orbe ${topStar.orb.toFixed(2)}°).`
    );
  }
  if (ariesIngressChart.outerMovingStars.length > 0) {
    const topOuter = ariesIngressChart.outerMovingStars[0];
    highlights.push(
      `Estrela Movente ativa: ${topOuter.glyph} ${topOuter.name} ${topOuter.aspectType === 'conjunction' ? '☌' : '☍'} ${topOuter.targetGlyph} ${topOuter.targetLabel} (orbe ${topOuter.orb.toFixed(2)}°).`
    );
  }

  const utcD = jdToDate(aries.jdUt);
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const exactUtcLabel = `${pad2(utcD.getUTCDate())}/${pad2(utcD.getUTCMonth() + 1)}/${utcD.getUTCFullYear()} ${pad2(utcD.getUTCHours())}:${pad2(utcD.getUTCMinutes())}:${pad2(utcD.getUTCSeconds())} UTC`;

  return {
    year,
    capital,
    ariesIngressJdUt: aries.jdUt,
    exactUtcLabel,
    exactLocalLabel: aries.exactLocalLabel,
    ariesIngressInput: aries.input,
    ariesIngressChart,
    preIngressLunationInput,
    ascModality,
    validityMonths,
    bonattiValidityRule,
    requiredIngresses,
    lordOfYear: almuten.winner,
    lordOfYearAlmutenScore: almuten.totals[almuten.winner],
    ascRuler,
    mcRuler,
    house7Ruler,
    house2Ruler,
    highlights,
  };
}

export interface EclipseEvent {
  kind: 'solar' | 'lunar';
  subtype: string;
  jdUt: number;
  date: Date;
  position: ZodiacPosition;
  greatestLat?: number;
  greatestLon?: number;
}

/**
 * Lists Solar and Lunar Eclipses in a given year using Swiss Ephemeris offline!
 */
export async function computeEclipsesForYear(year: number): Promise<EclipseEvent[]> {
  const swe = await getSwissEph();
  const startJd = swe.julday(year, 1, 1, 0);
  const endJd = swe.julday(year + 1, 1, 1, 0);
  const events: EclipseEvent[] = [];

  let cursor = startJd;
  for (let i = 0; i < 6; i++) {
    const sol = swe.sol_eclipse_when_glob(cursor, swe.SEFLG_SWIEPH, 0, 0);
    if (!sol || sol.tret[0] >= endJd) break;
    const jdMax = sol.tret[0];
    const flag = sol.retFlag;
    let subtype = 'Parcial';
    if (flag & swe.SE_ECL_TOTAL) subtype = 'Total';
    else if (flag & swe.SE_ECL_ANNULAR_TOTAL) subtype = 'Híbrido (Anular-Total)';
    else if (flag & swe.SE_ECL_ANNULAR) subtype = 'Anular';

    const sunLon = norm360(swe.calc_ut(jdMax, swe.SE_SUN, swe.SEFLG_SWIEPH)[0]);
    const where = swe.sol_eclipse_where(jdMax, swe.SEFLG_SWIEPH);

    events.push({
      kind: 'solar',
      subtype,
      jdUt: jdMax,
      date: jdToDate(jdMax),
      position: toZodiacPosition(sunLon),
      greatestLon: where?.geopos?.[0],
      greatestLat: where?.geopos?.[1],
    });
    cursor = jdMax + 20;
  }

  cursor = startJd;
  for (let i = 0; i < 6; i++) {
    const lun = swe.lun_eclipse_when(cursor, swe.SEFLG_SWIEPH, 0, 0);
    if (!lun || lun.tret[0] >= endJd) break;
    const jdMax = lun.tret[0];
    const flag = lun.retFlag;
    let subtype = 'Penumbral';
    if (flag & swe.SE_ECL_TOTAL) subtype = 'Total';
    else if (flag & swe.SE_ECL_PARTIAL) subtype = 'Parcial';

    const moonLon = norm360(swe.calc_ut(jdMax, swe.SE_MOON, swe.SEFLG_SWIEPH)[0]);
    events.push({
      kind: 'lunar',
      subtype,
      jdUt: jdMax,
      date: jdToDate(jdMax),
      position: toZodiacPosition(moonLon),
    });
    cursor = jdMax + 20;
  }

  events.sort((a, b) => a.jdUt - b.jdUt);
  return events;
}

export interface SeasonalIngress {
  name: string;
  degree: number;
  jdUt: number;
  date: Date;
}

/**
 * Computes the 4 cardinal seasonal ingresses (0° Ari, 0° Can, 0° Lib, 0° Cap) for a given year.
 */
export async function computeSeasonalIngresses(year: number): Promise<SeasonalIngress[]> {
  const swe = await getSwissEph();
  const defs = [
    { name: 'Ingresso em Áries (0°00\'00" ♈ — Ano Mundano)', degree: 0, startMonth: 3 },
    { name: 'Ingresso em Câncer (0°00\'00" ♋ — Solstício)', degree: 90, startMonth: 6 },
    { name: 'Ingresso em Libra (0°00\'00" ♎ — Equinócio)', degree: 180, startMonth: 9 },
    { name: 'Ingresso em Capricórnio (0°00\'00" ♑ — Solstício)', degree: 270, startMonth: 12 },
  ];

  return defs.map((d) => {
    const startJd = swe.julday(year, d.startMonth, 1, 0);
    const jdUt = swe.solcross_ut(d.degree, startJd, swe.SEFLG_SWIEPH);
    return {
      name: d.name,
      degree: d.degree,
      jdUt,
      date: jdToDate(jdUt),
    };
  });
}

/**
 * Finds the nearest Great Conjunction (Jupiter-Saturn conjunction) around a given year.
 */
export async function computeGreatConjunctions(fromYear: number, toYear: number): Promise<
  Array<{ year: number; date: Date; jdUt: number; position: ZodiacPosition }>
> {
  const swe = await getSwissEph();
  const results: Array<{ year: number; date: Date; jdUt: number; position: ZodiacPosition }> = [];
  const startJd = swe.julday(fromYear, 1, 1, 0);
  const endJd = swe.julday(toYear, 12, 31, 0);

  const diffAt = (jd: number) => {
    const jup = swe.calc_ut(jd, swe.SE_JUPITER, swe.SEFLG_SWIEPH)[0];
    const sat = swe.calc_ut(jd, swe.SE_SATURN, swe.SEFLG_SWIEPH)[0];
    let d = norm360(jup - sat);
    if (d > 180) d -= 360;
    return d;
  };

  let prevJd = startJd;
  let prevDiff = diffAt(prevJd);

  for (let jd = startJd + 30; jd <= endJd; jd += 30) {
    const curDiff = diffAt(jd);
    if ((prevDiff < 0 && curDiff >= 0) || (prevDiff > 0 && curDiff <= 0)) {
      if (Math.abs(prevDiff) < 30 && Math.abs(curDiff) < 30) {
        let lo = prevJd;
        let hi = jd;
        let dLo = prevDiff;
        for (let k = 0; k < 20; k++) {
          const mid = (lo + hi) / 2;
          const dMid = diffAt(mid);
          if ((dLo <= 0 && dMid <= 0) || (dLo >= 0 && dMid >= 0)) {
            lo = mid;
            dLo = dMid;
          } else {
            hi = mid;
          }
        }
        const exactJd = (lo + hi) / 2;
        const lon = norm360(swe.calc_ut(exactJd, swe.SE_JUPITER, swe.SEFLG_SWIEPH)[0]);
        const date = jdToDate(exactJd);
        results.push({
          year: date.getUTCFullYear(),
          date,
          jdUt: exactJd,
          position: toZodiacPosition(lon),
        });
      }
    }
    prevJd = jd;
    prevDiff = curDiff;
  }

  return results;
}
