import { ASPECT_DEFS, CLASSICAL_PLANETS, DEFAULT_TEMPERAMENT_CONFIG, SIGNS } from './constants';
import { angularDistance, norm360 } from './math';
import { computeAlmutenFiguris } from './primaryDirections';
import type {
  CalculatedChart,
  ClassicalPlanetId,
  ElementType,
  TemperamentConfig,
  TemperamentFactor,
  TemperamentKind,
  TemperamentPillarSummary,
  TemperamentReport,
} from './types';

interface SignedHumor {
  calorSign: 1 | -1;  // +1 = Quente, -1 = Frio
  umidezSign: 1 | -1; // +1 = Úmido, -1 = Seco
  humorName: string;
}

export function elementToHumor(el: ElementType): SignedHumor {
  switch (el) {
    case 'fire':
      return { calorSign: 1, umidezSign: -1, humorName: 'Colérico (Fogo)' };
    case 'air':
      return { calorSign: 1, umidezSign: 1, humorName: 'Sanguíneo (Ar)' };
    case 'earth':
      return { calorSign: -1, umidezSign: -1, humorName: 'Melancólico (Terra)' };
    case 'water':
      return { calorSign: -1, umidezSign: 1, humorName: 'Fleumático (Água)' };
  }
}

export function planetToHumor(pid: ClassicalPlanetId, oriental: boolean): SignedHumor {
  switch (pid) {
    case 'sun':
      return { calorSign: 1, umidezSign: -1, humorName: 'Colérico (Fogo)' };
    case 'mars':
      return { calorSign: 1, umidezSign: -1, humorName: 'Colérico (Fogo)' };
    case 'jupiter':
      return { calorSign: 1, umidezSign: 1, humorName: 'Sanguíneo (Ar)' };
    case 'venus':
      return { calorSign: -1, umidezSign: 1, humorName: 'Fleumático (Água)' };
    case 'moon':
      return { calorSign: -1, umidezSign: 1, humorName: 'Fleumático (Água)' };
    case 'saturn':
      return { calorSign: -1, umidezSign: -1, humorName: 'Melancólico (Terra)' };
    case 'mercury':
      // Traditional Ptolemy / Lilly: Oriental = Air (Sanguine); Occidental = Earth (Melancholic)
      return oriental
        ? { calorSign: 1, umidezSign: 1, humorName: 'Sanguíneo (Mercúrio Oriental)' }
        : { calorSign: -1, umidezSign: -1, humorName: 'Melancólico (Mercúrio Ocidental)' };
  }
}

export function sunSeasonHumor(sunLon: number): { label: string; humor: SignedHumor } {
  const lon = norm360(sunLon);
  if (lon < 90) {
    return {
      label: 'Primavera (♈–♊ · Sanguínea)',
      humor: { calorSign: 1, umidezSign: 1, humorName: 'Sanguíneo (Primavera)' },
    };
  }
  if (lon < 180) {
    return {
      label: 'Verão (♋–♍ · Colérico)',
      humor: { calorSign: 1, umidezSign: -1, humorName: 'Colérico (Verão)' },
    };
  }
  if (lon < 270) {
    return {
      label: 'Outono (♎–♐ · Melancólico)',
      humor: { calorSign: -1, umidezSign: -1, humorName: 'Melancólico (Outono)' },
    };
  }
  return {
    label: 'Inverno (♑–♓ · Fleumático)',
    humor: { calorSign: -1, umidezSign: 1, humorName: 'Fleumático (Inverno)' },
  };
}

/**
 * Traditional 4 lunar phases:
 * 1ª Fase (0°–90° Nova → Crescente): Sanguínea (+calor, +umidez)
 * 2ª Fase (90°–180° Crescente → Cheia): Colérica (+calor, -umidez)
 * 3ª Fase (180°–270° Cheia → Minguante): Melancólica (-calor, -umidez)
 * 4ª Fase (270°–360° Minguante → Nova): Fleumática (-calor, +umidez)
 */
