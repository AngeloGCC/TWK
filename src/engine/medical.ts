import type SwissEph from 'swisseph-wasm';
import { ASPECT_DEFS, CLASSICAL_PLANETS, getFaceRuler, PLANETS, SIGNS } from './constants';
import { angularDistance, jdToDate, norm360, signedAngleDiff, toZodiacPosition } from './math';
import { computeAnnualProfections } from './timeLords';
import type {
  CalculatedChart,
  ClassicalPlanetId,
  SignIndex,
  TemperamentKind,
  ZodiacPosition,
} from './types';

type ElementId = 'fire' | 'earth' | 'air' | 'water';

export type MedicalMethodId =
  | 'classic_galen'
  | 'saunders_1677'
  | 'hofman_elements'
  | 'blagrave_1671'
  | 'ptolemy_tetrabiblos'
  | 'ficino_devita'
  | 'lehman_traditional'
  | 'hill_pathology';

export interface MedicalMethodMeta {
  id: MedicalMethodId;
  shortLabel: string;
  label: string;
  author: string;
  work: string;
  year: string;
  group: 'classic' | 'contemporary';
  description: string;
}

export const MEDICAL_METHODS: MedicalMethodMeta[] = [
  {
    id: 'classic_galen',
    shortLabel: 'Galeno · Lilly · Culpeper',
    label: 'Tradição Clássica (Galeno, Lilly & Culpeper)',
    author: 'Galeno, William Lilly & Nicholas Culpeper',
    work: 'Christian Astrology (Livro II) · Complete Herbal',
    year: 'séc. II–XVII',
    group: 'classic',
    description:
      'Constituição humoral galênica (Contraria contrariis), Casas Clínicas 1/6/12/7/10, Melotesia, Ptolomeu §20 e Dias Críticos Lunares.',
  },
  {
    id: 'saunders_1677',
    shortLabel: 'Richard Saunders (1677)',
    label: 'Richard Saunders — Judgment and Practice of Physick',
    author: 'Richard Saunders',
    work: 'The Astrological Judgment and Practice of Physick',
    year: '1677',
    group: 'classic',
    description:
      'Enfoca sede exata da doença (Locus Morbi por signo, casa e decanato/face), humor corrompido, prognóstico de cura/recaída/cronicidade e tabela de simpatias & antipatias planetárias.',
  },
  {
    id: 'hofman_elements',
    shortLabel: 'Oscar Hofman (Elementos)',
    label: 'Oscar Hofman — Classical Medical Astrology',
    author: 'Oscar Hofman',
    work: 'Classical Medical Astrology: Healing with the Elements',
    year: '2009',
    group: 'contemporary',
    description:
      'Separa claramente temperamento natal e elemento da doença, elege o significador da enfermidade, mede excesso/falta dos 4 elementos e prescreve terapia por antipatia (agudo) ou simpatia (crônico) + profecção anual.',
  },
  {
    id: 'blagrave_1671',
    shortLabel: 'Joseph Blagrave (1671)',
    label: 'Joseph Blagrave — Astrological Practice of Physick',
    author: 'Joseph Blagrave',
    work: 'Astrological Practice of Physick',
    year: '1671',
    group: 'classic',
    description:
      'Prática herbal por hora planetária e fase lunar (simpatia para fortificar vs. antipatia para expulsar o excesso), alinhada à sizígia pré-natal/pré-doença e ao regente da Casa 6.',
  },
  {
    id: 'ptolemy_tetrabiblos',
    shortLabel: 'Ptolomeu (Tetrabiblos III.12)',
    label: 'Cláudio Ptolomeu — Enfermidades e Defeitos do Corpo',
    author: 'Cláudio Ptolomeu',
    work: 'Tetrabiblos (Livro III, cap. 12)',
    year: 'séc. II',
    group: 'classic',
    description:
      'Separa defeitos físicos vs. doenças conforme os maléficos (♄/♂) estejam orientais ou ocidentais em relação ao horizonte (ASC/DSC), mais avaliação dos luminares e estrelas nebulosas (Plêiades, Antares, Facies, Copula, Spiculum).',
  },
  {
    id: 'ficino_devita',
    shortLabel: 'Marsilio Ficino (De Vita)',
    label: 'Marsilio Ficino — De Vita Triplici',
    author: 'Marsilio Ficino',
    work: 'De Vita Libri Tres (De Vita Triplici)',
    year: '1489',
    group: 'classic',
    description:
      'Higiene do espírito e prevenção da melancolia (atra bilis): avalia a tríade Saturno–Mercúrio–Lua e prescreve contrapeso solar/jupiteriano (luz, música, aromas, ervas e descanso).',
  },
  {
    id: 'lehman_traditional',
    shortLabel: 'J. Lee Lehman (Matriz)',
    label: 'J. Lee Lehman — Traditional Medical Astrology',
    author: 'J. Lee Lehman',
    work: 'Traditional Medical Astrology',
    year: '2011',
    group: 'contemporary',
    description:
      'Auditoria iatromatemática em múltiplas camadas (Hyleg/Luminares, Regentes C1/C6/C12/C8, Parte da Doença, Seita/Hayz, Via Combusta, OOB e estrelas fixas) buscando convergência diagnóstica.',
  },
  {
    id: 'hill_pathology',
    shortLabel: 'Judith Hill (Patologia)',
    label: 'Judith Hill — Planetary Pathology',
    author: 'Judith Hill',
    work: 'Medical Astrology: A Guide to Planetary Pathology',
    year: '1997',
    group: 'contemporary',
    description:
      'Mapeia marcadores de alta tensão planetária separando gatilhos agudos/inflamatórios (♂), estresse crônico/estrutural (♄), fluidos/linfa (☽/♀) e padrões nervosos/respiratórios (☿).',
  },
];

export interface BlagraveReport {
  hourRuler: { id: ClassicalPlanetId; name: string; glyph: string; hourNumber: number; isDay: boolean };
  dayRuler: { id: ClassicalPlanetId; name: string; glyph: string };
  moonPhaseCollection: string;
  syzygyNote: string;
  offendingPlanet: { id: ClassicalPlanetId; name: string; glyph: string; signName: string; house: number };
  antipathyRule: string;
  sympathyRule: string;
  planetaryHourTiming: string;
}

export interface PtolemyTetrabiblosReport {
  distinctionTitle: string;
  distinctionSummary: string;
  maleficsHorizon: Array<{
    planetId: 'saturn' | 'mars';
    name: string;
    glyph: string;
    signName: string;
    house: number;
    positionVsHorizon: 'rising_oriental' | 'setting_occidental' | 'other';
    classification: string;
    bodyNote: string;
  }>;
  lightsAssessment: string[];
  nebulousStarsHits: string[];
}

export interface FicinoDeVitaReport {
  strainScore: number;
  level: 'low' | 'moderate' | 'high';
  levelLabel: string;
  triadNotes: Array<{ planetId: 'saturn' | 'mercury' | 'moon'; name: string; glyph: string; status: string; note: string }>;
  vitalSpiritsNote: string;
  remedies: {
    solarAndLight: string;
    musicAndHarmony: string;
    aromasAndHerbs: string;
    movementAndRest: string;
  };
}

