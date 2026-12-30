import { ASPECT_DEFS, CLASSICAL_PLANETS, PLANETS, SIGNS } from './constants';
import { angularDistance, getHouseForLongitude, norm360 } from './math';
import type {
  AspectType,
  CalculatedChart,
  ClassicalPlanetId,
  SignIndex,
  TemperamentKind,
} from './types';

export type ComparisonContext = 'marriage' | 'friendship' | 'partnership' | 'general';

export const COMPARISON_CONTEXTS: Array<{
  id: ComparisonContext;
  label: string;
  shortLabel: string;
  authorities: string;
  description: string;
}> = [
  {
    id: 'marriage',
    label: 'Noivos & Matrimônio',
    shortLabel: 'Noivos',
    authorities: 'William Lilly (CA) · Ptolomeu (Tetrabiblos IV.5) · Doroteu',
    description:
      'Avalia simpatia dos Luminares (Sol/Lua), Vênus × Marte, Regentes das Casas 1 e 7, Parte do Casamento, recepções mútuas e harmonia humoral.',
  },
  {
    id: 'friendship',
    label: 'Amizade & Consonância',
    shortLabel: 'Amizade',
    authorities: 'Ptolomeu (Tetrabiblos IV.7) · Guido Bonatti · Lilly',
    description:
      'Verifica consonância de Ascendentes, Luminares, Parte da Fortuna, Casa 11 (Amizades), benéficos nos ângulos e afinidade de temperamentos.',
  },
  {
    id: 'partnership',
    label: 'Sociedade & Parceria',
    shortLabel: 'Sociedade',
    authorities: 'William Lilly · Guido Bonatti · Abu Ma\'shar',
    description:
      'Foca em Regentes das Casas 1 e 7, Parte da Fortuna, Casa 2/10 (ganhos e reputação), recepções mútuas e ausência de maléficos afligindo o ASC.',
  },
  {
    id: 'general',
    label: 'Comparação Geral / Trânsitos',
    shortLabel: 'Geral',
    authorities: 'Tradição Clássica (Ptolomeu · Bonatti · Lilly)',
    description:
      'Visão equilibrada de todos os inter-aspectos clássicos, recepções mútuas, sobreposições de casas e compatibilidade de temperamentos.',
  },
];

export interface InterChartAspect {
  id: string;
  pointAId: string;
  pointALabel: string;
  pointAGlyph: string;
  pointBId: string;
  pointBLabel: string;
  pointBGlyph: string;
  type: AspectType;
  orb: number;
  maxOrb: number;
  quality: 'harmonious' | 'intense' | 'challenging';
  reception: string | null;
  mutualReception: boolean;
  significance: string;
}

export interface MutualReceptionLink {
  planetA: ClassicalPlanetId;
  planetB: ClassicalPlanetId;
  type: 'domicile' | 'exaltation' | 'mixed';
  description: string;
}

export interface HouseOverlayEntry {
  planetId: ClassicalPlanetId;
  planetName: string;
  planetGlyph: string;
  planetColor: string;
  houseInOther: number;
  signFormatted: string;
  tone: 'benefic' | 'malefic' | 'neutral';
  note: string;
}

export interface TraditionalComparisonFinding {
  id: string;
  category: 'luminaries' | 'angles' | 'venus_mars' | 'lords' | 'fortune' | 'temperament' | 'malefics' | 'receptions';
  title: string;
  authority: string;
  verdict: 'concord' | 'mixed' | 'friction';
  points: number; // positive or negative contribution
  detail: string;
}

export interface TemperamentMatchReport {
  primaryA: TemperamentKind;
  primaryB: TemperamentKind;
  nameA: string;
  nameB: string;
  relation: 'identical' | 'complementary' | 'contrasting' | 'balanced';
  label: string;
  detail: string;
  scoreDelta: number;
}

export interface TraditionalComparisonReport {
  context: ComparisonContext;
  chartAName: string;
  chartBName: string;
  concordScore: number; // 0..100
  concordGrade: 'Excelente Consonância' | 'Boa Harmonia' | 'Mista (Exige Ajuste)' | 'Atrito Acentuado';
  verdictSummary: string;
  findings: TraditionalComparisonFinding[];
  temperamentMatch: TemperamentMatchReport;
  interAspects: InterChartAspect[];
  mutualReceptions: MutualReceptionLink[];
  bInAHouses: HouseOverlayEntry[];
  aInBHouses: HouseOverlayEntry[];
}

export interface MultiChartMatrixPair {
  indexA: number;
  indexB: number;
  nameA: string;
  nameB: string;
  score: number;
  grade: TraditionalComparisonReport['concordGrade'];
  topHighlight: string;
}

export interface MultiChartSummary {
  chartCount: number;
  chartNames: string[];
  pairs: MultiChartMatrixPair[];
  sharedHotSigns: Array<{ signIndex: SignIndex; signName: string; glyph: string; planets: string[] }>;
}