export function moonPhaseHumor(sunLon: number, moonLon: number): { label: string; humor: SignedHumor } {
  const elong = norm360(moonLon - sunLon);
  if (elong < 90) {
    return {
      label: '1ª Fase (Nova → Crescente · Sanguínea)',
      humor: { calorSign: 1, umidezSign: 1, humorName: 'Sanguíneo' },
    };
  }
  if (elong < 180) {
    return {
      label: '2ª Fase (Crescente → Cheia · Colérica)',
      humor: { calorSign: 1, umidezSign: -1, humorName: 'Colérico' },
    };
  }
  if (elong < 270) {
    return {
      label: '3ª Fase (Cheia → Minguante · Melancólica)',
      humor: { calorSign: -1, umidezSign: -1, humorName: 'Melancólico' },
    };
  }
  return {
    label: '4ª Fase (Minguante → Nova · Fleumática)',
    humor: { calorSign: -1, umidezSign: 1, humorName: 'Fleumático' },
  };
}

function buildFactor(
  pillar: string,
  source: string,
  detail: string,
  humor: SignedHumor,
  isMajor: boolean,
  weight: number
): TemperamentFactor {
  const calor = humor.calorSign * weight;
  const umidez = humor.umidezSign * weight;
  return {
    pillar,
    source,
    detail,
    isMajor,
    weight,
    calor,
    umidez,
    hot: calor > 0 ? calor : 0,
    cold: calor < 0 ? Math.abs(calor) : 0,
    moist: umidez > 0 ? umidez : 0,
    dry: umidez < 0 ? Math.abs(umidez) : 0,
  };
}

const TEMPERAMENT_META: Record<
  TemperamentKind,
  { namePt: string; elementPt: string; humorPt: string; color: string; description: string }
> = {
  choleric: {
    namePt: 'Colérico',
    elementPt: 'Fogo (Quente e Seco)',
    humorPt: 'Bile Amarela',
    color: '#e06c5c',
    description: 'Ativo, rápido, decidido, incisivo e voltado à ação direta e liderança.',
  },
  sanguine: {
    namePt: 'Sanguíneo',
    elementPt: 'Ar (Quente e Úmido)',
    humorPt: 'Sangue',
    color: '#64a8e8',
    description: 'Sociável, adaptável, otimista, comunicativo e expansivo.',
  },
  melancholic: {
    namePt: 'Melancólico',
    elementPt: 'Terra (Frio e Seco)',
    humorPt: 'Bile Negra',
    color: '#6cb87e',
    description: 'Analítico, cauteloso, perseverante, profundo e estruturado.',
  },
  phlegmatic: {
    namePt: 'Fleumático',
    elementPt: 'Água (Frio e Úmido)',
    humorPt: 'Fleuma',
    color: '#7c8be8',
    description: 'Calmo, receptivo, constante, diplomático e reflexivo.',
  },
  balanced: {
    namePt: 'Temperado (Equilibrado)',
    elementPt: 'Equilíbrio das Qualidades',
    humorPt: 'Mistura Harmônica',
    color: '#d4a853',
    description: 'Equilíbrio raro entre calor e umidez, com flexibilidade entre os humores.',
  },
};

function classifyFromBalance(calorTotal: number, umidezTotal: number) {
  let primary: TemperamentKind = 'balanced';
  let customName: string | null = null;

  if (calorTotal > 0 && umidezTotal < 0) {
    primary = 'choleric';
  } else if (calorTotal > 0 && umidezTotal > 0) {
    primary = 'sanguine';
  } else if (calorTotal < 0 && umidezTotal < 0) {
    primary = 'melancholic';
  } else if (calorTotal < 0 && umidezTotal > 0) {
    primary = 'phlegmatic';
  } else if (calorTotal === 0 && umidezTotal === 0) {
    primary = 'balanced';
  } else if (calorTotal === 0) {
    primary = umidezTotal > 0 ? 'sanguine' : 'melancholic';
    customName =
      umidezTotal > 0
        ? 'Úmido Temperado (Sanguíneo / Fleumático)'
        : 'Seco Temperado (Colérico / Melancólico)';
  } else {
    primary = calorTotal > 0 ? 'choleric' : 'melancholic';
    customName =
      calorTotal > 0
        ? 'Quente Temperado (Colérico / Sanguíneo)'
        : 'Frio Temperado (Melancólico / Fleumático)';
  }

  return { primary, customName, meta: TEMPERAMENT_META[primary] };
}

