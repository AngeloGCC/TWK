import type SwissEph from 'swisseph-wasm';
import { HOUSE_SYSTEMS } from './constants';
import { norm360, signedAngleDiff } from './math';
import type { ChartInput, ChartSettings, PlanetId } from './types';

export type DraggableBodyId = PlanetId | 'asc' | 'mc';

/** Mean tropical ecliptic motion in degrees per solar day */
export const MEAN_SPEED_DEG_PER_DAY: Record<DraggableBodyId, number> = {
  sun: 0.985647,
  moon: 13.176358,
  mercury: 0.985647,
  venus: 0.985647,
  mars: 0.524033,
  jupiter: 0.083091,
  saturn: 0.03346,
  uranus: 0.011731,
  neptune: 0.005981,
  pluto: 0.00397,
  northNode: -0.052954,
  southNode: -0.052954,
  asc: 360.985647,
  mc: 360.985647,
};

function getSiderealFlags(swe: SwissEph, settings: ChartSettings): number {
  if (settings.zodiac === 'tropical') return 0;
  if (settings.zodiac === 'sidereal_fagan') {
    swe.set_sid_mode(swe.SE_SIDM_FAGAN_BRADLEY, 0, 0);
  } else if (settings.zodiac === 'sidereal_lahiri') {
    swe.set_sid_mode(swe.SE_SIDM_LAHIRI, 0, 0);
  } else if (settings.zodiac === 'sidereal_aldebaran') {
    swe.set_sid_mode(swe.SE_SIDM_ALDEBARAN_15TAU, 0, 0);
  }
  return swe.SEFLG_SIDEREAL;
}

function getSweBodyId(
  swe: SwissEph,
  bodyId: PlanetId,
  nodeMode: ChartSettings['nodeMode']
): number {
  switch (bodyId) {
    case 'sun':
      return swe.SE_SUN;
    case 'moon':
      return swe.SE_MOON;
    case 'mercury':
      return swe.SE_MERCURY;
    case 'venus':
      return swe.SE_VENUS;
    case 'mars':
      return swe.SE_MARS;
    case 'jupiter':
      return swe.SE_JUPITER;
    case 'saturn':
      return swe.SE_SATURN;
    case 'uranus':
      return swe.SE_URANUS;
    case 'neptune':
      return swe.SE_NEPTUNE;
    case 'pluto':
      return swe.SE_PLUTO;
    case 'northNode':
    case 'southNode':
      return nodeMode === 'true' ? swe.SE_TRUE_NODE : swe.SE_MEAN_NODE;
  }
}

export function shiftChartInputBySeconds(input: ChartInput, deltaSeconds: number): ChartInput {
  const wholeSec = Math.round(deltaSeconds);
  const baseMs = Date.UTC(
    input.year,
    input.month - 1,
    input.day,
    input.hour,
    input.minute,
    input.second
  );
  const d = new Date(baseMs + wholeSec * 1000);
  return {
    ...input,
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
  };
}

export interface DragTimeSolution {
  input: ChartInput;
  deltaSeconds: number;
  targetJdUt: number;
}

/**
 * Computes the exact ChartInput corresponding to visually dragging a celestial body (or AC/MC)
 * by `deltaDeg` degrees along the zodiac (positive = counter-clockwise / forward in signs,
 * negative = clockwise / backward in signs).
 *
 * Uses exact Swiss Ephemeris Newton-Raphson refinement for Sun, Moon, AC, MC, and direct
 * planetary arcs so rotating the Sun by +1.0° lands the Sun on +1.000° in real time.
 * Falls back gracefully to smooth mean motion near retrograde stations so dragging never stalls or jumps.
 */
