import { ASPECT_DEFS, CLASSICAL_PLANETS, PLANETS, SIGNS } from './constants';
import { getTermRuler, getTriplicityRulers } from './dignities';
import {
  angularDistance,
  getAntisciaLongitude,
  getContraAntisciaLongitude,
  norm360,
  signedAngleDiff,
} from './math';
import type {
  AntisciaMatch,
  AspectData,
  AspectType,
  ChartSettings,
  ClassicalPlanetId,
  HoraryDynamic,
  HouseCusp,
  PlanetaryHourInfo,
  PlanetData,
  SectType,
} from './types';

const PTOLEMAIC_LIST: AspectType[] = ['conjunction', 'sextile', 'square', 'trine', 'opposition'];

/**
 * Determine reception between two classical planets:
 * Does planet B receive planet A (i.e. A is located in B's domicile/exaltation/triplicity+term)?
 */
function receptionLabel(
  guest: PlanetData,
  host: PlanetData,
  sect: SectType,
  settings: ChartSettings
): string | null {
  if (!CLASSICAL_PLANETS.includes(host.id as ClassicalPlanetId)) return null;
  const hostId = host.id as ClassicalPlanetId;
  const sign = SIGNS[guest.position.signIndex];
  const termRuler = getTermRuler(guest.position.longitude, settings.termSystem);
  const tripRulers = getTriplicityRulers(guest.position.signIndex, settings.triplicitySystem);
  const hasTrip =
    settings.triplicitySystem === 'dorothean'
      ? tripRulers.includes(hostId)
      : (sect === 'diurnal' ? tripRulers[0] : tripRulers[1]) === hostId;

  const hits: string[] = [];
  if (sign.domicile === hostId) hits.push('Domicílio');
  if (sign.exaltation === hostId) hits.push('Exaltação');
  if (hasTrip && termRuler === hostId) hits.push('Tripl.+Termo');
  else if (hasTrip) hits.push('Triplicidade');
  else if (termRuler === hostId) hits.push('Termo');

  return hits.length > 0 ? hits.join('/') : null;
}

/**
 * Determines whether an aspect between planet A and planet B is applying or separating
 * by comparing current orb against the orb 1 hour later using instantaneous speeds.
 */
function isAspectApplying(
  lonA: number,
  speedA: number,
  lonB: number,
  speedB: number,
  aspectAngle: number
): boolean | null {
  if (Math.abs(speedA - speedB) < 1e-6) return null;
  const dt = 1 / 24; // 1 hour in days
  const distNow = Math.abs(angularDistance(lonA, lonB) - aspectAngle);
  const distLater = Math.abs(
    angularDistance(norm360(lonA + speedA * dt), norm360(lonB + speedB * dt)) - aspectAngle
  );
  return distLater < distNow;
}

export function computeAspects(
  planets: PlanetData[],
  sect: SectType,
  settings: ChartSettings
): {
  aspects: AspectData[];
  aversions: Array<{ planetA: ClassicalPlanetId; planetB: ClassicalPlanetId }>;
} {
  const aspects: AspectData[] = [];
  const aversions: Array<{ planetA: ClassicalPlanetId; planetB: ClassicalPlanetId }> = [];

  const activePlanets = planets.filter((p) => p.id !== 'northNode' && p.id !== 'southNode');

  for (let i = 0; i < activePlanets.length; i++) {
    for (let j = i + 1; j < activePlanets.length; j++) {
      const a = activePlanets[i];
      const b = activePlanets[j];

      const signDist = Math.abs(a.position.signIndex - b.position.signIndex);
      const minSignDist = Math.min(signDist, 12 - signDist);

      // Check aversion between classical planets (1 or 5 signs apart: 30° or 150°)
      if (
        a.isClassical &&
        b.isClassical &&
        (minSignDist === 1 || minSignDist === 5)
      ) {
        aversions.push({
          planetA: a.id as ClassicalPlanetId,
          planetB: b.id as ClassicalPlanetId,
        });
      }

      const dist = angularDistance(a.position.longitude, b.position.longitude);

      let matchedType: AspectType | null = null;
      let orb = 0;
      let maxOrb = 0;
      let bySign = false;

      if (settings.aspectMode === 'wholesign') {
        const signToAspect: Record<number, AspectType> = {
          0: 'conjunction',
          2: 'sextile',
          3: 'square',
          4: 'trine',
          6: 'opposition',
        };
        const candidate = signToAspect[minSignDist];
        if (candidate) {
          matchedType = candidate;
          orb = Math.abs(dist - ASPECT_DEFS[candidate].angle);
          maxOrb = 30;
          bySign = true;
        }
      } else {
        const moietySum = PLANETS[a.id].moiety + PLANETS[b.id].moiety;
        for (const t of PTOLEMAIC_LIST) {
          const def = ASPECT_DEFS[t];
          const allowedOrb =
            settings.aspectMode === 'moiety' ? moietySum : settings.customOrbs[t] ?? def.defaultOrb;
          const diff = Math.abs(dist - def.angle);
          if (diff <= allowedOrb) {
            matchedType = t;
            orb = diff;
            maxOrb = allowedOrb;
            break;
          }
        }
      }

      if (matchedType) {
        const def = ASPECT_DEFS[matchedType];
        const applying = isAspectApplying(
          a.position.longitude,
          a.speedLon,
          b.position.longitude,
          b.speedLon,
          def.angle
        );

        const recAInB = receptionLabel(a, b, sect, settings);
        const recBInA = receptionLabel(b, a, sect, settings);
        const mutualReception = Boolean(recAInB && recBInA);
        let reception: string | null = null;
        if (mutualReception) {
          reception = `Recepção Mútua (${a.glyph} em ${recAInB} de ${b.glyph}; ${b.glyph} em ${recBInA} de ${a.glyph})`;
        } else if (recAInB) {
          reception = `${b.glyph} recebe ${a.glyph} (${recAInB})`;
        } else if (recBInA) {
          reception = `${a.glyph} recebe ${b.glyph} (${recBInA})`;
        }

        aspects.push({
          id: `${a.id}-${matchedType}-${b.id}`,
          pointA: a.id,
          pointB: b.id,
          labelA: a.name,
          labelB: b.name,
          glyphA: a.glyph,
          glyphB: b.glyph,
          type: matchedType,
          angle: def.angle,
          orb,
          maxOrb,
          applying,
          exactness: Math.max(0, 1 - orb / Math.max(maxOrb, 1)),
          reception,
          mutualReception,
          bySign,
        });
      }
    }
  }

  aspects.sort((x, y) => x.orb - y.orb);
  return { aspects, aversions };
}

