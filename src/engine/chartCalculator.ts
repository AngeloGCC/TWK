import type SwissEph from 'swisseph-wasm';
import {
  CHALDEAN_ORDER,
  DEFAULT_ARABIC_PARTS,
  HOUSE_SYSTEMS,
  LUNAR_MANSIONS,
  PLANETS,
  SIGNS,
  WEEKDAY_RULERS,
} from './constants';
import { computeAntiscia, computeAspects, computeHoraryDynamics } from './aspects';
import {
  computeAccidentalDignities,
  computeAlmutenOfDegree,
  computeEssentialDignity,
  computeStrongestDignifiedPlanets,
} from './dignities';
import { getSwissEph } from './ephemeris';
import { computeFixedStarConjunctions, computeParans } from './fixedStars';
import { computeTemperament } from './temperament';
import {
  angularDistance,
  eclipticToEquatorial,
  getHouseForLongitude,
  jdToDate,
  norm360,
  signedAngleDiff,
  toZodiacPosition,
} from './math';
import type {
  ArabicPartData,
  ArabicPartDefinition,
  CalculatedChart,
  ChartInput,
  ChartSettings,
  ClassicalPlanetId,
  FixedStarEntry,
  HouseCusp,
  LunarMansionInfo,
  OuterMovingStarHit,
  OuterMovingStarPosition,
  PlanetaryHourInfo,
  PlanetData,
  PlanetId,
  SectType,
  SyzygyInfo,
} from './types';

function resolveCalendarFlag(swe: SwissEph, input: ChartInput, settings: ChartSettings): number {
  const cal = input.calendar ?? settings.calendar;
  if (cal === 'julian') return swe.SE_JUL_CAL;
  if (cal === 'gregorian') return swe.SE_GREG_CAL;
  // Auto: Gregorian from 15 Oct 1582 onward, Julian before
  const ymd = input.year * 10000 + input.month * 100 + input.day;
  return ymd >= 15821015 ? swe.SE_GREG_CAL : swe.SE_JUL_CAL;
}

export function chartInputToJdUt(swe: SwissEph, input: ChartInput, settings: ChartSettings): number {
  const offsetHours = input.useLmt ? input.longitude / 15 : input.utcOffsetHours;
  const localDecimalHour = input.hour + input.minute / 60 + input.second / 3600;
  const calFlag = resolveCalendarFlag(swe, input, settings);
  // Compute JD for local wall clock time (hour always in [0, 24)), then shift by UTC offset in days
  const jdLocal = swe.date_conversion(input.year, input.month, input.day, localDecimalHour, calFlag);
  return jdLocal - offsetHours / 24;
}

function getSiderealFlags(swe: SwissEph, settings: ChartSettings): number {
  if (settings.zodiac === 'tropical') return 0;
  if (settings.zodiac === 'sidereal_fagan') {
    swe.set_sid_mode(swe.SE_SIDM_FAGAN_BRADLEY, 0, 0);
  } else if (settings.zodiac === 'sidereal_lahiri') {
    swe.set_sid_mode(swe.SE_SIDM_LAHIRI, 0, 0);
  } else if (settings.zodiac === 'sidereal_aldebaran') {
    swe.set_sid_mode(swe.SE_SIDM_ALDEBARAN_15TAU, 0, 0);
  }
  return swe.SEFLG_SIDEREAL;
}

/**
 * Finds the exact pre-natal Syzygy (most recent New Moon or Full Moon strictly before jdUt)
 * using Swiss Ephemeris and bisection refinement to < 1 second.
 */
