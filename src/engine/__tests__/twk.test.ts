import { describe, expect, it } from 'vitest';
import { shiftChartMinutes } from '../../components/TimeScrubber';
import { WORLD_CAPITALS } from '../../data/cities';
import { HISTORICAL_DATABASE } from '../../data/historicalDatabase';
import { findNearestOfflineCity, makeCurrentMomentChartInput } from '../../data/geolocation';
import { decodeChartShareCode, encodeChartShareCode } from '../../storage/db';
import { calculateChart } from '../chartCalculator';
import { compareTraditionalCharts, computeMultiChartSummary } from '../comparison';
import { DEFAULT_FIXED_STARS, DEFAULT_SETTINGS, DEFAULT_TEMPERAMENT_CONFIG, TERMS } from '../constants';
import { computeEssentialDignity, computeStrongestDignifiedPlanets } from '../dignities';
import { scanElectionalWindows } from '../elections';
import { getSwissEph } from '../ephemeris';
import {
  computeFixedStarConjunctions,
  computeProportionalStarOrb,
  findDuplicateStar,
  mergeUniqueStars,
} from '../fixedStars';
import { formatFixedStarPosition, norm360, parseZodiacString, signedAngleDiff, toZodiacPosition } from '../math';
import { computeMedicalAstrology, ZODIAC_MELOTHESIA } from '../medical';
import {
  computeAlmutenFiguris,
  computeCircumambulations,
  computePrimaryDirections,
} from '../primaryDirections';
import {
  computeBonattiMundaneYear,
  computeEclipsesForYear,
  computeSolarReturn,
} from '../returnsAndMundane';
import { computeTemperament } from '../temperament';
import { formatDeltaDurationPt, solveTimeForBodyDrag } from '../timeDrag';
import {
  computeAnnualProfections,
  computeFirdaria,
  computeZodiacalReleasingL1,
  computeZodiacalReleasingSubLevel,
} from '../timeLords';
import type { ChartInput, FixedStarEntry, PlanetData } from '../types';
import {
  fixedStarsToCsv,
  fixedStarsToXlsxBuffer,
  parseFixedStarsCsv,
  parseFixedStarsXlsx,
} from '../../storage/fixedStarsIO';

const j2000Input: ChartInput = {
  name: 'J2000 Reference',
  category: 'natal',
  year: 2000,
  month: 1,
  day: 1,
  hour: 12,
  minute: 0,
  second: 0,
  utcOffsetHours: 0,
  locationName: 'Greenwich, UK',
  latitude: 51.4769,
  longitude: 0,
  calendar: 'gregorian',
};

