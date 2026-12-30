import type SwissEph from 'swisseph-wasm';
import { ASPECT_DEFS, CLASSICAL_PLANETS, PLANETS, SIGNS } from './constants';
import { angularDistance, jdToDate, norm360, signedAngleDiff, toZodiacPosition } from './math';
import type {
  CalculatedChart,
  ClassicalPlanetId,
  SignIndex,
  TemperamentKind,
  ZodiacPosition,
} from './types';

export interface ZodiacMelothesiaEntry {
  signIndex: SignIndex;
  signName: string;
  glyph: string;
  elementPt: string;
  humorPt: string;
  bodyParts: string;
  organsAndSystems: string;
  ruler: ClassicalPlanetId;
}

/**
 * Classical Melothesia (Zodiacal Man — Ptolemy, Manilius, Bonatti, Lilly, Culpeper).
 */
export const ZODIAC_MELOTHESIA: ZodiacMelothesiaEntry[] = [
  { signIndex: 0, signName: 'Áries', glyph: '♈', elementPt: 'Fogo', humorPt: 'Colérico', bodyParts: 'Cabeça, rosto, crânio e cérebro', organsAndSystems: 'Olhos, mandíbula superior, febres agudas, enxaquecas', ruler: 'mars' },
  { signIndex: 1, signName: 'Touro', glyph: '♉', elementPt: 'Terra', humorPt: 'Melancólico', bodyParts: 'Pescoço, garganta e nuca', organsAndSystems: 'Tireoide, amígdalas, cordas vocais, vértebras cervicais', ruler: 'venus' },
  { signIndex: 2, signName: 'Gêmeos', glyph: '♊', elementPt: 'Ar', humorPt: 'Sanguíneo', bodyParts: 'Ombros, braços, mãos e clavículas', organsAndSystems: 'Pulmões, brônquios, sistema respiratório superior e nervos periféricos', ruler: 'mercury' },
  { signIndex: 3, signName: 'Câncer', glyph: '♋', elementPt: 'Água', humorPt: 'Fleumático', bodyParts: 'Peito, seios, costelas e estômago', organsAndSystems: 'Digestão, mucosas, diafragma, fluidos corporais', ruler: 'moon' },
  { signIndex: 4, signName: 'Leão', glyph: '♌', elementPt: 'Fogo', humorPt: 'Colérico', bodyParts: 'Coração, costas superiores e coluna dorsal', organsAndSystems: 'Circulação arterial principal, vitalidade geral e costelas', ruler: 'sun' },
  { signIndex: 5, signName: 'Virgem', glyph: '♍', elementPt: 'Terra', humorPt: 'Melancólico', bodyParts: 'Ventre, abdômen e intestinos', organsAndSystems: 'Intestino delgado, assimilação digestiva, baço e peritônio', ruler: 'mercury' },
  { signIndex: 6, signName: 'Libra', glyph: '♎', elementPt: 'Ar', humorPt: 'Sanguíneo', bodyParts: 'Rins, região lombar e quadris', organsAndSystems: 'Equilíbrio de fluidos, sistema renal, pele e bexiga', ruler: 'venus' },
  { signIndex: 7, signName: 'Escorpião', glyph: '♏', elementPt: 'Água', humorPt: 'Fleumático', bodyParts: 'Órgãos reprodutores, bexiga e reto', organsAndSystems: 'Eliminação, pelve, próstata/útero, sistema excretor', ruler: 'mars' },
  { signIndex: 8, signName: 'Sagitário', glyph: '♐', elementPt: 'Fogo', humorPt: 'Colérico', bodyParts: 'Coxas, glúteos e fêmur', organsAndSystems: 'Nervo ciático, fígado (por Júpiter), artérias das pernas', ruler: 'jupiter' },
  { signIndex: 9, signName: 'Capricórnio', glyph: '♑', elementPt: 'Terra', humorPt: 'Melancólico', bodyParts: 'Joelhos, ossos e articulações', organsAndSystems: 'Esqueleto, pele seca, dentes, cartilagens e tendões', ruler: 'saturn' },
  { signIndex: 10, signName: 'Aquário', glyph: '♒', elementPt: 'Ar', humorPt: 'Sanguíneo', bodyParts: 'Canelas, panturrilhas e tornozelos', organsAndSystems: 'Circulação venosa das pernas, oxigenação sanguínea e nervos', ruler: 'saturn' },
  { signIndex: 11, signName: 'Peixes', glyph: '♓', elementPt: 'Água', humorPt: 'Fleumático', bodyParts: 'Pés, dedos dos pés e sistema linfático', organsAndSystems: 'Retenção de líquidos, mucosidades, sono e imunidade humoral', ruler: 'jupiter' },
];