function findPreNatalSyzygy(
  swe: SwissEph,
  jdUt: number,
  flags: number,
  cuspsLon: number[],
  isWholeSign: boolean
): SyzygyInfo {
  const elongAt = (jd: number) => {
    const sun = swe.calc_ut(jd, swe.SE_SUN, flags)[0];
    const moon = swe.calc_ut(jd, swe.SE_MOON, flags)[0];
    return norm360(moon - sun); // 0 = New Moon, 180 = Full Moon
  };

  const currentElong = elongAt(jdUt);
  const targetAngle = currentElong < 180 ? 0 : 180;
  const deltaDeg = currentElong < 180 ? currentElong : currentElong - 180;
  // Mean synodic speed of Moon relative to Sun is ~12.19075 deg/day
  let estJd = jdUt - deltaDeg / 12.19075;

  // Newton / secant refinement (6 iterations gives sub-second precision)
  for (let i = 0; i < 6; i++) {
    const e = elongAt(estJd);
    const diff = signedAngleDiff(targetAngle, e); // positive if estJd is past exact
    if (Math.abs(diff) < 1e-6) break;
    estJd -= diff / 12.19075;
  }

  const sunPos = swe.calc_ut(estJd, swe.SE_SUN, flags)[0];
  const moonPos = swe.calc_ut(estJd, swe.SE_MOON, flags)[0];
  // For Full Moon, traditional astrology often uses the lunation degree above horizon or Moon's degree;
  // standard Almuten Figuris uses the luminary degree (Moon for Full Moon, Conjunction degree for New Moon).
  const syzLon = targetAngle === 0 ? sunPos : moonPos;
  const position = toZodiacPosition(syzLon);
  const house = getHouseForLongitude(syzLon, cuspsLon, isWholeSign);
  const ruler = SIGNS[position.signIndex].domicile;

  return {
    type: targetAngle === 0 ? 'conjunction' : 'opposition',
    label: targetAngle === 0 ? 'Lua Nova Pré-Natal' : 'Lua Cheia Pré-Natal',
    jd: estJd,
    dateIso: jdToDate(estJd).toISOString(),
    position,
    house,
    ruler,
  };
}

/**
 * Computes traditional unequal Planetary Hours (12 day hours sunrise->sunset, 12 night hours sunset->next sunrise)
 * using Swiss Ephemeris rise_trans.
 */
function computePlanetaryHours(
  swe: SwissEph,
  jdUt: number,
  latitude: number,
  longitude: number,
  utcOffsetHours: number
): PlanetaryHourInfo {
  const geopos = [longitude, latitude, 0];
  const epheFlag = swe.SEFLG_SWIEPH;

  // Search for local sunrise starting 24h before jdUt
  const findRiseAfter = (startJd: number): number | null => {
    const res = swe.rise_trans(startJd, swe.SE_SUN, '', epheFlag, swe.SE_CALC_RISE, geopos, 1013.25, 15);
    return res ? res[0] : null;
  };
  const findSetAfter = (startJd: number): number | null => {
    const res = swe.rise_trans(startJd, swe.SE_SUN, '', epheFlag, swe.SE_CALC_SET, geopos, 1013.25, 15);
    return res ? res[0] : null;
  };

  // Approximate local midnight in UT
  const localJd = jdUt + utcOffsetHours / 24;
  const localMidnightUt = Math.floor(localJd - 0.5) + 0.5 - utcOffsetHours / 24;

  let sr1 = findRiseAfter(localMidnightUt - 0.1) ?? localMidnightUt + 0.25;
  if (sr1 > jdUt) {
    // Chart time is before today's sunrise -> belongs to the previous planetary day!
    sr1 = findRiseAfter(localMidnightUt - 1.1) ?? sr1 - 1;
  }
  const ss1 = findSetAfter(sr1) ?? sr1 + 0.5;
  const sr2 = findRiseAfter(ss1) ?? sr1 + 1;

  // Determine planetary weekday of sr1 (in local solar day)
  // swe.day_of_week(jd): 0=Monday .. 6=Sunday; convert to 0=Sunday..6=Saturday
  const sweDow = swe.day_of_week(sr1 + utcOffsetHours / 24);
  const sundayZeroDow = (sweDow + 1) % 7;
  const dayRuler = WEEKDAY_RULERS[sundayZeroDow];

  const startChaldeanIdx = CHALDEAN_ORDER.indexOf(dayRuler);
  const dayHourLen = (ss1 - sr1) / 12;
  const nightHourLen = (sr2 - ss1) / 12;

  const hours: PlanetaryHourInfo['hours'] = [];
  let currentRuler = dayRuler;
  let currentNum = 1;
  let isDayHour = jdUt >= sr1 && jdUt < ss1;

  for (let i = 0; i < 24; i++) {
    const isDay = i < 12;
    const hStart = isDay ? sr1 + i * dayHourLen : ss1 + (i - 12) * nightHourLen;
    const hEnd = isDay ? sr1 + (i + 1) * dayHourLen : ss1 + (i - 11) * nightHourLen;
    const ruler = CHALDEAN_ORDER[(startChaldeanIdx + i) % 7];
    const isCurrent = jdUt >= hStart && jdUt < hEnd;
    if (isCurrent) {
      currentRuler = ruler;
      currentNum = isDay ? i + 1 : i - 11;
      isDayHour = isDay;
    }
    hours.push({
      number: isDay ? i + 1 : i - 11,
      isDay,
      ruler,
      startIso: jdToDate(hStart).toISOString(),
      endIso: jdToDate(hEnd).toISOString(),
      isCurrent,
    });
  }

  return {
    dayRuler,
    hourRuler: currentRuler,
    hourNumber: currentNum,
    isDayHour,
    sunriseJd: sr1,
    sunsetJd: ss1,
    hours,
  };
}