export interface LehmanMatrixRow {
  factor: string;
  planetOrPoint: string;
  houseAndSign: string;
  essentialScore: string;
  flags: string[];
  concern: 'high' | 'moderate' | 'ok';
}

export interface LehmanMatrixReport {
  convergenceSummary: string;
  highConcernCount: number;
  rows: LehmanMatrixRow[];
  fixedStarClinicalAlerts: string[];
}

export interface HillPathologyMarker {
  planetId: ClassicalPlanetId;
  name: string;
  glyph: string;
  category: 'acute' | 'chronic' | 'fluid' | 'nervous' | 'vital';
  categoryLabel: string;
  severity: 'high' | 'moderate' | 'low';
  signAndHouse: string;
  organs: string;
  markers: string[];
}

export interface HillPathologyReport {
  dominantPattern: string;
  markers: HillPathologyMarker[];
}

export interface SaundersMedicalReport {
  locusMorbi: {
    signName: string;
    glyph: string;
    houseNumber: number;
    decanNumber: 1 | 2 | 3;
    decanRange: string;
    faceRuler: ClassicalPlanetId;
    faceRulerName: string;
    faceRulerGlyph: string;
    bodyRegion: string;
    organs: string;
    contributingFactors: string[];
  };
  corruptedHumor: {
    id: 'blood' | 'yellow_bile' | 'phlegm' | 'black_bile';
    namePt: string;
    planetSource: ClassicalPlanetId;
    sourceLabel: string;
    qualityLabel: string;
    description: string;
  };
  prognosis: {
    lean: 'recovery' | 'prolonged' | 'chronic';
    label: string;
    criteria: string[];
    decumbitureNote: string;
  };
  sympathyAntipathy: {
    diseasePlanet: ClassicalPlanetId;
    diseasePlanetName: string;
    diseasePlanetGlyph: string;
    diseaseHumor: string;
    antipathyPlanets: Array<{ id: ClassicalPlanetId; name: string; glyph: string; reason: string }>;
    antipathyHerbs: string;
    sympathySupport: string;
    remedyRule: string;
  };
}

export interface HofmanCandidateScore {
  planetId: ClassicalPlanetId;
  name: string;
  glyph: string;
  house: number;
  signName: string;
  element: ElementId;
  elementPt: string;
  score: number;
  reasons: string[];
}

export interface HofmanElementsReport {
  natalTemperament: {
    primaryLabel: string;
    calor: number;
    umidez: number;
    reinforcesDisease: boolean;
    separationNote: string;
  };
  diseaseSignificator: HofmanCandidateScore;
  candidates: HofmanCandidateScore[];
  diseaseElement: {
    element: ElementId;
    elementPt: string;
    humorPt: string;
    qualitiesPt: string;
    explanation: string;
  };
  elementBalance: Array<{
    element: ElementId;
    label: string;
    count: number;
    status: 'excess' | 'balanced' | 'deficiency';
  }>;
  therapeuticPlan: {
    strategy: 'antipathy' | 'sympathy' | 'balanced';
    strategyTitle: string;
    targetElementPt: string;
    foods: string;
    spicesAndDrinks: string;
    climateAndRoutine: string;
    herbsByElement: string;
    emotionalBalance: string;
  };
  medicalTiming: {
    isNatalApplicable: boolean;
    currentAge: number;
    profectedHouse: number;
    profectedSignName: string;
    chronocratorName: string;
    chronocratorGlyph: string;
    alertLevel: 'high' | 'moderate' | 'calm';
    detail: string;
  };
}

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
  saunders: SaundersMedicalReport;
  hofman: HofmanElementsReport;
  blagrave: BlagraveReport;
  ptolemy: PtolemyTetrabiblosReport;
  ficino: FicinoDeVitaReport;
  lehman: LehmanMatrixReport;
  hill: HillPathologyReport;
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

const CLASSICAL_ANTIPATHIES: Record<
  ClassicalPlanetId,
  Array<{ id: ClassicalPlanetId; reason: string }>
> = {
  mars: [
    { id: 'venus', reason: 'Refresca e umedece suavemente o excesso colérico/inflamatório de Marte.' },
    { id: 'moon', reason: 'Acalma febres, calor agudo e secura biliar por frio/umidade.' },
  ],
  saturn: [
    { id: 'sun', reason: 'Aquece, vitaliza e dissipa o frio/congestão melancólica de Saturno.' },
    { id: 'jupiter', reason: 'Restaura expansão, calor úmido e flexibilidade contra a rigidez saturnina.' },
  ],
  jupiter: [
    { id: 'mercury', reason: 'Modera e seca suavemente o excesso úmido/pletora jupiteriana.' },
    { id: 'saturn', reason: 'Contém excessos de abundância/calor úmido com sobriedade e ordem.' },
  ],
  venus: [
    { id: 'mars', reason: 'Ativa e seca tecidos relaxados ou fleumáticos/úmidos em demasia.' },
    { id: 'saturn', reason: 'Restringe excessos de indulgência, retenção e doçura.' },
  ],
  moon: [
    { id: 'sun', reason: 'Aquece e seca o frio úmido e excesso de mucosidade lunar.' },
    { id: 'mars', reason: 'Estimula circulação e elimina estagnação fria/fleumática.' },
  ],
  sun: [
    { id: 'moon', reason: 'Acalma e hidrata contra exaustão por calor, febre ou secura solar.' },
    { id: 'venus', reason: 'Traz frescor e suavidade restauradora ao excesso ardente.' },
  ],
  mercury: [
    { id: 'jupiter', reason: 'Estabiliza e nutre o sistema nervoso agitado ou ressecado.' },
    { id: 'moon', reason: 'Umedece e desacelera a mente seca e a insônia mercurial.' },
  ],
};

function getDecanInfo(lon: number): { num: 1 | 2 | 3; range: string; ruler: ClassicalPlanetId } {
  const deg = norm360(lon) % 30;
  const num: 1 | 2 | 3 = deg < 10 ? 1 : deg < 20 ? 2 : 3;
  const range = num === 1 ? '0°–9°59′' : num === 2 ? '10°–19°59′' : '20°–29°59′';
  return { num, range, ruler: getFaceRuler(lon) };
}

function getPlanetHumorId(planetId: ClassicalPlanetId, signElement: ElementId): {
  id: 'blood' | 'yellow_bile' | 'phlegm' | 'black_bile';
  namePt: string;
  qualityLabel: string;
  element: ElementId;
} {
  let el: ElementId = 'earth';
  switch (planetId) {
    case 'mars':
    case 'sun':
      el = 'fire';
      break;
    case 'jupiter':
      el = 'air';
      break;
    case 'moon':
    case 'venus':
      el = 'water';
      break;
    case 'saturn':
      el = 'earth';
      break;
    case 'mercury':
      el = signElement; // Mercury is convertible/variable by sign
      break;
  }
  switch (el) {
    case 'fire':
      return { id: 'yellow_bile', namePt: 'Bile Amarela (Colérico)', qualityLabel: 'Quente e Seco', element: 'fire' };
    case 'air':
      return { id: 'blood', namePt: 'Sangue (Sanguíneo)', qualityLabel: 'Quente e Úmido', element: 'air' };
    case 'water':
      return { id: 'phlegm', namePt: 'Fleuma (Fleumático)', qualityLabel: 'Frio e Úmido', element: 'water' };
    default:
      return { id: 'black_bile', namePt: 'Bile Negra (Melancólico)', qualityLabel: 'Frio e Seco', element: 'earth' };
  }
}

