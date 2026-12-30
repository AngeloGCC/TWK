import type {
  ArabicPartDefinition,
  AspectType,
  ChartSettings,
  ClassicalPlanetId,
  ElementType,
  FixedStarEntry,
  HouseSystemId,
  LunarMansionInfo,
  ModalityType,
  PlanetId,
  SignIndex,
  TemperamentConfig,
  TermSystemId,
  TraditionPresetId,
  TriplicitySystemId,
} from './types';

export interface SignInfo {
  index: SignIndex;
  namePt: string;
  abbrEn: string;
  abbrPt: string;
  glyph: string;
  element: ElementType;
  modality: ModalityType;
  polarity: 'masculine' | 'feminine';
  domicile: ClassicalPlanetId;
  exaltation: ClassicalPlanetId | null;
  exaltationDeg: number | null;
  detriment: ClassicalPlanetId;
  fall: ClassicalPlanetId | null;
  color: string;
}

export const SIGNS: SignInfo[] = [
  { index: 0, namePt: 'Áries', abbrEn: 'Ari', abbrPt: 'Ári', glyph: '♈\uFE0E', element: 'fire', modality: 'cardinal', polarity: 'masculine', domicile: 'mars', exaltation: 'sun', exaltationDeg: 19, detriment: 'venus', fall: 'saturn', color: '#e06c5c' },
  { index: 1, namePt: 'Touro', abbrEn: 'Tau', abbrPt: 'Tou', glyph: '♉\uFE0E', element: 'earth', modality: 'fixed', polarity: 'feminine', domicile: 'venus', exaltation: 'moon', exaltationDeg: 3, detriment: 'mars', fall: null, color: '#6cb87e' },
  { index: 2, namePt: 'Gêmeos', abbrEn: 'Gem', abbrPt: 'Gêm', glyph: '♊\uFE0E', element: 'air', modality: 'mutable', polarity: 'masculine', domicile: 'mercury', exaltation: null, exaltationDeg: null, detriment: 'jupiter', fall: null, color: '#64a8e8' },
  { index: 3, namePt: 'Câncer', abbrEn: 'Can', abbrPt: 'Cân', glyph: '♋\uFE0E', element: 'water', modality: 'cardinal', polarity: 'feminine', domicile: 'moon', exaltation: 'jupiter', exaltationDeg: 15, detriment: 'saturn', fall: 'mars', color: '#7c8be8' },
  { index: 4, namePt: 'Leão', abbrEn: 'Leo', abbrPt: 'Leã', glyph: '♌\uFE0E', element: 'fire', modality: 'fixed', polarity: 'masculine', domicile: 'sun', exaltation: null, exaltationDeg: null, detriment: 'saturn', fall: null, color: '#e06c5c' },
  { index: 5, namePt: 'Virgem', abbrEn: 'Vir', abbrPt: 'Vir', glyph: '♍\uFE0E', element: 'earth', modality: 'mutable', polarity: 'feminine', domicile: 'mercury', exaltation: 'mercury', exaltationDeg: 15, detriment: 'jupiter', fall: 'venus', color: '#6cb87e' },
  { index: 6, namePt: 'Libra', abbrEn: 'Lib', abbrPt: 'Lib', glyph: '♎\uFE0E', element: 'air', modality: 'cardinal', polarity: 'masculine', domicile: 'venus', exaltation: 'saturn', exaltationDeg: 21, detriment: 'mars', fall: 'sun', color: '#64a8e8' },
  { index: 7, namePt: 'Escorpião', abbrEn: 'Sco', abbrPt: 'Esc', glyph: '♏\uFE0E', element: 'water', modality: 'fixed', polarity: 'feminine', domicile: 'mars', exaltation: null, exaltationDeg: null, detriment: 'venus', fall: 'moon', color: '#7c8be8' },
  { index: 8, namePt: 'Sagitário', abbrEn: 'Sag', abbrPt: 'Sag', glyph: '♐\uFE0E', element: 'fire', modality: 'mutable', polarity: 'masculine', domicile: 'jupiter', exaltation: null, exaltationDeg: null, detriment: 'mercury', fall: null, color: '#e06c5c' },
  { index: 9, namePt: 'Capricórnio', abbrEn: 'Cap', abbrPt: 'Cap', glyph: '♑\uFE0E', element: 'earth', modality: 'cardinal', polarity: 'feminine', domicile: 'saturn', exaltation: 'mars', exaltationDeg: 28, detriment: 'moon', fall: 'jupiter', color: '#6cb87e' },
  { index: 10, namePt: 'Aquário', abbrEn: 'Aqu', abbrPt: 'Aqu', glyph: '♒\uFE0E', element: 'air', modality: 'fixed', polarity: 'masculine', domicile: 'saturn', exaltation: null, exaltationDeg: null, detriment: 'sun', fall: null, color: '#64a8e8' },
  { index: 11, namePt: 'Peixes', abbrEn: 'Pis', abbrPt: 'Pei', glyph: '♓\uFE0E', element: 'water', modality: 'mutable', polarity: 'feminine', domicile: 'jupiter', exaltation: 'venus', exaltationDeg: 27, detriment: 'mercury', fall: 'mercury', color: '#7c8be8' },
];

export interface PlanetMeta {
  id: PlanetId;
  namePt: string;
  glyph: string;
  isClassical: boolean;
  color: string;
  moiety: number;          // Traditional Lilly/Al-Biruni moiety (half-orb)
  meanDailyMotion: number; // deg/day
  sect: 'diurnal' | 'nocturnal' | 'common';
  beneficMalefic: 'benefic' | 'malefic' | 'luminary' | 'variable' | 'modern';
  joyHouse: number | null;
  lesserYears: number;
  middleYears: number;
  greaterYears: number;
  firdariaYears: number;
}

