import { SIGNS } from './constants';
import type { SignIndex, ZodiacPosition } from './types';

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;

export function norm360(deg: number): number {
  const v = deg % 360;
  return v < 0 ? v + 360 : v;
}

/** Shortest unsigned angular distance between two longitudes (0..180) */
export function angularDistance(a: number, b: number): number {
  const d = Math.abs(norm360(a) - norm360(b));
  return d > 180 ? 360 - d : d;
}

/** Signed shortest difference (b - a) in [-180, 180) */
export function signedAngleDiff(a: number, b: number): number {
  let d = norm360(b) - norm360(a);
  if (d >= 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

/** Format ecliptic longitude into ZodiacPosition */
export function toZodiacPosition(longitude: number): ZodiacPosition {
  const lon = norm360(longitude);
  const signIndex = Math.floor(lon / 30) as SignIndex;
  const degreeInSign = lon - signIndex * 30;
  let deg = Math.floor(degreeInSign);
  const minFloat = (degreeInSign - deg) * 60;
  let min = Math.floor(minFloat);
  let sec = Math.round((minFloat - min) * 60);

  if (sec === 60) {
    sec = 0;
    min += 1;
  }
  if (min === 60) {
    min = 0;
    deg += 1;
  }
  let finalSign = signIndex;
  if (deg === 30) {
    deg = 0;
    finalSign = ((signIndex + 1) % 12) as SignIndex;
  }

  const sign = SIGNS[finalSign];
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const formatted = `${deg}°${pad2(min)}' ${sign.glyph}`;
  const formattedAscii = `${sign.abbrEn} ${deg}°${pad2(min)}'`;

  return {
    longitude: lon,
    signIndex: finalSign,
    degreeInSign,
    deg,
    min,
    sec,
    formatted,
    formattedAscii,
  };
}

export function formatDegMin(deg: number): string {
  const abs = Math.abs(deg);
  const d = Math.floor(abs);
  const m = Math.round((abs - d) * 60);
  const sign = deg < 0 ? '-' : '';
  if (m === 60) return `${sign}${d + 1}°00'`;
  return `${sign}${d}°${String(m).padStart(2, '0')}'`;
}

export function formatOrb(orb: number): string {
  const d = Math.floor(orb);
  const m = Math.round((orb - d) * 60);
  if (m === 60) return `${d + 1}°00'`;
  return `${d}°${String(m).padStart(2, '0')}'`;
}

const SIGN_LOOKUP: Record<string, number> = {
  ari: 0, aries: 0, 'áries': 0, 'ári': 0, '♈': 0,
  tau: 1, taurus: 1, tou: 1, touro: 1, '♉': 1,
  gem: 2, gemini: 2, 'gêm': 2, 'gêmeos': 2, gemeos: 2, '♊': 2,
  can: 3, cancer: 3, 'cân': 3, 'câncer': 3, cnc: 3, '♋': 3,
  leo: 4, 'leã': 4, 'leão': 4, leao: 4, '♌': 4,
  vir: 5, virgo: 5, virgem: 5, '♍': 5,
  lib: 6, libra: 6, '♎': 6,
  sco: 7, scorpio: 7, scorpius: 7, esc: 7, 'escorpião': 7, escorpiao: 7, '♏': 7,
  sag: 8, sagittarius: 8, 'sagitário': 8, sagitario: 8, sgr: 8, '♐': 8,
  cap: 9, capricorn: 9, capricornus: 9, 'capricórnio': 9, capricornio: 9, '♑': 9,
  aqu: 10, aquarius: 10, 'aquário': 10, aquario: 10, aqr: 10, '♒': 10,
  pis: 11, pisces: 11, pei: 11, peixes: 11, psc: 11, '♓': 11,
};

/**
 * Parses a Fixed Star position string into ecliptic longitude (0..360).
 * Supports:
 *   - "Ari 1°17'" / "Ari 1° 17' 30\"" / "Ari 1 17"
 *   - "1°17' Ari" / "1°17' ♈" / "29°50' Leo"
 *   - "Tou 26°32'" / "Esc 15°27'" (PT-BR or EN sign names/glyphs)
 *   - Plain decimal degrees "149.85"
 */
export function parseZodiacString(input: string): number | null {
  const raw = input.trim();
  if (!raw) return null;

  // Plain decimal longitude
  if (/^\d+([.,]\d+)?$/.test(raw)) {
    const val = Number(raw.replace(',', '.'));
    return Number.isFinite(val) ? norm360(val) : null;
  }

  // Extract sign token (letters or zodiac glyph)
  const glyphMatch = raw.match(/[♈♉♊♋♌♍♎♏♐♑♒♓]/);
  let signIdx: number | undefined;

  if (glyphMatch) {
    signIdx = SIGN_LOOKUP[glyphMatch[0]];
  } else {
    const wordMatch = raw.match(/[A-Za-zÀ-ÿ]+/);
    if (wordMatch) {
      const token = wordMatch[0].toLowerCase();
      signIdx = SIGN_LOOKUP[token] ?? SIGN_LOOKUP[token.slice(0, 3)];
    }
  }

  if (signIdx === undefined) return null;

  // Extract numeric parts (deg, min, sec)
  const nums = raw.match(/\d+([.,]\d+)?/g);
  if (!nums || nums.length === 0) return null;

  const deg = Number(nums[0].replace(',', '.'));
  const min = nums.length >= 2 ? Number(nums[1].replace(',', '.')) : 0;
  const sec = nums.length >= 3 ? Number(nums[2].replace(',', '.')) : 0;

  if (!Number.isFinite(deg) || deg < 0 || deg > 30) return null;
  if (!Number.isFinite(min) || min < 0 || min >= 60) return null;
  if (!Number.isFinite(sec) || sec < 0 || sec >= 60) return null;

  return norm360(signIdx * 30 + deg + min / 60 + sec / 3600);
}

/**
 * Formats ecliptic longitude in canonical fixed star table format: "Ari 1°17'"
 */
export function formatFixedStarPosition(lon: number): string {
  return toZodiacPosition(lon).formattedAscii;
}

/**
 * Precesses a tropical ecliptic longitude from epochYear to targetYear
 * using the standard general precession in longitude (~50.290966"/year).
 */
export function precessLongitude(lon: number, fromYear: number, toYear: number): number {
  const deltaYears = toYear - fromYear;
  const degPerYear = 50.290966 / 3600;
  return norm360(lon + deltaYears * degPerYear);
}

/**
 * Convert ecliptic (lon, lat in deg) to equatorial (RA, Dec in deg) given obliquity eps (deg).
 */
export function eclipticToEquatorial(lonDeg: number, latDeg: number, epsDeg: number): { ra: number; dec: number } {
  const lon = lonDeg * DEG2RAD;
  const lat = latDeg * DEG2RAD;
  const eps = epsDeg * DEG2RAD;

  const sinDec = Math.sin(lat) * Math.cos(eps) + Math.cos(lat) * Math.sin(eps) * Math.sin(lon);
  const dec = Math.asin(Math.max(-1, Math.min(1, sinDec))) * RAD2DEG;

  const y = Math.sin(lon) * Math.cos(eps) - Math.tan(lat) * Math.sin(eps);
  const x = Math.cos(lon);
  const ra = norm360(Math.atan2(y, x) * RAD2DEG);

  return { ra, dec };
}

/**
 * Antiscia (mirror across Cancer/Capricorn solstice axis 90°/270°):
 * antiscia(lon) = (180 - lon) mod 360
 * Contra-antiscia (mirror across Aries/Libra equinox axis 0°/180°):
 * contraAntiscia(lon) = (360 - lon) mod 360
 */
export function getAntisciaLongitude(lon: number): number {
  return norm360(180 - lon);
}

export function getContraAntisciaLongitude(lon: number): number {
  return norm360(360 - lon);
}

/** Determine which house (1..12) a longitude falls in given 12 cusps (index 0..11 = House 1..12) */
export function getHouseForLongitude(lon: number, cuspsLon: number[], isWholeSign: boolean): number {
  const normLon = norm360(lon);
  if (isWholeSign) {
    const ascSign = Math.floor(norm360(cuspsLon[0]) / 30);
    const pSign = Math.floor(normLon / 30);
    return ((pSign - ascSign + 12) % 12) + 1;
  }
  for (let i = 0; i < 12; i++) {
    const start = norm360(cuspsLon[i]);
    const end = norm360(cuspsLon[(i + 1) % 12]);
    if (start <= end) {
      if (normLon >= start && normLon < end) return i + 1;
    } else {
      if (normLon >= start || normLon < end) return i + 1;
    }
  }
  return 1;
}

/** Convert Julian Day UT back to JS Date */
export function jdToDate(jd: number): Date {
  const ms = (jd - 2440587.5) * 86400000;
  return new Date(ms);
}

/** Convert JS Date to Julian Day UT (Gregorian) */
export function dateToJd(d: Date): number {
  return d.getTime() / 86400000 + 2440587.5;
}

export function addDaysToDate(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 86400000);
}

export function addYearsToDate(d: Date, years: number): Date {
  return new Date(d.getTime() + years * 365.24219 * 86400000);
}