/**
 * Computes the Traditional Temperament using either:
 *  - 'twk_weighted' (Default 5-Pillar Signed Calor/Umidez Formula: Major ±2, Minor ±1):
 *      1. Ascendente (signo peso maior; planetas na Casa 1 peso menor)
 *      2. Regente do Ascendente (natureza do planeta peso maior; signo + planetas em aspecto peso menor)
 *      3. Fase da Lua (fase tradicional peso maior; signo da Lua + planetas em aspecto peso menor)
 *      4. Estação do Sol (estação peso maior; signo do Sol + planetas em aspecto peso menor)
 *      5. Planeta Mais Forte / Mais Bem Dignificado (humor do planeta peso maior; signo + planetas em aspecto peso menor)
 *  - 'lilly_classic' (Equal-weight 1:1 William Lilly / Bonatti tally with Almuten Figuris & ASC aspects)
 *  - 'custom' (User-customized weights & toggled pillars saved as account default!)
 */
export function computeTemperament(
  chart: CalculatedChart,
  configOverride?: TemperamentConfig
): TemperamentReport {
  const cfg: TemperamentConfig = {
    ...DEFAULT_TEMPERAMENT_CONFIG,
    ...(chart.settings.temperamentConfig ?? {}),
    ...(configOverride ?? {}),
  };

  const isLilly = cfg.method === 'lilly_classic';
  const majorW = isLilly ? 1 : Math.max(0.5, Number(cfg.majorWeight) || 2);
  const minorW = isLilly ? 1 : Math.max(0.25, Number(cfg.minorWeight) || 1);

  const sun = chart.planets.find((p) => p.id === 'sun')!;
  const moon = chart.planets.find((p) => p.id === 'moon')!;
  const ascSign = SIGNS[chart.ascendant.signIndex];
  const ascRulerId = ascSign.domicile;
  const ascRuler = chart.planets.find((p) => p.id === ascRulerId)!;
  const classical = chart.planets.filter((p) =>
    CLASSICAL_PLANETS.includes(p.id as ClassicalPlanetId)
  );

  const pillars: TemperamentPillarSummary[] = [];

  const addPillar = (id: string, title: string, list: TemperamentFactor[]) => {
    const calor = list.reduce((s, f) => s + f.calor, 0);
    const umidez = list.reduce((s, f) => s + f.umidez, 0);
    pillars.push({ id, title, calor, umidez, factors: list });
  };

  const getAspectingClassical = (targetId: ClassicalPlanetId) => {
    return chart.aspects
      .filter(
        (a) =>
          (a.pointA === targetId || a.pointB === targetId) &&
          CLASSICAL_PLANETS.includes(
            (a.pointA === targetId ? a.pointB : a.pointA) as ClassicalPlanetId
          )
      )
      .map((a) => {
        const otherId = (a.pointA === targetId ? a.pointB : a.pointA) as ClassicalPlanetId;
        const planet = chart.planets.find((p) => p.id === otherId)!;
        return { aspect: a, planet, otherId };
      })
      .filter((x) => Boolean(x.planet));
  };

  // === PILLAR 1: ASCENDANT ===
  if (isLilly || cfg.useAscendant) {
    const f: TemperamentFactor[] = [];
    const ascHumor = elementToHumor(ascSign.element);
    f.push(
      buildFactor(
        'Ascendente',
        'Signo do Ascendente',
        `${ascSign.glyph} ${ascSign.namePt} (${ascHumor.humorName})`,
        ascHumor,
        true,
        majorW
      )
    );

    if (isLilly || cfg.ascIncludeHouse1Planets) {
      const h1Planets = classical.filter((p) => p.house === 1);
      for (const p of h1Planets) {
        const h = planetToHumor(p.id as ClassicalPlanetId, Boolean(p.accidental?.oriental));
        f.push(
          buildFactor(
            'Ascendente',
            'Planeta na Casa 1',
            `${p.glyph} ${p.name} (${h.humorName})`,
            h,
            false,
            minorW
          )
        );
      }
    }

    if (isLilly) {
      const ptolemaicAngles = [0, 60, 90, 120, 180];
      for (const p of classical) {
        if (p.house === 1) continue;
        const dist = angularDistance(p.position.longitude, chart.ascendant.longitude);
        const hit = ptolemaicAngles.find((a) => Math.abs(dist - a) <= 6.0);
        if (hit !== undefined) {
          const h = planetToHumor(p.id as ClassicalPlanetId, Boolean(p.accidental?.oriental));
          f.push(
            buildFactor(
              'Ascendente',
              `Aspecto ao ASC (${hit}°)`,
              `${p.glyph} ${p.name} (${h.humorName})`,
              h,
              false,
              minorW
            )
          );
        }
      }
    }

    addPillar('ascendant', '1. Ascendente', f);
  }

  // === PILLAR 2: ASCENDANT RULER ===
  if (isLilly || cfg.useAscRuler) {
    const f: TemperamentFactor[] = [];
    const rulerHumor = planetToHumor(ascRulerId, Boolean(ascRuler.accidental?.oriental));
    f.push(
      buildFactor(
        'Regente do ASC',
        'Elemento do Regente',
        `${ascRuler.glyph} ${ascRuler.name} (${rulerHumor.humorName})`,
        rulerHumor,
        true,
        majorW
      )
    );

    if (isLilly || cfg.ascRulerIncludeSign) {
      const rSign = SIGNS[ascRuler.position.signIndex];
      const sh = elementToHumor(rSign.element);
      f.push(
        buildFactor(
          'Regente do ASC',
          'Signo do Regente',
          `${rSign.glyph} ${rSign.namePt} (${sh.humorName})`,
          sh,
          false,
          minorW
        )
      );
    }

    if (!isLilly && cfg.ascRulerIncludeAspects) {
      for (const { aspect, planet, otherId } of getAspectingClassical(ascRulerId)) {
        const ph = planetToHumor(otherId, Boolean(planet.accidental?.oriental));
        f.push(
          buildFactor(
            'Regente do ASC',
            `Aspecto ao Regente (${ASPECT_DEFS[aspect.type].glyph})`,
            `${planet.glyph} ${planet.name} (${ph.humorName})`,
            ph,
            false,
            minorW
          )
        );
      }
    }

    addPillar('asc_ruler', '2. Regente do Ascendente', f);
  }

  // === PILLAR 3: MOON PHASE ===
  if (isLilly || cfg.useMoonPhase) {
    const f: TemperamentFactor[] = [];
    const phase = moonPhaseHumor(sun.position.longitude, moon.position.longitude);
    f.push(
      buildFactor(
        'Fase da Lua',
        'Fase Lunar Tradicional',
        phase.label,
        phase.humor,
        true,
        majorW
      )
    );

    if (isLilly || cfg.moonIncludeSign) {
      const mSign = SIGNS[moon.position.signIndex];
      const mh = elementToHumor(mSign.element);
      f.push(
        buildFactor(
          'Fase da Lua',
          'Signo da Lua',
          `☽ em ${mSign.glyph} ${mSign.namePt} (${mh.humorName})`,
          mh,
          false,
          minorW
        )
      );
    }

    if (isLilly || cfg.moonIncludeAspects) {
      for (const { aspect, planet, otherId } of getAspectingClassical('moon')) {
        const ph = planetToHumor(otherId, Boolean(planet.accidental?.oriental));
        f.push(
          buildFactor(
            'Fase da Lua',
            `Aspecto à Lua (${ASPECT_DEFS[aspect.type].glyph})`,
            `${planet.glyph} ${planet.name} (${ph.humorName})`,
            ph,
            false,
            minorW
          )
        );
      }
    }

    addPillar('moon_phase', '3. Fase da Lua', f);
  }

  // === PILLAR 4: SOLAR SEASON ===
  if (isLilly || cfg.useSunSeason) {
    const f: TemperamentFactor[] = [];
    const season = sunSeasonHumor(sun.position.longitude);
    f.push(
      buildFactor(
        'Estação do Sol',
        'Estação do Ano',
        season.label,
        season.humor,
        true,
        majorW
      )
    );

    if (!isLilly && cfg.sunIncludeSign) {
      const sSign = SIGNS[sun.position.signIndex];
      const sh = elementToHumor(sSign.element);
      f.push(
        buildFactor(
          'Estação do Sol',
          'Signo do Sol',
          `☉ em ${sSign.glyph} ${sSign.namePt} (${sh.humorName})`,
          sh,
          false,
          minorW
        )
      );
    }

    if (!isLilly && cfg.sunIncludeAspects) {
      for (const { aspect, planet, otherId } of getAspectingClassical('sun')) {
        const ph = planetToHumor(otherId, Boolean(planet.accidental?.oriental));
        f.push(
          buildFactor(
            'Estação do Sol',
            `Aspecto ao Sol (${ASPECT_DEFS[aspect.type].glyph})`,
            `${planet.glyph} ${planet.name} (${ph.humorName})`,
            ph,
            false,
            minorW
          )
        );
      }
    }

    addPillar('sun_season', '4. Estação do Sol', f);
  }

  // === PILLAR 5: STRONGEST DIGNIFIED PLANET (OR ALMUTEN FIGURIS) ===
  if (isLilly || cfg.useStrongestPlanet) {
    const f: TemperamentFactor[] = [];
    const useAlmuten = isLilly || cfg.strongestUseAlmutenInstead;

    let strongestIds: ClassicalPlanetId[] = [];
    if (useAlmuten) {
      strongestIds = [computeAlmutenFiguris(chart).winner];
    } else if (chart.strongestPlanetReport?.winners?.length > 0) {
      strongestIds = chart.strongestPlanetReport.winners.map((w) => w.planetId);
    } else {
      strongestIds = [computeAlmutenFiguris(chart).winner];
    }

    // If tied between multiple strongest planets, share the pillar weight evenly or evaluate each cleanly
    const splitDivisor = strongestIds.length > 1 ? strongestIds.length : 1;
    const effMajor = Math.round((majorW / splitDivisor) * 100) / 100;
    const effMinor = Math.round((minorW / splitDivisor) * 100) / 100;

    for (const spId of strongestIds) {
      const sp = chart.planets.find((p) => p.id === spId);
      if (!sp) continue;
      const sh = planetToHumor(spId, Boolean(sp.accidental?.oriental));
      f.push(
        buildFactor(
          'Planeta Mais Forte',
          useAlmuten ? 'Almuten Figuris' : 'Humor do Planeta Mais Forte',
          `${sp.glyph} ${sp.name} (${sh.humorName})${splitDivisor > 1 ? ' · empate' : ''}`,
          sh,
          true,
          effMajor
        )
      );

      if (!isLilly && cfg.strongestIncludeSign) {
        const spSign = SIGNS[sp.position.signIndex];
        const signH = elementToHumor(spSign.element);
        f.push(
          buildFactor(
            'Planeta Mais Forte',
            `Signo de ${sp.name}`,
            `${spSign.glyph} ${spSign.namePt} (${signH.humorName})`,
            signH,
            false,
            effMinor
          )
        );
      }

      if (!isLilly && cfg.strongestIncludeAspects) {
        for (const { aspect, planet, otherId } of getAspectingClassical(spId)) {
          const ph = planetToHumor(otherId, Boolean(planet.accidental?.oriental));
          f.push(
            buildFactor(
              'Planeta Mais Forte',
              `Aspecto a ${sp.name} (${ASPECT_DEFS[aspect.type].glyph})`,
              `${planet.glyph} ${planet.name} (${ph.humorName})`,
              ph,
              false,
              effMinor
            )
          );
        }
      }
    }

    addPillar(
      'strongest_planet',
      useAlmuten ? '5. Senhor da Genitura (Almuten)' : '5. Planeta Mais Forte',
      f
    );
  }

  const factors = pillars.flatMap((p) => p.factors);
  const round2 = (n: number) => Math.round(n * 100) / 100;

  const calorTotal = round2(factors.reduce((s, f) => s + f.calor, 0));
  const umidezTotal = round2(factors.reduce((s, f) => s + f.umidez, 0));
  const hot = round2(factors.reduce((s, f) => s + f.hot, 0));
  const cold = round2(factors.reduce((s, f) => s + f.cold, 0));
  const moist = round2(factors.reduce((s, f) => s + f.moist, 0));
  const dry = round2(factors.reduce((s, f) => s + f.dry, 0));

  const { primary, customName, meta } = classifyFromBalance(calorTotal, umidezTotal);

  // Compute exact weighted share of each of the 4 humors (Colérico, Sanguíneo, Melancólico, Fleumático)
  const humorWeights = {
    choleric: 0,
    sanguine: 0,
    melancholic: 0,
    phlegmatic: 0,
  };
  for (const f of factors) {
    if (f.calor > 0 && f.umidez < 0) humorWeights.choleric += f.weight;
    else if (f.calor > 0 && f.umidez > 0) humorWeights.sanguine += f.weight;
    else if (f.calor < 0 && f.umidez < 0) humorWeights.melancholic += f.weight;
    else if (f.calor < 0 && f.umidez > 0) humorWeights.phlegmatic += f.weight;
  }

  const totalW =
    humorWeights.choleric +
    humorWeights.sanguine +
    humorWeights.melancholic +
    humorWeights.phlegmatic;

  // Largest-remainder rounding so the 4 percentages always sum cleanly to 100%
  const fourKeys = ['choleric', 'sanguine', 'melancholic', 'phlegmatic'] as const;
  const percentages = { choleric: 25, sanguine: 25, melancholic: 25, phlegmatic: 25 };
  if (totalW > 0) {
    const rawPcts = fourKeys.map((k) => {
      const exact = (humorWeights[k] / totalW) * 100;
      return { key: k, floor: Math.floor(exact), rem: exact - Math.floor(exact) };
    });
    let remSum = 100 - rawPcts.reduce((s, x) => s + x.floor, 0);
    const byRem = [...rawPcts].sort((a, b) => b.rem - a.rem);
    for (let i = 0; i < remSum; i++) {
      byRem[i % byRem.length].floor += 1;
    }
    for (const item of rawPcts) {
      percentages[item.key] = item.floor;
    }
  }

  // Determine Secondary Temperament (highest weighted humor other than Primary;
  // breaks ties by the stronger surviving net axis: Calor vs Umidez)
  const candidates = fourKeys
    .filter((k) => k !== primary && humorWeights[k] > 0)
    .sort((a, b) => {
      if (humorWeights[b] !== humorWeights[a]) return humorWeights[b] - humorWeights[a];
      // Tie-break by proximity to net Calor/Umidez vector
      const axisAffinity = (k: (typeof fourKeys)[number]) => {
        const cSign = k === 'choleric' || k === 'sanguine' ? 1 : -1;
        const uSign = k === 'sanguine' || k === 'phlegmatic' ? 1 : -1;
        return cSign * calorTotal + uSign * umidezTotal;
      };
      return axisAffinity(b) - axisAffinity(a);
    });

  const secondary: TemperamentKind | null = candidates[0] ?? null;
  const secondaryNamePt = secondary ? TEMPERAMENT_META[secondary].namePt : null;

  return {
    method: cfg.method,
    primary,
    secondary,
    namePt: customName ?? meta.namePt,
    secondaryNamePt,
    elementPt: meta.elementPt,
    humorPt: meta.humorPt,
    color: meta.color,
    description: meta.description,
    calorTotal,
    umidezTotal,
    percentages,
    humorWeights: {
      choleric: round2(humorWeights.choleric),
      sanguine: round2(humorWeights.sanguine),
      melancholic: round2(humorWeights.melancholic),
      phlegmatic: round2(humorWeights.phlegmatic),
    },
    totals: { hot, cold, moist, dry },
    thermalBalance: calorTotal,
    moistureBalance: umidezTotal,
    pillars,
    factors,
  };
}