function buildSaundersReport(
  chart: CalculatedChart,
  lord1Id: ClassicalPlanetId,
  lord6Id: ClassicalPlanetId
): SaundersMedicalReport {
  const lord1 = chart.planets.find((p) => p.id === lord1Id)!;
  const lord6 = chart.planets.find((p) => p.id === lord6Id)!;
  const moon = chart.planets.find((p) => p.id === 'moon')!;
  const cusp6 = chart.cusps[5];
  const planetsInH6 = chart.planets.filter(
    (p) => CLASSICAL_PLANETS.includes(p.id as ClassicalPlanetId) && p.house === 6
  );

  // Saunders focuses on the planet sitting in House 6 (especially malefic) or else Lord 6
  const maleficInH6 = planetsInH6.find((p) => p.id === 'saturn' || p.id === 'mars');
  const diseasePlanet = maleficInH6 ?? planetsInH6[0] ?? lord6;
  const diseasePlanetId = diseasePlanet.id as ClassicalPlanetId;
  const diseaseSign = SIGNS[diseasePlanet.position.signIndex];
  const melo = ZODIAC_MELOTHESIA[diseasePlanet.position.signIndex];
  const decan = getDecanInfo(diseasePlanet.position.longitude);
  const faceMeta = PLANETS[decan.ruler];

  const contributingFactors: string[] = [
    `Significador principal: ${diseasePlanet.glyph} ${diseasePlanet.name} na Casa ${diseasePlanet.house} (${diseaseSign.glyph} ${diseaseSign.namePt}).`,
    `Face/Decanato (${decan.num}º · ${decan.range}): regido por ${faceMeta.glyph} ${faceMeta.namePt} — refina a localização anatômica/qualidade secundária.`,
  ];
  if (planetsInH6.length > 0) {
    contributingFactors.push(
      `Casa 6 ocupada por ${planetsInH6.map((p) => `${p.glyph} ${p.name}`).join(', ')} (indicação direta da sede do mal).`
    );
  }
  const h6Modality = SIGNS[cusp6.position.signIndex].modality;
  if (diseasePlanet.essential?.detriment || diseasePlanet.essential?.fall) {
    contributingFactors.push(
      `${diseasePlanet.glyph} ${diseasePlanet.name} em debilidade essencial (${diseasePlanet.essential.detriment ? 'Exílio' : 'Queda'}), intensificando a afecção.`
    );
  }
  if (diseasePlanet.accidental?.combust) {
    contributingFactors.push(`${diseasePlanet.glyph} ${diseasePlanet.name} combusto (febre/calor excessivo ou ocultação dos sintomas).`);
  }

  const hInfo = getPlanetHumorId(diseasePlanetId, diseaseSign.element);
  const humorDesc: Record<typeof hInfo.id, string> = {
    blood: 'Excesso ou efervescência sanguínea (plétora, calor úmido, congestão vascular ou hepática).',
    yellow_bile: 'Predomínio de bile amarela/calor agudo (inflamações, irritações, febres, secura).',
    phlegm: 'Acúmulo de fleuma/umidade fria (mucosidade, retenção, lentidão digestiva, edema).',
    black_bile: 'Excesso de bile negra/frio seco (rigidez, cronicidade, melancolia, constipação, resfriamentos profundos).',
  };

  // Prognosis criteria (Saunders: balance L1 strength, Moon aspects, modality & angularity)
  const criteria: string[] = [];
  let recoveryPoints = 0;
  let chronicPoints = 0;

  const l1Total = (lord1.essential?.score ?? 0) + (lord1.accidental?.score ?? 0);
  if (l1Total >= 2 && !lord1.accidental?.combust) {
    recoveryPoints += 2;
    criteria.push(`Regente da Casa 1 (${lord1.glyph} ${lord1.name}) dignificado/forte (+${l1Total}): boa reserva vital.`);
  } else if (l1Total < 0 || lord1.accidental?.combust) {
    chronicPoints += 2;
    criteria.push(`Regente da Casa 1 (${lord1.glyph} ${lord1.name}) debilitado/combusto (${l1Total}): exige apoio e repouso.`);
  } else {
    criteria.push(`Regente da Casa 1 (${lord1.glyph} ${lord1.name}) em condição moderada (${l1Total}).`);
  }

  if (h6Modality === 'cardinal') {
    recoveryPoints += 1;
    criteria.push('Cúspide da Casa 6 em signo Cardinal: evolução rápida / quadro agudo.');
  } else if (h6Modality === 'fixed') {
    chronicPoints += 2;
    criteria.push('Cúspide da Casa 6 em signo Fixo: tendência mais lenta, persistente ou crônica.');
  } else {
    chronicPoints += 1;
    criteria.push('Cúspide da Casa 6 em signo Mutável: risco de oscilação ou recaída se interromper cuidados cedo.');
  }

  if (diseasePlanet.house === 12 || diseasePlanet.house === 8) {
    chronicPoints += 2;
    criteria.push(`${diseasePlanet.glyph} ${diseasePlanet.name} em Casa ${diseasePlanet.house}: afecção mais oculta, profunda ou prolongada.`);
  }

  const moonApplyingBenef = chart.aspects.some(
    (a) =>
      (a.pointA === 'moon' || a.pointB === 'moon') &&
      (a.pointA === 'jupiter' || a.pointB === 'jupiter' || a.pointA === 'venus' || a.pointB === 'venus') &&
      a.applying &&
      a.type !== 'opposition' &&
      a.type !== 'square'
  );
  const moonApplyingMalef = chart.aspects.some(
    (a) =>
      (a.pointA === 'moon' || a.pointB === 'moon') &&
      (a.pointA === 'saturn' || a.pointB === 'saturn' || a.pointA === 'mars' || a.pointB === 'mars') &&
      a.applying &&
      (a.type === 'conjunction' || a.type === 'square' || a.type === 'opposition')
  );

  if (moonApplyingBenef) {
    recoveryPoints += 2;
    criteria.push('Lua aplicando a aspecto fluente de benéfico (♃/♀): indício clássico de alívio e recuperação.');
  }
  if (moonApplyingMalef) {
    chronicPoints += 2;
    criteria.push('Lua aplicando a aspecto tenso de maléfico (♄/♂): crise mais severa ou risco de agravamento.');
  }
  if (moon.accidental?.voidOfCourse) {
    criteria.push('Lua Fora de Curso: estabilidade temporária ou atraso na definição clara do quadro.');
  }

  const lean: SaundersMedicalReport['prognosis']['lean'] =
    recoveryPoints >= chronicPoints + 1 ? 'recovery' : chronicPoints >= recoveryPoints + 2 ? 'chronic' : 'prolonged';
  const label =
    lean === 'recovery'
      ? 'Tendência a Recuperação'
      : lean === 'chronic'
        ? 'Tendência Persistente / Crônica'
        : 'Evolução Prolongada / Atenção a Recaídas';

  const antis = CLASSICAL_ANTIPATHIES[diseasePlanetId].map((a) => ({
    id: a.id,
    name: PLANETS[a.id].namePt,
    glyph: PLANETS[a.id].glyph,
    reason: a.reason,
  }));

  const antipathyHerbs = antis.map((a) => PLANETARY_MEDICAL_TABLE[a.id].herbsAndRegimen).join(' · ');

  return {
    locusMorbi: {
      signName: melo.signName,
      glyph: melo.glyph,
      houseNumber: diseasePlanet.house,
      decanNumber: decan.num,
      decanRange: decan.range,
      faceRuler: decan.ruler,
      faceRulerName: faceMeta.namePt,
      faceRulerGlyph: faceMeta.glyph,
      bodyRegion: melo.bodyParts,
      organs: melo.organsAndSystems,
      contributingFactors,
    },
    corruptedHumor: {
      id: hInfo.id,
      namePt: hInfo.namePt,
      planetSource: diseasePlanetId,
      sourceLabel: `${diseasePlanet.glyph} ${diseasePlanet.name} em ${diseaseSign.glyph} ${diseaseSign.namePt}`,
      qualityLabel: hInfo.qualityLabel,
      description: humorDesc[hInfo.id],
    },
    prognosis: {
      lean,
      label,
      criteria,
      decumbitureNote:
        'Na prática de Saunders (1677), recomenda-se cruzar este julgamento do mapa radical com um mapa de Decúbito (momento exato do início dos sintomas) e acompanhar os dias críticos lunares.',
    },
    sympathyAntipathy: {
      diseasePlanet: diseasePlanetId,
      diseasePlanetName: diseasePlanet.name,
      diseasePlanetGlyph: diseasePlanet.glyph,
      diseaseHumor: PLANETARY_MEDICAL_TABLE[diseasePlanetId].humor,
      antipathyPlanets: antis,
      antipathyHerbs,
      sympathySupport: `Apoiar o órgão/região (${melo.bodyParts}) por simpatia ao signo ${melo.glyph} ${melo.signName} e regente ${PLANETS[melo.ruler].glyph} ${PLANETS[melo.ruler].namePt}, enquanto se combate o humor excessivo por antipatia.`,
      remedyRule:
        'Regra de Saunders: cure a qualidade excessiva com ervas e regimes do planeta em ANTIPATIA (oposto em calor/umidade), e proteja o órgão vulnerável com cautela.',
    },
  };
}