export const PLANETS: Record<PlanetId, PlanetMeta> = {
  sun: {
    id: 'sun', namePt: 'Sol', glyph: '☉', isClassical: true, color: '#f0b849',
    moiety: 8.5, meanDailyMotion: 0.9856, sect: 'diurnal', beneficMalefic: 'luminary',
    joyHouse: 9, lesserYears: 19, middleYears: 69.5, greaterYears: 120, firdariaYears: 10,
  },
  moon: {
    id: 'moon', namePt: 'Lua', glyph: '☽', isClassical: true, color: '#d4dce8',
    moiety: 6.25, meanDailyMotion: 13.1764, sect: 'nocturnal', beneficMalefic: 'luminary',
    joyHouse: 3, lesserYears: 25, middleYears: 66.5, greaterYears: 108, firdariaYears: 9,
  },
  mercury: {
    id: 'mercury', namePt: 'Mercúrio', glyph: '☿', isClassical: true, color: '#63c7b2',
    moiety: 3.5, meanDailyMotion: 1.3833, sect: 'common', beneficMalefic: 'variable',
    joyHouse: 1, lesserYears: 20, middleYears: 48, greaterYears: 76, firdariaYears: 13,
  },
  venus: {
    id: 'venus', namePt: 'Vênus', glyph: '♀', isClassical: true, color: '#e68bb5',
    moiety: 4.0, meanDailyMotion: 1.2, sect: 'nocturnal', beneficMalefic: 'benefic',
    joyHouse: 5, lesserYears: 8, middleYears: 45, greaterYears: 82, firdariaYears: 8,
  },
  mars: {
    id: 'mars', namePt: 'Marte', glyph: '♂', isClassical: true, color: '#e85d5d',
    moiety: 4.0, meanDailyMotion: 0.524, sect: 'nocturnal', beneficMalefic: 'malefic',
    joyHouse: 6, lesserYears: 15, middleYears: 40.5, greaterYears: 66, firdariaYears: 7,
  },
  jupiter: {
    id: 'jupiter', namePt: 'Júpiter', glyph: '♃', isClassical: true, color: '#6fa4f5',
    moiety: 6.0, meanDailyMotion: 0.0831, sect: 'diurnal', beneficMalefic: 'benefic',
    joyHouse: 11, lesserYears: 12, middleYears: 45.5, greaterYears: 79, firdariaYears: 12,
  },
  saturn: {
    id: 'saturn', namePt: 'Saturno', glyph: '♄', isClassical: true, color: '#a89275',
    moiety: 5.0, meanDailyMotion: 0.0335, sect: 'diurnal', beneficMalefic: 'malefic',
    joyHouse: 12, lesserYears: 30, middleYears: 43.5, greaterYears: 57, firdariaYears: 11,
  },
  uranus: {
    id: 'uranus', namePt: 'Urano', glyph: '♅', isClassical: false, color: '#58c4dd',
    moiety: 2.5, meanDailyMotion: 0.0117, sect: 'common', beneficMalefic: 'modern',
    joyHouse: null, lesserYears: 0, middleYears: 0, greaterYears: 0, firdariaYears: 0,
  },
  neptune: {
    id: 'neptune', namePt: 'Netuno', glyph: '♆', isClassical: false, color: '#8e82f5',
    moiety: 2.5, meanDailyMotion: 0.006, sect: 'common', beneficMalefic: 'modern',
    joyHouse: null, lesserYears: 0, middleYears: 0, greaterYears: 0, firdariaYears: 0,
  },
  pluto: {
    id: 'pluto', namePt: 'Plutão', glyph: '♇', isClassical: false, color: '#b4789c',
    moiety: 2.0, meanDailyMotion: 0.004, sect: 'common', beneficMalefic: 'modern',
    joyHouse: null, lesserYears: 0, middleYears: 0, greaterYears: 0, firdariaYears: 0,
  },
  northNode: {
    id: 'northNode', namePt: 'Nodo Norte', glyph: '☊', isClassical: true, color: '#c7a568',
    moiety: 2.5, meanDailyMotion: -0.0529, sect: 'common', beneficMalefic: 'benefic',
    joyHouse: null, lesserYears: 0, middleYears: 0, greaterYears: 0, firdariaYears: 3,
  },
  southNode: {
    id: 'southNode', namePt: 'Nodo Sul', glyph: '☋', isClassical: true, color: '#947e65',
    moiety: 2.5, meanDailyMotion: -0.0529, sect: 'common', beneficMalefic: 'malefic',
    joyHouse: null, lesserYears: 0, middleYears: 0, greaterYears: 0, firdariaYears: 2,
  },
};

export const CLASSICAL_PLANETS: ClassicalPlanetId[] = [
  'sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn',
];

// Chaldean order from slowest to fastest
export const CHALDEAN_ORDER: ClassicalPlanetId[] = [
  'saturn', 'jupiter', 'mars', 'sun', 'venus', 'mercury', 'moon',
];

// Weekday rulers: 0=Sunday .. 6=Saturday
export const WEEKDAY_RULERS: ClassicalPlanetId[] = [
  'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn',
];

export const HOUSE_SYSTEMS: Array<{
  id: HouseSystemId;
  namePt: string;
  sweCode: string;
  featured: boolean;
  description: string;
}> = [
  { id: 'placidus', namePt: 'Placidus', sweCode: 'P', featured: true, description: 'Divisão temporal do arco semi-diurno/noturno (destaque)' },
  { id: 'regiomontanus', namePt: 'Regiomontanus', sweCode: 'R', featured: true, description: 'Divisão do equador celeste — padrão da horária clássica (destaque)' },
  { id: 'wholesign', namePt: 'Signos Inteiros (Whole Sign)', sweCode: 'W', featured: false, description: 'Base da astrologia helenística (1 signo = 1 casa)' },
  { id: 'alcabitius', namePt: 'Alcabício (Alcabitius)', sweCode: 'B', featured: false, description: 'Sistema tradicional medieval árabe e latino' },
  { id: 'porphyry', namePt: 'Porfírio (Porphyry)', sweCode: 'O', featured: false, description: 'Trissecção dos quadrantes eclípticos' },
  { id: 'campanus', namePt: 'Campanus', sweCode: 'C', featured: false, description: 'Divisão do primeiro vertical celeste' },
];

export interface TermSlice {
  planet: ClassicalPlanetId;
  endDeg: number; // cumulative upper bound in sign (ends at 30)
}