const SIGN_ELEMENT_COMPLEMENT: Record<string, string> = {
  choleric: 'phlegmatic',
  phlegmatic: 'choleric',
  sanguine: 'melancholic',
  melancholic: 'sanguine',
};

function hasDignityInSign(planet: ClassicalPlanetId, signIndex: SignIndex): 'domicile' | 'exaltation' | null {
  const s = SIGNS[signIndex];
  if (s.domicile === planet) return 'domicile';
  if (s.exaltation === planet) return 'exaltation';
  return null;
}

function getInterReception(
  pidA: ClassicalPlanetId,
  signA: SignIndex,
  pidB: ClassicalPlanetId,
  signB: SignIndex
): { text: string | null; mutual: boolean } {
  const bReceivesA = hasDignityInSign(pidB, signA);
  const aReceivesB = hasDignityInSign(pidA, signB);

  const labelDig = (d: 'domicile' | 'exaltation') => (d === 'domicile' ? 'Domicílio' : 'Exaltação');
  const pA = PLANETS[pidA].namePt;
  const pB = PLANETS[pidB].namePt;

  if (bReceivesA && aReceivesB) {
    return {
      text: `Recepção Mútua (${labelDig(bReceivesA)}/${labelDig(aReceivesB)}) entre ${pA} (A) e ${pB} (B)`,
      mutual: true,
    };
  }
  if (bReceivesA) {
    return {
      text: `${pB} (B) recebe ${pA} (A) por ${labelDig(bReceivesA)}`,
      mutual: false,
    };
  }
  if (aReceivesB) {
    return {
      text: `${pA} (A) recebe ${pB} (B) por ${labelDig(aReceivesB)}`,
      mutual: false,
    };
  }
  return { text: null, mutual: false };
}

function detectAspect(lonA: number, lonB: number, maxOrb: number): { type: AspectType; orb: number } | null {
  const dist = angularDistance(lonA, lonB);
  const defs: Array<{ type: AspectType; angle: number }> = [
    { type: 'conjunction', angle: 0 },
    { type: 'sextile', angle: 60 },
    { type: 'square', angle: 90 },
    { type: 'trine', angle: 120 },
    { type: 'opposition', angle: 180 },
  ];
  let best: { type: AspectType; orb: number } | null = null;
  for (const d of defs) {
    const orb = Math.abs(dist - d.angle);
    if (orb <= maxOrb && (!best || orb < best.orb)) {
      best = { type: d.type, orb };
    }
  }
  return best;
}

function signRelation(signA: SignIndex, signB: SignIndex): 'conjunction' | 'sextile' | 'square' | 'trine' | 'opposition' | 'aversion' {
  const diff = Math.abs(signA - signB);
  const minDiff = Math.min(diff, 12 - diff);
  if (minDiff === 0) return 'conjunction';
  if (minDiff === 2) return 'sextile';
  if (minDiff === 3) return 'square';
  if (minDiff === 4) return 'trine';
  if (minDiff === 6) return 'opposition';
  return 'aversion';
}

function compareTemperaments(chartA: CalculatedChart, chartB: CalculatedChart): TemperamentMatchReport {
  const tA = chartA.temperament;
  const tB = chartB.temperament;

  if (tA.primary === 'balanced' || tB.primary === 'balanced') {
    return {
      primaryA: tA.primary,
      primaryB: tB.primary,
      nameA: tA.namePt,
      nameB: tB.namePt,
      relation: 'balanced',
      label: 'Temperamento Flexível / Equilibrado',
      detail: 'Um dos mapas possui equilíbrio humoral raro, facilitando a adaptação mútua.',
      scoreDelta: 6,
    };
  }

  if (tA.primary === tB.primary) {
    return {
      primaryA: tA.primary,
      primaryB: tB.primary,
      nameA: tA.namePt,
      nameB: tB.namePt,
      relation: 'identical',
      label: `Mesma Natureza (${tA.namePt} × ${tB.namePt})`,
      detail:
        'Afinidade imediata de ritmo, reações e jeito de viver (segundo Galeno e Lilly, facilita a compreensão natural, bastando evitar amplificar excessos iguais).',
      scoreDelta: 8,
    };
  }

  if (SIGN_ELEMENT_COMPLEMENT[tA.primary] === tB.primary) {
    return {
      primaryA: tA.primary,
      primaryB: tB.primary,
      nameA: tA.namePt,
      nameB: tB.namePt,
      relation: 'contrasting',
      label: `Humores Opostos (${tA.namePt} × ${tB.namePt})`,
      detail:
        'Temperamentos opostos em Calor e Umidez (ex.: Colérico × Fleumático ou Sanguíneo × Melancólico). Podem se equilibrar, mas exigem paciência e concessões no ritmo diário.',
      scoreDelta: -4,
    };
  }

  return {
    primaryA: tA.primary,
    primaryB: tB.primary,
    nameA: tA.namePt,
    nameB: tB.namePt,
    relation: 'complementary',
    label: `Complementares (${tA.namePt} × ${tB.namePt})`,
    detail:
      'Compartilham uma qualidade primária (Calor/Frio ou Umidez/Secura) e moderam a outra — combinação excelente para convivência estável na tradição humoral.',
    scoreDelta: 10,
  };
}

