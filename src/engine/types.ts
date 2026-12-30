export type PlanetId =
  | 'sun'
  | 'moon'
  | 'mercury'
  | 'venus'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune'
  | 'pluto'
  | 'northNode'
  | 'southNode';

export type ClassicalPlanetId =
  | 'sun'
  | 'moon'
  | 'mercury'
  | 'venus'
  | 'mars'
  | 'jupiter'
  | 'saturn';

export type SignIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export type ElementType = 'fire' | 'earth' | 'air' | 'water';
export type ModalityType = 'cardinal' | 'fixed' | 'mutable';
export type SectType = 'diurnal' | 'nocturnal';

export type HouseSystemId =
  | 'placidus'
  | 'regiomontanus'
  | 'wholesign'
  | 'alcabitius'
  | 'porphyry'
  | 'campanus';

export type CalendarType = 'auto' | 'gregorian' | 'julian';
export type ZodiacType = 'tropical' | 'sidereal_fagan' | 'sidereal_lahiri' | 'sidereal_aldebaran';
export type TermSystemId = 'egyptian' | 'ptolemaic' | 'chaldean' | 'lilly';
export type TriplicitySystemId = 'dorothean' | 'ptolemaic' | 'lilly';
export type AspectModeId = 'moiety' | 'wholesign' | 'custom';
export type NodeModeId = 'mean' | 'true';
export type FirdariaNocturnalMode = 'bonatti' | 'abumashar';
export type FortuneFormulaMode = 'traditional' | 'ptolemaic';
export type OuterPlanetMode = 'moving_stars' | 'hidden' | 'all';
export type TemperamentMethodId =
  | 'twk_weighted'
  | 'twk_equal'
  | 'lilly_classic'
  | 'greenbaum_ptolemy'
  | 'frawley_applied'
  | 'bonatti_medieval'
  | 'zoller_medieval'
  | 'consensus_median'
  | 'custom';

export interface TemperamentConfig {
  method: TemperamentMethodId;
  majorWeight: number; // default 2
  minorWeight: number; // default 1
  // Pillar 1: Ascendant
  useAscendant: boolean;
  ascIncludeHouse1Planets: boolean;
  // Pillar 2: Ascendant Ruler
  useAscRuler: boolean;
  ascRulerIncludeSign: boolean;
  ascRulerIncludeAspects: boolean;
  // Pillar 3: Moon Phase
  useMoonPhase: boolean;
  moonIncludeSign: boolean;
  moonIncludeAspects: boolean;
  // Pillar 4: Solar Season
  useSunSeason: boolean;
  sunIncludeSign: boolean;
  sunIncludeAspects: boolean;
  // Pillar 5: Strongest Dignified Planet
  useStrongestPlanet: boolean;
  strongestUseAlmutenInstead: boolean;
  strongestIncludeSign: boolean;
  strongestIncludeAspects: boolean;
}

export type TraditionPresetId =
  | 'classic_placidus'
  | 'horary_regiomontanus'
  | 'hellenistic_wholesign'
  | 'medieval_alcabitius'
  | 'custom';

export interface ChartSettings {
  houseSystem: HouseSystemId;
  zodiac: ZodiacType;
  calendar: CalendarType;
  termSystem: TermSystemId;
  triplicitySystem: TriplicitySystemId;
  aspectMode: AspectModeId;
  customOrbs: Record<AspectType, number>;
  nodeMode: NodeModeId;
  includeOuterPlanets: boolean;
  outerPlanetMode: OuterPlanetMode;
  outerPlanetOrb: number;
  scorePeregrinePenalty: boolean;
  fortuneFormula: FortuneFormulaMode;
  firdariaNocturnalMode: FirdariaNocturnalMode;
  showFixedStarsInConjunction: boolean;
  showAllFixedStars: boolean;
  applyFixedStarPrecession: boolean;
  fixedStarEpochYear: number;
  showTermsRing: boolean;
  showFacesRing: boolean;
  showAntiscia: boolean;
  showLotsOnWheel: boolean;
  visiblePartIds?: string[]; // which Arabic Parts to display on the wheel (defaults to ['fortune', 'spirit'])
  showHousesOnWheel?: boolean; // toggle house cusps & Roman numerals (Aspectarian-style)
  showAspectsOnWheel?: boolean; // toggle Ptolemaic aspect lines
  hiddenPlanetIds?: PlanetId[]; // toggle individual planets visible/hidden on wheel
  chartStyle: 'circular' | 'square';
  presetId: TraditionPresetId;
  temperamentConfig: TemperamentConfig;
}