export const TERMS: Record<TermSystemId, TermSlice[][]> = {
  // Egyptian Terms (Valens / Dorotheus / Firmicus)
  egyptian: [
    [{ planet: 'jupiter', endDeg: 6 }, { planet: 'venus', endDeg: 12 }, { planet: 'mercury', endDeg: 20 }, { planet: 'mars', endDeg: 25 }, { planet: 'saturn', endDeg: 30 }], // Ari
    [{ planet: 'venus', endDeg: 8 }, { planet: 'mercury', endDeg: 14 }, { planet: 'jupiter', endDeg: 22 }, { planet: 'saturn', endDeg: 27 }, { planet: 'mars', endDeg: 30 }], // Tau
    [{ planet: 'mercury', endDeg: 6 }, { planet: 'jupiter', endDeg: 12 }, { planet: 'venus', endDeg: 17 }, { planet: 'mars', endDeg: 24 }, { planet: 'saturn', endDeg: 30 }], // Gem
    [{ planet: 'mars', endDeg: 7 }, { planet: 'venus', endDeg: 13 }, { planet: 'mercury', endDeg: 19 }, { planet: 'jupiter', endDeg: 26 }, { planet: 'saturn', endDeg: 30 }], // Can
    [{ planet: 'jupiter', endDeg: 6 }, { planet: 'venus', endDeg: 11 }, { planet: 'saturn', endDeg: 18 }, { planet: 'mercury', endDeg: 24 }, { planet: 'mars', endDeg: 30 }], // Leo
    [{ planet: 'mercury', endDeg: 7 }, { planet: 'venus', endDeg: 17 }, { planet: 'jupiter', endDeg: 21 }, { planet: 'mars', endDeg: 28 }, { planet: 'saturn', endDeg: 30 }], // Vir
    [{ planet: 'saturn', endDeg: 6 }, { planet: 'mercury', endDeg: 14 }, { planet: 'jupiter', endDeg: 21 }, { planet: 'venus', endDeg: 28 }, { planet: 'mars', endDeg: 30 }], // Lib
    [{ planet: 'mars', endDeg: 7 }, { planet: 'venus', endDeg: 11 }, { planet: 'mercury', endDeg: 19 }, { planet: 'jupiter', endDeg: 24 }, { planet: 'saturn', endDeg: 30 }], // Sco
    [{ planet: 'jupiter', endDeg: 12 }, { planet: 'venus', endDeg: 17 }, { planet: 'mercury', endDeg: 21 }, { planet: 'saturn', endDeg: 26 }, { planet: 'mars', endDeg: 30 }], // Sag
    [{ planet: 'mercury', endDeg: 7 }, { planet: 'jupiter', endDeg: 14 }, { planet: 'venus', endDeg: 22 }, { planet: 'saturn', endDeg: 26 }, { planet: 'mars', endDeg: 30 }], // Cap
    [{ planet: 'mercury', endDeg: 7 }, { planet: 'venus', endDeg: 13 }, { planet: 'jupiter', endDeg: 20 }, { planet: 'mars', endDeg: 25 }, { planet: 'saturn', endDeg: 30 }], // Aqu
    [{ planet: 'venus', endDeg: 12 }, { planet: 'jupiter', endDeg: 16 }, { planet: 'mercury', endDeg: 19 }, { planet: 'mars', endDeg: 28 }, { planet: 'saturn', endDeg: 30 }], // Pis
  ],
  // Ptolemaic Terms (Tetrabiblos / Robbins)
  ptolemaic: [
    [{ planet: 'jupiter', endDeg: 6 }, { planet: 'venus', endDeg: 14 }, { planet: 'mercury', endDeg: 21 }, { planet: 'mars', endDeg: 26 }, { planet: 'saturn', endDeg: 30 }], // Ari
    [{ planet: 'venus', endDeg: 8 }, { planet: 'mercury', endDeg: 15 }, { planet: 'jupiter', endDeg: 22 }, { planet: 'saturn', endDeg: 26 }, { planet: 'mars', endDeg: 30 }], // Tau
    [{ planet: 'mercury', endDeg: 7 }, { planet: 'jupiter', endDeg: 14 }, { planet: 'venus', endDeg: 21 }, { planet: 'saturn', endDeg: 25 }, { planet: 'mars', endDeg: 30 }], // Gem
    [{ planet: 'mars', endDeg: 6 }, { planet: 'jupiter', endDeg: 13 }, { planet: 'mercury', endDeg: 20 }, { planet: 'venus', endDeg: 27 }, { planet: 'saturn', endDeg: 30 }], // Can
    [{ planet: 'saturn', endDeg: 6 }, { planet: 'mercury', endDeg: 13 }, { planet: 'venus', endDeg: 19 }, { planet: 'jupiter', endDeg: 25 }, { planet: 'mars', endDeg: 30 }], // Leo
    [{ planet: 'mercury', endDeg: 7 }, { planet: 'venus', endDeg: 13 }, { planet: 'jupiter', endDeg: 18 }, { planet: 'saturn', endDeg: 24 }, { planet: 'mars', endDeg: 30 }], // Vir
    [{ planet: 'saturn', endDeg: 6 }, { planet: 'venus', endDeg: 11 }, { planet: 'jupiter', endDeg: 19 }, { planet: 'mercury', endDeg: 24 }, { planet: 'mars', endDeg: 30 }], // Lib
    [{ planet: 'mars', endDeg: 6 }, { planet: 'jupiter', endDeg: 14 }, { planet: 'venus', endDeg: 21 }, { planet: 'mercury', endDeg: 27 }, { planet: 'saturn', endDeg: 30 }], // Sco
    [{ planet: 'jupiter', endDeg: 8 }, { planet: 'venus', endDeg: 14 }, { planet: 'mercury', endDeg: 19 }, { planet: 'saturn', endDeg: 25 }, { planet: 'mars', endDeg: 30 }], // Sag
    [{ planet: 'venus', endDeg: 6 }, { planet: 'mercury', endDeg: 12 }, { planet: 'jupiter', endDeg: 19 }, { planet: 'mars', endDeg: 25 }, { planet: 'saturn', endDeg: 30 }], // Cap
    [{ planet: 'saturn', endDeg: 6 }, { planet: 'mercury', endDeg: 12 }, { planet: 'venus', endDeg: 20 }, { planet: 'jupiter', endDeg: 25 }, { planet: 'mars', endDeg: 30 }], // Aqu
    [{ planet: 'venus', endDeg: 8 }, { planet: 'jupiter', endDeg: 14 }, { planet: 'mercury', endDeg: 20 }, { planet: 'mars', endDeg: 26 }, { planet: 'saturn', endDeg: 30 }], // Pis
  ],
  // Lilly's Terms (Christian Astrology, 1647, p. 104 — also used by John Frawley)
  lilly: [
    [{ planet: 'jupiter', endDeg: 6 }, { planet: 'venus', endDeg: 14 }, { planet: 'mercury', endDeg: 21 }, { planet: 'mars', endDeg: 26 }, { planet: 'saturn', endDeg: 30 }],
    [{ planet: 'venus', endDeg: 8 }, { planet: 'mercury', endDeg: 15 }, { planet: 'jupiter', endDeg: 22 }, { planet: 'saturn', endDeg: 26 }, { planet: 'mars', endDeg: 30 }],
    [{ planet: 'mercury', endDeg: 7 }, { planet: 'jupiter', endDeg: 14 }, { planet: 'venus', endDeg: 21 }, { planet: 'saturn', endDeg: 25 }, { planet: 'mars', endDeg: 30 }],
    [{ planet: 'mars', endDeg: 6 }, { planet: 'jupiter', endDeg: 13 }, { planet: 'mercury', endDeg: 20 }, { planet: 'venus', endDeg: 27 }, { planet: 'saturn', endDeg: 30 }],
    [{ planet: 'saturn', endDeg: 6 }, { planet: 'mercury', endDeg: 13 }, { planet: 'venus', endDeg: 19 }, { planet: 'jupiter', endDeg: 25 }, { planet: 'mars', endDeg: 30 }],
    [{ planet: 'mercury', endDeg: 7 }, { planet: 'venus', endDeg: 13 }, { planet: 'jupiter', endDeg: 18 }, { planet: 'saturn', endDeg: 24 }, { planet: 'mars', endDeg: 30 }],
    [{ planet: 'saturn', endDeg: 6 }, { planet: 'venus', endDeg: 11 }, { planet: 'jupiter', endDeg: 19 }, { planet: 'mercury', endDeg: 24 }, { planet: 'mars', endDeg: 30 }],
    [{ planet: 'mars', endDeg: 6 }, { planet: 'jupiter', endDeg: 14 }, { planet: 'venus', endDeg: 21 }, { planet: 'mercury', endDeg: 27 }, { planet: 'saturn', endDeg: 30 }],
    [{ planet: 'jupiter', endDeg: 8 }, { planet: 'venus', endDeg: 14 }, { planet: 'mercury', endDeg: 19 }, { planet: 'saturn', endDeg: 25 }, { planet: 'mars', endDeg: 30 }],
    [{ planet: 'venus', endDeg: 6 }, { planet: 'mercury', endDeg: 12 }, { planet: 'jupiter', endDeg: 19 }, { planet: 'mars', endDeg: 25 }, { planet: 'saturn', endDeg: 30 }],
    [{ planet: 'saturn', endDeg: 6 }, { planet: 'mercury', endDeg: 12 }, { planet: 'venus', endDeg: 20 }, { planet: 'jupiter', endDeg: 25 }, { planet: 'mars', endDeg: 30 }],
    [{ planet: 'venus', endDeg: 8 }, { planet: 'jupiter', endDeg: 14 }, { planet: 'mercury', endDeg: 20 }, { planet: 'mars', endDeg: 26 }, { planet: 'saturn', endDeg: 30 }],
  ],
  // Chaldean Terms (Ptolemy's report: diurnal 8-7-6-5-4 in Chaldean triplicity order)
  chaldean: [
    [{ planet: 'jupiter', endDeg: 8 }, { planet: 'venus', endDeg: 15 }, { planet: 'saturn', endDeg: 21 }, { planet: 'mercury', endDeg: 26 }, { planet: 'mars', endDeg: 30 }],
    [{ planet: 'venus', endDeg: 8 }, { planet: 'saturn', endDeg: 15 }, { planet: 'mercury', endDeg: 21 }, { planet: 'mars', endDeg: 26 }, { planet: 'jupiter', endDeg: 30 }],
    [{ planet: 'saturn', endDeg: 8 }, { planet: 'mercury', endDeg: 15 }, { planet: 'mars', endDeg: 21 }, { planet: 'jupiter', endDeg: 26 }, { planet: 'venus', endDeg: 30 }],
    [{ planet: 'mars', endDeg: 8 }, { planet: 'jupiter', endDeg: 15 }, { planet: 'venus', endDeg: 21 }, { planet: 'saturn', endDeg: 26 }, { planet: 'mercury', endDeg: 30 }],
    [{ planet: 'jupiter', endDeg: 8 }, { planet: 'venus', endDeg: 15 }, { planet: 'saturn', endDeg: 21 }, { planet: 'mercury', endDeg: 26 }, { planet: 'mars', endDeg: 30 }],
    [{ planet: 'venus', endDeg: 8 }, { planet: 'saturn', endDeg: 15 }, { planet: 'mercury', endDeg: 21 }, { planet: 'mars', endDeg: 26 }, { planet: 'jupiter', endDeg: 30 }],
    [{ planet: 'saturn', endDeg: 8 }, { planet: 'mercury', endDeg: 15 }, { planet: 'mars', endDeg: 21 }, { planet: 'jupiter', endDeg: 26 }, { planet: 'venus', endDeg: 30 }],
    [{ planet: 'mars', endDeg: 8 }, { planet: 'jupiter', endDeg: 15 }, { planet: 'venus', endDeg: 21 }, { planet: 'saturn', endDeg: 26 }, { planet: 'mercury', endDeg: 30 }],
    [{ planet: 'jupiter', endDeg: 8 }, { planet: 'venus', endDeg: 15 }, { planet: 'saturn', endDeg: 21 }, { planet: 'mercury', endDeg: 26 }, { planet: 'mars', endDeg: 30 }],
    [{ planet: 'venus', endDeg: 8 }, { planet: 'saturn', endDeg: 15 }, { planet: 'mercury', endDeg: 21 }, { planet: 'mars', endDeg: 26 }, { planet: 'jupiter', endDeg: 30 }],
    [{ planet: 'saturn', endDeg: 8 }, { planet: 'mercury', endDeg: 15 }, { planet: 'mars', endDeg: 21 }, { planet: 'jupiter', endDeg: 26 }, { planet: 'venus', endDeg: 30 }],
    [{ planet: 'mars', endDeg: 8 }, { planet: 'jupiter', endDeg: 15 }, { planet: 'venus', endDeg: 21 }, { planet: 'saturn', endDeg: 26 }, { planet: 'mercury', endDeg: 30 }],
  ],
};