export interface PlanetaryMedicalEntry {
  planetId: ClassicalPlanetId;
  humor: string;
  organs: string;
  diseaseTypes: string;
  herbsAndRegimen: string;
}

export const PLANETARY_MEDICAL_TABLE: Record<ClassicalPlanetId, PlanetaryMedicalEntry> = {
  sun: {
    planetId: 'sun',
    humor: 'Quente e Seco (moderado)',
    organs: 'Coração, artérias, vitalidade, coluna dorsal, olho direito (homens) / esquerdo (mulheres)',
    diseaseTypes: 'Palpitações, febres ardentes, esgotamento vital, insolação, inflamações oculares',
    herbsAndRegimen: 'Ervas solares (camomila, alecrim, calêndula, açafrão); luz solar moderada e repouso cardíaco',
  },
  moon: {
    planetId: 'moon',
    humor: 'Fria e Úmida',
    organs: 'Estômago, cérebro (fluidos), peito, útero, mucosas, fluidos corporais',
    diseaseTypes: 'Retenção de líquidos, catarro, má digestão fria, oscilações hormonais, hidropisia',
    herbsAndRegimen: 'Ervas lunares (erva-cidreira, alface, pepino, malva); higiene do sono e refeições quentes/leves',
  },
  mercury: {
    planetId: 'mercury',
    humor: 'Variável (tende a Seco e Frio)',
    organs: 'Sistema nervoso, pulmões/brônquios, língua, mãos, intestinos superiores',
    diseaseTypes: 'Ansiedade nervosa, insônia mental, tosse seca, vertigem, distúrbios da fala/respiração',
    herbsAndRegimen: 'Ervas mercuriais (lavanda, erva-doce, valeriana, hortelã); silêncio mental e respiração profunda',
  },
  venus: {
    planetId: 'venus',
    humor: 'Temperadamente Fria e Úmida',
    organs: 'Rins, garganta, sistema venoso, pele, aparelho reprodutor',
    diseaseTypes: 'Excesso de doces/riquezas, afecções renais ou de garganta, relaxamento excessivo dos tecidos',
    herbsAndRegimen: 'Ervas venusianas (rosa, tomilho, verbena, milefólio); moderação alimentar e hidratação pura',
  },
  mars: {
    planetId: 'mars',
    humor: 'Excessivamente Quente e Seco (Colérico)',
    organs: 'Vesícula biliar, músculos, sangue arterial, cabeça, adrenalina',
    diseaseTypes: 'Febres agudas, inflamações súbitas, cortes, queimaduras, enxaquecas, irritações biliares',
    herbsAndRegimen: 'Contrário galênico (refrescante/úmido): ervas de Vênus/Lua; evitar excesso de picantes, álcool e ira',
  },
  jupiter: {
    planetId: 'jupiter',
    humor: 'Quente e Úmido (Sanguíneo)',
    organs: 'Fígado, sangue arterial, pulmões, metabolismo de crescimento e abundância',
    diseaseTypes: 'Plétora sanguínea, sobrecarga hepática, gota, excessos alimentares ou inflamatórios úmidos',
    herbsAndRegimen: 'Ervas jupiterianas (dente-de-leão, sálvia, borragem, hissopo); frugalidade e caminhadas ao ar fresco',
  },
  saturn: {
    planetId: 'saturn',
    humor: 'Excessivamente Frio e Seco (Melancólico)',
    organs: 'Baço, ossos, dentes, articulações, pele seca, ouvido direito',
    diseaseTypes: 'Doenças crônicas e lentas, rigidez articular, constipação, resfriamentos profundos, melancolia',
    herbsAndRegimen: 'Contrário galênico (aquecedor/úmido): alimentos mornos e nutritivos, movimento regular, sol e calor',
  },
};

export interface SensitiveBodyArea {
  signIndex: SignIndex;
  signName: string;
  glyph: string;
  bodyParts: string;
  organs: string;
  severity: 'high' | 'moderate';
  reasons: string[];
}