function buildHofmanReport(
  chart: CalculatedChart,
  lord6Id: ClassicalPlanetId,
  lord12Id: ClassicalPlanetId
): HofmanElementsReport {
  const classical = chart.planets.filter((p) => CLASSICAL_PLANETS.includes(p.id as ClassicalPlanetId));

  // Step 1: Score candidates for Significator of the Disease (Hofman protocol)
  const candidates: HofmanCandidateScore[] = classical
    .map((p) => {
      const pid = p.id as ClassicalPlanetId;
      let score = 0;
      const reasons: string[] = [];
      if (pid === lord6Id) {
        score += 4;
        reasons.push('Regente da Casa 6 (+4)');
      }
      if (p.house === 6) {
        score += 4;
        reasons.push('Posicionado na Casa 6 (+4)');
      }
      if (p.house === 12) {
        score += 2;
        reasons.push('Posicionado na Casa 12 — crônico (+2)');
      }
      if (pid === lord12Id && p.house !== 6) {
        score += 1;
        reasons.push('Regente da Casa 12 (+1)');
      }
      if (p.essential?.detriment || p.essential?.fall) {
        score += 3;
        reasons.push(`Debilitado: ${p.essential.detriment ? 'Exílio' : 'Queda'} (+3)`);
      }
      if (p.accidental?.combust) {
        score += 3;
        reasons.push('Combusto (+3)');
      }
      if (p.accidental?.retrograde) {
        score += 1;
        reasons.push('Retrógrado (+1)');
      }
      if ((pid === 'saturn' || pid === 'mars') && !p.accidental?.inSect) {
        score += 2;
        reasons.push('Maléfico fora de seita (+2)');
      }
      const tenseAspectsFromMalefics = chart.aspects.filter(
        (a) =>
          (a.pointA === pid || a.pointB === pid) &&
          (a.pointA === 'saturn' || a.pointB === 'saturn' || a.pointA === 'mars' || a.pointB === 'mars') &&
          a.pointA !== a.pointB &&
          (a.type === 'conjunction' || a.type === 'square' || a.type === 'opposition')
      ).length;
      if (tenseAspectsFromMalefics > 0) {
        score += tenseAspectsFromMalefics * 2;
        reasons.push(`${tenseAspectsFromMalefics} aspecto(s) tenso(s) de maléficos (+${tenseAspectsFromMalefics * 2})`);
      }

      const signMeta = SIGNS[p.position.signIndex];
      const hInfo = getPlanetHumorId(pid, signMeta.element);
      const elementPtMap: Record<ElementId, string> = {
        fire: 'Fogo',
        earth: 'Terra',
        air: 'Ar',
        water: 'Água',
      };
      return {
        planetId: pid,
        name: p.name,
        glyph: p.glyph,
        house: p.house,
        signName: signMeta.namePt,
        element: hInfo.element,
        elementPt: elementPtMap[hInfo.element],
        score,
        reasons: reasons.length > 0 ? reasons : ['Sem aflições clínicas diretas'],
      };
    })
    .sort((a, b) => b.score - a.score);

  const chosen = candidates[0];
  const signOfChosen = SIGNS[classical.find((p) => p.id === chosen.planetId)!.position.signIndex];
  const chosenHumor = getPlanetHumorId(chosen.planetId, signOfChosen.element);

  // Step 2: Count Elemental Balance across classical planets + ASC + H6 cusp
  const counts: Record<ElementId, number> = { fire: 0, earth: 0, air: 0, water: 0 };
  for (const p of classical) {
    counts[SIGNS[p.position.signIndex].element] += 1;
  }
  counts[SIGNS[chart.ascendant.signIndex].element] += 1;
  counts[SIGNS[chart.cusps[5].position.signIndex].element] += 1;

  const elementLabels: Record<ElementId, string> = {
    fire: 'Fogo (Colérico)',
    earth: 'Terra (Melancólico)',
    air: 'Ar (Sanguíneo)',
    water: 'Água (Fleumático)',
  };

  const elementBalance: HofmanElementsReport['elementBalance'] = (
    ['fire', 'earth', 'air', 'water'] as ElementId[]
  ).map((el) => ({
    element: el,
    label: elementLabels[el],
    count: counts[el],
    status: counts[el] >= 4 ? 'excess' : counts[el] <= 1 ? 'deficiency' : 'balanced',
  }));

  // Step 3: Separate Natal Temperament vs Disease Element
  const tempToElement: Record<TemperamentKind, ElementId | null> = {
    choleric: 'fire',
    melancholic: 'earth',
    sanguine: 'air',
    phlegmatic: 'water',
    balanced: null,
  };
  const tempLabelMap: Record<TemperamentKind, string> = {
    choleric: 'Colérico (Fogo)',
    melancholic: 'Melancólico (Terra)',
    sanguine: 'Sanguíneo (Ar)',
    phlegmatic: 'Fleumático (Água)',
    balanced: 'Temperado (Equilibrado)',
  };
  const natalEl = tempToElement[chart.temperament.primary];
  const reinforcesDisease = natalEl !== null && natalEl === chosenHumor.element;
  const separationNote = reinforcesDisease
    ? `Atenção: o elemento da doença (${chosen.elementPt}) REFORÇA o temperamento natal (${tempLabelMap[chart.temperament.primary]}). Segundo Hofman, isso indica risco claro de excesso elemental crônico e pede terapia disciplinada pelo elemento oposto.`
    : `Distinção de Hofman: o temperamento natal é ${tempLabelMap[chart.temperament.primary]}, enquanto o significador da doença aponta para ${chosen.elementPt} (${chosenHumor.qualityLabel}). Trate primeiro o elemento da DOENÇA sem desequilibrar a constituição nata.`;

  // Step 4: Elemental Therapeutic Plan (Antipathy for acute/excess, Sympathy if weak/deficiency)
  const oppositeMap: Record<ElementId, ElementId> = {
    fire: 'water',
    water: 'fire',
    air: 'earth',
    earth: 'air',
  };
  const targetEl = oppositeMap[chosenHumor.element];
  const strategy: HofmanElementsReport['therapeuticPlan']['strategy'] = reinforcesDisease
    ? 'antipathy'
    : counts[chosenHumor.element] <= 1
      ? 'sympathy'
      : 'antipathy';

  const planByTarget: Record<
    ElementId,
    { pt: string; foods: string; spices: string; climate: string; herbs: string; emotion: string }
  > = {
    water: {
      pt: 'Água (Frio e Úmido — acalmar Fogo/Colérico)',
      foods: 'Pepino, melão, abobrinha, alface, pera, iogurte natural leve, caldos suaves e bastante água fresca.',
      spices: 'Hortelã, água de coco, chás mornos/frescos sem cafeína; evitar pimenta, álcool, café forte e frituras.',
      climate: 'Ambientes frescos e ventilados, banhos mornos/frescos, pausas de descanso e boa hidratação.',
      herbs: 'Camomila, malva, erva-cidreira, alcaçuz suave, dente-de-leão.',
      emotion: 'Reduzir pressa, irritabilidade e competição; cultivar paciência e silêncio.',
    },
    fire: {
      pt: 'Fogo (Quente e Seco — ativar Água/Fleumático)',
      foods: 'Sopas quentes, legumes assados, grãos leves, peixes/aves magras bem temperados; reduzir açúcar e gelados.',
      spices: 'Gengibre, canela, tomilho, pimenta-do-reino moderada, alecrim e infusões quentes.',
      climate: 'Sol, calor seco, exercício físico vigoroso para circular fluidos e evitar umidade fria.',
      herbs: 'Tomilho, alecrim, sálvia, gengibre, hissopo.',
      emotion: 'Combater inércia e apatia com rotina ativa, propósito e entusiasmo.',
    },
    earth: {
      pt: 'Terra (Frio e Seco — aterrar Ar/Sanguíneo)',
      foods: 'Raízes cozidas, arroz integral, aveia, lentilhas, nozes moderadas; evitar excesso de doces, pães brancos e fermentados.',
      spices: 'Sálvia, cravo suave, chá preto/verde moderado, erva-doce e amargos digestivos leves.',
      climate: 'Rotina previsível, contato com a natureza, caminhadas ao ar livre e horários regulares de sono.',
      herbs: 'Sálvia, cavalinha, casca de carvalho/amargos leves, mil-folhas.',
      emotion: 'Trocar dispersão e excessos sociais por constância, foco e moderação.',
    },
    air: {
      pt: 'Ar (Quente e Úmido — aliviar Terra/Melancólico)',
      foods: 'Refeições leves e nutritivas, azeite de oliva, caldos mornos, frutas doces maduras; evitar comida seca, fria ou velha.',
      spices: 'Cardamomo, anis, açafrão, noz-moscada suave e infusões aromáticas mornas.',
      climate: 'Ar puro, luz natural abundante, respiração ampla, música alegre e convívio leve.',
      herbs: 'Borragem, erva-cidreira, lavanda, alecrim suave, açafrão.',
      emotion: 'Aliviar preocupação e rigidez com humor, movimento leve e flexibilidade mental.',
    },
  };

  const plan = planByTarget[strategy === 'sympathy' ? chosenHumor.element : targetEl];

  // Step 5: Medical Timing via Annual Profections
  const now = new Date();
  const currentAge = Math.max(
    0,
    now.getFullYear() -
      chart.input.year -
      (now.getMonth() + 1 < chart.input.month ||
      (now.getMonth() + 1 === chart.input.month && now.getDate() < chart.input.day)
        ? 1
        : 0)
  );
  const profList = computeAnnualProfections(chart, Math.max(currentAge + 1, 1));
  const curProf = profList[Math.min(currentAge, profList.length - 1)] ?? profList[0];
  const profSignName = SIGNS[curProf.signIndex].namePt;
  const profLordMeta = PLANETS[curProf.lordOfYear];
  const alertLevel: HofmanElementsReport['medicalTiming']['alertLevel'] =
    curProf.houseNumber === 6 || curProf.houseNumber === 12 || curProf.houseNumber === 8
      ? 'high'
      : curProf.houseNumber === 1
        ? 'moderate'
        : 'calm';

  const timingDetail =
    alertLevel === 'high'
      ? `Aos ${currentAge} anos, a profecção anual ativa a Casa ${curProf.houseNumber} (${profSignName}) — casa clínica sensível. Priorize prevenção e regime elemental voltado ao Cronocrator ${profLordMeta.glyph} ${profLordMeta.namePt}.`
      : alertLevel === 'moderate'
        ? `Aos ${currentAge} anos, a profecção anual retorna à Casa 1 (${profSignName}), destacando vitalidade, corpo e hábitos pessoais sob ${profLordMeta.glyph} ${profLordMeta.namePt}.`
        : `Aos ${currentAge} anos, a profecção anual está na Casa ${curProf.houseNumber} (${profSignName}), regida por ${profLordMeta.glyph} ${profLordMeta.namePt} — sem ativação direta das casas de adoecimento.`;

  return {
    natalTemperament: {
      primaryLabel: tempLabelMap[chart.temperament.primary],
      calor: chart.temperament.calorTotal,
      umidez: chart.temperament.umidezTotal,
      reinforcesDisease,
      separationNote,
    },
    diseaseSignificator: chosen,
    candidates: candidates.slice(0, 5),
    diseaseElement: {
      element: chosenHumor.element,
      elementPt: chosen.elementPt,
      humorPt: chosenHumor.namePt,
      qualitiesPt: chosenHumor.qualityLabel,
      explanation: `Significador eleito (${chosen.glyph} ${chosen.name} em ${chosen.signName}) aponta natureza ${chosen.elementPt} (${chosenHumor.qualityLabel}).`,
    },
    elementBalance,
    therapeuticPlan: {
      strategy,
      strategyTitle:
        strategy === 'antipathy'
          ? 'Terapia por Antipatia (Elemento Oposto)'
          : 'Terapia por Simpatia (Fortalecer Elemento Carente)',
      targetElementPt: plan.pt,
      foods: plan.foods,
      spicesAndDrinks: plan.spices,
      climateAndRoutine: plan.climate,
      herbsByElement: plan.herbs,
      emotionalBalance: plan.emotion,
    },
    medicalTiming: {
      isNatalApplicable: chart.input.category === 'natal',
      currentAge,
      profectedHouse: curProf.houseNumber,
      profectedSignName: profSignName,
      chronocratorName: profLordMeta.namePt,
      chronocratorGlyph: profLordMeta.glyph,
      alertLevel,
      detail: timingDetail,
    },
  };
}