// [diurnal, nocturnal, participating]
export const TRIPLICITIES: Record<
  TriplicitySystemId,
  Record<ElementType, [ClassicalPlanetId, ClassicalPlanetId, ClassicalPlanetId]>
> = {
  dorothean: {
    fire: ['sun', 'jupiter', 'saturn'],
    earth: ['venus', 'moon', 'mars'],
    air: ['saturn', 'mercury', 'jupiter'],
    water: ['venus', 'mars', 'moon'],
  },
  ptolemaic: {
    fire: ['sun', 'jupiter', 'jupiter'],
    earth: ['venus', 'moon', 'moon'],
    air: ['saturn', 'mercury', 'mercury'],
    water: ['mars', 'mars', 'mars'],
  },
  lilly: {
    fire: ['sun', 'jupiter', 'saturn'],
    earth: ['venus', 'moon', 'mars'],
    air: ['saturn', 'mercury', 'jupiter'],
    water: ['mars', 'mars', 'mars'],
  },
};

// Chaldean faces: starting at 0° Aries = Mars, then descending Chaldean order
// Chaldean cycle: mars, sun, venus, mercury, moon, saturn, jupiter
const FACE_CYCLE: ClassicalPlanetId[] = ['mars', 'sun', 'venus', 'mercury', 'moon', 'saturn', 'jupiter'];
export function getFaceRuler(longitude: number): ClassicalPlanetId {
  const norm = ((longitude % 360) + 360) % 360;
  const decanIndex = Math.floor(norm / 10); // 0..35
  return FACE_CYCLE[decanIndex % 7];
}

