import { ASPECT_DEFS, CLASSICAL_PLANETS, PLANETS, SIGNS } from './constants';
import { angularDistance, norm360 } from './math';
import { computeAlmutenFiguris } from './primaryDirections';
import type {
  CalculatedChart,
  ClassicalPlanetId,
  ElementType,
  TemperamentFactor,
  TemperamentKind,
  TemperamentReport,
} from './types';

interface QualityCount {
  hot: number;
  cold: number;
  moist: number;
  dry: number;
}

function elementQualities(el: ElementType): QualityCount {
  switch (el) {
    case 'fire':
      return { hot: 1, cold: 0, moist: 0, dry: 1 };
    case 'air':
      return { hot: 1, cold: 0, moist: 1, dry: 0 };
    case 'earth':
      return { hot: 0, cold: 1, moist: 0, dry: 1 };
    case 'water':
      return { hot: 0, cold: 1, moist: 1, dry: 0 };
  }
}

function planetNaturalQualities(
  pid: ClassicalPlanetId,
  oriental: boolean
): QualityCount {
  switch (pid) {
    case 'sun':
      return { hot: 1, cold: 0, moist: 0, dry: 1 };
    case 'mars':
      return { hot: 1, cold: 0, moist: 0, dry: 1 };
    case 'jupiter':
      return { hot: 1, cold: 0, moist: 1, dry: 0 };
    case 'venus':
      return { hot: 0, cold: 1, moist: 1, dry: 0 };
    case 'moon':
      return { hot: 0, cold: 1, moist: 1, dry: 0 };
    case 'saturn':
      return { hot: 0, cold: 1, moist: 0, dry: 1 };
    case 'mercury':
      // Lilly / Ptolemy: Mercury oriental tends Hot & Moist (Air); occidental tends Cold & Dry (Earth)
      return oriental
        ? { hot: 1, cold: 0, moist: 1, dry: 0 }
        : { hot: 0, cold: 1, moist: 0, dry: 1 };
  }
}

function sunSeasonQualities(sunLon: number): { label: string; q: QualityCount } {
  const lon = norm360(sunLon);
  if (lon < 90) {
    return { label: 'Primavera Tropical (♈–♊)', q: { hot: 1, cold: 0, moist: 1, dry: 0 } };
  }
  if (lon < 180) {
    return { label: 'Verão Tropical (♋–♍)', q: { hot: 1, cold: 0, moist: 0, dry: 1 } };
  }
  if (lon < 270) {
    return { label: 'Outono Tropical (♎–♐)', q: { hot: 0, cold: 1, moist: 0, dry: 1 } };
  }
  return { label: 'Inverno Tropical (♑–♓)', q: { hot: 0, cold: 1, moist: 1, dry: 0 } };
}

function moonPhaseQualities(sunLon: number, moonLon: number): { label: string; q: QualityCount } {
  const elong = norm360(moonLon - sunLon);
  if (elong < 90) {
    return { label: '1º Quarto (Nova → Crescente)', q: { hot: 1, cold: 0, moist: 1, dry: 0 } };
  }
  if (elong < 180) {
    return { label: '2º Quarto (Crescente → Cheia)', q: { hot: 1, cold: 0, moist: 0, dry: 1 } };
  }
  if (elong < 270) {
    return { label: '3º Quarto (Cheia → Minguante)', q: { hot: 0, cold: 1, moist: 0, dry: 1 } };
  }
  return { label: '4º Quarto (Minguante → Nova)', q: { hot: 0, cold: 1, moist: 1, dry: 0 } };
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
    description: 'Equilíbrio raro entre as qualidades primárias, com flexibilidade entre humores.',
  },
};

/**
 * Computes the Traditional Natal Temperament (William Lilly — Christian Astrology / Bonatti / Zoller / Frawley):
 * 1. Ascendant Sign
 * 2. Ascendant Ruler (its sign + natural qualities)
 * 3. Planets in 1st House or closely aspecting the Ascendant (within 6°)
 * 4. Moon's Sign
 * 5. Moon's Phase Quarter (1st=Hot/Moist, 2nd=Hot/Dry, 3rd=Cold/Dry, 4th=Cold/Moist)
 * 6. Planets aspecting the Moon
 * 7. Solar Season (Tropical Quarter)
 * 8. Lord of the Geniture (Almuten Figuris — nature & sign)
 */