export interface ChartInput {
  id?: string;
  name: string;
  category: 'natal' | 'horary' | 'electional' | 'mundane' | 'return' | 'event';
  roddenRating?: 'AA' | 'A' | 'B' | 'C' | 'DD' | 'X' | '';
  notes?: string;
  tags?: string[];
  year: number;
  month: number; // 1-12
  day: number;   // 1-31
  hour: number;  // 0-23
  minute: number; // 0-59
  second: number; // 0-59
  utcOffsetHours: number; // e.g. -3 for BRT, or LMT longitude/15
  useLmt?: boolean;
  timezone?: string;
  locationName: string;
  latitude: number;  // degrees N positive
  longitude: number; // degrees E positive
  calendar?: CalendarType;
}

export interface ZodiacPosition {
  longitude: number;       // 0..360
  signIndex: SignIndex;    // 0..11
  degreeInSign: number;    // 0..30 float
  deg: number;             // 0..29
  min: number;             // 0..59
  sec: number;             // 0..59
  formatted: string;       // e.g. "14°22' ♌"
  formattedAscii: string;  // e.g. "Leo 14°22'"
}

export interface EssentialDignityInfo {
  domicile: boolean;
  exaltation: boolean;
  triplicity: boolean;
  term: boolean;
  face: boolean;
  detriment: boolean;
  fall: boolean;
  peregrine: boolean;
  score: number;
  rulers: {
    domicile: ClassicalPlanetId;
    exaltation: ClassicalPlanetId | null;
    triplicity: [ClassicalPlanetId, ClassicalPlanetId, ClassicalPlanetId];
    term: ClassicalPlanetId;
    face: ClassicalPlanetId;
  };
  labels: string[];
}

export interface AccidentalDignityInfo {
  house: number;
  inJoy: boolean;
  cazimi: boolean;
  combust: boolean;
  underBeams: boolean;
  solarDistance: number;
  oriental: boolean; // rises before Sun
  speedState: 'fast' | 'average' | 'slow' | 'stationary' | 'retrograde';
  direct: boolean;
  retrograde: boolean;
  stationary: boolean;
  inSect: boolean;
  hayz: boolean;
  halb: boolean;
  viaCombusta: boolean;
  besieged: boolean;
  voidOfCourse: boolean;
  outOfBounds: boolean;
  heliacalPhase: string;
  score: number;
  reasons: string[];
}

export interface PlanetData {
  id: PlanetId;
  name: string;
  glyph: string;
  isClassical: boolean;
  position: ZodiacPosition;
  latitude: number;      // ecliptic latitude
  distanceAu: number;
  speedLon: number;      // deg/day
  speedLat: number;
  rightAscension: number; // degrees 0..360
  declination: number;    // degrees -90..90
  house: number;          // 1..12
  essential: EssentialDignityInfo | null;
  accidental: AccidentalDignityInfo | null;
}

export interface HouseCusp {
  house: number; // 1..12
  position: ZodiacPosition;
  ruler: ClassicalPlanetId;
  almuten: ClassicalPlanetId;
}

export type AspectType = 'conjunction' | 'sextile' | 'square' | 'trine' | 'opposition';

export interface AspectData {
  id: string;
  pointA: string;
  pointB: string;
  labelA: string;
  labelB: string;
  glyphA: string;
  glyphB: string;
  type: AspectType;
  angle: number;
  orb: number;
  maxOrb: number;
  applying: boolean | null;
  exactness: number; // 0..1 (1 = exact)
  reception: string | null;
  mutualReception: boolean;
  bySign: boolean;
}

export interface AntisciaMatch {
  planetA: PlanetId;
  planetB: string;
  labelA: string;
  labelB: string;
  type: 'antiscia' | 'contra-antiscia';
  antisciaLon: number;
  orb: number;
}

export interface ArabicPartDefinition {
  id: string;
  name: string;
  pointA: string; // 'asc' | 'sun' | 'moon' | 'mercury' | ... | 'cusp2' etc.
  pointB: string;
  pointC: string;
  reverseAtNight: boolean;
  isCustom?: boolean;
}

export interface ArabicPartData {
  definition: ArabicPartDefinition;
  position: ZodiacPosition;
  house: number;
  ruler: ClassicalPlanetId;
}