function resolvePartPoint(
  key: string,
  planets: PlanetData[],
  cusps: HouseCusp[],
  computedParts: Record<string, number>
): number {
  if (key === 'asc') return cusps[0].position.longitude;
  if (key === 'mc') return cusps[9].position.longitude;
  if (key === 'dsc') return cusps[6].position.longitude;
  if (key === 'ic') return cusps[3].position.longitude;
  if (key === 'exalt_sun') return 19; // 19° Aries
  if (key === 'exalt_moon') return 33; // 3° Taurus
  if (key.startsWith('cusp')) {
    const n = Number(key.replace('cusp', ''));
    if (n >= 1 && n <= 12) return cusps[n - 1].position.longitude;
  }
  if (computedParts[key] !== undefined) return computedParts[key];
  const p = planets.find((x) => x.id === key);
  return p ? p.position.longitude : 0;
}

function computeArabicParts(
  defs: ArabicPartDefinition[],
  planets: PlanetData[],
  cusps: HouseCusp[],
  sect: SectType,
  settings: ChartSettings
): ArabicPartData[] {
  const cuspsLon = cusps.map((c) => c.position.longitude);
  const isWholeSign = settings.houseSystem === 'wholesign';
  const computedMap: Record<string, number> = {};
  const results: ArabicPartData[] = [];

  for (const def of defs) {
    const a = resolvePartPoint(def.pointA, planets, cusps, computedMap);
    const b = resolvePartPoint(def.pointB, planets, cusps, computedMap);
    const c = resolvePartPoint(def.pointC, planets, cusps, computedMap);

    let reverse = def.reverseAtNight && sect === 'nocturnal';
    if (def.id === 'fortune' && settings.fortuneFormula === 'ptolemaic') {
      reverse = false;
    }

    const lon = reverse ? norm360(a + c - b) : norm360(a + b - c);
    computedMap[def.id] = lon;
    const position = toZodiacPosition(lon);
    const house = getHouseForLongitude(lon, cuspsLon, isWholeSign);
    const ruler = SIGNS[position.signIndex].domicile;

    results.push({
      definition: def,
      position,
      house,
      ruler,
    });
  }

  return results;
}

export function getLunarMansion(moonLon: number): LunarMansionInfo {
  const norm = norm360(moonLon);
  const idx = Math.min(27, Math.floor(norm / (360 / 28)));
  return LUNAR_MANSIONS[idx];
}

export async function calculateChart(
  input: ChartInput,
  settings: ChartSettings,
  fixedStars: FixedStarEntry[],
  customParts: ArabicPartDefinition[] = []
): Promise<CalculatedChart> {
  const swe = await getSwissEph();
  return calculateChartWithSwe(swe, input, settings, fixedStars, customParts);
}