function buildHouseOverlays(
  source: CalculatedChart,
  target: CalculatedChart,
  context: ComparisonContext
): HouseOverlayEntry[] {
  const cuspsLon = target.cusps.map((c) => c.position.longitude);
  const isWholeSign = target.settings.houseSystem === 'wholesign';

  const houseNotes: Record<number, string> = {
    1: 'Toca diretamente o corpo, presença e identidade (Casa 1)',
    2: 'Ativa finanças, recursos e sustento material (Casa 2)',
    3: 'Favorece comunicação, vizinhança e rotina cotidiana (Casa 3)',
    4: 'Impacta lar, família, raízes e vida doméstica (Casa 4)',
    5: 'Estimula afeto, prazer, criatividade e filhos (Casa 5)',
    6: 'Envolve deveres, serviço, rotina de saúde ou desgastes (Casa 6)',
    7: 'Casa central do matrimônio, noivos e sociedades (Casa 7)',
    8: 'Recursos compartilhados, heranças ou ansiedades (Casa 8)',
    9: 'Afinidade intelectual, crenças, viagens e filosofia (Casa 9)',
    10: 'Apoio à honra, carreira, prestígio e metas públicas (Casa 10)',
    11: 'Casa clássica da amizade, alianças e bons votos (Casa 11)',
    12: 'Assuntos ocultos, sacrifícios ou desgastes silenciosos (Casa 12)',
  };

  return source.planets
    .filter((p) => CLASSICAL_PLANETS.includes(p.id as ClassicalPlanetId))
    .map((p) => {
      const pid = p.id as ClassicalPlanetId;
      const h = getHouseForLongitude(p.position.longitude, cuspsLon, isWholeSign);
      const isBenefic = pid === 'jupiter' || pid === 'venus';
      const isMalefic = pid === 'saturn' || pid === 'mars';
      const favorableHouses =
        context === 'marriage'
          ? [1, 5, 7, 10, 11]
          : context === 'friendship'
            ? [1, 3, 5, 9, 11]
            : context === 'partnership'
              ? [1, 2, 7, 10, 11]
              : [1, 5, 7, 10, 11];
      const trickyHouses = [6, 8, 12];

      let tone: HouseOverlayEntry['tone'] = 'neutral';
      if (isBenefic && favorableHouses.includes(h)) tone = 'benefic';
      else if (isMalefic && (h === 1 || h === 7 || trickyHouses.includes(h))) tone = 'malefic';
      else if (!isMalefic && favorableHouses.includes(h)) tone = 'benefic';
      else if (trickyHouses.includes(h)) tone = 'malefic';

      return {
        planetId: pid,
        planetName: p.name,
        planetGlyph: p.glyph,
        planetColor: PLANETS[pid].color,
        houseInOther: h,
        signFormatted: p.position.formatted,
        tone,
        note: houseNotes[h],
      };
    });
}

/**
 * Computes a complete Traditional Western Astrology comparison between Chart A and Chart B
 * grounded in William Lilly (Christian Astrology), Ptolemy (Tetrabiblos IV.5 & IV.7),
 * Dorotheus, Guido Bonatti, and Abu Ma'shar.
 */