export const ASPECT_DEFS: Record<
  AspectType,
  { angle: number; namePt: string; glyph: string; color: string; nature: 'major' | 'harmonious' | 'hard'; defaultOrb: number }
> = {
  conjunction: { angle: 0, namePt: 'Conjunção', glyph: '☌', color: '#d4a853', nature: 'major', defaultOrb: 8 },
  sextile: { angle: 60, namePt: 'Sextil', glyph: '⚹', color: '#5fa8e8', nature: 'harmonious', defaultOrb: 6 },
  square: { angle: 90, namePt: 'Quadratura', glyph: '□', color: '#e06363', nature: 'hard', defaultOrb: 7 },
  trine: { angle: 120, namePt: 'Trígono', glyph: '△', color: '#52b788', nature: 'harmonious', defaultOrb: 8 },
  opposition: { angle: 180, namePt: 'Oposição', glyph: '☍', color: '#e06363', nature: 'hard', defaultOrb: 8 },
};

export const DEFAULT_ARABIC_PARTS: ArabicPartDefinition[] = [
  { id: 'fortune', name: 'Parte da Fortuna', pointA: 'asc', pointB: 'moon', pointC: 'sun', reverseAtNight: true },
  { id: 'spirit', name: 'Parte do Espírito', pointA: 'asc', pointB: 'sun', pointC: 'moon', reverseAtNight: true },
  { id: 'eros', name: 'Parte de Eros', pointA: 'asc', pointB: 'venus', pointC: 'spirit', reverseAtNight: true },
  { id: 'necessity', name: 'Parte da Necessidade', pointA: 'asc', pointB: 'fortune', pointC: 'mercury', reverseAtNight: true },
  { id: 'courage', name: 'Parte da Coragem', pointA: 'asc', pointB: 'fortune', pointC: 'mars', reverseAtNight: true },
  { id: 'victory', name: 'Parte da Vitória', pointA: 'asc', pointB: 'jupiter', pointC: 'spirit', reverseAtNight: true },
  { id: 'nemesis', name: 'Parte de Nêmesis', pointA: 'asc', pointB: 'fortune', pointC: 'saturn', reverseAtNight: true },
  { id: 'marriage_m', name: 'Parte do Casamento (Masc.)', pointA: 'asc', pointB: 'venus', pointC: 'saturn', reverseAtNight: false },
  { id: 'marriage_f', name: 'Parte do Casamento (Fem.)', pointA: 'asc', pointB: 'saturn', pointC: 'venus', reverseAtNight: false },
  { id: 'father', name: 'Parte do Pai', pointA: 'asc', pointB: 'saturn', pointC: 'sun', reverseAtNight: true },
  { id: 'mother', name: 'Parte da Mãe', pointA: 'asc', pointB: 'moon', pointC: 'venus', reverseAtNight: true },
  { id: 'children', name: 'Parte dos Filhos', pointA: 'asc', pointB: 'saturn', pointC: 'jupiter', reverseAtNight: true },
  { id: 'sickness', name: 'Parte da Doença', pointA: 'asc', pointB: 'mars', pointC: 'saturn', reverseAtNight: true },
  { id: 'death', name: 'Parte da Morte', pointA: 'asc', pointB: 'cusp8', pointC: 'moon', reverseAtNight: false },
  { id: 'exaltation', name: 'Parte da Exaltação', pointA: 'asc', pointB: 'exalt_sun', pointC: 'sun', reverseAtNight: true },
];

/**
 * Curated traditional Behenian, Royal & Classical Fixed Stars (Tropical positions ~2026 epoch).
 * Apparent visual magnitudes (mv) follow Hipparcos / Yale Bright Star values.
 * Default `grauDeOrbe` is calculated proportionally by TWK from Sirius (-1.46 -> 2.50°)
 * down to Terebellum (ω Sagittarii, +4.70 -> 0.75°).
 */
