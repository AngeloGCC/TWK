import { ASPECT_DEFS, CLASSICAL_PLANETS, PLANETS, SIGNS } from './constants';
import { computeAlmutenFiguris } from './primaryDirections';
import {
  CORE_TEMPERAMENT_METHOD_IDS,
  computeTemperament,
  elementToHumor,
  moonPhaseHumor,
  planetPhaseModifiedHumor,
  planetToHumor,
  sunSeasonHumor,
} from './temperament';
import type {
  AspectType,
  CalculatedChart,
  ClassicalPlanetId,
  TemperamentKind,
  TemperamentMethodId,
} from './types';

export type FourHumor = 'sanguine' | 'choleric' | 'melancholic' | 'phlegmatic';

export interface PhysiognomyFactor {
  label: string;
  detail: string;
  calor: number;
  umidez: number;
}

export interface PhysiognomySegmentReport {
  id: 'forehead' | 'jaw' | 'chin';
  namePt: string;
  areaPt: string;
  dominant: FourHumor;
  dominantNamePt: string;
  calor: number;
  umidez: number;
  calorNorm: number;  // -1..+1 (Cold..Hot)
  umidezNorm: number; // -1..+1 (Dry..Wet)
  meaningPt: string;
  factors: PhysiognomyFactor[];
  /** Present when calculated with consensus median mode */
  consensusMeta?: {
    acceptedCalor: number;
    excludedCalor: number;
    acceptedUmidez: number;
    excludedUmidez: number;
    excludedMethods: string[];
  };
}

export interface PhysiognomyReport {
  activeMethod: TemperamentMethodId;
  /** Profile strictly matching the active global Temperament calculation */
  global: {
    dominant: FourHumor;
    namePt: string;
    calorNorm: number;
    umidezNorm: number;
    calorTotal: number;
    umidezTotal: number;
  };
  /** 3 independent traditional segments: Testa, Maxilar, Queixo */
  forehead: PhysiognomySegmentReport;
  jaw: PhysiognomySegmentReport;
  chin: PhysiognomySegmentReport;
  /** Brief synthesis of the composite profile */
  summaryPt: string;
}

const HUMOR_NAME_PT: Record<FourHumor, string> = {
  sanguine: 'Sanguíneo',
  choleric: 'Colérico',
  melancholic: 'Melancólico',
  phlegmatic: 'Fleumático',
};

const SEGMENT_MEANINGS: Record<'forehead' | 'jaw' | 'chin', Record<FourHumor, string>> = {
  forehead: {
    sanguine: 'Testa inclinada/aberta: pensamento rápido, associativo, intuitivo e comunicativo.',
    choleric: 'Testa reta/curta: raciocínio direto, decisivo, focado em objetivos concretos.',
    phlegmatic: 'Testa arredondada/abaulada: mente receptiva, imaginativa, reflexiva e calma.',
    melancholic: 'Testa angular/marcada: pensamento analítico, concentrado, metódico e profundo.',
  },
  jaw: {
    sanguine: 'Maxilar largo/em ângulo reto (90°): sustentação firme, ampla e constante a longo prazo.',
    choleric: 'Maxilar seco e anguloso: persistência incisiva, combativa e voltada à superação.',
    phlegmatic: 'Maxilar suave/arredondado: ritmo adaptável, resiliente sem rigidez excessiva.',
    melancholic: 'Maxilar inclinado/estreito: esforço seletivo, disciplinado, paciente e contido.',
  },
  chin: {
    sanguine: 'Queixo arredondado/projetado: reação imediata expansiva, calorosa e otimista.',
    choleric: 'Queixo reto/vertical: execução frontal, assertiva e pronta para agir no aqui e agora.',
    phlegmatic: 'Queixo macio/retraído: resposta ponderada, serena e avessa a atritos diretos.',
    melancholic: 'Queixo estreito/anguloso: decisão precisa, cautelosa e autocontrolada no instante.',
  },
};

const TWK_ASPECTS: readonly AspectType[] = ['conjunction', 'opposition', 'square', 'trine'];

function pickHumor(calor: number, umidez: number, fallback: FourHumor = 'sanguine'): FourHumor {
  if (calor > 0 && umidez > 0) return 'sanguine';
  if (calor > 0 && umidez < 0) return 'choleric';
  if (calor < 0 && umidez < 0) return 'melancholic';
  if (calor < 0 && umidez > 0) return 'phlegmatic';
  if (calor > 0) return fallback === 'choleric' ? 'choleric' : 'sanguine';
  if (calor < 0) return fallback === 'melancholic' ? 'melancholic' : 'phlegmatic';
  if (umidez > 0) return fallback === 'phlegmatic' ? 'phlegmatic' : 'sanguine';
  if (umidez < 0) return fallback === 'melancholic' ? 'melancholic' : 'choleric';
  return fallback;
}