/**
 * Exact structure for Fixed Stars:
 * Nome | Id (Greek letter/number) | Constelação | Posição (e.g. "Ari 1°17'") | Magnitude | Grau de Orbe
 */
export interface FixedStarEntry {
  id: string;           // internal UUID
  nome: string;         // Nome (e.g. "Regulus")
  starId: string;       // Id (e.g. "α", "beta", "16")
  constelacao: string;  // Constelação (e.g. "Leo")
  posicao: string;      // Posição (e.g. "Ari 1°17'" or "Leo 29°50'")
  grauDeOrbe: number;   // Grau de Orbe (e.g. 2.50 for Sirius .. 0.75 for Terebellum)
  orbAuto?: boolean;    // true = calculated proportionally from magnitude (Sirius 2.5°..dimmest 0.75°)
  latitude?: number;    // optional ecliptic latitude for parans & predominance
  magnitude?: number;   // apparent visual magnitude (mv: lower = brighter, Sirius = -1.46, Terebellum = +4.70)
  nature?: string;      // e.g. "Marte / Júpiter"
}

export interface FixedStarConjunction {
  star: FixedStarEntry;
  starLongitude: number;
  starPosition: ZodiacPosition;
  targetId: string;
  targetLabel: string;
  targetGlyph: string;
  targetCategory: 'planet' | 'cusp' | 'part' | 'node' | 'syzygy';
  targetLongitude: number;
  orb: number;
  orbLimit: number;
  isPredominant: boolean;
  multipleCount: number;
  predominanceScore: number; // 0..100 combined score (exactness + visual magnitude + ecliptic closeness)
  predominanceReason?: string;
}

export interface ParanMatch {
  star: FixedStarEntry;
  planetId: ClassicalPlanetId;
  planetName: string;
  starAngle: 'Ascendendo' | 'Culminando' | 'Ocaso' | 'Anti-Culminante';
  planetAngle: 'Ascendendo' | 'Culminando' | 'Ocaso' | 'Anti-Culminante';
  orbDegrees: number;
}

export interface HoraryDynamic {
  type:
    | 'perfection'
    | 'translation'
    | 'collection'
    | 'prohibition'
    | 'frustration'
    | 'refranation'
    | 'abscission'
    | 'void_of_course'
    | 'consideration';
  title: string;
  description: string;
  planets: string[];
  severity: 'info' | 'positive' | 'warning';
}

export interface PlanetaryHourInfo {
  dayRuler: ClassicalPlanetId;
  hourRuler: ClassicalPlanetId;
  hourNumber: number; // 1..12
  isDayHour: boolean;
  sunriseJd: number;
  sunsetJd: number;
  hours: Array<{
    number: number;
    isDay: boolean;
    ruler: ClassicalPlanetId;
    startIso: string;
    endIso: string;
    isCurrent: boolean;
  }>;
}

export interface SyzygyInfo {
  type: 'conjunction' | 'opposition';
  label: string;
  jd: number;
  dateIso: string;
  position: ZodiacPosition;
  house: number;
  ruler: ClassicalPlanetId;
}

export interface LunarMansionInfo {
  number: number; // 1..28
  arabicName: string;
  portugueseName: string;
  startDeg: number;
  endDeg: number;
  quality: string;
}

export interface OuterMovingStarPosition {
  id: 'uranus' | 'neptune';
  name: string;
  glyph: string;
  position: ZodiacPosition;
  speedLon: number;
  house: number;
  active: boolean; // true only when in conjunction or opposition to a classical planet
}

export interface OuterMovingStarHit {
  planetId: 'uranus' | 'neptune';
  name: string;
  glyph: string;
  position: ZodiacPosition;
  speedLon: number;
  aspectType: 'conjunction' | 'opposition';
  targetId: ClassicalPlanetId;
  targetLabel: string;
  targetGlyph: string;
  orb: number;
}

export interface StrongestPlanetContender {
  planetId: ClassicalPlanetId;
  name: string;
  glyph: string;
  essentialScore: number;
  elementBonus: -1 | 0 | 1;
  elementReason: string;
  maleficHousePenalty: -1 | 0;
  maleficHouseReason: string | null;
  combustPenalty: -1 | 0;
  combustReason: string | null;
  tieBreakerTotal: number;
  finalScore: number;
}