export interface CriticalDayEntry {
  phaseLabel: string;
  angleDeg: number;
  kind: 'indicative' | 'critical' | 'return';
  jdUt: number;
  dateLocalLabel: string;
  daysAfterStart: number;
  moonPosition: ZodiacPosition;
  aspectsToNatalMoon: string[];
  transitingAspects: string[];
  prognosis: 'favorable' | 'mixed' | 'critical';
  prognosisText: string;
}

export interface SurgeryWarningReport {
  moonSignName: string;
  moonSignGlyph: string;
  avoidBodyArea: string;
  moonPhaseLabel: string;
  isWaxing: boolean;
  isVoidOfCourse: boolean;
  maleficAfflictions: string[];
  beneficSupports: string[];
  overallCaution: 'avoid' | 'caution' | 'acceptable';
  summary: string;
}

export interface HumoralRegimenAdvice {
  dominantTemperament: string;
  excessQuality: string;
  galenicCounterQuality: string;
  dietGuidance: string;
  lifestyleGuidance: string;
  classicalHerbsNote: string;
}

export interface MedicalHouseAssessment {
  patientSummary: string;
  patientVitality: 'strong' | 'moderate' | 'vulnerable';
  diseaseHouse6Summary: string;
  diseaseNature: string;
  diseaseDurationByModality: string;
  chronicHouse12Summary: string;
  physicianHouse7Summary: string;
  medicineHouse10Summary: string;
  partOfSicknessNote: string;
}

export interface MedicalAstrologyReport {
  regimen: HumoralRegimenAdvice;
  houses: MedicalHouseAssessment;
  sensitiveAreas: SensitiveBodyArea[];
  surgeryWarning: SurgeryWarningReport;
  criticalDays: CriticalDayEntry[];
}