function buildBlagraveReport(
  chart: CalculatedChart,
  lord6Id: ClassicalPlanetId,
  moonElong: number
): BlagraveReport {
  const planetsInH6 = chart.planets.filter(
    (p) => CLASSICAL_PLANETS.includes(p.id as ClassicalPlanetId) && p.house === 6
  );
  const maleficInH6 = planetsInH6.find((p) => p.id === 'saturn' || p.id === 'mars');
  const offending = maleficInH6 ?? planetsInH6[0] ?? chart.planets.find((p) => p.id === lord6Id)!;
  const offId = offending.id as ClassicalPlanetId;
  const offSign = SIGNS[offending.position.signIndex];

  const hrMeta = PLANETS[chart.planetaryHours.hourRuler];
  const dayMeta = PLANETS[chart.planetaryHours.dayRuler];
  const isWaxing = moonElong < 180;
  const moonPhaseCollection = isWaxing
    ? 'Lua Crescente: na prática de Blagrave, favorece ervas de SIMPATIA para nutrir, fortalecer e recuperar tecidos debilitados.'
    : 'Lua Minguante: na prática de Blagrave, favorece ervas de ANTIPATIA para purgar, reduzir excessos e drenar humores corrompidos.';

  const syz = chart.syzygy;
  const syzRulerMeta = PLANETS[syz.ruler];
  const syzygyNote = `Sizígia anterior (${syz.label}) em ${syz.position.formatted} (Casa ${syz.house}, regida por ${syzRulerMeta.glyph} ${syzRulerMeta.namePt}) — usada por Blagrave para confirmar o humor de base antes da crise.`;

  const antis = CLASSICAL_ANTIPATHIES[offId];
  const antiList = antis.map((a) => `${PLANETS[a.id].glyph} ${PLANETS[a.id].namePt}`).join(' / ');
  const antiHerbs = antis.map((a) => PLANETARY_MEDICAL_TABLE[a.id].herbsAndRegimen).join(' · ');

  return {
    hourRuler: {
      id: chart.planetaryHours.hourRuler,
      name: hrMeta.namePt,
      glyph: hrMeta.glyph,
      hourNumber: chart.planetaryHours.hourNumber,
      isDay: chart.planetaryHours.isDayHour,
    },
    dayRuler: { id: chart.planetaryHours.dayRuler, name: dayMeta.namePt, glyph: dayMeta.glyph },
    moonPhaseCollection,
    syzygyNote,
    offendingPlanet: {
      id: offId,
      name: offending.name,
      glyph: offending.glyph,
      signName: offSign.namePt,
      house: offending.house,
    },
    antipathyRule: `Contra ${offending.glyph} ${offending.name} (planeta ofensor): aplicar ervas em antipatia regidas por ${antiList}. ${antiHerbs}`,
    sympathyRule: `Para fortalecer a região de ${offSign.glyph} ${offSign.namePt} (${ZODIAC_MELOTHESIA[offending.position.signIndex].bodyParts}): apoiar com ervas brandas de simpatia do regente ${PLANETS[offSign.domicile].glyph} ${PLANETS[offSign.domicile].namePt}, sempre em harmonia com o diagnóstico.`,
    planetaryHourTiming: `Hora planetária atual: ${chart.planetaryHours.hourNumber}ª hora ${chart.planetaryHours.isDayHour ? 'diurna' : 'noturna'} de ${hrMeta.glyph} ${hrMeta.namePt} (dia de ${dayMeta.glyph} ${dayMeta.namePt}). Blagrave recomenda colher/administrar o preparo na hora do planeta regente da erva escolhida.`,
  };
}