export function computeTemperament(chart: CalculatedChart): TemperamentReport {
  const factors: TemperamentFactor[] = [];

  const pushFactor = (source: string, detail: string, q: QualityCount) => {
    factors.push({ source, detail, ...q });
  };

  const sun = chart.planets.find((p) => p.id === 'sun')!;
  const moon = chart.planets.find((p) => p.id === 'moon')!;
  const ascSign = SIGNS[chart.ascendant.signIndex];
  const ascRulerId = ascSign.domicile;
  const ascRuler = chart.planets.find((p) => p.id === ascRulerId)!;

  // 1. Ascendant Sign
  pushFactor(
    'Signo do Ascendente',
    `${ascSign.glyph} ${ascSign.namePt}`,
    elementQualities(ascSign.element)
  );

  // 2. Ascendant Ruler (Sign & Planet nature)
  const ascRulerSign = SIGNS[ascRuler.position.signIndex];
  pushFactor(
    'Regente do ASC (Signo)',
    `${ascRuler.glyph} ${ascRuler.name} em ${ascRulerSign.glyph} ${ascRulerSign.namePt}`,
    elementQualities(ascRulerSign.element)
  );
  pushFactor(
    'Regente do ASC (Natureza)',
    `${ascRuler.glyph} ${ascRuler.name}`,
    planetNaturalQualities(ascRulerId, Boolean(ascRuler.accidental?.oriental))
  );

  // 3. Classical planets in 1st house or closely aspecting the Ascendant (within 6°)
  const classical = chart.planets.filter((p) =>
    CLASSICAL_PLANETS.includes(p.id as ClassicalPlanetId)
  );
  const ptolemaicAngles = [0, 60, 90, 120, 180];
  for (const p of classical) {
    if (p.id === ascRulerId) continue; // already counted
    const dist = angularDistance(p.position.longitude, chart.ascendant.longitude);
    const inH1 = p.house === 1;
    const hitAngle = ptolemaicAngles.find((a) => Math.abs(dist - a) <= 6.0);
    if (inH1 || hitAngle !== undefined) {
      const reason = inH1
        ? `${p.glyph} ${p.name} na Casa 1`
        : `${p.glyph} ${p.name} (${hitAngle}°) ao ASC`;
      pushFactor(
        'Aspecto / Presença no ASC',
        reason,
        planetNaturalQualities(p.id as ClassicalPlanetId, Boolean(p.accidental?.oriental))
      );
    }
  }

  // 4. Moon's Sign
  const moonSign = SIGNS[moon.position.signIndex];
  pushFactor(
    'Signo da Lua',
    `☽ em ${moonSign.glyph} ${moonSign.namePt}`,
    elementQualities(moonSign.element)
  );

  // 5. Moon's Phase Quarter
  const phase = moonPhaseQualities(sun.position.longitude, moon.position.longitude);
  pushFactor('Fase da Lua', phase.label, phase.q);

  // 6. Classical planets aspecting the Moon
  const moonAspects = chart.aspects.filter(
    (a) =>
      (a.pointA === 'moon' || a.pointB === 'moon') &&
      CLASSICAL_PLANETS.includes((a.pointA === 'moon' ? a.pointB : a.pointA) as ClassicalPlanetId)
  );
  for (const asp of moonAspects) {
    const otherId = (asp.pointA === 'moon' ? asp.pointB : asp.pointA) as ClassicalPlanetId;
    const other = chart.planets.find((p) => p.id === otherId);
    if (!other) continue;
    pushFactor(
      'Aspecto à Lua',
      `${other.glyph} ${other.name} ${ASPECT_DEFS[asp.type].glyph} ☽`,
      planetNaturalQualities(otherId, Boolean(other.accidental?.oriental))
    );
  }

  // 7. Solar Season
  const season = sunSeasonQualities(sun.position.longitude);
  pushFactor('Estação Solar', season.label, season.q);

  // 8. Lord of the Geniture (Almuten Figuris)
  const almuten = computeAlmutenFiguris(chart);
  const lord = chart.planets.find((p) => p.id === almuten.winner)!;
  const lordSign = SIGNS[lord.position.signIndex];
  pushFactor(
    'Senhor da Genitura (Almuten)',
    `${lord.glyph} ${lord.name} em ${lordSign.glyph} ${lordSign.namePt}`,
    planetNaturalQualities(almuten.winner, Boolean(lord.accidental?.oriental))
  );

  // Totals
  let hot = 0;
  let cold = 0;
  let moist = 0;
  let dry = 0;
  for (const f of factors) {
    hot += f.hot;
    cold += f.cold;
    moist += f.moist;
    dry += f.dry;
  }

  const thermalBalance = hot - cold; // >0 Hot, <0 Cold
  const moistureBalance = moist - dry; // >0 Moist, <0 Dry

  let primary: TemperamentKind = 'balanced';
  let secondaryLabel: string | null = null;

  if (thermalBalance > 0 && moistureBalance < 0) {
    primary = 'choleric';
  } else if (thermalBalance > 0 && moistureBalance > 0) {
    primary = 'sanguine';
  } else if (thermalBalance < 0 && moistureBalance < 0) {
    primary = 'melancholic';
  } else if (thermalBalance < 0 && moistureBalance > 0) {
    primary = 'phlegmatic';
  } else if (thermalBalance === 0 && moistureBalance === 0) {
    primary = 'balanced';
  } else if (thermalBalance === 0) {
    // Tied on Hot/Cold, decided on Moist/Dry
    primary = moistureBalance > 0 ? 'sanguine' : 'melancholic';
    secondaryLabel =
      moistureBalance > 0
        ? 'Misto Úmido (Sanguíneo / Fleumático)'
        : 'Misto Seco (Colérico / Melancólico)';
  } else {
    // Tied on Moist/Dry, decided on Hot/Cold
    primary = thermalBalance > 0 ? 'choleric' : 'melancholic';
    secondaryLabel =
      thermalBalance > 0
        ? 'Misto Quente (Colérico / Sanguíneo)'
        : 'Misto Frio (Melancólico / Fleumático)';
  }

  const meta = TEMPERAMENT_META[primary];

  return {
    primary,
    namePt: secondaryLabel ?? meta.namePt,
    elementPt: meta.elementPt,
    humorPt: meta.humorPt,
    color: meta.color,
    description: meta.description,
    totals: { hot, cold, moist, dry },
    thermalBalance,
    moistureBalance,
    factors,
  };
}