export interface StrongestPlanetReport {
  topEssentialScore: number;
  tieBreakerUsed: boolean;
  stillTied: boolean;
  winners: StrongestPlanetContender[];
  contenders: StrongestPlanetContender[];
}

export type TemperamentKind = 'choleric' | 'sanguine' | 'melancholic' | 'phlegmatic' | 'balanced';

export interface TemperamentFactor {
  pillar: string;
  source: string;
  detail: string;
  isMajor: boolean;
  weight: number;
  calor: number;   // signed: + = quente, - = frio
  umidez: number;  // signed: + = úmido, - = seco
  hot: number;
  cold: number;
  moist: number;
  dry: number;
}

export interface TemperamentPillarSummary {
  id: string;
  title: string;
  calor: number;
  umidez: number;
  factors: TemperamentFactor[];
  minorSummary?: {
    count: number;
    rawCalor: number;
    rawUmidez: number;
    effectiveCalor: number;
    effectiveUmidez: number;
    cap: number;
    capped: boolean;
  };
}

export interface TemperamentReport {
  method: TemperamentMethodId;
  primary: TemperamentKind;
  secondary: TemperamentKind | null;
  namePt: string;
  secondaryNamePt: string | null;
  elementPt: string;
  humorPt: string;
  color: string;
  description: string;
  calorTotal: number;   // signed net heat
  umidezTotal: number;  // signed net moisture
  percentages: {
    choleric: number;
    sanguine: number;
    melancholic: number;
    phlegmatic: number;
  };
  humorWeights: {
    choleric: number;
    sanguine: number;
    melancholic: number;
    phlegmatic: number;
  };
  consensus?: {
    methodsEvaluated: Array<{
      methodId: TemperamentMethodId;
      shortLabel: string;
      primary: TemperamentKind;
      primaryNamePt: string;
      calorTotal: number;
      umidezTotal: number;
      calorNorm: number;
      umidezNorm: number;
      calorStatus: 'accepted' | 'outlier' | 'neutral';
      umidezStatus: 'accepted' | 'outlier' | 'neutral';
    }>;
    calorMajoritySign: 1 | -1 | 0;
    umidezMajoritySign: 1 | -1 | 0;
    calorAcceptedCount: number;
    calorExcludedCount: number;
    umidezAcceptedCount: number;
    umidezExcludedCount: number;
    calorMedian: number;
    umidezMedian: number;
  };
  totals: {
    hot: number;
    cold: number;
    moist: number;
    dry: number;
  };
  thermalBalance: number;   // hot - cold (= calorTotal)
  moistureBalance: number;  // moist - dry (= umidezTotal)
  pillars: TemperamentPillarSummary[];
  factors: TemperamentFactor[];
}

export interface CalculatedChart {
  input: ChartInput;
  settings: ChartSettings;
  jdUt: number;
  jdEt: number;
  deltaTSec: number;
  obliquity: number;
  siderealTimeHours: number;
  sect: SectType;
  sectRuler: ClassicalPlanetId;
  ascendant: ZodiacPosition;
  midheaven: ZodiacPosition;
  descendant: ZodiacPosition;
  imumCoeli: ZodiacPosition;
  vertex: ZodiacPosition;
  cusps: HouseCusp[];
  planets: PlanetData[];
  strongestPlanetReport: StrongestPlanetReport;
  temperament: TemperamentReport;
  outerMovingStars: OuterMovingStarHit[];
  outerPlanetPositions: OuterMovingStarPosition[];
  parts: ArabicPartData[];
  aspects: AspectData[];
  antiscia: AntisciaMatch[];
  aversions: Array<{ planetA: ClassicalPlanetId; planetB: ClassicalPlanetId }>;
  fixedStarConjunctions: FixedStarConjunction[];
  fixedStarPositions: Array<{ star: FixedStarEntry; position: ZodiacPosition; inConjunction: boolean }>;
  parans: ParanMatch[];
  syzygy: SyzygyInfo;
  planetaryHours: PlanetaryHourInfo;
  lunarMansion: LunarMansionInfo;
  horaryDynamics: HoraryDynamic[];
}

// --- Advanced Forecasting Types ---

export interface ProfectionPeriod {
  age: number;
  startDate: Date;
  endDate: Date;
  houseNumber: number;
  signIndex: SignIndex;
  lordOfYear: ClassicalPlanetId;
  activatedPlanets: PlanetId[];
}

export interface FirdariaSubPeriod {
  ruler: ClassicalPlanetId;
  startDate: Date;
  endDate: Date;
}