function buildPtolemyReport(chart: CalculatedChart): PtolemyTetrabiblosReport {
  const maleficIds: Array<'saturn' | 'mars'> = ['saturn', 'mars'];
  const maleficsHorizon: PtolemyTetrabiblosReport['maleficsHorizon'] = maleficIds.map((id) => {
    const p = chart.planets.find((x) => x.id === id)!;
    const sign = SIGNS[p.position.signIndex];
    const rising = p.house === 1 || p.house === 12 || p.house === 11;
    const setting = p.house === 7 || p.house === 6 || p.house === 8;
    const positionVsHorizon = rising ? 'rising_oriental' : setting ? 'setting_occidental' : 'other';
    const classification = rising
      ? 'Oriental / Ascendente → tendência a DEFEITOS corporais/constitucionais'
      : setting
        ? 'Ocidental / Descendente → tendência a DOENÇAS adquiridas/episódicas'
        : 'Fora das casas do horizonte (efeito atenuado / indireto)';
    const bodyNote =
      id === 'saturn'
        ? `Saturno em ${sign.glyph} ${sign.namePt} (${ZODIAC_MELOTHESIA[p.position.signIndex].bodyParts}): frio, secura, rigidez, obstrução, reumatismo ou catarros lentos.`
        : `Marte em ${sign.glyph} ${sign.namePt} (${ZODIAC_MELOTHESIA[p.position.signIndex].bodyParts}): calor agudo, febres, inflamações, cortes, queimaduras ou golpes.`;
    return {
      planetId: id,
      name: p.name,
      glyph: p.glyph,
      signName: sign.namePt,
      house: p.house,
      positionVsHorizon,
      classification,
      bodyNote,
    };
  });

  const risingCount = maleficsHorizon.filter((m) => m.positionVsHorizon === 'rising_oriental').length;
  const settingCount = maleficsHorizon.filter((m) => m.positionVsHorizon === 'setting_occidental').length;
  const distinctionTitle =
    risingCount > settingCount
      ? 'Predomínio de Defeitos Constitucionais (Maléficos Orientais)'
      : settingCount > risingCount
        ? 'Predomínio de Doenças Episódicas (Maléficos Ocidentais)'
        : 'Equilíbrio / Sem Concentração Exclusiva no Horizonte';
  const distinctionSummary =
    'Em Tetrabiblos III.12, Ptolomeu ensina que maléficos configurados ao Ascendente (orientais/nascendo) produzem preferencialmente marcas ou defeitos estruturais, enquanto no Descendente (ocidentais/se pondo) geram doenças agudas ou recorrentes.';

  const lightsAssessment: string[] = [];
  for (const lid of ['sun', 'moon'] as const) {
    const l = chart.planets.find((x) => x.id === lid)!;
    const tenseMal = chart.aspects.filter(
      (a) =>
        (a.pointA === lid || a.pointB === lid) &&
        (a.pointA === 'saturn' || a.pointB === 'saturn' || a.pointA === 'mars' || a.pointB === 'mars') &&
        (a.type === 'conjunction' || a.type === 'square' || a.type === 'opposition')
    );
    if (tenseMal.length > 0) {
      lightsAssessment.push(
        `${l.glyph} ${l.name} aflito por ${tenseMal.map((a) => `${a.pointA === lid ? a.glyphB : a.glyphA} (${ASPECT_DEFS[a.type].glyph} ${a.orb.toFixed(1)}°)`).join(', ')} — ponto clássico de vulnerabilidade em Ptolomeu (olhos, vitalidade e fluidos).`
      );
    } else {
      lightsAssessment.push(`${l.glyph} ${l.name} livre de aspectos tensos exatos de Saturno/Marte.`);
    }
  }

  // Nebulous / classical eye-defect stars highlighted in Ptolemy III.12
  const nebulousKeys = ['pleiades', 'alcyone', 'praesepe', 'aselli', 'antares', 'facies', 'copula', 'spiculum', 'algol', 'hyades'];
  const nebulousStarsHits = chart.fixedStarConjunctions
    .filter((fc) => {
      const n = fc.star.nome.toLowerCase();
      const targetMatch = fc.targetId === 'sun' || fc.targetId === 'moon' || fc.targetId === 'asc';
      return targetMatch && nebulousKeys.some((k) => n.includes(k));
    })
    .map(
      (fc) =>
        `★ ${fc.star.nome} (${fc.star.posicao}) ☌ ${fc.targetGlyph} ${fc.targetLabel} (orbe ${fc.orb.toFixed(2)}°) — estrela tradicionalmente nebulosa/crítica sobre os luminares ou Ascendente.`
    );

  return { distinctionTitle, distinctionSummary, maleficsHorizon, lightsAssessment, nebulousStarsHits };
}

