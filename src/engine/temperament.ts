import { ASPECT_DEFS, CLASSICAL_PLANETS, DEFAULT_TEMPERAMENT_CONFIG, SIGNS } from './constants';
import { computeAlmutenOfDegree, getTriplicityRulers } from './dignities';
import { angularDistance, norm360 } from './math';
import { computeAlmutenFiguris } from './primaryDirections';
import type {
  AspectType,
  CalculatedChart,
  ClassicalPlanetId,
  ElementType,
  TemperamentConfig,
  TemperamentFactor,
  TemperamentKind,
  TemperamentMethodId,
  TemperamentPillarSummary,
  TemperamentReport,
} from './types';

/** Aspects considered in TWK secondary variables (excludes sextiles) */
const TWK_SECONDARY_ASPECTS: readonly AspectType[] = [
  'conjunction',
  'opposition',
  'square',
  'trine',
];

export const TEMPERAMENT_METHODS: Array<{
  id: TemperamentMethodId;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'twk_weighted',
    label: 'Fórmula TWK — 5 Pilares (Principais ±2 / Secundárias ≤ ±1)',
    shortLabel: 'TWK (±2 / ≤±1)',
    description: 'Ascendente, Regente, Fase Lunar, Estação do Sol e Planeta Mais Forte: principais ±2, secundárias em média até ±1 (sem sextis; Mercúrio pelo signo).',
  },
  {
    id: 'twk_equal',
    label: 'Fórmula TWK — 5 Pilares Equilibrados (Principais ±1 / Secundárias ≤ ±1)',
    shortLabel: 'TWK (±1 / ≤±1)',
    description: 'Mesmos 5 pilares do TWK, porém reduzindo as variáveis principais de ±2 para ±1 unidade (ex.: ASC Virgem = −1 calor, −1 umidez; sem sextis; Mercúrio pelo signo).',
  },
  {
    id: 'lilly_classic',
    label: 'William Lilly (Christian Astrology, 1647)',
    shortLabel: 'William Lilly',
    description: 'Contagem clássica 1:1 com ASC, Regente, Casa 1/aspectos ao ASC, Lua, Fase Lunar, Estação e Almuten Figuris.',
  },
  {
    id: 'greenbaum_ptolemy',
    label: 'Ptolomeu / Dorian Greenbaum (Com Fases Solares)',
    shortLabel: 'Ptolomeu / Greenbaum',
    description: 'Inclui modificação dos planetas pela fase solar (orientalidade/ocidentalidade), ASC, Lua, Estação e Senhor da Genitura.',
  },
  {
    id: 'frawley_applied',
    label: 'John Frawley (The Real Astrology Applied)',
    shortLabel: 'John Frawley',
    description: 'Foco enxuto nos 4 núcleos: Ascendente + Casa 1, Regente do ASC, Lua (signo/fase/aspectos ≤ 5°) e Sol (estação/signo).',
  },
  {
    id: 'bonatti_medieval',
    label: 'Guido Bonatti / Ibn Ezra (Medieval)',
    shortLabel: 'Bonatti / Ibn Ezra',
    description: 'Considera ASC + Regente de Triplicidade do ASC pela seita, Regente, Lua, Estação, Almuten do ASC e Almuten Figuris.',
  },
  {
    id: 'zoller_medieval',
    label: 'Robert Zoller (Ponderado Medieval)',
    shortLabel: 'Robert Zoller',
    description: 'Peso 2 para Ascendente, Regente, Fase Lunar e Almuten Figuris; peso 1 para signos, Casa 1, Estação e aspectos à Lua.',
  },
  {
    id: 'consensus_median',
    label: 'Consenso / Mediana (Exclui Métodos Contrários à Maioria)',
    shortLabel: 'Mediana (Maioria)',
    description: 'Compara todos os 7 métodos tradicionais, exclui em cada eixo (Calor / Umidez) os métodos contrários à maioria e tira a mediana dos aceitos.',
  },
  {
    id: 'custom',
    label: 'Fórmula Personalizada (Seus Pesos)',
    shortLabel: 'Personalizada',
    description: 'Personalize livremente pesos e pilares e salve como padrão da sua conta.',
  },
];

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
      return oriental
        ? { calorSign: 1, umidezSign: 1, humorName: 'Sanguíneo (Mercúrio Oriental)' }
        : { calorSign: -1, umidezSign: -1, humorName: 'Melancólico (Mercúrio Ocidental)' };
  }
}

/**
 * Exclusive to the TWK 5-Pillar formula:
 * Mercury takes the temperament (element) of the zodiac sign it occupies.
 * Classical textbook formulas (Lilly, Greenbaum, Frawley, Bonatti, Zoller) keep
 * their own historical rule via planetToHumor / planetPhaseModifiedHumor.
 */
function twkPlanetToHumor(
  pid: ClassicalPlanetId,
  signIndex: number,
  oriental: boolean
): SignedHumor {
  if (pid === 'mercury') {
    const mSign = SIGNS[signIndex];
    const h = elementToHumor(mSign.element);
    const shortHumor = h.humorName.split(' (')[0];
    return {
      calorSign: h.calorSign,
      umidezSign: h.umidezSign,
      humorName: `${shortHumor} · signo ${mSign.glyph} ${mSign.namePt}`,
    };
  }
  return planetToHumor(pid, oriental);
}

/**
 * Ptolemaic / Greenbaum solar-phase temperament modification for planets:
 * - Oriental (rising before Sun) adds moisture/warmth to Saturn/Jupiter/Mars;
 * - Occidental (setting after Sun) adds dryness/coldness to superior planets and moisture to inferior planets.
 */