export function compareTraditionalCharts(
  chartA: CalculatedChart,
  chartB: CalculatedChart,
  context: ComparisonContext = 'marriage'
): TraditionalComparisonReport {
  const findings: TraditionalComparisonFinding[] = [];
  const interAspects: InterChartAspect[] = [];
  const mutualReceptions: MutualReceptionLink[] = [];

  const pA = (id: ClassicalPlanetId) => chartA.planets.find((p) => p.id === id)!;
  const pB = (id: ClassicalPlanetId) => chartB.planets.find((p) => p.id === id)!;

  const sunA = pA('sun');
  const moonA = pA('moon');
  const sunB = pB('sun');
  const moonB = pB('moon');
  const venusA = pA('venus');
  const marsA = pA('mars');
  const venusB = pB('venus');
  const marsB = pB('mars');

  // 1. Inter-Chart Mutual Receptions (Domicile / Exaltation)
  for (const idA of CLASSICAL_PLANETS) {
    const plA = pA(idA);
    for (const idB of CLASSICAL_PLANETS) {
      if (idA === idB) continue;
      const plB = pB(idB);
      const dB = hasDignityInSign(idB, plA.position.signIndex);
      const dA = hasDignityInSign(idA, plB.position.signIndex);
      if (dB && dA) {
        const type =
          dB === 'domicile' && dA === 'domicile'
            ? 'domicile'
            : dB === 'exaltation' && dA === 'exaltation'
              ? 'exaltation'
              : 'mixed';
        mutualReceptions.push({
          planetA: idA,
          planetB: idB,
          type,
          description: `${plA.glyph} ${plA.name} (A) em ${SIGNS[plA.position.signIndex].namePt} × ${plB.glyph} ${plB.name} (B) em ${SIGNS[plB.position.signIndex].namePt} (${type === 'domicile' ? 'Domicílio Mútuo' : type === 'exaltation' ? 'Exaltação Mútua' : 'Domicílio/Exaltação'})`,
        });
      }
    }
  }

  // 2. Full Classical Inter-Aspects (7 planets + ASC + MC + Fortuna)
  const buildPoints = (chart: CalculatedChart) => {
    const fort = chart.parts.find((x) => x.definition.id === 'fortune');
    const pts: Array<{
      id: string;
      label: string;
      glyph: string;
      lon: number;
      signIndex: SignIndex;
      classicalId?: ClassicalPlanetId;
      isLuminaryOrAngle: boolean;
    }> = chart.planets
      .filter((p) => CLASSICAL_PLANETS.includes(p.id as ClassicalPlanetId))
      .map((p) => ({
        id: p.id,
        label: p.name,
        glyph: p.glyph,
        lon: p.position.longitude,
        signIndex: p.position.signIndex,
        classicalId: p.id as ClassicalPlanetId,
        isLuminaryOrAngle: p.id === 'sun' || p.id === 'moon',
      }));

    pts.push(
      {
        id: 'asc',
        label: 'Ascendente',
        glyph: 'AC',
        lon: chart.ascendant.longitude,
        signIndex: chart.ascendant.signIndex,
        isLuminaryOrAngle: true,
      },
      {
        id: 'mc',
        label: 'Meio do Céu',
        glyph: 'MC',
        lon: chart.midheaven.longitude,
        signIndex: chart.midheaven.signIndex,
        isLuminaryOrAngle: true,
      }
    );
    if (fort) {
      pts.push({
        id: 'fortune',
        label: 'Fortuna',
        glyph: '⊗',
        lon: fort.position.longitude,
        signIndex: fort.position.signIndex,
        isLuminaryOrAngle: false,
      });
    }
    return pts;
  };

  const ptsA = buildPoints(chartA);
  const ptsB = buildPoints(chartB);

  for (const a of ptsA) {
    for (const b of ptsB) {
      const orbLimit = a.isLuminaryOrAngle || b.isLuminaryOrAngle ? 6.5 : 5.0;
      const hit = detectAspect(a.lon, b.lon, orbLimit);
      if (!hit) continue;

      const rec =
        a.classicalId && b.classicalId
          ? getInterReception(a.classicalId, a.signIndex, b.classicalId, b.signIndex)
          : { text: null, mutual: false };

      const involvesMalefic =
        a.id === 'saturn' || a.id === 'mars' || b.id === 'saturn' || b.id === 'mars';
      const involvesBenefic =
        a.id === 'jupiter' || a.id === 'venus' || b.id === 'jupiter' || b.id === 'venus';

      let quality: InterChartAspect['quality'] = 'harmonious';
      if (hit.type === 'trine' || hit.type === 'sextile') {
        quality = 'harmonious';
      } else if (hit.type === 'conjunction') {
        quality = involvesMalefic && !involvesBenefic && !rec.mutual ? 'challenging' : 'intense';
      } else {
        quality = rec.mutual ? 'intense' : 'challenging';
      }

      const significance =
        (a.id === 'sun' && b.id === 'moon') || (a.id === 'moon' && b.id === 'sun')
          ? 'Simpatia dos Luminares (Ptolomeu / Lilly)'
          : (a.id === 'venus' && b.id === 'mars') || (a.id === 'mars' && b.id === 'venus')
            ? 'Vínculo Vênus × Marte (Atração / Concórdia)'
            : a.id === 'asc' || b.id === 'asc'
              ? 'Contato direto com o Ascendente'
              : a.id === 'fortune' || b.id === 'fortune'
                ? 'Ativação da Parte da Fortuna'
                : 'Inter-aspecto clássico';

      interAspects.push({
        id: `${a.id}-${hit.type}-${b.id}`,
        pointAId: a.id,
        pointALabel: a.label,
        pointAGlyph: a.glyph,
        pointBId: b.id,
        pointBLabel: b.label,
        pointBGlyph: b.glyph,
        type: hit.type,
        orb: hit.orb,
        maxOrb: orbLimit,
        quality,
        reception: rec.text,
        mutualReception: rec.mutual,
        significance,
      });
    }
  }

  interAspects.sort((x, y) => x.orb - y.orb);

  // 3. Traditional Judgement Rules (Lilly, Ptolemy, Dorotheus, Bonatti)

  // Rule A: Luminary Sympathy (Ptolemy Tetrabiblos IV.5 & IV.7, Lilly CA)
  const lumPairs: Array<{
    lbl: string;
    a: typeof sunA;
    b: typeof moonB;
    weight: number;
  }> = [
    { lbl: '☉ Sol (A) × ☽ Lua (B)', a: sunA, b: moonB, weight: context === 'marriage' ? 16 : 12 },
    { lbl: '☽ Lua (A) × ☉ Sol (B)', a: moonA, b: sunB, weight: context === 'marriage' ? 16 : 12 },
    { lbl: '☽ Lua (A) × ☽ Lua (B)', a: moonA, b: moonB, weight: context === 'friendship' ? 12 : 9 },
    { lbl: '☉ Sol (A) × ☉ Sol (B)', a: sunA, b: sunB, weight: context === 'friendship' ? 10 : 8 },
  ];

  for (const lp of lumPairs) {
    const exact = detectAspect(lp.a.position.longitude, lp.b.position.longitude, 7.5);
    const bySign = signRelation(lp.a.position.signIndex, lp.b.position.signIndex);
    const rec = getInterReception(
      lp.a.id as ClassicalPlanetId,
      lp.a.position.signIndex,
      lp.b.id as ClassicalPlanetId,
      lp.b.position.signIndex
    );

    if (exact && (exact.type === 'trine' || exact.type === 'sextile' || exact.type === 'conjunction')) {
      findings.push({
        id: `lum-${lp.lbl}`,
        category: 'luminaries',
        title: `${lp.lbl} em ${ASPECT_DEFS[exact.type].namePt} (${exact.orb.toFixed(1)}°)`,
        authority: 'Ptolomeu (Tetrabiblos IV.5/IV.7) & William Lilly',
        verdict: 'concord',
        points: lp.weight,
        detail: `Sinal clássico de forte simpatia, compreensão mútua e estabilidade duradoura entre os nativos.${rec.text ? ` Reforçado por: ${rec.text}.` : ''}`,
      });
    } else if (exact && (exact.type === 'square' || exact.type === 'opposition')) {
      const mitigated = rec.mutual || Boolean(rec.text);
      findings.push({
        id: `lum-${lp.lbl}`,
        category: 'luminaries',
        title: `${lp.lbl} em ${ASPECT_DEFS[exact.type].namePt} (${exact.orb.toFixed(1)}°)`,
        authority: 'Ptolomeu (Tetrabiblos IV.5) & William Lilly',
        verdict: mitigated ? 'mixed' : 'friction',
        points: mitigated ? -Math.round(lp.weight * 0.35) : -Math.round(lp.weight * 0.75),
        detail: mitigated
          ? `Tensão de vontades e hábitos, porém suavizada pela recepção (${rec.text}).`
          : 'Na doutrina de Ptolomeu e Lilly, quadraturas ou oposições entre os Luminares indicam divergência de temperamento e facilidade para desentendimentos.',
      });
    } else if (bySign === 'trine' || bySign === 'sextile' || bySign === 'conjunction') {
      findings.push({
        id: `lum-sign-${lp.lbl}`,
        category: 'luminaries',
        title: `${lp.lbl} em signos compatíveis (${SIGNS[lp.a.position.signIndex].namePt} / ${SIGNS[lp.b.position.signIndex].namePt})`,
        authority: 'Ptolomeu (Consonância por Signo)',
        verdict: 'concord',
        points: Math.round(lp.weight * 0.45),
        detail: 'Mesmo fora de orbe exata, os signos se enxergam harmonicamente, favorecendo afinidade.',
      });
    } else if (bySign === 'aversion' && lp.lbl.includes('Sol (A) × ☽ Lua')) {
      findings.push({
        id: `lum-av-${lp.lbl}`,
        category: 'luminaries',
        title: `${lp.lbl} em Aversão (${SIGNS[lp.a.position.signIndex].namePt} ⊘ ${SIGNS[lp.b.position.signIndex].namePt})`,
        authority: 'Ptolomeu & Doroteu',
        verdict: 'mixed',
        points: -4,
        detail: 'Signos em aversão não se enxergam diretamente — a conexão depende de outros testemunhos do mapa.',
      });
    }
  }

  // Rule B: Ascendants & Lords of House 1 / House 7 (Lilly's Marriage & Partnership core!)
  const ascRel = signRelation(chartA.ascendant.signIndex, chartB.ascendant.signIndex);
  if (ascRel === 'conjunction' || ascRel === 'trine' || ascRel === 'sextile') {
    findings.push({
      id: 'asc-concord',
      category: 'angles',
      title: `Ascendentes em Consonância (${SIGNS[chartA.ascendant.signIndex].glyph} × ${SIGNS[chartB.ascendant.signIndex].glyph})`,
      authority: 'Ptolomeu (IV.7) & William Lilly',
      verdict: 'concord',
      points: 10,
      detail: 'Os Ascendentes estão em signos harmônicos — facilita o convívio cotidiano, postura de vida e amizade natural.',
    });
  } else if (ascRel === 'opposition') {
    findings.push({
      id: 'asc-opp',
      category: 'angles',
      title: `Ascendentes Opostos (${SIGNS[chartA.ascendant.signIndex].glyph} ☍ ${SIGNS[chartB.ascendant.signIndex].glyph})`,
      authority: 'William Lilly & Bonatti',
      verdict: context === 'marriage' || context === 'partnership' ? 'concord' : 'mixed',
      points: context === 'marriage' || context === 'partnership' ? 6 : 0,
      detail:
        'O Ascendente de um cai exatamente na Casa 7 (Parcerias/Matrimônio) do outro — espelhamento clássico de noivos e sócios, unindo perfis complementares.',
    });
  } else if (ascRel === 'square' || ascRel === 'aversion') {
    findings.push({
      id: 'asc-friction',
      category: 'angles',
      title: `Ascendentes em ${ascRel === 'square' ? 'Quadratura' : 'Aversão'} (${SIGNS[chartA.ascendant.signIndex].glyph} / ${SIGNS[chartB.ascendant.signIndex].glyph})`,
      authority: 'Ptolomeu (Tetrabiblos IV.7)',
      verdict: 'mixed',
      points: -4,
      detail: 'Estilos pessoais e abordagens de vida diferentes exigem diálogo e boa vontade mútua.',
    });
  }

  // Lords of H1 and H7 (Lilly's #1 horary/natal marriage & partnership check)
  const lord1A = chartA.cusps[0].ruler;
  const lord7A = chartA.cusps[6].ruler;
  const lord1B = chartB.cusps[0].ruler;
  const lord7B = chartB.cusps[6].ruler;

  const lord1Aspect = detectAspect(pA(lord1A).position.longitude, pB(lord1B).position.longitude, 7);
  if (lord1Aspect) {
    const rec = getInterReception(lord1A, pA(lord1A).position.signIndex, lord1B, pB(lord1B).position.signIndex);
    const harm = lord1Aspect.type === 'conjunction' || lord1Aspect.type === 'trine' || lord1Aspect.type === 'sextile';
    findings.push({
      id: 'lord1-lord1',
      category: 'lords',
      title: `Regentes dos Ascendentes: ${PLANETS[lord1A].glyph} (A) ${ASPECT_DEFS[lord1Aspect.type].glyph} ${PLANETS[lord1B].glyph} (B)`,
      authority: 'William Lilly (Christian Astrology)',
      verdict: harm ? 'concord' : rec.mutual ? 'mixed' : 'friction',
      points: harm ? 10 : rec.mutual ? 2 : -7,
      detail: harm
        ? `Os regentes da 1ª casa de ambos se ligam favoravelmente (${lord1Aspect.orb.toFixed(1)}°) — forte acordo de propósitos.`
        : `Os regentes dos Ascendentes formam aspecto tenso (${lord1Aspect.orb.toFixed(1)}°)${rec.text ? `, mitigado por ${rec.text}` : ''}.`,
    });
  }

  // Cross L1 <-> L7 for Marriage & Partnership
  if (context === 'marriage' || context === 'partnership') {
    const cross1 = detectAspect(pA(lord1A).position.longitude, pB(lord7B).position.longitude, 6.5);
    const cross2 = detectAspect(pA(lord7A).position.longitude, pB(lord1B).position.longitude, 6.5);
    for (const [tag, hit, p1, p2] of [
      ['Reg. C1 (A) × Reg. C7 (B)', cross1, lord1A, lord7B],
      ['Reg. C7 (A) × Reg. C1 (B)', cross2, lord7A, lord1B],
    ] as const) {
      if (!hit) continue;
      const harm = hit.type === 'conjunction' || hit.type === 'trine' || hit.type === 'sextile';
      findings.push({
        id: `cross-${tag}`,
        category: 'lords',
        title: `${tag}: ${PLANETS[p1].glyph} ${ASPECT_DEFS[hit.type].glyph} ${PLANETS[p2].glyph} (${hit.orb.toFixed(1)}°)`,
        authority: 'William Lilly (Regra dos Noivos & Sócios)',
        verdict: harm ? 'concord' : 'mixed',
        points: harm ? 9 : -4,
        detail: harm
          ? 'Testemunho direto de união e compromisso mútuo entre os significadores do eu (C1) e do parceiro (C7).'
          : 'Conexão intensa entre C1 e C7, porém com desafios práticos a negociar.',
      });
    }
  }

  // Rule C: Venus × Mars & Venus × Venus (Marriage & Affection)
  const vmPairs: Array<{ lbl: string; a: typeof venusA; b: typeof marsB }> = [
    { lbl: '♀ Vênus (A) × ♂ Marte (B)', a: venusA, b: marsB },
    { lbl: '♂ Marte (A) × ♀ Vênus (B)', a: marsA, b: venusB },
    { lbl: '♀ Vênus (A) × ♀ Vênus (B)', a: venusA, b: venusB },
  ];
  for (const vp of vmPairs) {
    const hit = detectAspect(vp.a.position.longitude, vp.b.position.longitude, 6.5);
    if (!hit) continue;
    const harm = hit.type === 'conjunction' || hit.type === 'trine' || hit.type === 'sextile';
    const w = context === 'marriage' ? 10 : 6;
    findings.push({
      id: `vm-${vp.lbl}`,
      category: 'venus_mars',
      title: `${vp.lbl} em ${ASPECT_DEFS[hit.type].namePt} (${hit.orb.toFixed(1)}°)`,
      authority: 'Doroteu & William Lilly',
      verdict: harm ? 'concord' : 'mixed',
      points: harm ? w : -Math.round(w * 0.4),
      detail: harm
        ? 'Excelente magnetismo afetivo, agrado mútuo e disposição conciliadora.'
        : 'Atração viva, mas com diferenças no modo de expressar afeto ou desejo.',
    });
  }

  // Rule D: Benefics (Jupiter/Venus) vs Malefics (Saturn/Mars) touching Angles or Luminaries (Lilly & Bonatti!)
  const checkTransitInfluence = (
    giver: CalculatedChart,
    receiver: CalculatedChart,
    giverTag: string,
    receiverTag: string
  ) => {
    const keyReceiverPoints = [
      { id: 'asc', label: `Ascendente (${receiverTag})`, lon: receiver.ascendant.longitude },
      { id: 'sun', label: `Sol (${receiverTag})`, lon: receiver.planets.find((p) => p.id === 'sun')!.position.longitude },
      { id: 'moon', label: `Lua (${receiverTag})`, lon: receiver.planets.find((p) => p.id === 'moon')!.position.longitude },
    ];
    for (const benefId of ['jupiter', 'venus'] as const) {
      const bp = giver.planets.find((p) => p.id === benefId)!;
      for (const rp of keyReceiverPoints) {
        const hit = detectAspect(bp.position.longitude, rp.lon, 5.0);
        if (hit && (hit.type === 'conjunction' || hit.type === 'trine' || hit.type === 'sextile')) {
          findings.push({
            id: `ben-${giverTag}-${benefId}-${rp.id}`,
            category: 'angles',
            title: `${bp.glyph} ${bp.name} (${giverTag}) ${ASPECT_DEFS[hit.type].glyph} ${rp.label} (${hit.orb.toFixed(1)}°)`,
            authority: 'Guido Bonatti & William Lilly',
            verdict: 'concord',
            points: hit.type === 'conjunction' ? 8 : 5,
            detail: `Um benéfico de ${giverTag} favorece ponto vital de ${receiverTag}, trazendo proteção, confiança e benefício concreto.`,
          });
        }
      }
    }
    for (const malId of ['saturn', 'mars'] as const) {
      const mp = giver.planets.find((p) => p.id === malId)!;
      for (const rp of keyReceiverPoints) {
        const hit = detectAspect(mp.position.longitude, rp.lon, 4.5);
        if (hit && (hit.type === 'conjunction' || hit.type === 'square' || hit.type === 'opposition')) {
          const mitigated = Boolean(mp.accidental?.inSect);
          findings.push({
            id: `mal-${giverTag}-${malId}-${rp.id}`,
            category: 'malefics',
            title: `${mp.glyph} ${mp.name} (${giverTag}) ${ASPECT_DEFS[hit.type].glyph} ${rp.label} (${hit.orb.toFixed(1)}°)`,
            authority: 'William Lilly (CA) & Ptolomeu',
            verdict: mitigated ? 'mixed' : 'friction',
            points: mitigated ? -4 : -8,
            detail:
              malId === 'saturn'
                ? `Saturno de ${giverTag} pressiona ${rp.label} — pode gerar peso, frieza ou cobrança se não houver recepção ou maturidade.`
                : `Marte de ${giverTag} fere ${rp.label} — propensão a impaciência, discussões ou choque de iniciativa.`,
          });
        }
      }
    }
  };
  checkTransitInfluence(chartB, chartA, 'B', 'A');
  checkTransitInfluence(chartA, chartB, 'A', 'B');

  // Rule E: Part of Fortune Concord (Ptolemy IV.7 — Friendship & Partnership!)
  const fortA = chartA.parts.find((x) => x.definition.id === 'fortune');
  const fortB = chartB.parts.find((x) => x.definition.id === 'fortune');
  if (fortA && fortB) {
    const fHit = detectAspect(fortA.position.longitude, fortB.position.longitude, 6.0);
    if (fHit && (fHit.type === 'conjunction' || fHit.type === 'trine' || fHit.type === 'sextile')) {
      findings.push({
        id: 'fortune-concord',
        category: 'fortune',
        title: `Partes da Fortuna em ${ASPECT_DEFS[fHit.type].namePt} (${fHit.orb.toFixed(1)}°)`,
        authority: 'Ptolomeu (Tetrabiblos IV.7)',
        verdict: 'concord',
        points: context === 'partnership' || context === 'friendship' ? 9 : 6,
        detail: 'Prosperidade material compartilhada e benefício mútuo nos negócios e na convivência.',
      });
    }
  }

  // Rule F: Mutual Receptions bonus
  if (mutualReceptions.length > 0) {
    findings.push({
      id: 'mutual-rec-bonus',
      category: 'receptions',
      title: `${mutualReceptions.length} Recepção(ões) Mútua(s) Inter-Mapas`,
      authority: 'Guido Bonatti & William Lilly',
      verdict: 'concord',
      points: Math.min(12, mutualReceptions.length * 6),
      detail:
        'Na tradição clássica, a recepção mútua cria lealdade, troca justa e capacidade de superar até aspectos difíceis.',
    });
  }

  // Rule G: Temperament compatibility
  const temperamentMatch = compareTemperaments(chartA, chartB);
  findings.push({
    id: 'temp-match',
    category: 'temperament',
    title: `Temperamentos: ${temperamentMatch.label}`,
    authority: 'Doutrina Humoral Clássica (Galeno / Lilly)',
    verdict:
      temperamentMatch.scoreDelta > 0
        ? 'concord'
        : temperamentMatch.scoreDelta < 0
          ? 'mixed'
          : 'mixed',
    points: temperamentMatch.scoreDelta,
    detail: temperamentMatch.detail,
  });

  // Sort findings: strongest positive & negative first
  findings.sort((a, b) => Math.abs(b.points) - Math.abs(a.points));

  const rawPoints = findings.reduce((s, f) => s + f.points, 0);
  const concordScore = Math.max(5, Math.min(99, Math.round(52 + rawPoints)));

  const concordGrade: TraditionalComparisonReport['concordGrade'] =
    concordScore >= 76
      ? 'Excelente Consonância'
      : concordScore >= 58
        ? 'Boa Harmonia'
        : concordScore >= 42
          ? 'Mista (Exige Ajuste)'
          : 'Atrito Acentuado';

  const concords = findings.filter((f) => f.verdict === 'concord').length;
  const frictions = findings.filter((f) => f.verdict === 'friction').length;
  const ctxName = COMPARISON_CONTEXTS.find((c) => c.id === context)?.label ?? 'Comparação';

  const verdictSummary = `${ctxName}: ${concordGrade} (${concordScore}/100), com ${concords} testemunho(s) de concórdia e ${frictions} ponto(s) de atrito clássico entre ${chartA.input.name} e ${chartB.input.name}.`;

  return {
    context,
    chartAName: chartA.input.name,
    chartBName: chartB.input.name,
    concordScore,
    concordGrade,
    verdictSummary,
    findings,
    temperamentMatch,
    interAspects,
    mutualReceptions,
    bInAHouses: buildHouseOverlays(chartB, chartA, context),
    aInBHouses: buildHouseOverlays(chartA, chartB, context),
  };
}