export function solveTimeForBodyDrag(
  swe: SwissEph,
  startInput: ChartInput,
  startJdUt: number,
  settings: ChartSettings,
  bodyId: DraggableBodyId,
  startLon: number,
  startSpeedDegPerDay: number,
  deltaDeg: number
): DragTimeSolution {
  if (Math.abs(deltaDeg) < 1e-6) {
    return { input: startInput, deltaSeconds: 0, targetJdUt: startJdUt };
  }

  const sidFlags = getSiderealFlags(swe, settings);
  const flags = swe.SEFLG_SWIEPH | swe.SEFLG_SPEED | sidFlags;
  const meanSpeed = MEAN_SPEED_DEG_PER_DAY[bodyId];
  const targetLon = norm360(startLon + deltaDeg);

  let estJd = startJdUt + deltaDeg / meanSpeed;

  if (bodyId === 'sun' || bodyId === 'moon') {
    const sweId = bodyId === 'sun' ? swe.SE_SUN : swe.SE_MOON;
    for (let i = 0; i < 4; i++) {
      const xx = swe.calc_ut_ex(estJd, sweId, flags).xx;
      const curLon = norm360(xx[0]);
      const spd = Math.abs(xx[3]) > 0.05 ? xx[3] : meanSpeed;
      const err = signedAngleDiff(curLon, targetLon);
      if (Math.abs(err) < 0.0004) break;
      estJd += err / spd;
    }
  } else if (bodyId === 'asc' || bodyId === 'mc') {
    const houseMeta =
      HOUSE_SYSTEMS.find((h) => h.id === settings.houseSystem) ?? HOUSE_SYSTEMS[0];
    const readAngle = (jd: number) => {
      const h =
        sidFlags !== 0
          ? swe.houses_ex(jd, sidFlags, startInput.latitude, startInput.longitude, houseMeta.sweCode)
          : swe.houses(jd, startInput.latitude, startInput.longitude, houseMeta.sweCode);
      return norm360(bodyId === 'asc' ? h.ascmc[0] : h.ascmc[1]);
    };

    const eps = 0.0005; // ~43 seconds for numerical derivative
    for (let i = 0; i < 5; i++) {
      const curLon = readAngle(estJd);
      const err = signedAngleDiff(curLon, targetLon);
      if (Math.abs(err) < 0.001) break;
      const lonBefore = readAngle(estJd - eps);
      const lonAfter = readAngle(estJd + eps);
      const localSpeed = Math.max(40, signedAngleDiff(lonBefore, lonAfter) / (2 * eps));
      estJd += Math.max(-0.25, Math.min(0.25, err / localSpeed));
    }
  } else if (bodyId === 'northNode' || bodyId === 'southNode') {
    // Nodes move smoothly retrograde (~-0.05295°/day)
    estJd = startJdUt + deltaDeg / meanSpeed;
  } else {
    // Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune, Pluto:
    // Use exact refinement when clearly moving direct on local arcs (<= 12°),
    // and smooth monotonic mean motion across wider drags or retrograde stations.
    const sweId = getSweBodyId(swe, bodyId, settings.nodeMode);
    if (startSpeedDegPerDay > 0.25 * meanSpeed && Math.abs(deltaDeg) <= 12) {
      estJd = startJdUt + deltaDeg / startSpeedDegPerDay;
      const maxJumpDays = 20 / meanSpeed;
      for (let i = 0; i < 3; i++) {
        const xx = swe.calc_ut_ex(estJd, sweId, flags).xx;
        const curLon = norm360(xx[0]);
        const curSpd = xx[3];
        if (curSpd < 0.2 * meanSpeed) break;
        const err = signedAngleDiff(curLon, targetLon);
        if (Math.abs(err) < 0.001) break;
        const step = err / curSpd;
        if (Math.abs(step) > maxJumpDays) break;
        estJd += step;
      }
    } else {
      estJd = startJdUt + deltaDeg / meanSpeed;
    }
  }

  // Keep within Swiss Ephemeris safe range (~1800..2399 for bundled files, or Moshier wider range)
  const deltaDays = Math.max(-36525 * 4, Math.min(36525 * 4, estJd - startJdUt));
  const clampedJd = startJdUt + deltaDays;
  const deltaSeconds = Math.round(deltaDays * 86400);
  const input = shiftChartInputBySeconds(startInput, deltaSeconds);

  return { input, deltaSeconds, targetJdUt: clampedJd };
}

/** Formats a signed time offset in seconds as a readable Portuguese duration string */
export function formatDeltaDurationPt(deltaSeconds: number): string {
  const sign = deltaSeconds >= 0 ? '+' : '−';
  let abs = Math.abs(Math.round(deltaSeconds));
  if (abs < 60) return `${sign}${abs}s`;

  const years = Math.floor(abs / (365.2422 * 86400));
  if (years >= 1) {
    abs -= Math.round(years * 365.2422 * 86400);
    const days = Math.floor(abs / 86400);
    return `${sign}${years}a ${days}d`;
  }

  const days = Math.floor(abs / 86400);
  abs -= days * 86400;
  const hours = Math.floor(abs / 3600);
  abs -= hours * 3600;
  const mins = Math.floor(abs / 60);
  const secs = abs - mins * 60;

  if (days >= 1) {
    return `${sign}${days}d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`;
  }
  if (hours >= 1) {
    return `${sign}${hours}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${sign}${mins}m ${String(secs).padStart(2, '0')}s`;
}