export function computeAntiscia(
  planets: PlanetData[],
  cusps: HouseCusp[],
  orbLimit = 1.5
): AntisciaMatch[] {
  const matches: AntisciaMatch[] = [];
  const active = planets.filter((p) => p.id !== 'northNode' && p.id !== 'southNode');

  for (let i = 0; i < active.length; i++) {
    const a = active[i];
    const antA = getAntisciaLongitude(a.position.longitude);
    const cantA = getContraAntisciaLongitude(a.position.longitude);

    for (let j = i + 1; j < active.length; j++) {
      const b = active[j];
      const orbAnt = angularDistance(antA, b.position.longitude);
      if (orbAnt <= orbLimit) {
        matches.push({
          planetA: a.id,
          planetB: b.id,
          labelA: `${a.glyph} ${a.name}`,
          labelB: `${b.glyph} ${b.name}`,
          type: 'antiscia',
          antisciaLon: antA,
          orb: orbAnt,
        });
      }
      const orbCant = angularDistance(cantA, b.position.longitude);
      if (orbCant <= orbLimit) {
        matches.push({
          planetA: a.id,
          planetB: b.id,
          labelA: `${a.glyph} ${a.name}`,
          labelB: `${b.glyph} ${b.name}`,
          type: 'contra-antiscia',
          antisciaLon: cantA,
          orb: orbCant,
        });
      }
    }

    // Check against ASC (cusp 1) and MC (cusp 10)
    const angles = [
      { id: 'asc', label: 'Ascendente', lon: cusps[0].position.longitude },
      { id: 'mc', label: 'Meio do Céu', lon: cusps[9].position.longitude },
    ];
    for (const ang of angles) {
      const orbAnt = angularDistance(antA, ang.lon);
      if (orbAnt <= orbLimit) {
        matches.push({
          planetA: a.id,
          planetB: ang.id,
          labelA: `${a.glyph} ${a.name}`,
          labelB: ang.label,
          type: 'antiscia',
          antisciaLon: antA,
          orb: orbAnt,
        });
      }
      const orbCant = angularDistance(cantA, ang.lon);
      if (orbCant <= orbLimit) {
        matches.push({
          planetA: a.id,
          planetB: ang.id,
          labelA: `${a.glyph} ${a.name}`,
          labelB: ang.label,
          type: 'contra-antiscia',
          antisciaLon: cantA,
          orb: orbCant,
        });
      }
    }
  }

  matches.sort((x, y) => x.orb - y.orb);
  return matches;
}

/**
 * Computes classical horary dynamics:
 * - Considerations before judgment (ASC early/late, Saturn in 1st/7th, Via Combusta, Planetary Hour radicality)
 * - Void of Course Moon
 * - Translation of Light
 * - Collection of Light
 * - Prohibition / Frustration
 * - Refranation
 */