function clamp1(v: number): number {
  return Math.max(-1, Math.min(1, v));
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function humorFromGlobal(kind: TemperamentKind, calor: number, umidez: number): FourHumor {
  if (kind === 'sanguine' || kind === 'choleric' || kind === 'melancholic' || kind === 'phlegmatic') {
    return kind;
  }
  return pickHumor(calor, umidez, 'sanguine');
}

function planetHumorForMethod(
  chart: CalculatedChart,
  planetId: ClassicalPlanetId,
  method: TemperamentMethodId
) {
  const p = chart.planets.find((x) => x.id === planetId)!;
  const isTwk = method === 'twk_weighted' || method === 'twk_equal' || method === 'custom';
  if (isTwk && planetId === 'mercury') {
    return elementToHumor(SIGNS[p.position.signIndex].element);
  }
  if (method === 'greenbaum_ptolemy') {
    return planetPhaseModifiedHumor(planetId, Boolean(p.accidental?.oriental));
  }
  return planetToHumor(planetId, Boolean(p.accidental?.oriental));
}

function buildSegmentForMethod(
  chart: CalculatedChart,
  id: 'forehead' | 'jaw' | 'chin',
  method: TemperamentMethodId
): PhysiognomySegmentReport {
  const isTwk = method === 'twk_weighted' || method === 'twk_equal' || method === 'custom';
  const excludeSextiles = isTwk;
  const majorW = method === 'twk_equal' ? 1 : method === 'twk_weighted' || method === 'zoller_medieval' ? 2 : 1;
  const factors: PhysiognomyFactor[] = [];

  const addF = (label: string, detail: string, cSign: number, uSign: number, w: number) => {
    factors.push({ label, detail, calor: round2(cSign * w), umidez: round2(uSign * w) });
  };

  if (id === 'forehead') {
    const mercury = chart.planets.find((p) => p.id === 'mercury')!;
    const mSign = SIGNS[mercury.position.signIndex];
    const mh = planetHumorForMethod(chart, 'mercury', method);
    addF('Mercúrio', `${mercury.glyph} ${mh.humorName}`, mh.calorSign, mh.umidezSign, majorW);

    const ms = elementToHumor(mSign.element);
    addF('Signo de Mercúrio', `${mSign.glyph} ${mSign.namePt}`, ms.calorSign, ms.umidezSign, 1);

    const spirit = chart.parts.find((pt) => pt.definition.id === 'spirit');
    if (spirit) {
      const spSign = SIGNS[spirit.position.signIndex];
      const sh = elementToHumor(spSign.element);
      addF('Parte do Espírito', `${spSign.glyph} ${spSign.namePt}`, sh.calorSign, sh.umidezSign, 1);
      const srH = planetHumorForMethod(chart, spirit.ruler, method);
      addF('Regente do Espírito', `${PLANETS[spirit.ruler].glyph} ${PLANETS[spirit.ruler].namePt}`, srH.calorSign, srH.umidezSign, 0.5);
    }

    for (const asp of chart.aspects) {
      if (asp.pointA !== 'mercury' && asp.pointB !== 'mercury') continue;
      if (excludeSextiles && !TWK_ASPECTS.includes(asp.type)) continue;
      const other = asp.pointA === 'mercury' ? asp.pointB : asp.pointA;
      if (!CLASSICAL_PLANETS.includes(other as ClassicalPlanetId)) continue;
      const oh = planetHumorForMethod(chart, other as ClassicalPlanetId, method);
      addF(`Aspecto a ☿ (${ASPECT_DEFS[asp.type].glyph})`, PLANETS[other as ClassicalPlanetId].namePt, oh.calorSign, oh.umidezSign, 0.5);
    }
  } else if (id === 'jaw') {
    const saturn = chart.planets.find((p) => p.id === 'saturn')!;
    const satSign = SIGNS[saturn.position.signIndex];
    const sh = planetHumorForMethod(chart, 'saturn', method);
    addF('Saturno (Estrutura)', `${saturn.glyph} ${sh.humorName}`, sh.calorSign, sh.umidezSign, majorW);

    const sSignH = elementToHumor(satSign.element);
    addF('Signo de Saturno', `${satSign.glyph} ${satSign.namePt}`, sSignH.calorSign, sSignH.umidezSign, 1);

    const sun = chart.planets.find((p) => p.id === 'sun')!;
    const season = sunSeasonHumor(sun.position.longitude);
    addF('Estação do Sol', season.label, season.humor.calorSign, season.humor.umidezSign, 1);

    const almId = computeAlmutenFiguris(chart).winner;
    const ah = planetHumorForMethod(chart, almId, method);
    addF('Almuten Figuris', `${PLANETS[almId].glyph} ${PLANETS[almId].namePt}`, ah.calorSign, ah.umidezSign, method === 'zoller_medieval' ? 2 : 1);

    for (const asp of chart.aspects) {
      if (asp.pointA !== 'saturn' && asp.pointB !== 'saturn') continue;
      if (excludeSextiles && !TWK_ASPECTS.includes(asp.type)) continue;
      const other = asp.pointA === 'saturn' ? asp.pointB : asp.pointA;
      if (!CLASSICAL_PLANETS.includes(other as ClassicalPlanetId)) continue;
      const oh = planetHumorForMethod(chart, other as ClassicalPlanetId, method);
      addF(`Aspecto a ♄ (${ASPECT_DEFS[asp.type].glyph})`, PLANETS[other as ClassicalPlanetId].namePt, oh.calorSign, oh.umidezSign, 0.5);
    }
  } else {
    const ascSign = SIGNS[chart.ascendant.signIndex];
    const ah = elementToHumor(ascSign.element);
    addF('Ascendente', `${ascSign.glyph} ${ascSign.namePt}`, ah.calorSign, ah.umidezSign, majorW);

    const rulerId = ascSign.domicile;
    const rh = planetHumorForMethod(chart, rulerId, method);
    addF('Regente do ASC', `${PLANETS[rulerId].glyph} ${PLANETS[rulerId].namePt}`, rh.calorSign, rh.umidezSign, 1);

    const marsH = planetHumorForMethod(chart, 'mars', method);
    addF('Marte (Impulso)', `♂ ${marsH.humorName}`, marsH.calorSign, marsH.umidezSign, 0.75);

    const moon = chart.planets.find((p) => p.id === 'moon')!;
    const sun = chart.planets.find((p) => p.id === 'sun')!;
    const phase = moonPhaseHumor(sun.position.longitude, moon.position.longitude);
    addF('Fase Lunar', phase.label, phase.humor.calorSign, phase.humor.umidezSign, 1);

    for (const p of chart.planets.filter((x) => CLASSICAL_PLANETS.includes(x.id as ClassicalPlanetId) && x.house === 1)) {
      const ph = planetHumorForMethod(chart, p.id as ClassicalPlanetId, method);
      addF('Planeta na Casa 1', `${p.glyph} ${p.name}`, ph.calorSign, ph.umidezSign, 1);
    }
  }

  let calor = 0;
  let umidez = 0;
  let absC = 0;
  let absU = 0;
  for (const f of factors) {
    calor += f.calor;
    umidez += f.umidez;
    absC += Math.abs(f.calor);
    absU += Math.abs(f.umidez);
  }
  calor = round2(calor);
  umidez = round2(umidez);
  const calorNorm = absC > 0 ? round2(clamp1(calor / absC)) : 0;
  const umidezNorm = absU > 0 ? round2(clamp1(umidez / absU)) : 0;
  const dominant = pickHumor(calorNorm, umidezNorm, humorFromGlobal(chart.temperament.primary, chart.temperament.calorTotal, chart.temperament.umidezTotal));

  return {
    id,
    namePt: id === 'forehead' ? 'Testa' : id === 'jaw' ? 'Maxilar' : 'Queixo',
    areaPt:
      id === 'forehead'
        ? 'Mente / Forma de pensar'
        : id === 'jaw'
          ? 'Ação a longo prazo'
          : 'Ação no aqui e agora',
    dominant,
    dominantNamePt: HUMOR_NAME_PT[dominant],
    calor,
    umidez,
    calorNorm,
    umidezNorm,
    meaningPt: SEGMENT_MEANINGS[id][dominant],
    factors,
  };
}

function buildMedianSegment(
  chart: CalculatedChart,
  id: 'forehead' | 'jaw' | 'chin'
): PhysiognomySegmentReport {
  const runs = CORE_TEMPERAMENT_METHOD_IDS.map((mId) => ({
    mId,
    seg: buildSegmentForMethod(chart, id, mId),
  }));

  const cPos = runs.filter((r) => r.seg.calorNorm > 1e-6).length;
  const cNeg = runs.filter((r) => r.seg.calorNorm < -1e-6).length;
  const cMaj = cPos > cNeg ? 1 : cNeg > cPos ? -1 : 0;

  const uPos = runs.filter((r) => r.seg.umidezNorm > 1e-6).length;
  const uNeg = runs.filter((r) => r.seg.umidezNorm < -1e-6).length;
  const uMaj = uPos > uNeg ? 1 : uNeg > uPos ? -1 : 0;

  const acceptedC = runs.filter((r) => cMaj === 0 || Math.sign(r.seg.calorNorm) === cMaj || Math.abs(r.seg.calorNorm) <= 1e-6);
  const excludedC = runs.filter((r) => cMaj !== 0 && Math.sign(r.seg.calorNorm) === -cMaj);

  const acceptedU = runs.filter((r) => uMaj === 0 || Math.sign(r.seg.umidezNorm) === uMaj || Math.abs(r.seg.umidezNorm) <= 1e-6);
  const excludedU = runs.filter((r) => uMaj !== 0 && Math.sign(r.seg.umidezNorm) === -uMaj);

  const calorNorm = round2(median(acceptedC.map((r) => r.seg.calorNorm)));
  const umidezNorm = round2(median(acceptedU.map((r) => r.seg.umidezNorm)));
  const calor = round2(calorNorm * 4);
  const umidez = round2(umidezNorm * 4);
  const dominant = pickHumor(calorNorm, umidezNorm, 'sanguine');

  const exclSet = new Set([...excludedC.map((x) => x.mId), ...excludedU.map((x) => x.mId)]);
  const shortMap: Record<TemperamentMethodId, string> = {
    twk_weighted: 'TWK ±2',
    twk_equal: 'TWK ±1',
    lilly_classic: 'Lilly',
    greenbaum_ptolemy: 'Greenbaum',
    frawley_applied: 'Frawley',
    bonatti_medieval: 'Bonatti',
    zoller_medieval: 'Zoller',
    consensus_median: 'Mediana',
    custom: 'Custom',
  };

  return {
    id,
    namePt: id === 'forehead' ? 'Testa' : id === 'jaw' ? 'Maxilar' : 'Queixo',
    areaPt:
      id === 'forehead'
        ? 'Mente / Forma de pensar'
        : id === 'jaw'
          ? 'Ação a longo prazo'
          : 'Ação no aqui e agora',
    dominant,
    dominantNamePt: HUMOR_NAME_PT[dominant],
    calor,
    umidez,
    calorNorm,
    umidezNorm,
    meaningPt: SEGMENT_MEANINGS[id][dominant],
    factors: runs.map((r) => ({
      label: shortMap[r.mId],
      detail: `${r.seg.dominantNamePt}${exclSet.has(r.mId) ? ' (excluído num eixo)' : ' (aceito)'}`,
      calor: round2(r.seg.calorNorm * 4),
      umidez: round2(r.seg.umidezNorm * 4),
    })),
    consensusMeta: {
      acceptedCalor: acceptedC.length,
      excludedCalor: excludedC.length,
      acceptedUmidez: acceptedU.length,
      excludedUmidez: excludedU.length,
      excludedMethods: Array.from(exclSet).map((m) => shortMap[m]),
    },
  };
}

export function computePhysiognomy(
  chart: CalculatedChart,
  forceMedian = false
): PhysiognomyReport {
  const activeMethod: TemperamentMethodId = forceMedian
    ? 'consensus_median'
    : chart.temperament.method;

  const globalReport = forceMedian
    ? computeTemperament(chart, {
        ...(chart.settings.temperamentConfig ?? { method: 'consensus_median' }),
        method: 'consensus_median',
      } as never)
    : chart.temperament;

  const tSum = globalReport.totals.hot + globalReport.totals.cold;
  const mSum = globalReport.totals.moist + globalReport.totals.dry;
  const globalCalorNorm = tSum > 0 ? round2(clamp1(globalReport.calorTotal / tSum)) : 0;
  const globalUmidezNorm = mSum > 0 ? round2(clamp1(globalReport.umidezTotal / mSum)) : 0;
  const globalDominant = humorFromGlobal(globalReport.primary, globalReport.calorTotal, globalReport.umidezTotal);

  const forehead =
    activeMethod === 'consensus_median'
      ? buildMedianSegment(chart, 'forehead')
      : buildSegmentForMethod(chart, 'forehead', activeMethod);
  const jaw =
    activeMethod === 'consensus_median'
      ? buildMedianSegment(chart, 'jaw')
      : buildSegmentForMethod(chart, 'jaw', activeMethod);
  const chin =
    activeMethod === 'consensus_median'
      ? buildMedianSegment(chart, 'chin')
      : buildSegmentForMethod(chart, 'chin', activeMethod);

  const summaryPt = `Testa ${forehead.dominantNamePt} · Maxilar ${jaw.dominantNamePt} · Queixo ${chin.dominantNamePt}`;

  return {
    activeMethod,
    global: {
      dominant: globalDominant,
      namePt: HUMOR_NAME_PT[globalDominant],
      calorNorm: globalCalorNorm,
      umidezNorm: globalUmidezNorm,
      calorTotal: globalReport.calorTotal,
      umidezTotal: globalReport.umidezTotal,
    },
    forehead,
    jaw,
    chin,
    summaryPt,
  };
}