export function planetPhaseModifiedHumor(
  pid: ClassicalPlanetId,
  oriental: boolean
): SignedHumor {
  switch (pid) {
    case 'saturn':
      return oriental
        ? { calorSign: -1, umidezSign: 1, humorName: 'Fleumático (♄ Oriental: Frio e Úmido)' }
        : { calorSign: -1, umidezSign: -1, humorName: 'Melancólico (♄ Ocidental: Frio e Seco)' };
    case 'jupiter':
      return oriental
        ? { calorSign: 1, umidezSign: 1, humorName: 'Sanguíneo (♃ Oriental: Quente e Úmido)' }
        : { calorSign: 1, umidezSign: -1, humorName: 'Colérico (♃ Ocidental: Quente e mais Seco)' };
    case 'mars':
      return oriental
        ? { calorSign: 1, umidezSign: -1, humorName: 'Colérico (♂ Oriental: Quente e Seco)' }
        : { calorSign: 1, umidezSign: -1, humorName: 'Colérico (♂ Ocidental: Seco e Quente)' };
    case 'venus':
      return oriental
        ? { calorSign: 1, umidezSign: 1, humorName: 'Sanguíneo (♀ Oriental: Quente e Úmido)' }
        : { calorSign: -1, umidezSign: 1, humorName: 'Fleumático (♀ Ocidental: Frio e Úmido)' };
    case 'mercury':
      return oriental
        ? { calorSign: 1, umidezSign: 1, humorName: 'Sanguíneo (☿ Oriental)' }
        : { calorSign: -1, umidezSign: -1, humorName: 'Melancólico (☿ Ocidental)' };
    case 'sun':
      return { calorSign: 1, umidezSign: -1, humorName: 'Colérico (☉ Solar)' };
    case 'moon':
      return { calorSign: -1, umidezSign: 1, humorName: 'Fleumático (☽ Lunar)' };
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

type FourTemperamentKey = 'choleric' | 'sanguine' | 'melancholic' | 'phlegmatic';

function classifyFromBalance(
  calorTotal: number,
  umidezTotal: number,
  humorWeights: Record<FourTemperamentKey, number>
) {
  let primary: TemperamentKind = 'balanced';
  let customName: string | null = null;
  let isAxisTie = false;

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
    isAxisTie = true;
    if (umidezTotal > 0) {
      const phlegLeads = humorWeights.phlegmatic > humorWeights.sanguine;
      primary = phlegLeads ? 'phlegmatic' : 'sanguine';
      customName = phlegLeads
        ? 'Úmido Temperado (Fleumático / Sanguíneo)'
        : 'Úmido Temperado (Sanguíneo / Fleumático)';
    } else {
      const cholLeads = humorWeights.choleric >= humorWeights.melancholic;
      primary = cholLeads ? 'choleric' : 'melancholic';
      customName = cholLeads
        ? 'Seco Temperado (Colérico / Melancólico)'
        : 'Seco Temperado (Melancólico / Colérico)';
    }
  } else {
    isAxisTie = true;
    if (calorTotal > 0) {
      const sangLeads = humorWeights.sanguine > humorWeights.choleric;
      primary = sangLeads ? 'sanguine' : 'choleric';
      customName = sangLeads
        ? 'Quente Temperado (Sanguíneo / Colérico)'
        : 'Quente Temperado (Colérico / Sanguíneo)';
    } else {
      const phlegLeads = humorWeights.phlegmatic > humorWeights.melancholic;
      primary = phlegLeads ? 'phlegmatic' : 'melancholic';
      customName = phlegLeads
        ? 'Frio Temperado (Fleumático / Melancólico)'
        : 'Frio Temperado (Melancólico / Fleumático)';
    }
  }

  return { primary, customName, isAxisTie, meta: TEMPERAMENT_META[primary] };
}

function medianValue(nums: number[]): number {
  if (nums.length === 0) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export const CORE_TEMPERAMENT_METHOD_IDS: readonly TemperamentMethodId[] = [
  'twk_weighted',
  'twk_equal',
  'lilly_classic',
  'greenbaum_ptolemy',
  'frawley_applied',
  'bonatti_medieval',
  'zoller_medieval',
];

function computeConsensusTemperament(
  chart: CalculatedChart,
  cfg: TemperamentConfig
): TemperamentReport {
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const runs = CORE_TEMPERAMENT_METHOD_IDS.map((mId) => {
    const rep = computeTemperament(chart, { ...cfg, method: mId });
    const tSum = rep.totals.hot + rep.totals.cold;
    const mSum = rep.totals.moist + rep.totals.dry;
    const calorNorm = tSum > 0 ? rep.calorTotal / tSum : 0;
    const umidezNorm = mSum > 0 ? rep.umidezTotal / mSum : 0;
    const shortLabel = TEMPERAMENT_METHODS.find((m) => m.id === mId)?.shortLabel ?? mId;
    return { mId, shortLabel, rep, calorNorm, umidezNorm };
  });

  const calorPos = runs.filter((r) => r.calorNorm > 1e-6).length;
  const calorNeg = runs.filter((r) => r.calorNorm < -1e-6).length;
  const calorMajoritySign: 1 | -1 | 0 = calorPos > calorNeg ? 1 : calorNeg > calorPos ? -1 : 0;

  const umidezPos = runs.filter((r) => r.umidezNorm > 1e-6).length;
  const umidezNeg = runs.filter((r) => r.umidezNorm < -1e-6).length;
  const umidezMajoritySign: 1 | -1 | 0 = umidezPos > umidezNeg ? 1 : umidezNeg > umidezPos ? -1 : 0;

  const methodsEvaluated = runs.map((r) => {
    const calorStatus: 'accepted' | 'outlier' | 'neutral' =
      Math.abs(r.calorNorm) <= 1e-6
        ? 'neutral'
        : calorMajoritySign === 0 || Math.sign(r.calorNorm) === calorMajoritySign
          ? 'accepted'
          : 'outlier';
    const umidezStatus: 'accepted' | 'outlier' | 'neutral' =
      Math.abs(r.umidezNorm) <= 1e-6
        ? 'neutral'
        : umidezMajoritySign === 0 || Math.sign(r.umidezNorm) === umidezMajoritySign
          ? 'accepted'
          : 'outlier';
    return {
      methodId: r.mId,
      shortLabel: r.shortLabel,
      primary: r.rep.primary,
      primaryNamePt: r.rep.namePt,
      calorTotal: r.rep.calorTotal,
      umidezTotal: r.rep.umidezTotal,
      calorNorm: round2(r.calorNorm),
      umidezNorm: round2(r.umidezNorm),
      calorStatus,
      umidezStatus,
    };
  });

  const acceptedCalorVals = runs
    .filter((_, idx) => methodsEvaluated[idx].calorStatus === 'accepted')
    .map((r) => r.calorNorm);
  const acceptedUmidezVals = runs
    .filter((_, idx) => methodsEvaluated[idx].umidezStatus === 'accepted')
    .map((r) => r.umidezNorm);

  const calorMedianNorm = medianValue(acceptedCalorVals);
  const umidezMedianNorm = medianValue(acceptedUmidezVals);

  // Scale normalized median (-1..+1) onto readable (-4..+4) units
  const calorTotal = round2(calorMedianNorm * 4);
  const umidezTotal = round2(umidezMedianNorm * 4);

  const pHot = Math.max(0, Math.min(1, (1 + calorMedianNorm) / 2));
  const pCold = 1 - pHot;
  const pMoist = Math.max(0, Math.min(1, (1 + umidezMedianNorm) / 2));
  const pDry = 1 - pMoist;

  const exactScores: Record<FourTemperamentKey, number> = {
    choleric: pHot * pDry * 100,
    sanguine: pHot * pMoist * 100,
    melancholic: pCold * pDry * 100,
    phlegmatic: pCold * pMoist * 100,
  };

  const humorWeights: Record<FourTemperamentKey, number> = {
    choleric: runs.filter((r) => r.rep.primary === 'choleric').length,
    sanguine: runs.filter((r) => r.rep.primary === 'sanguine').length,
    melancholic: runs.filter((r) => r.rep.primary === 'melancholic').length,
    phlegmatic: runs.filter((r) => r.rep.primary === 'phlegmatic').length,
  };

  const { primary, customName, isAxisTie, meta } = classifyFromBalance(
    calorTotal,
    umidezTotal,
    humorWeights
  );

  const fourKeys: readonly FourTemperamentKey[] = ['choleric', 'sanguine', 'melancholic', 'phlegmatic'];
  const percentages: Record<FourTemperamentKey, number> = {
    choleric: 25,
    sanguine: 25,
    melancholic: 25,
    phlegmatic: 25,
  };
  const rawPcts = fourKeys.map((key) => ({
    key,
    exact: exactScores[key],
    floor: Math.floor(exactScores[key]),
    rem: exactScores[key] - Math.floor(exactScores[key]),
  }));
  const remSum = 100 - rawPcts.reduce((s, x) => s + x.floor, 0);
  const byRem = [...rawPcts].sort((a, b) => b.rem - a.rem || b.exact - a.exact);
  for (let i = 0; i < remSum; i++) byRem[i % byRem.length].floor += 1;
  for (const item of rawPcts) percentages[item.key] = item.floor;

  let secondary: TemperamentKind | null = null;
  let secondaryNamePt: string | null = null;
  if (primary !== 'balanced' && !isAxisTie) {
    const others = fourKeys
      .filter((k) => k !== primary && exactScores[k] > 1e-9)
      .sort((a, b) => exactScores[b] - exactScores[a] || humorWeights[b] - humorWeights[a]);
    if (others.length > 0) {
      secondary = others[0];
      secondaryNamePt = TEMPERAMENT_META[others[0]].namePt;
    }
  }

  const calorAcceptedCount = methodsEvaluated.filter((m) => m.calorStatus === 'accepted').length;
  const calorExcludedCount = methodsEvaluated.filter((m) => m.calorStatus === 'outlier').length;
  const umidezAcceptedCount = methodsEvaluated.filter((m) => m.umidezStatus === 'accepted').length;
  const umidezExcludedCount = methodsEvaluated.filter((m) => m.umidezStatus === 'outlier').length;

  const pillars: TemperamentPillarSummary[] = [
    {
      id: 'consensus',
      title: `Consenso dos 7 Métodos (Calor: ${calorAcceptedCount}✓/${calorExcludedCount}✕ · Umidez: ${umidezAcceptedCount}✓/${umidezExcludedCount}✕)`,
      calor: calorTotal,
      umidez: umidezTotal,
      factors: methodsEvaluated.map((m) => {
        const c = round2(m.calorNorm * 4);
        const u = round2(m.umidezNorm * 4);
        return {
          pillar: 'Consenso',
          source: m.shortLabel,
          detail: `${m.primaryNamePt} [C:${m.calorStatus === 'outlier' ? 'excl.' : '✓'} U:${m.umidezStatus === 'outlier' ? 'excl.' : '✓'}]`,
          calor: c,
          umidez: u,
          hot: c > 0 ? c : 0,
          cold: c < 0 ? -c : 0,
          moist: u > 0 ? u : 0,
          dry: u < 0 ? -u : 0,
          weight: 1,
          isMajor: m.calorStatus === 'accepted' && m.umidezStatus === 'accepted',
        };
      }),
    },
  ];

  return {
    method: 'consensus_median',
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
    humorWeights,
    totals: {
      hot: round2(pHot * 4),
      cold: round2(pCold * 4),
      moist: round2(pMoist * 4),
      dry: round2(pDry * 4),
    },
    thermalBalance: calorTotal,
    moistureBalance: umidezTotal,
    pillars,
    factors: pillars[0].factors,
    consensus: {
      methodsEvaluated,
      calorMajoritySign,
      umidezMajoritySign,
      calorAcceptedCount,
      calorExcludedCount,
      umidezAcceptedCount,
      umidezExcludedCount,
      calorMedian: round2(calorMedianNorm * 4),
      umidezMedian: round2(umidezMedianNorm * 4),
    },
  };
}

export function computeTemperament(
  chart: CalculatedChart,
  configOverride?: TemperamentConfig
): TemperamentReport {
  const cfg: TemperamentConfig = {
    ...DEFAULT_TEMPERAMENT_CONFIG,
    ...(chart.settings.temperamentConfig ?? {}),
    ...(configOverride ?? {}),
  };

  if (cfg.method === 'consensus_median') {
    return computeConsensusTemperament(chart, cfg);
  }

  const method = cfg.method;
  const sun = chart.planets.find((p) => p.id === 'sun')!;
  const moon = chart.planets.find((p) => p.id === 'moon')!;
  const ascSign = SIGNS[chart.ascendant.signIndex];
  const ascRulerId = ascSign.domicile;
  const ascRuler = chart.planets.find((p) => p.id === ascRulerId)!;
  const classical = chart.planets.filter((p) =>
    CLASSICAL_PLANETS.includes(p.id as ClassicalPlanetId)
  );

  const isTwkAveraged =
    method === 'twk_weighted' || method === 'twk_equal' || method === 'custom';
  const round2 = (n: number) => Math.round(n * 100) / 100;

  const pillars: TemperamentPillarSummary[] = [];

  /**
   * Adds a temperament pillar.
   * When minorCap is provided (TWK 5-Pillar / Custom), all secondary (minor) factors
   * within the pillar are averaged/normalized after opposite cancellation so their
   * combined net Calor and Umidez never exceed ±minorCap (1 unit by default).
   */
  const addPillar = (
    id: string,
    title: string,
    list: TemperamentFactor[],
    minorCap?: number
  ) => {
    if (minorCap !== undefined) {
      const majorList = list.filter((f) => f.isMajor);
      const minorList = list.filter((f) => !f.isMajor);
      const majorCalor = majorList.reduce((s, f) => s + f.calor, 0);
      const majorUmidez = majorList.reduce((s, f) => s + f.umidez, 0);

      let minorSummary: TemperamentPillarSummary['minorSummary'];
      let effMinorCalor = 0;
      let effMinorUmidez = 0;

      if (minorList.length > 0) {
        const rawCalor = round2(minorList.reduce((s, f) => s + f.calor, 0));
        const rawUmidez = round2(minorList.reduce((s, f) => s + f.umidez, 0));
        const maxAxis = Math.max(Math.abs(rawCalor), Math.abs(rawUmidez));
        const capped = maxAxis > minorCap + 1e-9;
        if (capped) {
          const scale = minorCap / maxAxis;
          effMinorCalor = round2(rawCalor * scale);
          effMinorUmidez = round2(rawUmidez * scale);
        } else {
          effMinorCalor = rawCalor;
          effMinorUmidez = rawUmidez;
        }
        minorSummary = {
          count: minorList.length,
          rawCalor,
          rawUmidez,
          effectiveCalor: effMinorCalor,
          effectiveUmidez: effMinorUmidez,
          cap: minorCap,
          capped,
        };
      }

      pillars.push({
        id,
        title,
        calor: round2(majorCalor + effMinorCalor),
        umidez: round2(majorUmidez + effMinorUmidez),
        factors: list,
        minorSummary,
      });
    } else {
      const calor = round2(list.reduce((s, f) => s + f.calor, 0));
      const umidez = round2(list.reduce((s, f) => s + f.umidez, 0));
      pillars.push({ id, title, calor, umidez, factors: list });
    }
  };

  const getAspectingClassical = (
    targetId: ClassicalPlanetId,
    maxOrb?: number,
    allowedTypes?: readonly AspectType[]
  ) => {
    return chart.aspects
      .filter(
        (a) =>
          (a.pointA === targetId || a.pointB === targetId) &&
          (maxOrb === undefined || a.orb <= maxOrb) &&
          (allowedTypes === undefined || allowedTypes.includes(a.type)) &&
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

  const getAscAspectingPlanets = (maxOrb = 6.0) => {
    const ptolemaicAngles = [0, 60, 90, 120, 180];
    const hits: Array<{ planet: (typeof classical)[number]; angle: number }> = [];
    for (const p of classical) {
      if (p.house === 1) continue;
      const dist = angularDistance(p.position.longitude, chart.ascendant.longitude);
      const hit = ptolemaicAngles.find((a) => Math.abs(dist - a) <= maxOrb);
      if (hit !== undefined) hits.push({ planet: p, angle: hit });
    }
    return hits;
  };

  // --- METHOD-SPECIFIC PILLAR BUILDERS ---
  if (isTwkAveraged) {
    const majorW =
      method === 'twk_weighted'
        ? 2
        : method === 'twk_equal'
          ? 1
          : Math.max(0.5, Number(cfg.majorWeight) || 2);
    const minorW =
      method === 'custom'
        ? Math.max(0.25, Number(cfg.minorWeight) || 1)
        : 1;

    // 1. Ascendente
    if (cfg.useAscendant) {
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
      if (cfg.ascIncludeHouse1Planets) {
        for (const p of classical.filter((x) => x.house === 1)) {
          const h = twkPlanetToHumor(
            p.id as ClassicalPlanetId,
            p.position.signIndex,
            Boolean(p.accidental?.oriental)
          );
          f.push(buildFactor('Ascendente', 'Planeta na Casa 1', `${p.glyph} ${p.name} (${h.humorName})`, h, false, minorW));
        }
      }
      addPillar('ascendant', '1. Ascendente', f, minorW);
    }

    // 2. Regente do Ascendente
    if (cfg.useAscRuler) {
      const f: TemperamentFactor[] = [];
      const rulerHumor = twkPlanetToHumor(
        ascRulerId,
        ascRuler.position.signIndex,
        Boolean(ascRuler.accidental?.oriental)
      );
      f.push(buildFactor('Regente do ASC', 'Elemento do Regente', `${ascRuler.glyph} ${ascRuler.name} (${rulerHumor.humorName})`, rulerHumor, true, majorW));
      if (cfg.ascRulerIncludeSign) {
        const rSign = SIGNS[ascRuler.position.signIndex];
        const sh = elementToHumor(rSign.element);
        f.push(buildFactor('Regente do ASC', 'Signo do Regente', `${rSign.glyph} ${rSign.namePt} (${sh.humorName})`, sh, false, minorW));
      }
      if (cfg.ascRulerIncludeAspects) {
        for (const { aspect, planet, otherId } of getAspectingClassical(
          ascRulerId,
          undefined,
          TWK_SECONDARY_ASPECTS
        )) {
          const ph = twkPlanetToHumor(
            otherId,
            planet.position.signIndex,
            Boolean(planet.accidental?.oriental)
          );
          f.push(buildFactor('Regente do ASC', `Aspecto ao Regente (${ASPECT_DEFS[aspect.type].glyph})`, `${planet.glyph} ${planet.name} (${ph.humorName})`, ph, false, minorW));
        }
      }
      addPillar('asc_ruler', '2. Regente do Ascendente', f, minorW);
    }

    // 3. Fase da Lua
    if (cfg.useMoonPhase) {
      const f: TemperamentFactor[] = [];
      const phase = moonPhaseHumor(sun.position.longitude, moon.position.longitude);
      f.push(buildFactor('Fase da Lua', 'Fase Lunar Tradicional', phase.label, phase.humor, true, majorW));
      if (cfg.moonIncludeSign) {
        const mSign = SIGNS[moon.position.signIndex];
        const mh = elementToHumor(mSign.element);
        f.push(buildFactor('Fase da Lua', 'Signo da Lua', `☽ em ${mSign.glyph} ${mSign.namePt} (${mh.humorName})`, mh, false, minorW));
      }
      if (cfg.moonIncludeAspects) {
        for (const { aspect, planet, otherId } of getAspectingClassical(
          'moon',
          undefined,
          TWK_SECONDARY_ASPECTS
        )) {
          const ph = twkPlanetToHumor(
            otherId,
            planet.position.signIndex,
            Boolean(planet.accidental?.oriental)
          );
          f.push(buildFactor('Fase da Lua', `Aspecto à Lua (${ASPECT_DEFS[aspect.type].glyph})`, `${planet.glyph} ${planet.name} (${ph.humorName})`, ph, false, minorW));
        }
      }
      addPillar('moon_phase', '3. Fase da Lua', f, minorW);
    }

    // 4. Estação do Sol
    if (cfg.useSunSeason) {
      const f: TemperamentFactor[] = [];
      const season = sunSeasonHumor(sun.position.longitude);
      f.push(buildFactor('Estação do Sol', 'Estação do Ano', season.label, season.humor, true, majorW));
      if (cfg.sunIncludeSign) {
        const sSign = SIGNS[sun.position.signIndex];
        const sh = elementToHumor(sSign.element);
        f.push(buildFactor('Estação do Sol', 'Signo do Sol', `☉ em ${sSign.glyph} ${sSign.namePt} (${sh.humorName})`, sh, false, minorW));
      }
      if (cfg.sunIncludeAspects) {
        for (const { aspect, planet, otherId } of getAspectingClassical(
          'sun',
          undefined,
          TWK_SECONDARY_ASPECTS
        )) {
          const ph = twkPlanetToHumor(
            otherId,
            planet.position.signIndex,
            Boolean(planet.accidental?.oriental)
          );
          f.push(buildFactor('Estação do Sol', `Aspecto ao Sol (${ASPECT_DEFS[aspect.type].glyph})`, `${planet.glyph} ${planet.name} (${ph.humorName})`, ph, false, minorW));
        }
      }
      addPillar('sun_season', '4. Estação do Sol', f, minorW);
    }

    // 5. Planeta Mais Forte
    if (cfg.useStrongestPlanet) {
      const f: TemperamentFactor[] = [];
      const useAlmuten = cfg.strongestUseAlmutenInstead;
      let strongestIds: ClassicalPlanetId[] = useAlmuten
        ? [computeAlmutenFiguris(chart).winner]
        : chart.strongestPlanetReport?.winners?.length > 0
          ? chart.strongestPlanetReport.winners.map((w) => w.planetId)
          : [computeAlmutenFiguris(chart).winner];

      const splitDivisor = strongestIds.length > 1 ? strongestIds.length : 1;
      const effMajor = Math.round((majorW / splitDivisor) * 100) / 100;
      const effMinor = Math.round((minorW / splitDivisor) * 100) / 100;

      for (const spId of strongestIds) {
        const sp = chart.planets.find((p) => p.id === spId);
        if (!sp) continue;
        const sh = twkPlanetToHumor(
          spId,
          sp.position.signIndex,
          Boolean(sp.accidental?.oriental)
        );
        f.push(buildFactor('Planeta Mais Forte', useAlmuten ? 'Almuten Figuris' : 'Humor do Planeta Mais Forte', `${sp.glyph} ${sp.name} (${sh.humorName})${splitDivisor > 1 ? ' · empate' : ''}`, sh, true, effMajor));
        if (cfg.strongestIncludeSign) {
          const spSign = SIGNS[sp.position.signIndex];
          const signH = elementToHumor(spSign.element);
          f.push(buildFactor('Planeta Mais Forte', `Signo de ${sp.name}`, `${spSign.glyph} ${spSign.namePt} (${signH.humorName})`, signH, false, effMinor));
        }
        if (cfg.strongestIncludeAspects) {
          for (const { aspect, planet, otherId } of getAspectingClassical(
            spId,
            undefined,
            TWK_SECONDARY_ASPECTS
          )) {
            const ph = twkPlanetToHumor(
              otherId,
              planet.position.signIndex,
              Boolean(planet.accidental?.oriental)
            );
            f.push(buildFactor('Planeta Mais Forte', `Aspecto a ${sp.name} (${ASPECT_DEFS[aspect.type].glyph})`, `${planet.glyph} ${planet.name} (${ph.humorName})`, ph, false, effMinor));
          }
        }
      }
      addPillar('strongest_planet', useAlmuten ? '5. Senhor da Genitura (Almuten)' : '5. Planeta Mais Forte', f, minorW);
    }
  } else if (method === 'lilly_classic') {
    // William Lilly (Christian Astrology, 1647) — equal 1:1 count
    const fAsc: TemperamentFactor[] = [
      buildFactor('Ascendente', 'Signo do Ascendente', `${ascSign.glyph} ${ascSign.namePt}`, elementToHumor(ascSign.element), true, 1),
    ];
    for (const p of classical.filter((x) => x.house === 1)) {
      fAsc.push(buildFactor('Ascendente', 'Planeta na Casa 1', `${p.glyph} ${p.name}`, planetToHumor(p.id as ClassicalPlanetId, Boolean(p.accidental?.oriental)), false, 1));
    }
    for (const { planet, angle } of getAscAspectingPlanets(6.0)) {
      fAsc.push(buildFactor('Ascendente', `Aspecto ao ASC (${angle}°)`, `${planet.glyph} ${planet.name}`, planetToHumor(planet.id as ClassicalPlanetId, Boolean(planet.accidental?.oriental)), false, 1));
    }
    addPillar('ascendant', '1. Ascendente & Casa 1', fAsc);

    const rSign = SIGNS[ascRuler.position.signIndex];
    addPillar('asc_ruler', '2. Regente do Ascendente', [
      buildFactor('Regente', 'Signo do Regente', `${ascRuler.glyph} em ${rSign.glyph} ${rSign.namePt}`, elementToHumor(rSign.element), true, 1),
      buildFactor('Regente', 'Natureza do Regente', `${ascRuler.glyph} ${ascRuler.name}`, planetToHumor(ascRulerId, Boolean(ascRuler.accidental?.oriental)), false, 1),
    ]);

    const mSign = SIGNS[moon.position.signIndex];
    const phase = moonPhaseHumor(sun.position.longitude, moon.position.longitude);
    const fMoon: TemperamentFactor[] = [
      buildFactor('Lua', 'Signo da Lua', `☽ em ${mSign.glyph} ${mSign.namePt}`, elementToHumor(mSign.element), true, 1),
      buildFactor('Lua', 'Fase Lunar', phase.label, phase.humor, true, 1),
    ];
    for (const { aspect, planet, otherId } of getAspectingClassical('moon')) {
      fMoon.push(buildFactor('Lua', `Aspecto à Lua (${ASPECT_DEFS[aspect.type].glyph})`, `${planet.glyph} ${planet.name}`, planetToHumor(otherId, Boolean(planet.accidental?.oriental)), false, 1));
    }
    addPillar('moon', '3. Lua (Signo, Fase & Aspectos)', fMoon);

    const season = sunSeasonHumor(sun.position.longitude);
    addPillar('season', '4. Estação do Ano', [
      buildFactor('Estação', 'Quadrante Solar', season.label, season.humor, true, 1),
    ]);

    const almId = computeAlmutenFiguris(chart).winner;
    const alm = chart.planets.find((p) => p.id === almId)!;
    addPillar('almuten', '5. Senhor da Genitura (Almuten)', [
      buildFactor('Almuten', 'Natureza do Almuten Figuris', `${alm.glyph} ${alm.name}`, planetToHumor(almId, Boolean(alm.accidental?.oriental)), true, 1),
    ]);
  } else if (method === 'greenbaum_ptolemy') {
    // Ptolemy / Dorian Greenbaum — solar-phase modified planetary temperaments
    const fAsc: TemperamentFactor[] = [
      buildFactor('Ascendente', 'Signo do Ascendente', `${ascSign.glyph} ${ascSign.namePt}`, elementToHumor(ascSign.element), true, 1),
    ];
    for (const p of classical.filter((x) => x.house === 1)) {
      fAsc.push(buildFactor('Ascendente', 'Planeta na Casa 1', `${p.glyph} ${p.name}`, planetPhaseModifiedHumor(p.id as ClassicalPlanetId, Boolean(p.accidental?.oriental)), false, 1));
    }
    for (const { planet, angle } of getAscAspectingPlanets(6.0)) {
      fAsc.push(buildFactor('Ascendente', `Aspecto ao ASC (${angle}°)`, `${planet.glyph} ${planet.name}`, planetPhaseModifiedHumor(planet.id as ClassicalPlanetId, Boolean(planet.accidental?.oriental)), false, 1));
    }
    addPillar('ascendant', '1. Ascendente (Ptolomeu/Greenbaum)', fAsc);

    const rSign = SIGNS[ascRuler.position.signIndex];
    addPillar('asc_ruler', '2. Regente do ASC (Signo + Fase Solar)', [
      buildFactor('Regente', 'Signo do Regente', `${ascRuler.glyph} em ${rSign.glyph} ${rSign.namePt}`, elementToHumor(rSign.element), true, 1),
      buildFactor('Regente', 'Fase Solar do Regente', `${ascRuler.glyph} (${ascRuler.accidental?.oriental ? 'Oriental' : 'Ocidental'})`, planetPhaseModifiedHumor(ascRulerId, Boolean(ascRuler.accidental?.oriental)), false, 1),
    ]);

    const mSign = SIGNS[moon.position.signIndex];
    const phase = moonPhaseHumor(sun.position.longitude, moon.position.longitude);
    const fMoon: TemperamentFactor[] = [
      buildFactor('Lua', 'Signo da Lua', `☽ em ${mSign.glyph} ${mSign.namePt}`, elementToHumor(mSign.element), true, 1),
      buildFactor('Lua', 'Fase da Lua', phase.label, phase.humor, true, 1),
    ];
    for (const { aspect, planet, otherId } of getAspectingClassical('moon')) {
      fMoon.push(buildFactor('Lua', `Aspecto à Lua (${ASPECT_DEFS[aspect.type].glyph})`, `${planet.glyph} (${planet.accidental?.oriental ? 'Or.' : 'Oc.'})`, planetPhaseModifiedHumor(otherId, Boolean(planet.accidental?.oriental)), false, 1));
    }
    addPillar('moon', '3. Lua & Aspectos (Fase Solar)', fMoon);

    const season = sunSeasonHumor(sun.position.longitude);
    addPillar('season', '4. Estação Solar', [
      buildFactor('Estação', 'Estação Tropical', season.label, season.humor, true, 1),
    ]);

    const almId = computeAlmutenFiguris(chart).winner;
    const alm = chart.planets.find((p) => p.id === almId)!;
    const almSign = SIGNS[alm.position.signIndex];
    addPillar('almuten', '5. Senhor da Genitura', [
      buildFactor('Almuten', 'Fase Solar do Senhor', `${alm.glyph} ${alm.name}`, planetPhaseModifiedHumor(almId, Boolean(alm.accidental?.oriental)), true, 1),
      buildFactor('Almuten', 'Signo do Senhor', `${almSign.glyph} ${almSign.namePt}`, elementToHumor(almSign.element), false, 1),
    ]);
  } else if (method === 'frawley_applied') {
    // John Frawley — streamlined 4-core traditional approach (tight 5° orbs on Moon)
    const fAsc: TemperamentFactor[] = [
      buildFactor('Ascendente', 'Signo do Ascendente', `${ascSign.glyph} ${ascSign.namePt}`, elementToHumor(ascSign.element), true, 2),
    ];
    for (const p of classical.filter((x) => x.house === 1)) {
      fAsc.push(buildFactor('Ascendente', 'Planeta na Casa 1', `${p.glyph} ${p.name}`, planetToHumor(p.id as ClassicalPlanetId, Boolean(p.accidental?.oriental)), false, 1));
    }
    addPillar('ascendant', '1. Ascendente & Casa 1 (Frawley)', fAsc);

    const rSign = SIGNS[ascRuler.position.signIndex];
    addPillar('asc_ruler', '2. Regente do Ascendente', [
      buildFactor('Regente', 'Signo do Regente', `${ascRuler.glyph} em ${rSign.glyph} ${rSign.namePt}`, elementToHumor(rSign.element), true, 1),
      buildFactor('Regente', 'Natureza do Regente', `${ascRuler.glyph} ${ascRuler.name}`, planetToHumor(ascRulerId, Boolean(ascRuler.accidental?.oriental)), false, 1),
    ]);

    const mSign = SIGNS[moon.position.signIndex];
    const phase = moonPhaseHumor(sun.position.longitude, moon.position.longitude);
    const fMoon: TemperamentFactor[] = [
      buildFactor('Lua', 'Signo da Lua', `☽ em ${mSign.glyph} ${mSign.namePt}`, elementToHumor(mSign.element), true, 1),
      buildFactor('Lua', 'Fase Lunar', phase.label, phase.humor, true, 1),
    ];
    for (const { aspect, planet, otherId } of getAspectingClassical('moon', 5.0)) {
      fMoon.push(buildFactor('Lua', `Aspecto estreito à Lua (${ASPECT_DEFS[aspect.type].glyph})`, `${planet.glyph} ${planet.name}`, planetToHumor(otherId, Boolean(planet.accidental?.oriental)), false, 1));
    }
    addPillar('moon', '3. Lua (Signo, Fase & Aspectos ≤ 5°)', fMoon);

    const season = sunSeasonHumor(sun.position.longitude);
    const sSign = SIGNS[sun.position.signIndex];
    addPillar('sun', '4. Sol (Estação & Signo)', [
      buildFactor('Sol', 'Estação do Ano', season.label, season.humor, true, 1),
      buildFactor('Sol', 'Signo do Sol', `☉ em ${sSign.glyph} ${sSign.namePt}`, elementToHumor(sSign.element), false, 1),
    ]);
  } else if (method === 'bonatti_medieval') {
    // Guido Bonatti / Ibn Ezra — includes Triplicity Lord of ASC + Almuten of ASC + Almuten Figuris
    const tripRulers = getTriplicityRulers(ascSign.index, 'dorothean');
    const ascTripId = chart.sect === 'diurnal' ? tripRulers[0] : tripRulers[1];
    const ascTripPlanet = chart.planets.find((p) => p.id === ascTripId)!;
    const fAsc: TemperamentFactor[] = [
      buildFactor('Ascendente', 'Signo do Ascendente', `${ascSign.glyph} ${ascSign.namePt}`, elementToHumor(ascSign.element), true, 2),
      buildFactor('Ascendente', 'Regente da Triplicidade do ASC', `${ascTripPlanet.glyph} ${ascTripPlanet.name}`, planetToHumor(ascTripId, Boolean(ascTripPlanet.accidental?.oriental)), false, 1),
    ];
    for (const p of classical.filter((x) => x.house === 1)) {
      fAsc.push(buildFactor('Ascendente', 'Planeta na Casa 1', `${p.glyph} ${p.name}`, planetToHumor(p.id as ClassicalPlanetId, Boolean(p.accidental?.oriental)), false, 1));
    }
    addPillar('ascendant', '1. Ascendente & Triplicidade (Bonatti)', fAsc);

    const rSign = SIGNS[ascRuler.position.signIndex];
    const ascAlmutenId = computeAlmutenOfDegree(chart.ascendant.longitude, chart.sect, chart.settings).almuten;
    const ascAlmuten = chart.planets.find((p) => p.id === ascAlmutenId)!;
    addPillar('asc_ruler', '2. Regente & Almuten do ASC', [
      buildFactor('Regente', 'Regente do ASC', `${ascRuler.glyph} ${ascRuler.name}`, planetToHumor(ascRulerId, Boolean(ascRuler.accidental?.oriental)), true, 1),
      buildFactor('Regente', 'Signo do Regente', `${rSign.glyph} ${rSign.namePt}`, elementToHumor(rSign.element), false, 1),
      buildFactor('Regente', 'Almuten do Grau do ASC', `${ascAlmuten.glyph} ${ascAlmuten.name}`, planetToHumor(ascAlmutenId, Boolean(ascAlmuten.accidental?.oriental)), false, 1),
    ]);

    const mSign = SIGNS[moon.position.signIndex];
    const phase = moonPhaseHumor(sun.position.longitude, moon.position.longitude);
    const fMoon: TemperamentFactor[] = [
      buildFactor('Lua', 'Fase Lunar', phase.label, phase.humor, true, 1),
      buildFactor('Lua', 'Signo da Lua', `☽ em ${mSign.glyph} ${mSign.namePt}`, elementToHumor(mSign.element), false, 1),
    ];
    for (const { aspect, planet, otherId } of getAspectingClassical('moon')) {
      fMoon.push(buildFactor('Lua', `Aspecto à Lua (${ASPECT_DEFS[aspect.type].glyph})`, `${planet.glyph} ${planet.name}`, planetToHumor(otherId, Boolean(planet.accidental?.oriental)), false, 1));
    }
    addPillar('moon', '3. Lua (Bonatti / Ibn Ezra)', fMoon);

    const season = sunSeasonHumor(sun.position.longitude);
    const almId = computeAlmutenFiguris(chart).winner;
    const alm = chart.planets.find((p) => p.id === almId)!;
    addPillar('season_almuten', '4. Estação & Almuten Figuris', [
      buildFactor('Estação', 'Estação Solar', season.label, season.humor, true, 1),
      buildFactor('Almuten', 'Almuten Figuris (Ibn Ezra)', `${alm.glyph} ${alm.name}`, planetToHumor(almId, Boolean(alm.accidental?.oriental)), true, 2),
    ]);
  } else if (method === 'zoller_medieval') {
    // Robert Zoller — weighted medieval tally (weight 2 on ASC, Ruler, Moon Phase, Almuten Figuris)
    const fAsc: TemperamentFactor[] = [
      buildFactor('Ascendente', 'Signo do Ascendente', `${ascSign.glyph} ${ascSign.namePt}`, elementToHumor(ascSign.element), true, 2),
    ];
    for (const p of classical.filter((x) => x.house === 1)) {
      fAsc.push(buildFactor('Ascendente', 'Planeta na Casa 1', `${p.glyph} ${p.name}`, planetToHumor(p.id as ClassicalPlanetId, Boolean(p.accidental?.oriental)), false, 1));
    }
    addPillar('ascendant', '1. Ascendente (Zoller)', fAsc);

    const rSign = SIGNS[ascRuler.position.signIndex];
    addPillar('asc_ruler', '2. Regente do ASC', [
      buildFactor('Regente', 'Natureza do Regente', `${ascRuler.glyph} ${ascRuler.name}`, planetToHumor(ascRulerId, Boolean(ascRuler.accidental?.oriental)), true, 2),
      buildFactor('Regente', 'Signo do Regente', `${rSign.glyph} ${rSign.namePt}`, elementToHumor(rSign.element), false, 1),
    ]);

    const mSign = SIGNS[moon.position.signIndex];
    const phase = moonPhaseHumor(sun.position.longitude, moon.position.longitude);
    const fMoon: TemperamentFactor[] = [
      buildFactor('Lua', 'Fase Lunar', phase.label, phase.humor, true, 2),
      buildFactor('Lua', 'Signo da Lua', `☽ em ${mSign.glyph} ${mSign.namePt}`, elementToHumor(mSign.element), false, 1),
    ];
    for (const { aspect, planet, otherId } of getAspectingClassical('moon')) {
      fMoon.push(buildFactor('Lua', `Aspecto à Lua (${ASPECT_DEFS[aspect.type].glyph})`, `${planet.glyph} ${planet.name}`, planetToHumor(otherId, Boolean(planet.accidental?.oriental)), false, 1));
    }
    addPillar('moon', '3. Lua (Fase peso 2)', fMoon);

    const season = sunSeasonHumor(sun.position.longitude);
    addPillar('season', '4. Estação do Ano', [
      buildFactor('Estação', 'Estação Solar', season.label, season.humor, false, 1),
    ]);

    const almId = computeAlmutenFiguris(chart).winner;
    const alm = chart.planets.find((p) => p.id === almId)!;
    addPillar('almuten', '5. Senhor da Genitura (Peso 2)', [
      buildFactor('Almuten', 'Almuten Figuris', `${alm.glyph} ${alm.name}`, planetToHumor(almId, Boolean(alm.accidental?.oriental)), true, 2),
    ]);
  }

  const factors = pillars.flatMap((p) => p.factors);

  let hot = 0;
  let cold = 0;
  let moist = 0;
  let dry = 0;
  const humorWeights: Record<FourTemperamentKey, number> = {
    choleric: 0,
    sanguine: 0,
    melancholic: 0,
    phlegmatic: 0,
  };

  const addSignedContribution = (calor: number, umidez: number, weight: number) => {
    if (calor > 0) hot += calor;
    else if (calor < 0) cold += Math.abs(calor);
    if (umidez > 0) moist += umidez;
    else if (umidez < 0) dry += Math.abs(umidez);

    if (calor > 0 && umidez < 0) humorWeights.choleric += weight;
    else if (calor > 0 && umidez > 0) humorWeights.sanguine += weight;
    else if (calor < 0 && umidez < 0) humorWeights.melancholic += weight;
    else if (calor < 0 && umidez > 0) humorWeights.phlegmatic += weight;
    else if (calor > 0 && umidez === 0) {
      humorWeights.choleric += weight / 2;
      humorWeights.sanguine += weight / 2;
    } else if (calor < 0 && umidez === 0) {
      humorWeights.melancholic += weight / 2;
      humorWeights.phlegmatic += weight / 2;
    } else if (calor === 0 && umidez > 0) {
      humorWeights.sanguine += weight / 2;
      humorWeights.phlegmatic += weight / 2;
    } else if (calor === 0 && umidez < 0) {
      humorWeights.choleric += weight / 2;
      humorWeights.melancholic += weight / 2;
    }
  };

  for (const pillar of pillars) {
    if (isTwkAveraged) {
      for (const f of pillar.factors) {
        if (f.isMajor) addSignedContribution(f.calor, f.umidez, f.weight);
      }
      if (pillar.minorSummary) {
        const mc = pillar.minorSummary.effectiveCalor;
        const mu = pillar.minorSummary.effectiveUmidez;
        const mw = Math.max(Math.abs(mc), Math.abs(mu));
        if (mw > 0) addSignedContribution(mc, mu, mw);
      }
    } else {
      for (const f of pillar.factors) {
        addSignedContribution(f.calor, f.umidez, f.weight);
      }
    }
  }

  hot = round2(hot);
  cold = round2(cold);
  moist = round2(moist);
  dry = round2(dry);
  const calorTotal = round2(hot - cold);
  const umidezTotal = round2(moist - dry);

  const { primary, customName, isAxisTie, meta } = classifyFromBalance(
    calorTotal,
    umidezTotal,
    humorWeights
  );

  // Joint humoral percentages from the two primary quality axes:
  //   Colérico = P(Quente) × P(Seco)
  //   Sanguíneo = P(Quente) × P(Úmido)
  //   Melancólico = P(Frio) × P(Seco)
  //   Fleumático = P(Frio) × P(Úmido)
  // This mathematically guarantees that opposite qualities cancel consistently across both
  // axes and that the primary temperament ALWAYS holds the highest percentage (and the
  // secondary temperament ALWAYS holds the 2nd highest percentage).
  const totalThermal = hot + cold;
  const totalMoisture = moist + dry;
  const pHot = totalThermal > 0 ? hot / totalThermal : 0.5;
  const pCold = totalThermal > 0 ? cold / totalThermal : 0.5;
  const pMoist = totalMoisture > 0 ? moist / totalMoisture : 0.5;
  const pDry = totalMoisture > 0 ? dry / totalMoisture : 0.5;

  const exactScores: Record<FourTemperamentKey, number> = {
    choleric: pHot * pDry * 100,
    sanguine: pHot * pMoist * 100,
    melancholic: pCold * pDry * 100,
    phlegmatic: pCold * pMoist * 100,
  };

  const fourKeys: readonly FourTemperamentKey[] = [
    'choleric',
    'sanguine',
    'melancholic',
    'phlegmatic',
  ];
  const percentages: Record<FourTemperamentKey, number> = {
    choleric: 25,
    sanguine: 25,
    melancholic: 25,
    phlegmatic: 25,
  };

  if (totalThermal > 0 || totalMoisture > 0) {
    const rawPcts = fourKeys.map((k) => {
      const exact = exactScores[k];
      return { key: k, exact, floor: Math.floor(exact), rem: exact - Math.floor(exact) };
    });
    const remSum = 100 - rawPcts.reduce((s, x) => s + x.floor, 0);
    const byRem = [...rawPcts].sort((a, b) => {
      if (Math.abs(b.rem - a.rem) > 1e-9) return b.rem - a.rem;
      if (Math.abs(b.exact - a.exact) > 1e-9) return b.exact - a.exact;
      return humorWeights[b.key] - humorWeights[a.key];
    });
    for (let i = 0; i < remSum; i++) {
      byRem[i % byRem.length].floor += 1;
    }
    for (const item of rawPcts) {
      percentages[item.key] = item.floor;
    }
  }

  let secondary: TemperamentKind | null = null;
  let secondaryNamePt: string | null = null;

  if (primary !== 'balanced' && !isAxisTie) {
    const others = fourKeys
      .filter((k) => k !== primary && exactScores[k] > 1e-9)
      .sort((a, b) => {
        if (Math.abs(exactScores[b] - exactScores[a]) > 1e-9) {
          return exactScores[b] - exactScores[a];
        }
        return humorWeights[b] - humorWeights[a];
      });

    if (others.length > 0) {
      const best = others[0];
      const runnerUp = others[1];
      const isExactSecondaryTie =
        runnerUp !== undefined &&
        Math.abs(exactScores[best] - exactScores[runnerUp]) <= 1e-9 &&
        Math.abs(humorWeights[best] - humorWeights[runnerUp]) <= 1e-9;

      secondary = best;
      secondaryNamePt = isExactSecondaryTie
        ? `${TEMPERAMENT_META[best].namePt} / ${TEMPERAMENT_META[runnerUp].namePt}`
        : TEMPERAMENT_META[best].namePt;
    }
  }

  return {
    method,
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