const RAW_DEFAULT_FIXED_STARS: Array<Omit<FixedStarEntry, 'grauDeOrbe' | 'orbAuto'> & { magnitude: number }> = [
  { id: 'fs-algenib', nome: 'Algenib', starId: 'γ', constelacao: 'Pegasus', posicao: "Ari 9°31'", latitude: 12.6, magnitude: 2.83, nature: 'Marte / Mercúrio' },
  { id: 'fs-alpheratz', nome: 'Alpheratz', starId: 'α', constelacao: 'Andromeda', posicao: "Ari 14°40'", latitude: 25.7, magnitude: 2.06, nature: 'Júpiter / Vênus' },
  { id: 'fs-baten-kaitos', nome: 'Baten Kaitos', starId: 'ζ', constelacao: 'Cetus', posicao: "Ari 22°19'", latitude: -20.3, magnitude: 3.73, nature: 'Saturno' },
  { id: 'fs-mirach', nome: 'Mirach', starId: 'β', constelacao: 'Andromeda', posicao: "Tau 0°46'", latitude: 25.9, magnitude: 2.05, nature: 'Vênus' },
  { id: 'fs-hamal', nome: 'Hamal', starId: 'α', constelacao: 'Aries', posicao: "Tau 8°01'", latitude: 10.0, magnitude: 2.0, nature: 'Marte / Saturno' },
  { id: 'fs-algol', nome: 'Algol', starId: 'β', constelacao: 'Perseus', posicao: "Tau 26°32'", latitude: 22.4, magnitude: 2.12, nature: 'Saturno / Júpiter' },
  { id: 'fs-alcyone', nome: 'Alcyone (Plêiades)', starId: 'η', constelacao: 'Taurus', posicao: "Gem 0°21'", latitude: 4.0, magnitude: 2.87, nature: 'Lua / Marte' },
  { id: 'fs-aldebaran', nome: 'Aldebaran', starId: 'α', constelacao: 'Taurus', posicao: "Gem 10°09'", latitude: -5.5, magnitude: 0.86, nature: 'Marte (Estrela Real)' },
  { id: 'fs-rigel', nome: 'Rigel', starId: 'β', constelacao: 'Orion', posicao: "Gem 17°11'", latitude: -31.1, magnitude: 0.13, nature: 'Júpiter / Marte' },
  { id: 'fs-bellatrix', nome: 'Bellatrix', starId: 'γ', constelacao: 'Orion', posicao: "Gem 21°19'", latitude: -16.8, magnitude: 1.64, nature: 'Marte / Mercúrio' },
  { id: 'fs-capella', nome: 'Capella', starId: 'α', constelacao: 'Auriga', posicao: "Gem 22°13'", latitude: 22.9, magnitude: 0.08, nature: 'Marte / Mercúrio' },
  { id: 'fs-betelgeuse', nome: 'Betelgeuse', starId: 'α', constelacao: 'Orion', posicao: "Gem 29°07'", latitude: -16.0, magnitude: 0.5, nature: 'Marte / Mercúrio' },
  { id: 'fs-sirius', nome: 'Sirius', starId: 'α', constelacao: 'Canis Major', posicao: "Can 14°27'", latitude: -39.6, magnitude: -1.46, nature: 'Júpiter / Marte' },
  { id: 'fs-castor', nome: 'Castor', starId: 'α', constelacao: 'Gemini', posicao: "Can 20°36'", latitude: 10.1, magnitude: 1.58, nature: 'Mercúrio' },
  { id: 'fs-pollux', nome: 'Pollux', starId: 'β', constelacao: 'Gemini', posicao: "Can 23°35'", latitude: 6.7, magnitude: 1.14, nature: 'Marte' },
  { id: 'fs-procyon', nome: 'Procyon', starId: 'α', constelacao: 'Canis Minor', posicao: "Can 26°09'", latitude: -16.0, magnitude: 0.34, nature: 'Mercúrio / Marte' },
  { id: 'fs-praesepe', nome: 'Praesepe', starId: 'M44', constelacao: 'Cancer', posicao: "Leo 7°42'", latitude: 1.5, magnitude: 3.1, nature: 'Marte / Lua' },
  { id: 'fs-alphard', nome: 'Alphard', starId: 'α', constelacao: 'Hydra', posicao: "Leo 27°39'", latitude: -22.4, magnitude: 1.98, nature: 'Saturno / Vênus' },
  { id: 'fs-regulus', nome: 'Regulus', starId: 'α', constelacao: 'Leo', posicao: "Vir 0°11'", latitude: 0.5, magnitude: 1.36, nature: 'Marte / Júpiter (Estrela Real)' },
  { id: 'fs-denebola', nome: 'Denebola', starId: 'β', constelacao: 'Leo', posicao: "Vir 21°59'", latitude: 12.3, magnitude: 2.14, nature: 'Saturno / Vênus' },
  { id: 'fs-vindemiatrix', nome: 'Vindemiatrix', starId: 'ε', constelacao: 'Virgo', posicao: "Lib 10°18'", latitude: 16.2, magnitude: 2.83, nature: 'Saturno / Mercúrio' },
  { id: 'fs-algorab', nome: 'Algorab', starId: 'δ', constelacao: 'Corvus', posicao: "Lib 13°49'", latitude: -12.2, magnitude: 2.95, nature: 'Marte / Saturno' },
  { id: 'fs-spica', nome: 'Spica', starId: 'α', constelacao: 'Virgo', posicao: "Lib 24°12'", latitude: -2.1, magnitude: 0.97, nature: 'Vênus / Marte' },
  { id: 'fs-arcturus', nome: 'Arcturus', starId: 'α', constelacao: 'Boötes', posicao: "Lib 24°36'", latitude: 30.7, magnitude: -0.05, nature: 'Marte / Júpiter' },
  { id: 'fs-alphecca', nome: 'Alphecca', starId: 'α', constelacao: 'Corona Borealis', posicao: "Sco 12°39'", latitude: 44.3, magnitude: 2.23, nature: 'Vênus / Mercúrio' },
  { id: 'fs-zubenelgenubi', nome: 'Zubenelgenubi', starId: 'α', constelacao: 'Libra', posicao: "Sco 15°27'", latitude: 0.3, magnitude: 2.75, nature: 'Saturno / Marte' },
  { id: 'fs-zubeneschamali', nome: 'Zubeneschamali', starId: 'β', constelacao: 'Libra', posicao: "Sco 19°44'", latitude: 8.5, magnitude: 2.61, nature: 'Júpiter / Mercúrio' },
  { id: 'fs-antares', nome: 'Antares', starId: 'α', constelacao: 'Scorpius', posicao: "Sag 10°08'", latitude: -4.6, magnitude: 0.96, nature: 'Marte / Júpiter (Estrela Real)' },
  { id: 'fs-ras-alhague', nome: 'Ras Alhague', starId: 'α', constelacao: 'Ophiuchus', posicao: "Sag 22°49'", latitude: 35.8, magnitude: 2.07, nature: 'Saturno / Vênus' },
  { id: 'fs-vega', nome: 'Vega', starId: 'α', constelacao: 'Lyra', posicao: "Cap 15°41'", latitude: 61.7, magnitude: 0.03, nature: 'Vênus / Mercúrio' },
  { id: 'fs-terebellum', nome: 'Terebellum', starId: 'ω', constelacao: 'Sagittarius', posicao: "Cap 26°12'", latitude: -3.5, magnitude: 4.7, nature: 'Vênus / Saturno' },
  { id: 'fs-altair', nome: 'Altair', starId: 'α', constelacao: 'Aquila', posicao: "Aqu 2°08'", latitude: 29.3, magnitude: 0.76, nature: 'Marte / Júpiter' },
  { id: 'fs-deneb-algedi', nome: 'Deneb Algedi', starId: 'δ', constelacao: 'Capricornus', posicao: "Aqu 23°54'", latitude: -2.6, magnitude: 2.87, nature: 'Saturno / Júpiter' },
  { id: 'fs-fomalhaut', nome: 'Fomalhaut', starId: 'α', constelacao: 'Piscis Austrinus', posicao: "Pis 4°13'", latitude: -21.1, magnitude: 1.16, nature: 'Vênus / Mercúrio (Estrela Real)' },
  { id: 'fs-deneb-adige', nome: 'Deneb Adige', starId: 'α', constelacao: 'Cygnus', posicao: "Pis 5°42'", latitude: 59.9, magnitude: 1.25, nature: 'Vênus / Mercúrio' },
  { id: 'fs-achernar', nome: 'Achernar', starId: 'α', constelacao: 'Eridanus', posicao: "Pis 15°40'", latitude: -59.4, magnitude: 0.46, nature: 'Júpiter' },
  { id: 'fs-markab', nome: 'Markab', starId: 'α', constelacao: 'Pegasus', posicao: "Pis 23°51'", latitude: 19.4, magnitude: 2.49, nature: 'Marte / Mercúrio' },
  { id: 'fs-scheat', nome: 'Scheat', starId: 'β', constelacao: 'Pegasus', posicao: "Pis 29°44'", latitude: 31.1, magnitude: 2.42, nature: 'Marte / Mercúrio' },
];