function buildFicinoReport(chart: CalculatedChart): FicinoDeVitaReport {
  const triadIds: Array<'saturn' | 'mercury' | 'moon'> = ['saturn', 'mercury', 'moon'];
  let strainScore = 0;

  const triadNotes = triadIds.map((id) => {
    const p = chart.planets.find((x) => x.id === id)!;
    const issues: string[] = [];
    let pStrain = 0;
    if (p.essential?.detriment || p.essential?.fall) {
      pStrain += 2;
      issues.push(p.essential.detriment ? 'Exílio' : 'Queda');
    }
    if (p.accidental?.combust) {
      pStrain += 2;
      issues.push('Combusto');
    }
    if (p.accidental?.retrograde) {
      pStrain += 1;
      issues.push('Retrógrado');
    }
    if (p.house === 6 || p.house === 12 || p.house === 8) {
      pStrain += 1;
      issues.push(`Casa ${p.house}`);
    }
    const tenseSat = chart.aspects.some(
      (a) =>
        id !== 'saturn' &&
        (a.pointA === id || a.pointB === id) &&
        (a.pointA === 'saturn' || a.pointB === 'saturn') &&
        (a.type === 'conjunction' || a.type === 'square' || a.type === 'opposition')
    );
    if (tenseSat) {
      pStrain += 2;
      issues.push('Aspecto tenso de ♄');
    }
    strainScore += pStrain;
    const status = pStrain >= 3 ? 'Sobrecarga' : pStrain >= 1 ? 'Atenção' : 'Equilibrado';
    const note =
      issues.length > 0
        ? `${SIGNS[p.position.signIndex].namePt}, Casa ${p.house} — fatores de secura/fadiga: ${issues.join(', ')}.`
        : `${SIGNS[p.position.signIndex].namePt}, Casa ${p.house} — boa sustentação do espírito (spiritus).`;
    return { planetId: id, name: p.name, glyph: p.glyph, status, note };
  });

  const sun = chart.planets.find((p) => p.id === 'sun')!;
  const jup = chart.planets.find((p) => p.id === 'jupiter')!;
  const vitalStrong = (sun.essential?.score ?? 0) >= 0 && (jup.essential?.score ?? 0) >= 0;
  const vitalSpiritsNote = vitalStrong
    ? `Sol (Ess. ${sun.essential?.score ?? 0}) e Júpiter (Ess. ${jup.essential?.score ?? 0}) oferecem boa reserva de espírito solar/vital para contrabalançar Saturno.`
    : `Sol (Ess. ${sun.essential?.score ?? 0}) ou Júpiter (Ess. ${jup.essential?.score ?? 0}) moderados/debilitados — Ficino recomenda reforçar ativamente hábitos solares e jovianos (luz natural, alegria, música e nutrição morna).`;

  const level: FicinoDeVitaReport['level'] =
    strainScore >= 6 ? 'high' : strainScore >= 3 ? 'moderate' : 'low';
  const levelLabel =
    level === 'high'
      ? 'Fadiga Melancólica Elevada (priorizar De Vita)'
      : level === 'moderate'
        ? 'Atenção Moderada à Higiene Mental'
        : 'Espírito Vital Bem Equilibrado';

  return {
    strainScore,
    level,
    levelLabel,
    triadNotes,
    vitalSpiritsNote,
    remedies: {
      solarAndLight: 'Sol matinal, ar puro em áreas verdes, cores quentes/douradas e pausa do estudo noturno excessivo.',
      musicAndHarmony: 'Música suave, proporcional e luminosa (na tradição de Ficino, modula o espírito de Apolo/Sol e Júpiter contra a rigidez saturnina).',
      aromasAndHerbs: 'Açafrão, alecrim, erva-cidreira, manjericão, água de rosas, camomila e incensos aromáticos suaves.',
      movementAndRest: 'Caminhadas regulares após descanso leve, refeições mornas e frescas, evitar jejuns prolongados e dormir antes do esgotamento mental.',
    },
  };
}