function formatLocalDate(jdUt: number, utcOffsetHours: number): string {
  const d = new Date(jdToDate(jdUt).getTime() + utcOffsetHours * 3600000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

function buildHumoralRegimen(primary: TemperamentKind, calor: number, umidez: number): HumoralRegimenAdvice {
  switch (primary) {
    case 'choleric':
      return {
        dominantTemperament: 'Colérico (Bile Amarela · Fogo)',
        excessQuality: `Excesso de Calor (${calor > 0 ? `+${calor}` : calor}) e Secura (${umidez})`,
        galenicCounterQuality: 'Refrescar e Umedecer (Frio e Úmido — Lua / Vênus)',
        dietGuidance:
          'Priorizar alimentos frescos, hidratantes, folhas verdes, frutas aquosas e sopas leves; moderar pimentas, álcool, frituras, jejuns bruscos e estimulantes.',
        lifestyleGuidance:
          'Sono reparador antes da meia-noite, ambientes ventilados, pausas para dissipar tensão e evitar sobrecarga competitiva ou calor extremo.',
        classicalHerbsNote:
          'Tradição de Culpeper: ervas refrescantes/umedecedoras (erva-cidreira, camomila, malva, hortelã, dente-de-leão para o fígado/vesícula).',
      };
    case 'sanguine':
      return {
        dominantTemperament: 'Sanguíneo (Sangue · Ar)',
        excessQuality: `Excesso de Calor (${calor > 0 ? `+${calor}` : calor}) e Umidez (${umidez > 0 ? `+${umidez}` : umidez})`,
        galenicCounterQuality: 'Moderar e Secar suavemente (Frio e Seco — equilíbrio sem excessos)',
        dietGuidance:
          'Alimentação frugal e regular, evitando excesso de açúcares, massas pesadas, carnes ricas e bebidas fermentadas (prevenir plétora sanguínea).',
        lifestyleGuidance:
          'Rotina estruturada, atividade física aeróbica constante ao ar fresco e disciplina nos horários de descanso.',
        classicalHerbsNote:
          'Tradição de Culpeper: tónicos adstringentes suaves e digestivos (sálvia, alecrim, erva-doce, chá verde/amargos leves).',
      };
    case 'melancholic':
      return {
        dominantTemperament: 'Melancólico (Bile Negra · Terra)',
        excessQuality: `Excesso de Frio (${calor}) e Secura (${umidez})`,
        galenicCounterQuality: 'Aquecer e Umedecer (Quente e Úmido — Júpiter / Sol moderado)',
        dietGuidance:
          'Refeições mornas, nutritivas, caldos, azeite, raízes cozidas e especiarias suaves (gengibre, canela); evitar comidas muito frias, secas ou ultraprocessadas.',
        lifestyleGuidance:
          'Exposição regular à luz solar, movimento articular suave diário, música/convívio alegre e descanso contra excesso de preocupação.',
        classicalHerbsNote:
          'Tradição de Culpeper: ervas aquecedoras e umedecedoras (borragem, erva-cidreira, gengibre suave, alecrim, lavanda).',
      };
    case 'phlegmatic':
      return {
        dominantTemperament: 'Fleumático (Fleuma · Água)',
        excessQuality: `Excesso de Frio (${calor}) e Umidez (${umidez > 0 ? `+${umidez}` : umidez})`,
        galenicCounterQuality: 'Aquecer e Secar (Quente e Seco — Sol / Marte moderado)',
        dietGuidance:
          'Alimentos quentes, leves, secos e bem temperados (gengibre, tomilho, pimenta-do-reino moderada, chás quentes); reduzir laticínios frios, açúcar e excesso de líquidos gelados.',
        lifestyleGuidance:
          'Atividade física vigorosa para ativar a circulação, ambientes secos e ensolarados e evitar sono prolongado em excesso.',
        classicalHerbsNote:
          'Tradição de Culpeper: ervas aquecedoras e secantes (tomilho, hissopo, sálvia, gengibre, canela, alecrim).',
      };
    default:
      return {
        dominantTemperament: 'Temperado (Equilíbrio Humoral)',
        excessQuality: `Calor (${calor}) e Umidez (${umidez}) equilibrados`,
        galenicCounterQuality: 'Manter o equilíbrio conforme a estação do ano',
        dietGuidance:
          'Dieta variada e sazonal: alimentos mais frescos no verão e mais mornos e nutritivos no inverno.',
        lifestyleGuidance:
          'Manter regularidade nas 6 Coisas Não-Naturais de Galeno (ar, alimento, sono, movimento, eliminação e serenidade emocional).',
        classicalHerbsNote:
          'Na tradição galênica, constituições temperadas beneficiam-se de prevenção sazonal leve sem excessos.',
      };
  }
}

/**
 * Computes Critical & Indicative Lunar Days (Decumbiture — Galen, Ptolemy, Culpeper, Lilly)
 * using exact Swiss Ephemeris iterations for every 45° step of the Moon from the chart instant.
 */
export function computeDecumbitureCriticalDays(
  swe: SwissEph | null,
  chart: CalculatedChart
): CriticalDayEntry[] {
  const moon = chart.planets.find((p) => p.id === 'moon')!;
  const startMoonLon = moon.position.longitude;
  const startJd = chart.jdUt;
  const utcOffset = chart.input.utcOffsetHours;

  const milestones: Array<{ angle: number; label: string; kind: CriticalDayEntry['kind'] }> = [
    { angle: 45, label: '1º Dia Indicativo (45° · Semiquadratura)', kind: 'indicative' },
    { angle: 90, label: '1º Dia Crítico Maior (90° · 1ª Quadratura)', kind: 'critical' },
    { angle: 135, label: '2º Dia Indicativo (135° · Sesquiquadratura)', kind: 'indicative' },
    { angle: 180, label: 'Crise Principal (180° · Oposição Lunar)', kind: 'critical' },
    { angle: 225, label: '3º Dia Indicativo (225°)', kind: 'indicative' },
    { angle: 270, label: '2º Dia Crítico Maior (270° · 2ª Quadratura)', kind: 'critical' },
    { angle: 315, label: '4º Dia Indicativo (315°)', kind: 'indicative' },
    { angle: 360, label: 'Retorno Lunar Completo (360° · Fim de Ciclo)', kind: 'return' },
  ];

  const flags = swe ? swe.SEFLG_SWIEPH | swe.SEFLG_SPEED : 0;
  const entries: CriticalDayEntry[] = [];

  for (const m of milestones) {
    const targetLon = norm360(startMoonLon + m.angle);
    let estJd = startJd + m.angle / 13.176358;

    if (swe) {
      for (let i = 0; i < 4; i++) {
        const xx = swe.calc_ut_ex(estJd, swe.SE_MOON, flags).xx;
        const curLon = norm360(xx[0]);
        const spd = Math.abs(xx[3]) > 5 ? xx[3] : 13.176358;
        const err = signedAngleDiff(curLon, targetLon);
        if (Math.abs(err) < 0.001) break;
        estJd += err / spd;
      }
    }

    const daysAfter = Math.round((estJd - startJd) * 10) / 10;
    const moonPos = toZodiacPosition(targetLon);

    const transitingAspects: string[] = [];
    let benefScore = 0;
    let malefScore = 0;

    if (swe) {
      const checkBodies: Array<{ id: ClassicalPlanetId; sweId: number }> = [
        { id: 'sun', sweId: swe.SE_SUN },
        { id: 'venus', sweId: swe.SE_VENUS },
        { id: 'mars', sweId: swe.SE_MARS },
        { id: 'jupiter', sweId: swe.SE_JUPITER },
        { id: 'saturn', sweId: swe.SE_SATURN },
      ];
      const ptolemaic = [
        { angle: 0, glyph: '☌', hard: false },
        { angle: 60, glyph: '⚹', hard: false },
        { angle: 90, glyph: '□', hard: true },
        { angle: 120, glyph: '△', hard: false },
        { angle: 180, glyph: '☍', hard: true },
      ];

      for (const b of checkBodies) {
        const pLon = norm360(swe.calc_ut_ex(estJd, b.sweId, flags).xx[0]);
        const dist = angularDistance(targetLon, pLon);
        for (const asp of ptolemaic) {
          const orb = Math.abs(dist - asp.angle);
          if (orb <= 6.0) {
            const pMeta = PLANETS[b.id];
            transitingAspects.push(`☽ ${asp.glyph} ${pMeta.glyph} ${pMeta.namePt} (${orb.toFixed(1)}°)`);
            if (b.id === 'jupiter' || b.id === 'venus') {
              benefScore += asp.hard ? 1 : 2;
            } else if (b.id === 'saturn' || b.id === 'mars') {
              malefScore += asp.hard || asp.angle === 0 ? 2 : 1;
            }
            break;
          }
        }
      }
    }

    const aspectsToNatalMoon: string[] = [];
    for (const np of chart.planets.filter((p) => CLASSICAL_PLANETS.includes(p.id as ClassicalPlanetId))) {
      const dist = angularDistance(targetLon, np.position.longitude);
      if (dist <= 5.0) {
        aspectsToNatalMoon.push(`☌ ${np.glyph} ${np.name} radical`);
        if (np.id === 'jupiter' || np.id === 'venus') benefScore += 2;
        if (np.id === 'saturn' || np.id === 'mars') malefScore += 2;
      }
    }

    let prognosis: CriticalDayEntry['prognosis'] = 'mixed';
    let prognosisText = 'Dia de transição/observação clínica sem aflições maiores.';
    if (benefScore > malefScore) {
      prognosis = 'favorable';
      prognosisText =
        'Benéficos (♃/♀) sustentam a Lua na crise — segundo Culpeper e Lilly, indica melhora, alívio ou boa resposta aos cuidados.';
    } else if (malefScore > benefScore) {
      prognosis = 'critical';
      prognosisText =
        'Maléficos (♄/♂) afligem a Lua neste marco — segundo Culpeper e Galeno, exige atenção redobrada, repouso e cautela com recaídas.';
    }

    entries.push({
      phaseLabel: m.label,
      angleDeg: m.angle,
      kind: m.kind,
      jdUt: estJd,
      dateLocalLabel: formatLocalDate(estJd, utcOffset),
      daysAfterStart: daysAfter,
      moonPosition: moonPos,
      aspectsToNatalMoon,
      transitingAspects,
      prognosis,
      prognosisText,
    });
  }

  return entries;
}

/**
 * Generates the complete Traditional Medical Astrology analysis for any chart (Natal or Decumbiture).
 */
export function computeMedicalAstrology(
  chart: CalculatedChart,
  swe: SwissEph | null = null
): MedicalAstrologyReport {
  const regimen = buildHumoralRegimen(
    chart.temperament.primary,
    chart.temperament.calorTotal,
    chart.temperament.umidezTotal
  );

  const ascSign = SIGNS[chart.ascendant.signIndex];
  const lord1Id = chart.cusps[0].ruler;
  const lord1 = chart.planets.find((p) => p.id === lord1Id)!;
  const moon = chart.planets.find((p) => p.id === 'moon')!;
  const sun = chart.planets.find((p) => p.id === 'sun')!;

  const cusp6 = chart.cusps[5];
  const sign6 = SIGNS[cusp6.position.signIndex];
  const lord6Id = cusp6.ruler;
  const lord6 = chart.planets.find((p) => p.id === lord6Id)!;
  const planetsInH6 = chart.planets.filter(
    (p) => CLASSICAL_PLANETS.includes(p.id as ClassicalPlanetId) && p.house === 6
  );

  const cusp12 = chart.cusps[11];
  const lord12Id = cusp12.ruler;
  const lord12 = chart.planets.find((p) => p.id === lord12Id)!;
  const planetsInH12 = chart.planets.filter(
    (p) => CLASSICAL_PLANETS.includes(p.id as ClassicalPlanetId) && p.house === 12
  );

  const lord7Id = chart.cusps[6].ruler;
  const lord7 = chart.planets.find((p) => p.id === lord7Id)!;
  const lord10Id = chart.cusps[9].ruler;
  const lord10 = chart.planets.find((p) => p.id === lord10Id)!;

  // Vitality evaluation (Lord 1 + Moon)
  const l1Score = (lord1.essential?.score ?? 0) + (lord1.accidental?.score ?? 0);
  const moonScore = (moon.essential?.score ?? 0) + (moon.accidental?.score ?? 0);
  const l1Combust = Boolean(lord1.accidental?.combust);
  const patientVitality: MedicalHouseAssessment['patientVitality'] =
    l1Score >= 3 && !l1Combust && moonScore >= 0
      ? 'strong'
      : l1Score < -2 || l1Combust || moonScore < -4
        ? 'vulnerable'
        : 'moderate';

  const patientSummary = `ASC em ${ascSign.glyph} ${ascSign.namePt}; Regente ${lord1.glyph} ${lord1.name} na Casa ${lord1.house} (${SIGNS[lord1.position.signIndex].namePt}, Ess. ${lord1.essential?.score ?? 0}${l1Combust ? ', COMBUSTO' : ''}); ☽ Lua em ${SIGNS[moon.position.signIndex].namePt} (Casa ${moon.house}).`;

  const modality6 = sign6.modality;
  const diseaseDurationByModality =
    modality6 === 'cardinal'
      ? 'Signo Cardinal na Casa 6: na tradição (Lilly/Culpeper), tende a quadros agudos, de início e resolução mais rápidos.'
      : modality6 === 'fixed'
        ? 'Signo Fixo na Casa 6: indica tendência mais persistente ou crônica, exigindo paciência e constância nos cuidados.'
        : 'Signo Mutável na Casa 6: quadros oscilantes, com idas e vindas ou mudança de sintomas (atenção a recaídas).';

  const lord6Sign = SIGNS[lord6.position.signIndex];
  const diseaseNature = `Regente da Casa 6: ${lord6.glyph} ${lord6.name} (${PLANETARY_MEDICAL_TABLE[lord6Id].humor}) em ${lord6Sign.glyph} ${lord6Sign.namePt} (Casa ${lord6.house}). ${PLANETARY_MEDICAL_TABLE[lord6Id].organs}.`;

  const diseaseHouse6Summary =
    planetsInH6.length > 0
      ? `Cúspide em ${sign6.glyph} ${sign6.namePt}. Planetas na Casa 6: ${planetsInH6.map((p) => `${p.glyph} ${p.name}`).join(', ')}.`
      : `Cúspide em ${sign6.glyph} ${sign6.namePt} (Casa 6 sem planetas clássicos residentes; julga-se pelo Regente ${lord6.glyph} ${lord6.name}).`;

  const chronicHouse12Summary =
    planetsInH12.length > 0
      ? `Casa 12 em ${SIGNS[cusp12.position.signIndex].glyph} ${SIGNS[cusp12.position.signIndex].namePt}, com ${planetsInH12.map((p) => `${p.glyph} ${p.name}`).join(', ')}; Regente ${lord12.glyph} ${lord12.name} na Casa ${lord12.house}.`
      : `Casa 12 em ${SIGNS[cusp12.position.signIndex].glyph} ${SIGNS[cusp12.position.signIndex].namePt} (vazia); Regente ${lord12.glyph} ${lord12.name} na Casa ${lord12.house}.`;

  // Physician (H7) & Medicine (H10) relationship with Patient (Lord 1)
  const l7Asp = chart.aspects.find(
    (a) => (a.pointA === lord7Id && a.pointB === lord1Id) || (a.pointA === lord1Id && a.pointB === lord7Id)
  );
  const l10Asp = chart.aspects.find(
    (a) => (a.pointA === lord10Id && a.pointB === lord1Id) || (a.pointA === lord1Id && a.pointB === lord10Id)
  );

  const physicianHouse7Summary = `Médico/Terapeuta (Reg. C7: ${lord7.glyph} ${lord7.name}, Ess. ${lord7.essential?.score ?? 0}): ${
    l7Asp
      ? `forma ${ASPECT_DEFS[l7Asp.type].namePt} com o Regente do Paciente (${lord1.glyph})${l7Asp.reception ? ` · ${l7Asp.reception}` : ''}.`
      : 'sem aspecto direto ao Regente da Casa 1 (avaliar dignidade própria do Reg. C7).'
  }`;

  const medicineHouse10Summary = `Remédio/Tratamento (Reg. C10: ${lord10.glyph} ${lord10.name}, Ess. ${lord10.essential?.score ?? 0}): ${
    l10Asp
      ? `forma ${ASPECT_DEFS[l10Asp.type].namePt} com o Regente do Paciente (${lord1.glyph})${l10Asp.reception ? ` · ${l10Asp.reception}` : ''}.`
      : 'sem aspecto direto ao Regente da Casa 1 (escolher tratamento coerente com o humor oposto).'
  }`;

  const sicknessPart = chart.parts.find((p) => p.definition.id === 'sickness');
  const partOfSicknessNote = sicknessPart
    ? `Parte da Doença em ${sicknessPart.position.formatted} (Casa ${sicknessPart.house}, signo de ${SIGNS[sicknessPart.position.signIndex].namePt} → ${ZODIAC_MELOTHESIA[sicknessPart.position.signIndex].bodyParts}).`
    : 'Parte da Doença indisponível.';

  // Sensitive Body Areas (Melothesia scoring across the chart)
  const areaReasons = new Map<SignIndex, { score: number; reasons: string[] }>();
  const addArea = (sIdx: SignIndex, weight: number, reason: string) => {
    const cur = areaReasons.get(sIdx) ?? { score: 0, reasons: [] };
    cur.score += weight;
    if (!cur.reasons.includes(reason)) cur.reasons.push(reason);
    areaReasons.set(sIdx, cur);
  };

  addArea(cusp6.position.signIndex, 3, 'Signo na cúspide da Casa 6 (doenças agudas)');
  addArea(lord6.position.signIndex, 2, `Signo do Regente da Casa 6 (${lord6.glyph} ${lord6.name})`);
  if (sicknessPart) {
    addArea(sicknessPart.position.signIndex, 2, 'Signo da Parte da Doença');
  }

  for (const p of chart.planets.filter((x) => CLASSICAL_PLANETS.includes(x.id as ClassicalPlanetId))) {
    const sIdx = p.position.signIndex;
    if (p.house === 6) addArea(sIdx, 3, `${p.glyph} ${p.name} na Casa 6`);
    if (p.house === 12) addArea(sIdx, 2, `${p.glyph} ${p.name} na Casa 12 (crônicos)`);
    if ((p.id === 'saturn' || p.id === 'mars') && !p.accidental?.inSect) {
      addArea(sIdx, 2, `${p.glyph} ${p.name} maléfico fora de seita neste signo`);
    } else if (p.id === 'saturn' || p.id === 'mars') {
      addArea(sIdx, 1, `Presença de ${p.glyph} ${p.name}`);
    }
    if (p.essential?.detriment || p.essential?.fall) {
      addArea(sIdx, 2, `${p.glyph} ${p.name} debilitado (${p.essential.detriment ? 'Exílio' : 'Queda'})`);
    }
    if (p.accidental?.combust) {
      addArea(sIdx, 2, `${p.glyph} ${p.name} combusto pelo Sol`);
    }
  }

  const sensitiveAreas: SensitiveBodyArea[] = Array.from(areaReasons.entries())
    .filter(([, v]) => v.score >= 2)
    .sort((a, b) => b[1].score - a[1].score)
    .slice(0, 6)
    .map(([sIdx, v]) => {
      const m = ZODIAC_MELOTHESIA[sIdx];
      return {
        signIndex: sIdx,
        signName: m.signName,
        glyph: m.glyph,
        bodyParts: m.bodyParts,
        organs: m.organsAndSystems,
        severity: v.score >= 4 ? 'high' : 'moderate',
        reasons: v.reasons,
      };
    });

  // Ptolemy Centiloquium Aphorism 20 (Surgery / Elective Procedure Warning for current Moon)
  const moonSign = SIGNS[moon.position.signIndex];
  const moonMelothesia = ZODIAC_MELOTHESIA[moon.position.signIndex];
  const moonElong = norm360(moon.position.longitude - sun.position.longitude);
  const isWaxing = moonElong < 180;
  const moonPhaseLabel =
    moonElong < 90
      ? 'Lua Crescente (1ª fase — fluidos em expansão)'
      : moonElong < 180
        ? 'Lua Gibosa Crescente (próxima à Cheia — máxima retenção/sangramento)'
        : moonElong < 270
          ? 'Lua Minguante (3ª fase — tradicionalmente preferida para cirurgias eletivas)'
          : 'Lua Balsâmica (4ª fase — baixa vitalidade)';

  const maleficAfflictions: string[] = [];
  const beneficSupports: string[] = [];

  for (const a of chart.aspects) {
    if (a.pointA !== 'moon' && a.pointB !== 'moon') continue;
    const other = a.pointA === 'moon' ? a.pointB : a.pointA;
    if ((other === 'mars' || other === 'saturn') && (a.type === 'conjunction' || a.type === 'square' || a.type === 'opposition')) {
      maleficAfflictions.push(`☽ ${ASPECT_DEFS[a.type].glyph} ${PLANETS[other].glyph} ${PLANETS[other].namePt} (${a.orb.toFixed(1)}°)`);
    }
    if ((other === 'jupiter' || other === 'venus') && (a.type === 'conjunction' || a.type === 'trine' || a.type === 'sextile')) {
      beneficSupports.push(`☽ ${ASPECT_DEFS[a.type].glyph} ${PLANETS[other].glyph} ${PLANETS[other].namePt} (${a.orb.toFixed(1)}°)`);
    }
  }

  const isVoidOfCourse = Boolean(moon.accidental?.voidOfCourse);
  const overallCaution: SurgeryWarningReport['overallCaution'] =
    maleficAfflictions.length > 0 || isVoidOfCourse || Math.abs(moonElong - 180) < 12
      ? 'avoid'
      : isWaxing
        ? 'caution'
        : 'acceptable';

  const surgerySummary = `Aforismo 20 de Ptolomeu: com a Lua em ${moonSign.glyph} ${moonSign.namePt}, a tradição evita intervenções eletivas em "${moonMelothesia.bodyParts}". ${
    maleficAfflictions.length > 0
      ? `Atenção: Lua aflita por ${maleficAfflictions.join(', ')}.`
      : isVoidOfCourse
        ? 'Atenção: Lua Fora de Curso.'
        : isWaxing
          ? 'Lua crescente (maior volume de fluidos; para cirurgias eletivas a tradição prefere Lua minguante).'
          : 'Lua minguante e livre de aspectos tensos de maléficos (condição tradicionalmente mais favorável para procedimentos fora da área de ' + moonSign.namePt + ').'
  }`;

  const criticalDays = computeDecumbitureCriticalDays(swe, chart);

  return {
    regimen,
    houses: {
      patientSummary,
      patientVitality,
      diseaseHouse6Summary,
      diseaseNature,
      diseaseDurationByModality,
      chronicHouse12Summary,
      physicianHouse7Summary,
      medicineHouse10Summary,
      partOfSicknessNote,
    },
    sensitiveAreas,
    surgeryWarning: {
      moonSignName: moonSign.namePt,
      moonSignGlyph: moonSign.glyph,
      avoidBodyArea: moonMelothesia.bodyParts,
      moonPhaseLabel,
      isWaxing,
      isVoidOfCourse,
      maleficAfflictions,
      beneficSupports,
      overallCaution,
      summary: surgerySummary,
    },
    criticalDays,
  };
}