export function calculateChartWithSwe(
  swe: SwissEph,
  input: ChartInput,
  settings: ChartSettings,
  fixedStars: FixedStarEntry[],
  customParts: ArabicPartDefinition[] = []
): CalculatedChart {
  const jdUt = chartInputToJdUt(swe, input, settings);
  const deltaTDays = swe.deltat(jdUt);
  const jdEt = jdUt + deltaTDays;
  const deltaTSec = deltaTDays * 86400;
  const siderealTimeHours = swe.sidtime(jdUt);

  const sidFlags = getSiderealFlags(swe, settings);
  const baseFlags = swe.SEFLG_SWIEPH | swe.SEFLG_SPEED | sidFlags;

  // Obliquity of ecliptic (true obliquity via SE_ECL_NUT)
  const nut = swe.calc_ut(jdUt, swe.SE_ECL_NUT, swe.SEFLG_SWIEPH);
  const obliquity = nut[0] || 23.4393;

  // House cusps
  const houseMeta = HOUSE_SYSTEMS.find((h) => h.id === settings.houseSystem) ?? HOUSE_SYSTEMS[0];
  const housesRes =
    sidFlags !== 0
      ? swe.houses_ex(jdUt, sidFlags, input.latitude, input.longitude, houseMeta.sweCode)
      : swe.houses(jdUt, input.latitude, input.longitude, houseMeta.sweCode);

  const ascLon = norm360(housesRes.ascmc[0]);
  const mcLon = norm360(housesRes.ascmc[1]);
  const vertexLon = norm360(housesRes.ascmc[3]);
  const cuspsLon: number[] = [];
  for (let i = 1; i <= 12; i++) {
    cuspsLon.push(norm360(housesRes.cusps[i]));
  }
  const isWholeSign = settings.houseSystem === 'wholesign';

  // Calculate planets
  const planetList: Array<{ id: PlanetId; sweId: number }> = [
    { id: 'sun', sweId: swe.SE_SUN },
    { id: 'moon', sweId: swe.SE_MOON },
    { id: 'mercury', sweId: swe.SE_MERCURY },
    { id: 'venus', sweId: swe.SE_VENUS },
    { id: 'mars', sweId: swe.SE_MARS },
    { id: 'jupiter', sweId: swe.SE_JUPITER },
    { id: 'saturn', sweId: swe.SE_SATURN },
  ];

  const outerMode = settings.outerPlanetMode ?? (settings.includeOuterPlanets ? 'all' : 'moving_stars');
  if (outerMode === 'all') {
    planetList.push(
      { id: 'uranus', sweId: swe.SE_URANUS },
      { id: 'neptune', sweId: swe.SE_NEPTUNE },
      { id: 'pluto', sweId: swe.SE_PLUTO }
    );
  }

  const nodeSweId = settings.nodeMode === 'true' ? swe.SE_TRUE_NODE : swe.SE_MEAN_NODE;
  planetList.push({ id: 'northNode', sweId: nodeSweId });

  const planets: PlanetData[] = [];
  for (const item of planetList) {
    const res = swe.calc_ut_ex(jdUt, item.sweId, baseFlags).xx;
    const lon = norm360(res[0]);
    const lat = res[1];
    const dist = res[2];
    const speedLon = res[3];
    const speedLat = res[4];
    const eq = eclipticToEquatorial(lon, lat, obliquity);
    const meta = PLANETS[item.id];
    const house = getHouseForLongitude(lon, cuspsLon, isWholeSign);

    planets.push({
      id: item.id,
      name: meta.namePt,
      glyph: meta.glyph,
      isClassical: meta.isClassical,
      position: toZodiacPosition(lon),
      latitude: lat,
      distanceAu: dist,
      speedLon,
      speedLat,
      rightAscension: eq.ra,
      declination: eq.dec,
      house,
      essential: null,
      accidental: null,
    });
  }

  // Add South Node opposite North Node
  const northNode = planets.find((p) => p.id === 'northNode')!;
  const southLon = norm360(northNode.position.longitude + 180);
  const southEq = eclipticToEquatorial(southLon, -northNode.latitude, obliquity);
  planets.push({
    id: 'southNode',
    name: PLANETS.southNode.namePt,
    glyph: PLANETS.southNode.glyph,
    isClassical: true,
    position: toZodiacPosition(southLon),
    latitude: -northNode.latitude,
    distanceAu: northNode.distanceAu,
    speedLon: northNode.speedLon,
    speedLat: -northNode.speedLat,
    rightAscension: southEq.ra,
    declination: southEq.dec,
    house: getHouseForLongitude(southLon, cuspsLon, isWholeSign),
    essential: null,
    accidental: null,
  });

  // Determine Sect: Sun above the Ascendant-Descendant horizon axis!
  // Physically, Sun is above horizon if its ecliptic position is in the upper semicircle
  // going counterclockwise from DSC to ASC (i.e. houses 7..12 in quadrant systems;
  // check directly against ASC/DSC axis so Whole Sign also gets true diurnal/nocturnal!)
  const sun = planets.find((p) => p.id === 'sun')!;
  const distFromAsc = norm360(sun.position.longitude - ascLon);
  // Counterclockwise from ASC (0°) goes through IC (houses 1-6, 0..180°) below horizon,
  // and DSC..MC..ASC (180°..360°) above horizon.
  const sunAboveHorizon = distFromAsc >= 180 && distFromAsc < 360;
  const sect: SectType = sunAboveHorizon ? 'diurnal' : 'nocturnal';
  const sectRuler: ClassicalPlanetId = sect === 'diurnal' ? 'sun' : 'moon';

  // Compute essential & accidental dignities
  for (const p of planets) {
    p.essential = computeEssentialDignity(p.id, p.position.longitude, sect, settings);
  }
  computeAccidentalDignities(planets, sect, obliquity);
  const strongestPlanetReport = computeStrongestDignifiedPlanets(planets);

  // Build House Cusps with ruler and almuten
  const cusps: HouseCusp[] = cuspsLon.map((lon, idx) => {
    const pos = toZodiacPosition(lon);
    const { almuten } = computeAlmutenOfDegree(lon, sect, settings);
    return {
      house: idx + 1,
      position: pos,
      ruler: SIGNS[pos.signIndex].domicile,
      almuten,
    };
  });

  // Parts / Lots
  const allPartDefs = [...DEFAULT_ARABIC_PARTS, ...customParts];
  const parts = computeArabicParts(allPartDefs, planets, cusps, sect, settings);

  // Aspects, Aversions, Antiscia
  const { aspects, aversions } = computeAspects(planets, sect, settings);
  const antiscia = computeAntiscia(planets, cusps);

  // Pre-natal Syzygy
  const syzygy = findPreNatalSyzygy(swe, jdUt, baseFlags, cuspsLon, isWholeSign);

  // Planetary Hours
  const offsetHours = input.useLmt ? input.longitude / 15 : input.utcOffsetHours;
  const planetaryHours = computePlanetaryHours(swe, jdUt, input.latitude, input.longitude, offsetHours);

  // Lunar Mansion
  const moon = planets.find((p) => p.id === 'moon')!;
  const lunarMansion = getLunarMansion(moon.position.longitude);

  // Fixed Stars conjunctions & Parans
  const { conjunctions: fixedStarConjunctions, positions: fixedStarPositions } =
    computeFixedStarConjunctions(fixedStars, planets, cusps, parts, syzygy, input.year, settings);
  const parans = computeParans(
    fixedStars,
    planets,
    input.latitude,
    obliquity,
    input.year,
    settings
  );

  // Evaluate Uranus & Neptune as "Estrelas Fixas Moventes" (traditional Frawley/classic usage):
  // Only activate and display them on the chart when in Conjunction (0°) or Opposition (180°) to a classical planet!
  const outerOrb = Math.max(0.25, settings.outerPlanetOrb ?? 2.0);
  const classicalOnly = planets.filter(
    (p) => p.isClassical && p.id !== 'northNode' && p.id !== 'southNode'
  );
  const outerMovingStars: OuterMovingStarHit[] = [];
  const outerPlanetPositions: OuterMovingStarPosition[] = [];

  if (outerMode !== 'hidden') {
    const movingStarBodies: Array<{ id: 'uranus' | 'neptune'; sweId: number }> = [
      { id: 'uranus', sweId: swe.SE_URANUS },
      { id: 'neptune', sweId: swe.SE_NEPTUNE },
    ];
    for (const body of movingStarBodies) {
      const res = swe.calc_ut_ex(jdUt, body.sweId, baseFlags).xx;
      const lon = norm360(res[0]);
      const speedLon = res[3];
      const pos = toZodiacPosition(lon);
      const house = getHouseForLongitude(lon, cuspsLon, isWholeSign);
      const meta = PLANETS[body.id];
      let hasHit = false;

      for (const cp of classicalOnly) {
        const dist = angularDistance(lon, cp.position.longitude);
        const conjOrb = dist;
        const oppOrb = Math.abs(dist - 180);
        if (conjOrb <= outerOrb) {
          hasHit = true;
          outerMovingStars.push({
            planetId: body.id,
            name: meta.namePt,
            glyph: meta.glyph,
            position: pos,
            speedLon,
            aspectType: 'conjunction',
            targetId: cp.id as ClassicalPlanetId,
            targetLabel: cp.name,
            targetGlyph: cp.glyph,
            orb: conjOrb,
          });
        } else if (oppOrb <= outerOrb) {
          hasHit = true;
          outerMovingStars.push({
            planetId: body.id,
            name: meta.namePt,
            glyph: meta.glyph,
            position: pos,
            speedLon,
            aspectType: 'opposition',
            targetId: cp.id as ClassicalPlanetId,
            targetLabel: cp.name,
            targetGlyph: cp.glyph,
            orb: oppOrb,
          });
        }
      }

      outerPlanetPositions.push({
        id: body.id,
        name: meta.namePt,
        glyph: meta.glyph,
        position: pos,
        speedLon,
        house,
        active: outerMode === 'all' ? true : hasHit,
      });
    }
    outerMovingStars.sort((a, b) => a.orb - b.orb);
  }

  // Horary dynamics
  const horaryDynamics = computeHoraryDynamics(planets, aspects, cusps, planetaryHours);

  const partialChart: CalculatedChart = {
    input,
    settings,
    jdUt,
    jdEt,
    deltaTSec,
    obliquity,
    siderealTimeHours,
    sect,
    sectRuler,
    ascendant: toZodiacPosition(ascLon),
    midheaven: toZodiacPosition(mcLon),
    descendant: toZodiacPosition(norm360(ascLon + 180)),
    imumCoeli: toZodiacPosition(norm360(mcLon + 180)),
    vertex: toZodiacPosition(vertexLon),
    cusps,
    planets,
    strongestPlanetReport,
    temperament: {
      method: 'twk_weighted',
      primary: 'balanced',
      secondary: null,
      namePt: '',
      secondaryNamePt: null,
      elementPt: '',
      humorPt: '',
      color: '#d4a853',
      description: '',
      calorTotal: 0,
      umidezTotal: 0,
      percentages: { choleric: 25, sanguine: 25, melancholic: 25, phlegmatic: 25 },
      humorWeights: { choleric: 0, sanguine: 0, melancholic: 0, phlegmatic: 0 },
      totals: { hot: 0, cold: 0, moist: 0, dry: 0 },
      thermalBalance: 0,
      moistureBalance: 0,
      pillars: [],
      factors: [],
    },
    outerMovingStars,
    outerPlanetPositions,
    parts,
    aspects,
    antiscia,
    aversions,
    fixedStarConjunctions,
    fixedStarPositions,
    parans,
    syzygy,
    planetaryHours,
    lunarMansion,
    horaryDynamics,
  };

  partialChart.temperament = computeTemperament(partialChart);
  return partialChart;
}