describe('TWK Core Traditional Astrology Engine (Swiss Ephemeris WASM Offline)', () => {
  it('calculates accurate J2000 Sun & Moon positions offline with Swiss Ephemeris', async () => {
    const chart = await calculateChart(j2000Input, DEFAULT_SETTINGS, DEFAULT_FIXED_STARS);
    const sun = chart.planets.find((p) => p.id === 'sun')!;
    const moon = chart.planets.find((p) => p.id === 'moon')!;

    // At J2000.0 (2000-01-01 12:00 UT), tropical Sun is at ~10°22' Capricorn (~280.37°)
    expect(sun.position.longitude).toBeGreaterThan(280.3);
    expect(sun.position.longitude).toBeLessThan(280.45);
    expect(sun.position.signIndex).toBe(9); // Capricorn
    expect(chart.sect).toBe('diurnal');
    expect(moon.position.longitude).toBeGreaterThan(220);
    expect(moon.position.longitude).toBeLessThan(226);

    // Late night UTC-3 (23:30 local -> next day 02:30 UT) must convert cleanly without swe_date_conversion error
    const brNight = await calculateChart(
      { ...j2000Input, hour: 23, minute: 30, utcOffsetHours: -3, latitude: -23.5505, longitude: -46.6333 },
      DEFAULT_SETTINGS,
      DEFAULT_FIXED_STARS
    );
    expect(brNight.sect).toBe('nocturnal');
    expect(brNight.jdUt).toBeGreaterThan(chart.jdUt);
  });

  it('supports switching between Placidus, Regiomontanus, Whole Sign, and Alcabitius', async () => {
    const placidus = await calculateChart(
      j2000Input,
      { ...DEFAULT_SETTINGS, houseSystem: 'placidus' },
      DEFAULT_FIXED_STARS
    );
    const regio = await calculateChart(
      j2000Input,
      { ...DEFAULT_SETTINGS, houseSystem: 'regiomontanus' },
      DEFAULT_FIXED_STARS
    );
    const whole = await calculateChart(
      j2000Input,
      { ...DEFAULT_SETTINGS, houseSystem: 'wholesign' },
      DEFAULT_FIXED_STARS
    );

    // ASC and MC must match across Placidus and Regiomontanus
    expect(Math.abs(placidus.ascendant.longitude - regio.ascendant.longitude)).toBeLessThan(0.01);
    expect(Math.abs(placidus.midheaven.longitude - regio.midheaven.longitude)).toBeLessThan(0.01);
    // Intermediate house cusps (e.g. House 2 / House 11) differ between Placidus and Regiomontanus
    expect(Math.abs(placidus.cusps[1].position.longitude - regio.cusps[1].position.longitude)).toBeGreaterThan(0.5);
    // Whole Sign cusp 1 starts at 0° of ASC sign
    expect(whole.cusps[0].position.degreeInSign).toBeCloseTo(0, 4);
  });

  it('supports historical Julian calendar dates (e.g. William Lilly 1602)', async () => {
    const lillyInput: ChartInput = {
      name: 'William Lilly',
      category: 'natal',
      year: 1602,
      month: 5,
      day: 1,
      hour: 2,
      minute: 7,
      second: 0,
      utcOffsetHours: -0.09,
      useLmt: true,
      locationName: 'Diseworth, UK',
      latitude: 52.8167,
      longitude: -1.3167,
      calendar: 'julian',
    };
    const chart = await calculateChart(
      lillyInput,
      { ...DEFAULT_SETTINGS, houseSystem: 'regiomontanus' },
      DEFAULT_FIXED_STARS
    );
    const sun = chart.planets.find((p) => p.id === 'sun')!;
    // May 1, 1602 Julian = May 11, 1602 Gregorian -> Sun around 20° Taurus
    expect(sun.position.signIndex).toBe(1); // Taurus
    expect(sun.position.deg).toBeGreaterThanOrEqual(19);
    expect(sun.position.deg).toBeLessThanOrEqual(21);
    expect(chart.sect).toBe('nocturnal');
  });

  it('parses fixed star positions and detects conjunctions using custom per-star Grau de Orbe', async () => {
    expect(parseZodiacString("Ari 1°17'")).toBeCloseTo(1 + 17 / 60, 4);
    expect(parseZodiacString("Cap 10°22'")).toBeCloseTo(280 + 22 / 60, 4);
    expect(parseZodiacString("Tou 26°32'")).toBeCloseTo(56 + 32 / 60, 4);
    expect(formatFixedStarPosition(1 + 17 / 60)).toBe("Ari 1°17'");

    const customStars: FixedStarEntry[] = [
      {
        id: 'test-wide-orb',
        nome: 'Regulus Test',
        starId: 'α',
        constelacao: 'Leo',
        posicao: "Cap 12°10'", // ~1.8° away from J2000 Sun (Cap 10°22')
        grauDeOrbe: 2.5,
      },
      {
        id: 'test-tight-orb',
        nome: 'Dim Star',
        starId: 'beta',
        constelacao: 'Sagittarius',
        posicao: "Cap 12°10'", // same position, but orb only 1.0° -> should NOT conjunct Sun
        grauDeOrbe: 1.0,
      },
    ];

    const chart = await calculateChart(j2000Input, DEFAULT_SETTINGS, customStars);
    const sunConjs = chart.fixedStarConjunctions.filter((c) => c.targetId === 'sun');
    expect(sunConjs.some((c) => c.star.id === 'test-wide-orb')).toBe(true);
    expect(sunConjs.some((c) => c.star.id === 'test-tight-orb')).toBe(false);
  });

  it('exports and imports Fixed Stars accurately in both CSV and XLSX formats', async () => {
    const sample: FixedStarEntry[] = [
      { id: '1', nome: 'Regulus', starId: 'α', constelacao: 'Leo', posicao: "Vir 0°11'", grauDeOrbe: 2.5 },
      { id: '2', nome: 'Algol', starId: 'beta', constelacao: 'Perseus', posicao: "Tau 26°32'", grauDeOrbe: 2.2 },
      { id: '3', nome: 'Algenib', starId: '16', constelacao: 'Pegasus', posicao: "Ari 1°17'", grauDeOrbe: 1.5 },
    ];

    // CSV comma & semicolon round-trip
    const csvComma = fixedStarsToCsv(sample, ',');
    const parsedComma = parseFixedStarsCsv(csvComma);
    expect(parsedComma).toHaveLength(3);
    expect(parsedComma[0].nome).toBe('Regulus');
    expect(parsedComma[0].starId).toBe('α');
    expect(parsedComma[0].grauDeOrbe).toBe(2.5);
    expect(parsedComma[2].posicao).toBe("Ari 1°17'");

    const csvSemi = fixedStarsToCsv(sample, ';');
    const parsedSemi = parseFixedStarsCsv(csvSemi);
    expect(parsedSemi).toHaveLength(3);
    expect(parsedSemi[1].starId).toBe('beta');

    // XLSX Excel round-trip
    const xlsxBuf = await fixedStarsToXlsxBuffer(sample);
    expect(xlsxBuf.byteLength).toBeGreaterThan(1000);
    const parsedXlsx = await parseFixedStarsXlsx(xlsxBuf);
    expect(parsedXlsx).toHaveLength(3);
    expect(parsedXlsx[0].nome).toBe('Regulus');
    expect(parsedXlsx[0].constelacao).toBe('Leo');
    expect(parsedXlsx[1].posicao).toBe("Tau 26°32'");
    expect(parsedXlsx[2].grauDeOrbe).toBe(1.5);
  });

  it('calculates Profections, Firdaria, Zodiacal Releasing, Primary Directions, Almuten, Solar Return, Eclipses & Elections', async () => {
    const chart = await calculateChart(j2000Input, DEFAULT_SETTINGS, DEFAULT_FIXED_STARS);

    // Profections
    const profs = computeAnnualProfections(chart, 40);
    expect(profs[0].houseNumber).toBe(1);
    expect(profs[12].houseNumber).toBe(1);
    expect(profs[1].houseNumber).toBe(2);

    // Firdaria
    const fird = computeFirdaria(chart, 'bonatti', 1);
    expect(fird[0].ruler).toBe('sun'); // Diurnal starts with Sun (10y)
    expect(fird[0].subPeriods).toHaveLength(7);

    // Zodiacal Releasing L1 & L2 with Loosing of the Bond check
    const zrL1 = computeZodiacalReleasingL1(chart, 9, 100); // Capricorn (27y -> triggers LB in L2!)
    expect(zrL1[0].yearsOrDays).toBe(27);
    const zrL2 = computeZodiacalReleasingSubLevel(zrL1[0], 0);
    expect(zrL2.some((p) => p.isLoosingOfBond)).toBe(true);

    // Primary Directions & Circumambulations
    const dirs = computePrimaryDirections(chart, 'regiomontanus', 'naibod', 50);
    expect(dirs.length).toBeGreaterThan(20);
    const circum = computeCircumambulations(chart, 'asc', 'naibod', 50);
    expect(circum.length).toBeGreaterThan(5);

    // Almuten Figuris
    const alm = computeAlmutenFiguris(chart);
    expect(alm.totals[alm.winner]).toBeGreaterThan(15);
    expect(alm.breakdown.length).toBe(7);

    // Solar Return (26 tropical years from J2000.0 falls ~17h before Jan 1, 2026 -> Dec 31, 2025 UT!)
    const sr = await computeSolarReturn(chart, 2026);
    const srChart = await calculateChart(sr.input, DEFAULT_SETTINGS, DEFAULT_FIXED_STARS);
    const natalSunLon = chart.planets.find((p) => p.id === 'sun')!.position.longitude;
    const srSunLon = srChart.planets.find((p) => p.id === 'sun')!.position.longitude;
    expect(Math.abs(srSunLon - natalSunLon)).toBeLessThan(0.001);
    expect([2025, 2026]).toContain(sr.input.year);

    // Eclipses
    const eclipses = await computeEclipsesForYear(2026);
    expect(eclipses.length).toBeGreaterThanOrEqual(4);

    // Electional Scanner
    const candidates = await scanElectionalWindows(
      {
        startDateIso: '2026-12-29T00:00:00Z',
        endDateIso: '2026-12-30T12:00:00Z',
        stepHours: 6,
        latitude: -23.5505,
        longitude: -46.6333,
        utcOffsetHours: -3,
        locationName: 'São Paulo',
        moonNotVoidOfCourse: false,
        moonWaxingOnly: false,
        moonNotCombust: true,
        moonNotViaCombusta: false,
        ascRulerDignified: false,
        ascRulerNotRetrograde: false,
        beneficInAngles: false,
        maleficNotInAngles: false,
        moonApplyingBenefic: false,
      },
      DEFAULT_SETTINGS,
      DEFAULT_FIXED_STARS
    );
    expect(candidates.length).toBeGreaterThan(0);
  });

  it('scores essential dignities classically (+5/-5/+4/-4/+3/+2/+1) and resolves ties with temperament, malefic houses & combustion', () => {
    // Verify Lilly Leo terms start with Saturn (0-6°) per Christian Astrology p. 104
    expect(TERMS.lilly[4][0].planet).toBe('saturn');
    expect(TERMS.lilly[4][0].endDeg).toBe(6);

    // Sun in Leo 5° diurnal: Domicile (+5) + Triplicity (+3) + Face? (Mars 0-10) = +8
    const sunLeo = computeEssentialDignity('sun', 125, 'diurnal', DEFAULT_SETTINGS)!;
    expect(sunLeo.domicile).toBe(true);
    expect(sunLeo.triplicity).toBe(true);
    expect(sunLeo.score).toBe(8);

    // Helper to build synthetic classical PlanetData for tie-breaker tests
    const makePlanet = (
      id: 'sun' | 'moon' | 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn',
      lon: number,
      house: number,
      essScore: number,
      combust = false
    ): PlanetData => ({
      id,
      name: id,
      glyph: id,
      isClassical: true,
      position: toZodiacPosition(lon),
      latitude: 0,
      distanceAu: 1,
      speedLon: 1,
      speedLat: 0,
      rightAscension: lon,
      declination: 0,
      house,
      essential: {
        domicile: false,
        exaltation: false,
        triplicity: false,
        term: false,
        face: false,
        detriment: false,
        fall: false,
        peregrine: false,
        score: essScore,
        rulers: { domicile: 'mars', exaltation: null, triplicity: ['sun', 'jupiter', 'saturn'], term: 'mars', face: 'mars' },
        labels: [],
      },
      accidental: {
        house,
        inJoy: false,
        cazimi: false,
        combust,
        underBeams: false,
        solarDistance: combust ? 4 : 40,
        oriental: true,
        speedState: 'average',
        direct: true,
        retrograde: false,
        stationary: false,
        inSect: true,
        hayz: false,
        halb: false,
        viaCombusta: false,
        besieged: false,
        voidOfCourse: false,
        outOfBounds: false,
        heliacalPhase: 'Oriental',
        score: 0,
        reasons: [],
      },
    });

    // Case 1: Element tie-breaker (+1 same element vs -1 opposite temperament)
    // Mars (Fire) in Aries (Fire -> +1) vs Mars-rival Venus (Water) in Leo (Fire -> opposite -1), both essential +5
    const rElem = computeStrongestDignifiedPlanets([
      makePlanet('mars', 10, 10, 5),     // Fire in Fire (+1) -> final 6
      makePlanet('venus', 130, 10, 5),   // Water in Fire (-1) -> final 4
      makePlanet('sun', 200, 1, -4),
    ]);
    expect(rElem.tieBreakerUsed).toBe(true);
    expect(rElem.stillTied).toBe(false);
    expect(rElem.winners[0].planetId).toBe('mars');
    expect(rElem.winners[0].elementBonus).toBe(1);
    expect(rElem.contenders.find((c) => c.planetId === 'venus')!.elementBonus).toBe(-1);

    // Case 2: Malefic house (-1) honoring Joy (Mars in H6 is Joy -> 0 penalty; Jupiter in H6 -> -1 penalty)
    const rHouse = computeStrongestDignifiedPlanets([
      makePlanet('mars', 10, 6, 5),      // Fire in Fire (+1), House 6 Joy (0) -> final 6
      makePlanet('jupiter', 70, 6, 5),   // Air in Air (+1), House 6 Malefic (-1) -> final 5
    ]);
    expect(rHouse.stillTied).toBe(false);
    expect(rHouse.winners[0].planetId).toBe('mars');
    expect(rHouse.winners[0].maleficHousePenalty).toBe(0);
    expect(rHouse.contenders.find((c) => c.planetId === 'jupiter')!.maleficHousePenalty).toBe(-1);

    // Case 3: Combustion (-1) breaks tie
    const rCombust = computeStrongestDignifiedPlanets([
      makePlanet('jupiter', 70, 10, 5, true),   // Air in Air (+1), Combust (-1) -> final 5
      makePlanet('saturn', 280, 10, 5, false),  // Earth in Earth (+1), not combust -> final 6
    ]);
    expect(rCombust.stillTied).toBe(false);
    expect(rCombust.winners[0].planetId).toBe('saturn');
    expect(rCombust.contenders.find((c) => c.planetId === 'jupiter')!.combustPenalty).toBe(-1);

    // Case 4: Persistent tie returns ALL disputing planets
    const rTie = computeStrongestDignifiedPlanets([
      makePlanet('sun', 130, 10, 5, false),    // Fire in Fire (+1) -> final 6
      makePlanet('mars', 10, 1, 5, false),     // Fire in Fire (+1) -> final 6
    ]);
    expect(rTie.tieBreakerUsed).toBe(true);
    expect(rTie.stillTied).toBe(true);
    expect(rTie.winners).toHaveLength(2);
  });

  it('treats Uranus & Neptune as moving fixed stars (active only in conjunction/opposition to a classical planet)', async () => {
    const chart = await calculateChart(
      j2000Input,
      { ...DEFAULT_SETTINGS, outerPlanetMode: 'moving_stars', outerPlanetOrb: 2.0 },
      DEFAULT_FIXED_STARS
    );
    // In moving_stars mode, Uranus & Neptune are NOT in main classical planets list
    expect(chart.planets.some((p) => p.id === 'uranus' || p.id === 'neptune')).toBe(false);
    expect(chart.outerPlanetPositions).toHaveLength(2);
    // Verify active flag matches whether outerMovingStars has hits for that outer planet
    for (const op of chart.outerPlanetPositions) {
      const hasHit = chart.outerMovingStars.some((h) => h.planetId === op.id);
      expect(op.active).toBe(hasHit);
    }
  });

  it('generates automatic Solar Return with age, profected house, chronocrator & exact Sun return, plus Bonatti Mundane Year & TWK1 sharing', async () => {
    const natal = await calculateChart(j2000Input, DEFAULT_SETTINGS, DEFAULT_FIXED_STARS);
    const sr = await computeSolarReturn(natal, 2026, undefined, DEFAULT_FIXED_STARS);
    expect(sr.age).toBe(26);
    expect(sr.profectedHouse).toBe((26 % 12) + 1); // House 3
    expect(sr.chronocrator).toBeTruthy();
    expect(Math.abs(sr.returnSunPosition.longitude - sr.natalSunPosition.longitude)).toBeLessThan(0.001);

    // Guido Bonatti Mundane Year (0°00'00" Aries cast for Brasília, Brasil)
    const brasil = WORLD_CAPITALS.find((c) => c.country === 'Brasil')!;
    const bonatti = await computeBonattiMundaneYear(2026, brasil, DEFAULT_SETTINGS, DEFAULT_FIXED_STARS);
    const ingressSun = bonatti.ariesIngressChart.planets.find((p) => p.id === 'sun')!;
    const distFromZeroAries = Math.min(ingressSun.position.longitude, 360 - ingressSun.position.longitude);
    expect(distFromZeroAries).toBeLessThan(0.002);
    expect([3, 6, 12]).toContain(bonatti.validityMonths);
    expect(bonatti.requiredIngresses.length).toBeGreaterThanOrEqual(1);

    // Portable Profile-to-Profile Share Code round-trip
    const code = encodeChartShareCode(
      { name: 'Angelo', handle: '@angelo' },
      j2000Input,
      'Confira este mapa tradicional!'
    );
    expect(code.startsWith('TWK1:')).toBe(true);
    const decoded = decodeChartShareCode(code);
    expect(decoded.fromHandle).toBe('@angelo');
    expect(decoded.chartInput.name).toBe('J2000 Reference');
    expect(decoded.message).toBe('Confira este mapa tradicional!');

    // Offline nearest city matching & automatic startup chart input from device coordinates
    const nearest = findNearestOfflineCity(-22.91, -43.17);
    expect(nearest.city.name).toBe('Rio de Janeiro');
    expect(nearest.distanceKm).toBeLessThan(5);
    const liveInput = makeCurrentMomentChartInput({
      latitude: -22.91,
      longitude: -43.17,
      locationName: 'Rio de Janeiro, RJ — Brasil',
      timezone: 'America/Sao_Paulo',
      utcOffsetHours: -3,
      source: 'gps',
    });
    expect(liveInput.latitude).toBe(-22.91);
    expect(liveInput.longitude).toBe(-43.17);

    // Minute-level rectification stepping across midnight & year boundary
    const dec31 = { ...j2000Input, year: 2025, month: 12, day: 31, hour: 23, minute: 59, second: 0 };
    const nextMin = shiftChartMinutes(dec31, 1);
    expect(nextMin.year).toBe(2026);
    expect(nextMin.month).toBe(1);
    expect(nextMin.day).toBe(1);
    expect(nextMin.hour).toBe(0);
    expect(nextMin.minute).toBe(0);
    const prevMin = shiftChartMinutes(nextMin, -1);
    expect(prevMin.year).toBe(2025);
    expect(prevMin.hour).toBe(23);
    expect(prevMin.minute).toBe(59);

    // Traditional 5-Pillar Signed Calor/Umidez Temperament calculation (TWK weighted + customizable)
    expect(natal.temperament.pillars).toHaveLength(5);
    expect(natal.temperament.calorTotal).toBe(natal.temperament.totals.hot - natal.temperament.totals.cold);
    expect(natal.temperament.umidezTotal).toBe(natal.temperament.totals.moist - natal.temperament.totals.dry);
    const pctSum =
      natal.temperament.percentages.choleric +
      natal.temperament.percentages.sanguine +
      natal.temperament.percentages.melancholic +
      natal.temperament.percentages.phlegmatic;
    expect(pctSum).toBe(100);
    expect(natal.temperament.secondary).not.toBe(natal.temperament.primary);
    expect(natal.temperament.secondaryNamePt).toBeTruthy();

    // Exact User Example 1: Cancer ASC (phlegmatic: -2 calor, +2 umidez) + Mars in House 1 (choleric: +1 calor, -1 umidez) -> (-1 calor, +1 umidez)
    const cancerOnlyCfg = {
      ...DEFAULT_TEMPERAMENT_CONFIG,
      useAscendant: true,
      ascIncludeHouse1Planets: true,
      useAscRuler: false,
      useMoonPhase: false,
      useSunSeason: false,
      useStrongestPlanet: false,
    };
    const mockCancerMars = {
      ...natal,
      ascendant: toZodiacPosition(100), // 10° Cancer
      planets: natal.planets.map((p) => ({
        ...p,
        house: p.id === 'mars' ? 1 : 5,
      })),
    };
    const ex1 = computeTemperament(mockCancerMars, cancerOnlyCfg);
    expect(ex1.calorTotal).toBe(-1);
    expect(ex1.umidezTotal).toBe(1);
    expect(ex1.primary).toBe('phlegmatic');

    // Exact User Example 2: Cancer ASC + Mars & Moon in House 1 -> Mars (+1,-1) and Moon (-1,+1) cancel out -> (-2 calor, +2 umidez)
    const mockCancerMarsMoon = {
      ...natal,
      ascendant: toZodiacPosition(100), // 10° Cancer
      planets: natal.planets.map((p) => ({
        ...p,
        house: p.id === 'mars' || p.id === 'moon' ? 1 : 5,
      })),
    };
    const ex2 = computeTemperament(mockCancerMarsMoon, cancerOnlyCfg);
    expect(ex2.calorTotal).toBe(-2);
    expect(ex2.umidezTotal).toBe(2);
    expect(ex2.primary).toBe('phlegmatic');

    // Custom weights override test (e.g. majorWeight = 3, minorWeight = 1)
    const exCustom = computeTemperament(mockCancerMars, { ...cancerOnlyCfg, method: 'custom', majorWeight: 3, minorWeight: 1 });
    expect(exCustom.calorTotal).toBe(-2);
    expect(exCustom.umidezTotal).toBe(2);

    // All classic temperament formula presets compute cleanly, sum percentages to 100%,
    // and NEVER display a primary temperament with a lower percentage than another humor
    const assertConsistentTemperament = (rep: ReturnType<typeof computeTemperament>) => {
      const vals = [
        rep.percentages.choleric,
        rep.percentages.sanguine,
        rep.percentages.melancholic,
        rep.percentages.phlegmatic,
      ];
      expect(vals.reduce((a, b) => a + b, 0)).toBe(100);
      if (rep.primary !== 'balanced') {
        const primaryPct = rep.percentages[rep.primary];
        expect(primaryPct).toBe(Math.max(...vals));
        if (rep.secondary && rep.secondary !== 'balanced') {
          const secPct = rep.percentages[rep.secondary];
          const remaining = (['choleric', 'sanguine', 'melancholic', 'phlegmatic'] as const)
            .filter((k) => k !== rep.primary && k !== rep.secondary)
            .map((k) => rep.percentages[k]);
          expect(primaryPct).toBeGreaterThanOrEqual(secPct);
          expect(secPct).toBeGreaterThanOrEqual(Math.max(...remaining));
        }
      } else {
        expect(vals).toEqual([25, 25, 25, 25]);
      }
    };

    assertConsistentTemperament(ex1);
    assertConsistentTemperament(ex2);
    assertConsistentTemperament(exCustom);

    // Pure Cancer ASC only (100% phlegmatic, no secondary)
    const mockPureCancer = {
      ...natal,
      ascendant: toZodiacPosition(100),
      planets: natal.planets.map((p) => ({ ...p, house: 5 })),
    };
    const pureRes = computeTemperament(mockPureCancer, cancerOnlyCfg);
    expect(pureRes.primary).toBe('phlegmatic');
    expect(pureRes.percentages).toEqual({ choleric: 0, sanguine: 0, melancholic: 0, phlegmatic: 100 });
    expect(pureRes.secondary).toBeNull();

    // Exact User Example 3 (Averaging/capping light variables to <= 1 unit):
    // 4 light variables in House 1: 1 Phlegmatic (Moon -1,+1) + 1 Choleric (Mars +1,-1) + 2 Melancholic (Saturn -1,-1 & Mercury in Capricorn -1,-1).
    // Phlegmatic & Choleric cancel -> raw sum = (-2,-2) -> averaged/capped to (-1,-1)!
    // Combined with Cancer ASC (-2,+2) => Pillar total = (-3,+1).
    const mockFourMinors = {
      ...natal,
      ascendant: toZodiacPosition(100), // Cancer (-2, +2)
      planets: natal.planets.map((p) => {
        if (p.id === 'moon') return { ...p, house: 1 };   // Phlegmatic (-1, +1)
        if (p.id === 'mars') return { ...p, house: 1 };   // Choleric (+1, -1)
        if (p.id === 'saturn') return { ...p, house: 1 }; // Melancholic (-1, -1)
        if (p.id === 'mercury') return { ...p, house: 1, position: toZodiacPosition(280) }; // Capricorn (Earth -> Melancholic -1, -1 in TWK!)
        return { ...p, house: 5 };
      }),
    };
    const fourMinorsRes = computeTemperament(mockFourMinors, cancerOnlyCfg);
    expect(fourMinorsRes.pillars[0].minorSummary?.rawCalor).toBe(-2);
    expect(fourMinorsRes.pillars[0].minorSummary?.rawUmidez).toBe(-2);
    expect(fourMinorsRes.pillars[0].minorSummary?.effectiveCalor).toBe(-1);
    expect(fourMinorsRes.pillars[0].minorSummary?.effectiveUmidez).toBe(-1);
    expect(fourMinorsRes.pillars[0].minorSummary?.capped).toBe(true);
    expect(fourMinorsRes.calorTotal).toBe(-3);
    expect(fourMinorsRes.umidezTotal).toBe(1);
    assertConsistentTemperament(fourMinorsRes);

    // Mercury sign-based rule ONLY applies to TWK formula, NOT classical formulas (Lilly/etc.)
    const mockMercuryAriesOccidental = {
      ...natal,
      ascendant: toZodiacPosition(100), // Cancer (-2, +2)
      planets: natal.planets.map((p) => {
        if (p.id === 'mercury') {
          return {
            ...p,
            house: 1,
            position: toZodiacPosition(15), // Aries (Fire -> Choleric +1, -1 in TWK)
            accidental: p.accidental ? { ...p.accidental, oriental: false } : null, // Occidental -> Melancholic -1, -1 in Lilly
          };
        }
        return { ...p, house: 5 };
      }),
    };
    const mercTwk = computeTemperament(mockMercuryAriesOccidental, cancerOnlyCfg);
    const mercTwkFactor = mercTwk.pillars[0].factors.find((f) => f.source === 'Planeta na Casa 1')!;
    expect(mercTwkFactor.calor).toBe(1);   // Choleric (+1, -1) from Aries
    expect(mercTwkFactor.umidez).toBe(-1);

    const mercLilly = computeTemperament(mockMercuryAriesOccidental, { ...DEFAULT_TEMPERAMENT_CONFIG, method: 'lilly_classic' });
    const mercLillyFactor = mercLilly.pillars[0].factors.find((f) => f.source === 'Planeta na Casa 1')!;
    expect(mercLillyFactor.calor).toBe(-1);  // Melancholic (-1, -1) from occidental nature in Lilly
    expect(mercLillyFactor.umidez).toBe(-1);

    // Regression: opposite cancellation case across Lilly 1:1 count -> Primary ALWAYS has highest %
    const mockCancellation = {
      ...natal,
      ascendant: toZodiacPosition(65), // Gemini: Sanguine (+1, +1)
      planets: natal.planets.map((p) => {
        if (p.id === 'jupiter') return { ...p, house: 1 }; // Sanguine
        if (p.id === 'saturn') return { ...p, house: 1 };  // Melancholic
        if (p.id === 'mars') return { ...p, house: 1 };    // Choleric
        if (p.id === 'sun') return { ...p, house: 1 };     // Choleric
        return { ...p, house: 5 };
      }),
    };
    const cancelRes = computeTemperament(mockCancellation, { ...DEFAULT_TEMPERAMENT_CONFIG, method: 'lilly_classic' });
    assertConsistentTemperament(cancelRes);

    // Verify TWK excludes sextiles from secondary aspects, while including conjunction/opposition/square/trine
    const mockSextileVsTrine = {
      ...natal,
      ascendant: toZodiacPosition(150), // Virgo (-calor, -umidez)
      planets: natal.planets.map((p) => ({ ...p, house: 5 })),
      aspects: [
        {
          id: 'asp-sextile-test',
          pointA: 'sun',
          pointB: 'mars',
          labelA: 'Sol',
          labelB: 'Marte',
          glyphA: '☉',
          glyphB: '♂',
          type: 'sextile' as const,
          angle: 60,
          orb: 1.0,
          maxOrb: 6,
          applying: true,
          exactness: 0.9,
          reception: null,
          mutualReception: false,
          bySign: true,
        },
        {
          id: 'asp-trine-test',
          pointA: 'sun',
          pointB: 'jupiter',
          labelA: 'Sol',
          labelB: 'Júpiter',
          glyphA: '☉',
          glyphB: '♃',
          type: 'trine' as const,
          angle: 120,
          orb: 1.0,
          maxOrb: 8,
          applying: true,
          exactness: 0.9,
          reception: null,
          mutualReception: false,
          bySign: true,
        },
      ],
    };
    const sunOnlyCfg = {
      ...DEFAULT_TEMPERAMENT_CONFIG,
      useAscendant: false,
      useAscRuler: false,
      useMoonPhase: false,
      useSunSeason: true,
      sunIncludeSign: false,
      sunIncludeAspects: true,
      useStrongestPlanet: false,
    };
    const sextileTestRes = computeTemperament(mockSextileVsTrine, sunOnlyCfg);
    const sunAspectsUsed = sextileTestRes.pillars[0].factors.filter((f) => !f.isMajor);
    expect(sunAspectsUsed).toHaveLength(1);
    expect(sunAspectsUsed[0].detail).toContain('Júpiter'); // Trine included, Sextile excluded!

    // Verify TWK Equal (twk_equal) sets major variables to ±1 (e.g., Virgo ASC = -1 calor, -1 umidez)
    const virgoEqual = computeTemperament(mockSextileVsTrine, {
      ...cancerOnlyCfg,
      method: 'twk_equal',
      ascIncludeHouse1Planets: false,
    });
    expect(virgoEqual.calorTotal).toBe(-1);
    expect(virgoEqual.umidezTotal).toBe(-1);
    expect(virgoEqual.primary).toBe('melancholic');

    for (const method of ['twk_weighted', 'twk_equal', 'lilly_classic', 'greenbaum_ptolemy', 'frawley_applied', 'bonatti_medieval', 'zoller_medieval'] as const) {
      const rep = computeTemperament(natal, { ...DEFAULT_TEMPERAMENT_CONFIG, method });
      assertConsistentTemperament(rep);
      expect(rep.pillars.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('computes proportional Fixed Star orbs from Sirius (2.5°) to Terebellum (0.75°) and elects predominant star in multiple conjunctions', async () => {
    const sirius = DEFAULT_FIXED_STARS.find((s) => s.nome === 'Sirius')!;
    const terebellum = DEFAULT_FIXED_STARS.find((s) => s.nome === 'Terebellum')!;
    const spica = DEFAULT_FIXED_STARS.find((s) => s.nome === 'Spica')!;
    const copula = DEFAULT_FIXED_STARS.find((s) => s.nome === 'Copula')!;
    const spiculum = DEFAULT_FIXED_STARS.find((s) => s.nome === 'Spiculum')!;

    expect(DEFAULT_FIXED_STARS).toHaveLength(110);
    expect(terebellum).toBeDefined();
    expect(terebellum.starId).toBe('ω');
    expect(terebellum.constelacao).toBe('Sagittarius');
    expect(sirius.grauDeOrbe).toBe(2.5);
    expect(terebellum.grauDeOrbe).toBe(0.75);
    // Objects fainter than Terebellum (+4.70) are clamped to the 0.75° floor!
    expect(copula.grauDeOrbe).toBe(0.75);
    expect(spiculum.grauDeOrbe).toBe(0.75);
    expect(spica.grauDeOrbe).toBeGreaterThan(0.75);
    expect(spica.grauDeOrbe).toBeLessThan(2.5);
    expect(computeProportionalStarOrb(sirius.magnitude!)).toBe(2.5);
    expect(computeProportionalStarOrb(terebellum.magnitude!)).toBe(0.75);
    expect(computeProportionalStarOrb(8.4)).toBe(0.75);

    // Duplicate detection prevents adding the same star twice (name or Id + Constellation)
    expect(findDuplicateStar({ nome: 'SIRIUS', starId: 'α', constelacao: 'Canis Major' }, DEFAULT_FIXED_STARS)).toBeDefined();
    expect(findDuplicateStar({ nome: 'Outro Nome', starId: 'α', constelacao: 'Virgo' }, DEFAULT_FIXED_STARS)?.nome).toBe('Spica');
    const dedup = mergeUniqueStars(DEFAULT_FIXED_STARS, [
      { ...sirius, id: 'dup-1' },
      { id: 'new-1', nome: 'Estrela Teste Nova', starId: 'Z99', constelacao: 'Lyra', posicao: "Ari 1°00'", grauDeOrbe: 1.0 },
    ]);
    expect(dedup.addedCount).toBe(1);
    expect(dedup.skippedCount).toBe(1);

    // CSV & XLSX round-trip preserves Magnitude column
    const csvWithMag = fixedStarsToCsv([sirius, terebellum]);
    expect(csvWithMag).toContain('Magnitude');
    const parsedCsv = parseFixedStarsCsv(csvWithMag);
    expect(parsedCsv[0].magnitude).toBe(sirius.magnitude);
    expect(parsedCsv[1].magnitude).toBe(terebellum.magnitude);

    // Multiple conjunction predominance test: planet near Spica (Lib 24°12') & Arcturus (Lib 24°36')
    const base = await calculateChart(j2000Input, DEFAULT_SETTINGS, DEFAULT_FIXED_STARS);
    const planetAtSpica = base.planets.map((p) =>
      p.id === 'sun' ? { ...p, position: toZodiacPosition(204.22) } : p // Lib 24°13' (partile Spica)
    );
    const res1 = computeFixedStarConjunctions(
      DEFAULT_FIXED_STARS,
      planetAtSpica,
      base.cusps,
      base.parts,
      base.syzygy,
      2026,
      DEFAULT_SETTINGS
    );
    const sunConjs1 = res1.conjunctions.filter((c) => c.targetId === 'sun');
    expect(sunConjs1.length).toBeGreaterThanOrEqual(2);
    const winner1 = sunConjs1.find((c) => c.isPredominant)!;
    expect(winner1.star.nome).toBe('Spica');
    expect(sunConjs1.filter((c) => c.isPredominant)).toHaveLength(1);

    // Now place planet partile on Arcturus (Lib 24°36') -> Arcturus becomes predominant!
    const planetAtArcturus = base.planets.map((p) =>
      p.id === 'sun' ? { ...p, position: toZodiacPosition(204.60) } : p
    );
    const res2 = computeFixedStarConjunctions(
      DEFAULT_FIXED_STARS,
      planetAtArcturus,
      base.cusps,
      base.parts,
      base.syzygy,
      2026,
      DEFAULT_SETTINGS
    );
    const sunConjs2 = res2.conjunctions.filter((c) => c.targetId === 'sun');
    const winner2 = sunConjs2.find((c) => c.isPredominant)!;
    expect(winner2.star.nome).toBe('Arcturus');
  });

  it('visually drags Sun, Moon, and Ascendant to exact target degrees in real time', async () => {
    const swe = await getSwissEph();
    const base = await calculateChart(j2000Input, DEFAULT_SETTINGS, DEFAULT_FIXED_STARS);
    const sun = base.planets.find((p) => p.id === 'sun')!;
    const moon = base.planets.find((p) => p.id === 'moon')!;

    // Drag Sun forward by +1.0° -> Sun lands within 0.01° of startLon + 1° (~1 solar day)
    const sunDrag = solveTimeForBodyDrag(
      swe,
      base.input,
      base.jdUt,
      DEFAULT_SETTINGS,
      'sun',
      sun.position.longitude,
      sun.speedLon,
      1.0
    );
    const sunMoved = await calculateChart(sunDrag.input, DEFAULT_SETTINGS, DEFAULT_FIXED_STARS);
    const sunMovedLon = sunMoved.planets.find((p) => p.id === 'sun')!.position.longitude;
    expect(Math.abs(signedAngleDiff(norm360(sun.position.longitude + 1), sunMovedLon))).toBeLessThan(0.01);
    expect(sunDrag.deltaSeconds).toBeGreaterThan(80000);
    expect(sunDrag.deltaSeconds).toBeLessThan(92000);

    // Drag Sun full revolution (+360°) -> ~1 tropical year later, same Sun degree
    const sunYear = solveTimeForBodyDrag(
      swe,
      base.input,
      base.jdUt,
      DEFAULT_SETTINGS,
      'sun',
      sun.position.longitude,
      sun.speedLon,
      360
    );
    expect(sunYear.input.year).toBe(2000); // 2000 is leap year -> 365.2422 days from Jan 1 12:00 is Dec 31 17:48!
    const sunYearChart = await calculateChart(sunYear.input, DEFAULT_SETTINGS, DEFAULT_FIXED_STARS);
    const sunYearLon = sunYearChart.planets.find((p) => p.id === 'sun')!.position.longitude;
    expect(Math.abs(signedAngleDiff(sun.position.longitude, sunYearLon))).toBeLessThan(0.01);

    // Drag Moon forward by +1.0° -> Moon lands within 0.02° of startLon + 1° (~1h 50m)
    const moonDrag = solveTimeForBodyDrag(
      swe,
      base.input,
      base.jdUt,
      DEFAULT_SETTINGS,
      'moon',
      moon.position.longitude,
      moon.speedLon,
      1.0
    );
    const moonMoved = await calculateChart(moonDrag.input, DEFAULT_SETTINGS, DEFAULT_FIXED_STARS);
    const moonMovedLon = moonMoved.planets.find((p) => p.id === 'moon')!.position.longitude;
    expect(Math.abs(signedAngleDiff(norm360(moon.position.longitude + 1), moonMovedLon))).toBeLessThan(0.02);

    // Drag Ascendant forward by +1.0° -> ASC moves +1° (~4 minutes)
    const ascDrag = solveTimeForBodyDrag(
      swe,
      base.input,
      base.jdUt,
      DEFAULT_SETTINGS,
      'asc',
      base.ascendant.longitude,
      360.9856,
      1.0
    );
    const ascMoved = await calculateChart(ascDrag.input, DEFAULT_SETTINGS, DEFAULT_FIXED_STARS);
    expect(Math.abs(signedAngleDiff(norm360(base.ascendant.longitude + 1), ascMoved.ascendant.longitude))).toBeLessThan(0.05);
    expect(ascDrag.deltaSeconds).toBeGreaterThan(100);
    expect(ascDrag.deltaSeconds).toBeLessThan(450);

    expect(formatDeltaDurationPt(45)).toBe('+45s');
    expect(formatDeltaDurationPt(-3720)).toBe('−1h 02m');
  });

  it('compares 2+ charts traditionally (Lilly/Ptolemy), computes Medical Astrology & Critical Days, and loads Historical Database', async () => {
    const swe = await getSwissEph();
    const lillyEntry = HISTORICAL_DATABASE.find((x) => x.id === 'hist-lilly')!;
    const einsteinEntry = HISTORICAL_DATABASE.find((x) => x.id === 'hist-einstein')!;
    const independenceEntry = HISTORICAL_DATABASE.find((x) => x.id === 'evt-independencia-br')!;

    expect(HISTORICAL_DATABASE.filter((x) => x.kind === 'personality').length).toBeGreaterThanOrEqual(20);
    expect(HISTORICAL_DATABASE.filter((x) => x.kind === 'event').length).toBeGreaterThanOrEqual(10);
    expect(lillyEntry).toBeDefined();
    expect(einsteinEntry).toBeDefined();
    expect(independenceEntry).toBeDefined();

    const chA = await calculateChart(lillyEntry.input, DEFAULT_SETTINGS, DEFAULT_FIXED_STARS);
    const chB = await calculateChart(einsteinEntry.input, DEFAULT_SETTINGS, DEFAULT_FIXED_STARS);
    const chC = await calculateChart(independenceEntry.input, DEFAULT_SETTINGS, DEFAULT_FIXED_STARS);

    // Traditional Comparison (Noivos / Amizade / Multi-chart)
    const marriageRep = compareTraditionalCharts(chA, chB, 'marriage');
    expect(marriageRep.concordScore).toBeGreaterThanOrEqual(5);
    expect(marriageRep.concordScore).toBeLessThanOrEqual(99);
    expect(marriageRep.findings.length).toBeGreaterThan(0);
    expect(marriageRep.bInAHouses).toHaveLength(7);
    expect(marriageRep.aInBHouses).toHaveLength(7);

    const multi = computeMultiChartSummary([chA, chB, chC], 'friendship');
    expect(multi.chartCount).toBe(3);
    expect(multi.pairs).toHaveLength(3); // A×B, A×C, B×C

    // Traditional Medical Astrology & Decumbiture Critical Days
    const med = computeMedicalAstrology(chA, swe);
    expect(ZODIAC_MELOTHESIA).toHaveLength(12);
    expect(med.sensitiveAreas.length).toBeGreaterThan(0);
    expect(med.criticalDays).toHaveLength(8); // 45°, 90°, 135°, 180°, 225°, 270°, 315°, 360°
    expect(med.criticalDays[1].angleDeg).toBe(90);
    expect(med.criticalDays[3].angleDeg).toBe(180);
    expect(med.criticalDays[7].daysAfterStart).toBeGreaterThan(25);
    expect(med.criticalDays[7].daysAfterStart).toBeLessThan(30);
    expect(med.surgeryWarning.avoidBodyArea.length).toBeGreaterThan(3);
  });
});