export function computeHoraryDynamics(
  planets: PlanetData[],
  aspects: AspectData[],
  cusps: HouseCusp[],
  planetaryHours: PlanetaryHourInfo
): HoraryDynamic[] {
  const dynamics: HoraryDynamic[] = [];
  const asc = cusps[0].position;
  const ascRuler = cusps[0].ruler;

  // 1. Considerations Before Judgment (Lilly / Bonatti)
  if (asc.degreeInSign < 3) {
    dynamics.push({
      type: 'consideration',
      title: 'Ascendente Muito Inicial (< 3°)',
      description: `ASC em ${asc.formatted}. Na tradição horária, indica que a questão pode ser prematura ou fatos ainda estão por se formar.`,
      planets: ['asc'],
      severity: 'warning',
    });
  } else if (asc.degreeInSign > 27) {
    dynamics.push({
      type: 'consideration',
      title: 'Ascendente Muito Tardio (> 27°)',
      description: `ASC em ${asc.formatted}. Indica que o assunto pode já estar encerrado ou fora do controle do consulente.`,
      planets: ['asc'],
      severity: 'warning',
    });
  }

  // Planetary hour radicality check
  const hr = planetaryHours.hourRuler;
  const samePlanet = hr === ascRuler;
  const sameTriplicity =
    SIGNS[asc.signIndex].element ===
    SIGNS[planets.find((p) => p.id === hr)?.position.signIndex ?? 0].element;
  if (samePlanet) {
    dynamics.push({
      type: 'consideration',
      title: 'Mapa Radical (Hora Planetária)',
      description: `O regente da hora (${PLANETS[hr].namePt}) é o próprio regente do Ascendente — forte sinal clássico de radicalidade.`,
      planets: [hr],
      severity: 'positive',
    });
  } else if (sameTriplicity) {
    dynamics.push({
      type: 'consideration',
      title: 'Hora Planetária em Concordância',
      description: `Regente da hora (${PLANETS[hr].namePt}) compartilha o elemento do Ascendente.`,
      planets: [hr, ascRuler],
      severity: 'info',
    });
  }

  const saturn = planets.find((p) => p.id === 'saturn');
  if (saturn && (saturn.house === 1 || saturn.house === 7)) {
    dynamics.push({
      type: 'consideration',
      title: `Saturno na Casa ${saturn.house}`,
      description:
        saturn.house === 7
          ? 'Saturno na Casa 7 (consideração clássica de cautela para o julgamento do astrólogo).'
          : 'Saturno na Casa 1 pode indicar atrasos, obstáculos ou angústia do consulente.',
      planets: ['saturn'],
      severity: 'warning',
    });
  }

  const moon = planets.find((p) => p.id === 'moon');
  if (moon?.accidental?.viaCombusta) {
    dynamics.push({
      type: 'consideration',
      title: 'Lua na Via Combusta',
      description: `Lua em ${moon.position.formatted} (15° Libra a 15° Escorpião), posição clássica de turbulência emocional ou instabilidade.`,
      planets: ['moon'],
      severity: 'warning',
    });
  }

  if (moon?.accidental?.voidOfCourse) {
    dynamics.push({
      type: 'void_of_course',
      title: 'Lua Fora de Curso (Void of Course)',
      description: `A Lua (${moon.position.formatted}) não completa nenhum aspecto ptolomaico antes de deixar ${SIGNS[moon.position.signIndex].namePt}.`,
      planets: ['moon'],
      severity: 'warning',
    });
  }

  const classical = planets.filter((p) => p.isClassical && p.id !== 'northNode' && p.id !== 'southNode');
  const classicalAspects = aspects.filter(
    (a) =>
      CLASSICAL_PLANETS.includes(a.pointA as ClassicalPlanetId) &&
      CLASSICAL_PLANETS.includes(a.pointB as ClassicalPlanetId)
  );

  // 2. Translation of Light: a faster planet separating from A and applying to B
  for (const translator of classical) {
    const tMeta = PLANETS[translator.id];
    const sepFrom = classicalAspects.filter(
      (a) =>
        a.applying === false &&
        (a.pointA === translator.id || a.pointB === translator.id) &&
        a.orb <= 6
    );
    const appTo = classicalAspects.filter(
      (a) =>
        a.applying === true &&
        (a.pointA === translator.id || a.pointB === translator.id) &&
        a.orb <= 8
    );

    for (const s of sepFrom) {
      const otherAId = s.pointA === translator.id ? s.pointB : s.pointA;
      const otherA = classical.find((p) => p.id === otherAId);
      if (!otherA || Math.abs(translator.speedLon) <= Math.abs(otherA.speedLon)) continue;

      for (const ap of appTo) {
        const otherBId = ap.pointA === translator.id ? ap.pointB : ap.pointA;
        if (otherBId === otherAId) continue;
        const otherB = classical.find((p) => p.id === otherBId);
        if (!otherB || Math.abs(translator.speedLon) <= Math.abs(otherB.speedLon)) continue;

        dynamics.push({
          type: 'translation',
          title: `Translação de Luz por ${tMeta.glyph} ${tMeta.namePt}`,
          description: `${tMeta.namePt} separa-se de ${otherA.name} (${ASPECT_DEFS[s.type].namePt}) e aplica a ${otherB.name} (${ASPECT_DEFS[ap.type].namePt}), conectando ambos.`,
          planets: [translator.id, otherA.id, otherB.id],
          severity: 'positive',
        });
        break;
      }
      if (dynamics.filter((d) => d.type === 'translation').length >= 3) break;
    }
  }

  // 3. Collection of Light: a slower planet receiving applying aspects from two faster planets
  for (const collector of classical) {
    const incoming = classicalAspects.filter((a) => {
      if (a.applying !== true) return false;
      if (a.pointA !== collector.id && a.pointB !== collector.id) return false;
      const otherId = a.pointA === collector.id ? a.pointB : a.pointA;
      const other = classical.find((p) => p.id === otherId);
      return other && Math.abs(other.speedLon) > Math.abs(collector.speedLon);
    });
    if (incoming.length >= 2) {
      const p1Id = incoming[0].pointA === collector.id ? incoming[0].pointB : incoming[0].pointA;
      const p2Id = incoming[1].pointA === collector.id ? incoming[1].pointB : incoming[1].pointA;
      dynamics.push({
        type: 'collection',
        title: `Coleta de Luz por ${collector.glyph} ${collector.name}`,
        description: `${PLANETS[p1Id as ClassicalPlanetId].namePt} e ${PLANETS[p2Id as ClassicalPlanetId].namePt} aplicam ambos ao planeta mais lento ${collector.name}, unindo os significadores.`,
        planets: [collector.id, p1Id, p2Id],
        severity: 'positive',
      });
    }
  }

  // 4. Prohibition & Frustration: Planet A applying to B, while C intercepts A (or B) with smaller orb
  const applyingAspects = classicalAspects.filter((a) => a.applying === true);
  for (const asp of applyingAspects) {
    const pA = classical.find((p) => p.id === asp.pointA);
    const pB = classical.find((p) => p.id === asp.pointB);
    if (!pA || !pB) continue;
    const faster = Math.abs(pA.speedLon) >= Math.abs(pB.speedLon) ? pA : pB;
    const slower = faster.id === pA.id ? pB : pA;

    // Check if another planet C receives a tighter applying aspect from `faster`
    const interceptor = applyingAspects.find(
      (other) =>
        other.id !== asp.id &&
        (other.pointA === faster.id || other.pointB === faster.id) &&
        other.orb < asp.orb - 0.3
    );
    if (interceptor) {
      const cId = interceptor.pointA === faster.id ? interceptor.pointB : interceptor.pointA;
      const cName = PLANETS[cId as ClassicalPlanetId]?.namePt ?? cId;
      dynamics.push({
        type: 'prohibition',
        title: `Proibição / Frustração por ${cName}`,
        description: `${faster.name} aplica a ${slower.name} (${ASPECT_DEFS[asp.type].namePt}, orbe ${asp.orb.toFixed(1)}°), mas encontra ${cName} antes (orbe ${interceptor.orb.toFixed(1)}°).`,
        planets: [faster.id, cId, slower.id],
        severity: 'warning',
      });
      if (dynamics.filter((d) => d.type === 'prohibition').length >= 3) break;
    }

    // Refranation: faster planet is nearly stationary while applying
    if (faster.accidental?.stationary) {
      dynamics.push({
        type: 'refranation',
        title: `Refrenação de ${faster.name}`,
        description: `${faster.name} aplica a ${slower.name}, mas está estacionário e tende a retroceder antes da perfeição.`,
        planets: [faster.id, slower.id],
        severity: 'warning',
      });
    }
  }

  // 5. Closest applying Perfection summary
  if (applyingAspects.length > 0) {
    const tightest = applyingAspects[0];
    dynamics.unshift({
      type: 'perfection',
      title: `Perfeição mais Próxima: ${tightest.glyphA} ${ASPECT_DEFS[tightest.type].glyph} ${tightest.glyphB}`,
      description: `${tightest.labelA} aplica em ${ASPECT_DEFS[tightest.type].namePt} a ${tightest.labelB} (orbe ${tightest.orb.toFixed(2)}°)${tightest.reception ? ` — ${tightest.reception}` : ''}.`,
      planets: [tightest.pointA, tightest.pointB],
      severity: 'positive',
    });
  }

  // Suppress unused import warning if signedAngleDiff not needed directly
  void signedAngleDiff;
  return dynamics;
}