export const DEFAULT_FIXED_STARS: FixedStarEntry[] = (() => {
  const minMag = -1.46; // Sirius -> 2.50°
  const maxMag = 4.7;   // Terebellum (ω Sagittarii) -> 0.75°
  return RAW_DEFAULT_FIXED_STARS.map((s) => {
    const ratio = Math.max(0, Math.min(1, (maxMag - s.magnitude) / (maxMag - minMag)));
    const orb = Math.round((0.75 + ratio * (2.5 - 0.75)) * 100) / 100;
    return { ...s, grauDeOrbe: orb, orbAuto: true };
  });
})();

export const LUNAR_MANSIONS: LunarMansionInfo[] = [
  { number: 1, arabicName: 'Al-Sharatain', portugueseName: 'Os Dois Sinais', startDeg: 0, endDeg: 12.857, quality: 'Viagens, inícios enérgicos, medicina' },
  { number: 2, arabicName: 'Al-Butain', portugueseName: 'O Ventre', startDeg: 12.857, endDeg: 25.714, quality: 'Tesouros, reconciliação, busca do oculto' },
  { number: 3, arabicName: 'Al-Thurayya', portugueseName: 'As Plêiades', startDeg: 25.714, endDeg: 38.571, quality: 'Navegação, estudos, proteção de bens' },
  { number: 4, arabicName: 'Al-Dabaran', portugueseName: 'O Seguidor', startDeg: 38.571, endDeg: 51.429, quality: 'Conflito, trabalho árduo, cautela em alianças' },
  { number: 5, arabicName: 'Al-Haqah', portugueseName: 'A Marca Branca', startDeg: 51.429, endDeg: 64.286, quality: 'Artes, ciências, retorno seguro de viagens' },
  { number: 6, arabicName: 'Al-Hanah', portugueseName: 'O Sinete', startDeg: 64.286, endDeg: 77.143, quality: 'Amizade, estratégia, colheitas' },
  { number: 7, arabicName: 'Al-Dhira', portugueseName: 'O Braço', startDeg: 77.143, endDeg: 90, quality: 'Lucros, favor de autoridades, abundância' },
  { number: 8, arabicName: 'Al-Nathrah', portugueseName: 'A Fenda', startDeg: 90, endDeg: 102.857, quality: 'Vitória, amor, proteção em jornadas' },
  { number: 9, arabicName: 'Al-Tarf', portugueseName: 'O Olhar', startDeg: 102.857, endDeg: 115.714, quality: 'Defesa, obstáculos, cautela com inimigos' },
  { number: 10, arabicName: 'Al-Jabhah', portugueseName: 'A Fronte', startDeg: 115.714, endDeg: 128.571, quality: 'Construções, cura, firmeza nos acordos' },
  { number: 11, arabicName: 'Al-Zubrah', portugueseName: 'A Juba', startDeg: 128.571, endDeg: 141.429, quality: 'Respeito, comércio, libertação' },
  { number: 12, arabicName: 'Al-Sarfah', portugueseName: 'A Mudança', startDeg: 141.429, endDeg: 154.286, quality: 'Plantio, prosperidade doméstica' },
  { number: 13, arabicName: 'Al-Awwa', portugueseName: 'O Ladrador', startDeg: 154.286, endDeg: 167.143, quality: 'Benevolência, colheita, viagens favoráveis' },
  { number: 14, arabicName: 'Al-Simak', portugueseName: 'O Desarmado (Spica)', startDeg: 167.143, endDeg: 180, quality: 'Justiça, cura, alianças nobres' },
  { number: 15, arabicName: 'Al-Ghafr', portugueseName: 'O Véu', startDeg: 180, endDeg: 192.857, quality: 'Mineração, amizade, diplomacia' },
  { number: 16, arabicName: 'Al-Zubana', portugueseName: 'As Garras', startDeg: 192.857, endDeg: 205.714, quality: 'Prudência no comércio, evitar casamentos' },
  { number: 17, arabicName: 'Al-Iklil', portugueseName: 'A Coroa', startDeg: 205.714, endDeg: 218.571, quality: 'Estabilidade, fortificação, amor duradouro' },
  { number: 18, arabicName: 'Al-Qalb', portugueseName: 'O Coração (Antares)', startDeg: 218.571, endDeg: 231.429, quality: 'Coragem, defesa contra adversários' },
  { number: 19, arabicName: 'Al-Shaulah', portugueseName: 'O Ferrão', startDeg: 231.429, endDeg: 244.286, quality: 'Cerco, expedições, superação de entraves' },
  { number: 20, arabicName: 'Al-Naaim', portugueseName: 'Os Avestruzes', startDeg: 244.286, endDeg: 257.143, quality: 'Domínio, disciplina, foco em metas' },
  { number: 21, arabicName: 'Al-Baldah', portugueseName: 'A Cidade', startDeg: 257.143, endDeg: 270, quality: 'Obras sólidas, heranças, ganhos estáveis' },
  { number: 22, arabicName: 'Sad al-Dhabih', portugueseName: 'Sorte do Sacrificador', startDeg: 270, endDeg: 282.857, quality: 'Cura, escape de perigos, sigilo' },
  { number: 23, arabicName: 'Sad Bula', portugueseName: 'Sorte do Devorador', startDeg: 282.857, endDeg: 295.714, quality: 'Recuperação de saúde, superação de crises' },
  { number: 24, arabicName: 'Sad al-Suud', portugueseName: 'Sorte das Sortes', startDeg: 295.714, endDeg: 308.571, quality: 'Casamento, vitória, abundância' },
  { number: 25, arabicName: 'Sad al-Akhbiyah', portugueseName: 'Sorte das Tendas', startDeg: 308.571, endDeg: 321.429, quality: 'Proteção de plantios, mensageiros, estudo' },
  { number: 26, arabicName: 'Al-Fargh al-Muqaddam', portugueseName: 'Bico Anterior', startDeg: 321.429, endDeg: 334.286, quality: 'União, segurança em jornadas, afetos' },
  { number: 27, arabicName: 'Al-Fargh al-Muakhkhar', portugueseName: 'Bico Posterior', startDeg: 334.286, endDeg: 347.143, quality: 'Colheitas, comércio, curas' },
  { number: 28, arabicName: 'Batn al-Hut', portugueseName: 'Ventre do Peixe', startDeg: 347.143, endDeg: 360, quality: 'Multiplicação de bens, casamento, harmonia' },
];