function buildLehmanReport(chart: CalculatedChart): LehmanMatrixReport {
  const lord1 = chart.planets.find((p) => p.id === chart.cusps[0].ruler)!;
  const lord6 = chart.planets.find((p) => p.id === chart.cusps[5].ruler)!;
  const lord12 = chart.planets.find((p) => p.id === chart.cusps[11].ruler)!;
  const lord8 = chart.planets.find((p) => p.id === chart.cusps[7].ruler)!;
  const sun = chart.planets.find((p) => p.id === 'sun')!;
  const moon = chart.planets.find((p) => p.id === 'moon')!;
  const sicknessPart = chart.parts.find((p) => p.definition.id === 'sickness');

  const buildRow = (factor: string, p: (typeof chart.planets)[number]): LehmanMatrixRow => {
    const flags: string[] = [];
    if (p.essential?.detriment) flags.push('Exílio');
    if (p.essential?.fall) flags.push('Queda');
    if (p.accidental?.combust) flags.push('Combusto');
    if (p.accidental?.underBeams) flags.push('Sob os Raios');
    if (p.accidental?.outOfBounds) flags.push('OOB');
    if (p.accidental?.viaCombusta) flags.push('Via Combusta');
    if (p.accidental?.inSect === false) flags.push('Fora de Seita');
    if (p.accidental?.hayz) flags.push('Hayz');
    const score = p.essential?.score ?? 0;
    const neg = flags.filter((f) => ['Exílio', 'Queda', 'Combusto', 'Via Combusta'].includes(f)).length;
    const concern: LehmanMatrixRow['concern'] =
      neg >= 2 || score <= -4 || Boolean(p.accidental?.combust) ? 'high' : neg === 1 || score < 0 ? 'moderate' : 'ok';
    return {
      factor,
      planetOrPoint: `${p.glyph} ${p.name}`,
      houseAndSign: `${SIGNS[p.position.signIndex].glyph} ${SIGNS[p.position.signIndex].namePt} · C${p.house}`,
      essentialScore: score >= 0 ? `+${score}` : `${score}`,
      flags: flags.length > 0 ? flags : ['Sem alertas'],
      concern,
    };
  };

  const rows: LehmanMatrixRow[] = [
    buildRow('Hyleg / Luz Diurna (Sol)', sun),
    buildRow('Hyleg / Luz Noturna (Lua)', moon),
    buildRow('Regente Casa 1 (Vitalidade)', lord1),
    buildRow('Regente Casa 6 (Agudas)', lord6),
    buildRow('Regente Casa 12 (Crônicas)', lord12),
    buildRow('Regente Casa 8 (Crises)', lord8),
  ];

  if (sicknessPart) {
    const sr = chart.planets.find((p) => p.id === sicknessPart.ruler)!;
    rows.push({
      factor: 'Parte da Doença',
      planetOrPoint: `⊗ em ${sicknessPart.position.formatted}`,
      houseAndSign: `${SIGNS[sicknessPart.position.signIndex].glyph} ${SIGNS[sicknessPart.position.signIndex].namePt} · C${sicknessPart.house}`,
      essentialScore: `Reg. ${sr.glyph} (${sr.essential?.score ?? 0})`,
      flags: sicknessPart.house === 6 || sicknessPart.house === 12 ? [`Casa Clínica C${sicknessPart.house}`] : ['Estudo pelo dispositor'],
      concern: sicknessPart.house === 6 || sicknessPart.house === 12 ? 'moderate' : 'ok',
    });
  }

  const fixedStarClinicalAlerts = chart.fixedStarConjunctions
    .filter((fc) => ['sun', 'moon', 'asc', lord6.id, lord1.id].includes(fc.targetId))
    .slice(0, 6)
    .map((fc) => `★ ${fc.star.nome} (${fc.star.posicao}) ☌ ${fc.targetGlyph} ${fc.targetLabel} (${fc.orb.toFixed(2)}°)`);

  const highConcernCount = rows.filter((r) => r.concern === 'high').length;
  const convergenceSummary =
    highConcernCount >= 3
      ? `Alta convergência (${highConcernCount} camadas com alerta severo): na matriz de J. Lee Lehman, recomenda-se priorizar prevenção, acompanhamento constante e cruzamento com profecção/revolução solar.`
      : highConcernCount >= 1
        ? `Convergência moderada (${highConcernCount} camada(s) com alerta): verifique onde se repetem signo/órgão entre Casa 6, Luminares e Parte da Doença.`
        : 'Baixa tensão geral na matriz iatromatemática: boa coerência de base entre os significadores clássicos.';

  return { convergenceSummary, highConcernCount, rows, fixedStarClinicalAlerts };
}

function buildHillReport(chart: CalculatedChart): HillPathologyReport {
  const classical = chart.planets.filter((p) => CLASSICAL_PLANETS.includes(p.id as ClassicalPlanetId));
  const markers: HillPathologyMarker[] = classical.map((p) => {
    const pid = p.id as ClassicalPlanetId;
    const issues: string[] = [];
    let sevScore = 0;

    if (p.house === 6 || p.house === 12) {
      sevScore += 2;
      issues.push(`Casa ${p.house}`);
    }
    if (p.essential?.detriment || p.essential?.fall) {
      sevScore += 2;
      issues.push(p.essential.detriment ? 'Exílio' : 'Queda');
    }
    if (p.accidental?.combust) {
      sevScore += 2;
      issues.push('Combusto');
    }
    const tenseMal = chart.aspects.filter(
      (a) =>
        (a.pointA === pid || a.pointB === pid) &&
        (a.pointA === 'saturn' || a.pointB === 'saturn' || a.pointA === 'mars' || a.pointB === 'mars') &&
        a.pointA !== a.pointB &&
        (a.type === 'conjunction' || a.type === 'square' || a.type === 'opposition')
    ).length;
    if (tenseMal > 0) {
      sevScore += tenseMal * 2;
      issues.push(`${tenseMal} tensão(ões) ♄/♂`);
    }

    let category: HillPathologyMarker['category'] = 'vital';
    let categoryLabel = 'Vitalidade / Cardiovascular';
    if (pid === 'mars') {
      category = 'acute';
      categoryLabel = 'Agudo / Inflamatório';
    } else if (pid === 'saturn') {
      category = 'chronic';
      categoryLabel = 'Crônico / Estrutural';
    } else if (pid === 'moon' || pid === 'venus') {
      category = 'fluid';
      categoryLabel = 'Fluidos / Linfa / Hormonal';
    } else if (pid === 'mercury') {
      category = 'nervous';
      categoryLabel = 'Nervoso / Respiratório';
    } else if (pid === 'jupiter') {
      category = 'fluid';
      categoryLabel = 'Metabólico / Hepático';
    }

    return {
      planetId: pid,
      name: p.name,
      glyph: p.glyph,
      category,
      categoryLabel,
      severity: sevScore >= 4 ? 'high' : sevScore >= 2 ? 'moderate' : 'low',
      signAndHouse: `${SIGNS[p.position.signIndex].glyph} ${SIGNS[p.position.signIndex].namePt} · Casa ${p.house}`,
      organs: PLANETARY_MEDICAL_TABLE[pid].organs,
      markers: issues.length > 0 ? issues : ['Sem marcadores de tensão alta'],
    };
  });

  const sorted = [...markers].sort((a, b) => {
    const rank = { high: 3, moderate: 2, low: 1 };
    return rank[b.severity] - rank[a.severity];
  });
  const top = sorted[0];
  const dominantPattern = `Padrão de maior destaque (Judith Hill): ${top.categoryLabel} via ${top.glyph} ${top.name} (${top.signAndHouse}).`;

  return { dominantPattern, markers: sorted };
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
  const saunders = buildSaundersReport(chart, lord1Id, lord6Id);
  const hofman = buildHofmanReport(chart, lord6Id, lord12Id);
  const blagrave = buildBlagraveReport(chart, lord6Id, moonElong);
  const ptolemy = buildPtolemyReport(chart);
  const ficino = buildFicinoReport(chart);
  const lehman = buildLehmanReport(chart);
  const hill = buildHillReport(chart);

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
    saunders,
    hofman,
    blagrave,
    ptolemy,
    ficino,
    lehman,
    hill,
  };
}