export interface FirdariaPeriod {
  ruler: PlanetId; // 7 classical + northNode/southNode
  years: number;
  startDate: Date;
  endDate: Date;
  subPeriods: FirdariaSubPeriod[];
}

export interface ZodiacalReleasingPeriod {
  level: 1 | 2 | 3 | 4;
  signIndex: SignIndex;
  ruler: ClassicalPlanetId;
  startDate: Date;
  endDate: Date;
  yearsOrDays: number;
  isLoosingOfBond: boolean;
  isPeak: boolean; // Angular (1, 4, 7, 10) from Fortuna
  isForeshadowing: boolean;
}

export interface PrimaryDirectionEntry {
  significator: string;
  promissor: string;
  aspectLabel: string;
  direction: 'direct' | 'converse';
  arcDegrees: number;
  ageYears: number;
  exactDate: Date;
  method: 'regiomontanus' | 'placidus' | 'campanus' | 'zodiacal';
}

export interface CircumambulationEntry {
  boundLord: ClassicalPlanetId;
  signIndex: SignIndex;
  startDeg: number;
  endDeg: number;
  startAge: number;
  endAge: number;
  startDate: Date;
  endDate: Date;
  participants: string[];
}

export interface AlmutenScoreRow {
  pointName: string;
  position: ZodiacPosition;
  scores: Record<ClassicalPlanetId, number>;
}

export interface AlmutenFigurisResult {
  winner: ClassicalPlanetId;
  dayRuler: ClassicalPlanetId;
  hourRuler: ClassicalPlanetId;
  totals: Record<ClassicalPlanetId, number>;
  breakdown: AlmutenScoreRow[];
  hylegCandidate: { point: string; reason: string };
  alcochodenCandidate: { planet: ClassicalPlanetId; years: { lesser: number; middle: number; greater: number }; reason: string };
}

export interface DecennialPeriod {
  majorRuler: ClassicalPlanetId;
  startDate: Date;
  endDate: Date;
  subPeriods: Array<{
    minorRuler: ClassicalPlanetId;
    startDate: Date;
    endDate: Date;
  }>;
}

export interface ElectionCriteria {
  startDateIso: string;
  endDateIso: string;
  stepHours: number;
  latitude: number;
  longitude: number;
  utcOffsetHours: number;
  locationName: string;
  moonNotVoidOfCourse: boolean;
  moonWaxingOnly: boolean;
  moonNotCombust: boolean;
  moonNotViaCombusta: boolean;
  ascRulerDignified: boolean;
  ascRulerNotRetrograde: boolean;
  beneficInAngles: boolean;
  maleficNotInAngles: boolean;
  moonApplyingBenefic: boolean;
  requireFixedStarName?: string;
}

export interface ElectionCandidate {
  dateIso: string;
  jdUt: number;
  score: number;
  summary: string[];
  warnings: string[];
  input: ChartInput;
}

// --- Accounts, Profiles & Sharing ---

export interface AccountProfile {
  id: string;
  name: string;
  handle: string;       // e.g. "@angelo"
  email: string;
  bio?: string;
  avatarColor?: string;
  favoriteSchool?: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
  updatedAt: string;
  syncStatus: 'local' | 'synced' | 'pending';
  cloudUserId?: string;
}

export interface SharedChartRecord {
  id: string;
  fromAccountId: string;
  fromName: string;
  fromHandle: string;
  toAccountId: string;
  message: string;
  chartInput: ChartInput;
  sharedAt: string;
  accepted: boolean;
}

export interface SavedChartRecord {
  id: string;
  accountId: string;
  input: ChartInput;
  sharedBy?: string;
  createdAt: string;
  updatedAt: string;
  syncStatus: 'local' | 'synced' | 'pending';
}

export interface WorkspaceTab {
  id: string;
  title: string;
  kind:
    | 'chart'
    | 'biwheel'
    | 'fixed_stars'
    | 'timeline'
    | 'electional'
    | 'mundane';
  chartInput: ChartInput;
  secondaryInput?: ChartInput; // for bi-wheel (Solar Return, Transit, Synastry)
  tertiaryInput?: ChartInput;  // for tri-wheel
  quaternaryInput?: ChartInput; // for quadri-wheel
  secondaryLabel?: string;
  tertiaryLabel?: string;
  quaternaryLabel?: string;
  savedChartId?: string;
}