export const DEFAULT_TEMPERAMENT_CONFIG: TemperamentConfig = {
  method: 'twk_weighted',
  majorWeight: 2,
  minorWeight: 1,
  useAscendant: true,
  ascIncludeHouse1Planets: true,
  useAscRuler: true,
  ascRulerIncludeSign: true,
  ascRulerIncludeAspects: true,
  useMoonPhase: true,
  moonIncludeSign: true,
  moonIncludeAspects: true,
  useSunSeason: true,
  sunIncludeSign: true,
  sunIncludeAspects: true,
  useStrongestPlanet: true,
  strongestUseAlmutenInstead: false,
  strongestIncludeSign: true,
  strongestIncludeAspects: true,
};

export const DEFAULT_SETTINGS: ChartSettings = {
  houseSystem: 'placidus',
  zodiac: 'tropical',
  calendar: 'auto',
  termSystem: 'egyptian',
  triplicitySystem: 'dorothean',
  aspectMode: 'moiety',
  customOrbs: {
    conjunction: 8,
    sextile: 6,
    square: 7,
    trine: 8,
    opposition: 8,
  },
  nodeMode: 'mean',
  includeOuterPlanets: false,
  outerPlanetMode: 'moving_stars',
  outerPlanetOrb: 2.0,
  scorePeregrinePenalty: false,
  fortuneFormula: 'traditional',
  firdariaNocturnalMode: 'bonatti',
  showFixedStarsInConjunction: true,
  showAllFixedStars: false,
  applyFixedStarPrecession: false,
  fixedStarEpochYear: 2026,
  showTermsRing: true,
  showFacesRing: false,
  showAntiscia: false,
  showLotsOnWheel: true,
  chartStyle: 'circular',
  presetId: 'classic_placidus',
  temperamentConfig: DEFAULT_TEMPERAMENT_CONFIG,
};

export const TRADITION_PRESETS: Record<
  Exclude<TraditionPresetId, 'custom'>,
  { namePt: string; subtitle: string; patch: Partial<ChartSettings> }
> = {
  classic_placidus: {
    namePt: 'Clássico (Placidus)',
    subtitle: 'Placidus · Termos Egípcios · Doroteu · Moiety',
    patch: {
      houseSystem: 'placidus',
      termSystem: 'egyptian',
      triplicitySystem: 'dorothean',
      aspectMode: 'moiety',
      fortuneFormula: 'traditional',
      firdariaNocturnalMode: 'bonatti',
      presetId: 'classic_placidus',
    },
  },
  horary_regiomontanus: {
    namePt: 'Horária / Lilly (Regiomontanus)',
    subtitle: 'Regiomontanus · Termos Lilly · Moiety · Horária',
    patch: {
      houseSystem: 'regiomontanus',
      termSystem: 'lilly',
      triplicitySystem: 'lilly',
      aspectMode: 'moiety',
      fortuneFormula: 'ptolemaic',
      firdariaNocturnalMode: 'bonatti',
      presetId: 'horary_regiomontanus',
    },
  },
  hellenistic_wholesign: {
    namePt: 'Helenístico / Valens',
    subtitle: 'Signos Inteiros · Termos Egípcios · Aspectos por Signo',
    patch: {
      houseSystem: 'wholesign',
      termSystem: 'egyptian',
      triplicitySystem: 'dorothean',
      aspectMode: 'wholesign',
      fortuneFormula: 'traditional',
      firdariaNocturnalMode: 'bonatti',
      presetId: 'hellenistic_wholesign',
    },
  },
  medieval_alcabitius: {
    namePt: 'Medieval / Bonatti',
    subtitle: 'Alcabício · Termos Egípcios · Doroteu · Firdaria',
    patch: {
      houseSystem: 'alcabitius',
      termSystem: 'egyptian',
      triplicitySystem: 'dorothean',
      aspectMode: 'moiety',
      fortuneFormula: 'traditional',
      firdariaNocturnalMode: 'bonatti',
      presetId: 'medieval_alcabitius',
    },
  },
};