/**
 * Multi-chart summary (2, 3, or 4 overlaid charts):
 * Evaluates every pairwise combination and finds zodiacal signs shared across multiple charts.
 */
export function computeMultiChartSummary(
  charts: CalculatedChart[],
  context: ComparisonContext = 'general'
): MultiChartSummary {
  const pairs: MultiChartMatrixPair[] = [];
  for (let i = 0; i < charts.length; i++) {
    for (let j = i + 1; j < charts.length; j++) {
      const rep = compareTraditionalCharts(charts[i], charts[j], context);
      const top = rep.findings[0]?.title ?? 'Inter-aspectos avaliados';
      pairs.push({
        indexA: i,
        indexB: j,
        nameA: charts[i].input.name,
        nameB: charts[j].input.name,
        score: rep.concordScore,
        grade: rep.concordGrade,
        topHighlight: top,
      });
    }
  }

  // Shared zodiacal sign concentrations across all overlaid charts
  const signBuckets = new Map<SignIndex, { chartSet: Set<number>; planets: string[] }>();
  charts.forEach((ch, idx) => {
    const tag = String.fromCharCode(65 + idx); // A, B, C, D
    const points: Array<{ label: string; signIndex: SignIndex }> = [
      { label: `AC(${tag})`, signIndex: ch.ascendant.signIndex },
      ...ch.planets
        .filter((p) => CLASSICAL_PLANETS.includes(p.id as ClassicalPlanetId))
        .map((p) => ({ label: `${p.glyph}(${tag})`, signIndex: p.position.signIndex })),
    ];
    for (const pt of points) {
      const b = signBuckets.get(pt.signIndex) ?? { chartSet: new Set<number>(), planets: [] };
      b.chartSet.add(idx);
      b.planets.push(pt.label);
      signBuckets.set(pt.signIndex, b);
    }
  });

  const sharedHotSigns = Array.from(signBuckets.entries())
    .filter(([, b]) => b.chartSet.size >= Math.min(2, charts.length) && b.planets.length >= 3)
    .sort((a, b) => b[1].planets.length - a[1].planets.length)
    .slice(0, 5)
    .map(([signIndex, b]) => ({
      signIndex,
      signName: SIGNS[signIndex].namePt,
      glyph: SIGNS[signIndex].glyph,
      planets: b.planets,
    }));

  return {
    chartCount: charts.length,
    chartNames: charts.map((c) => c.input.name),
    pairs,
    sharedHotSigns,
  };
}
