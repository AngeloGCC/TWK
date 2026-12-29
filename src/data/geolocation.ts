import { getLoadedAtlasCities, OFFLINE_CITIES, type CityEntry } from './cities';
import type { ChartInput } from '../engine/types';

export interface DeviceLocation {
  latitude: number;
  longitude: number;
  locationName: string;
  timezone: string;
  utcOffsetHours: number;
  source: 'gps' | 'cache' | 'timezone' | 'default';
}

const CACHED_LOC_KEY = 'twk_last_device_location';

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** Haversine great-circle distance in kilometers */
export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestOfflineCity(
  lat: number,
  lon: number
): { city: CityEntry; distanceKm: number } {
  const pool = getLoadedAtlasCities();
  let best = pool[0] ?? OFFLINE_CITIES[0];
  let bestDist = Infinity;
  for (const city of pool) {
    const d = distanceKm(lat, lon, city.latitude, city.longitude);
    if (d < bestDist) {
      bestDist = d;
      best = city;
    }
  }
  return { city: best, distanceKm: bestDist };
}

export function formatLocationFromCoords(lat: number, lon: number): string {
  const { city, distanceKm: km } = findNearestOfflineCity(lat, lon);
  const latStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`;
  const lonStr = `${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;
  if (km <= 45) {
    return `${city.name}, ${city.region} — ${city.country}`;
  }
  if (km <= 250) {
    return `Local do Dispositivo (${latStr}, ${lonStr} · próx. ${city.name})`;
  }
  return `Local do Dispositivo (${latStr}, ${lonStr})`;
}

export function getDeviceTimezoneInfo(): { timezone: string; utcOffsetHours: number } {
  const now = new Date();
  const utcOffsetHours = Math.round((-now.getTimezoneOffset() / 60) * 4) / 4;
  let timezone = 'America/Sao_Paulo';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || timezone;
  } catch {
    // fallback
  }
  return { timezone, utcOffsetHours };
}

/**
 * Synchronous instant fallback location before GPS responds:
 * 1. Cached GPS coordinates from previous visit (localStorage)
 * 2. Matching city in offline atlas for device's IANA timezone
 * 3. Default São Paulo, SP
 */
export function getInitialDeviceLocation(): DeviceLocation {
  const { timezone, utcOffsetHours } = getDeviceTimezoneInfo();

  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(CACHED_LOC_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DeviceLocation>;
        if (
          typeof parsed.latitude === 'number' &&
          typeof parsed.longitude === 'number' &&
          Number.isFinite(parsed.latitude) &&
          Number.isFinite(parsed.longitude)
        ) {
          return {
            latitude: parsed.latitude,
            longitude: parsed.longitude,
            locationName:
              parsed.locationName || formatLocationFromCoords(parsed.latitude, parsed.longitude),
            timezone: parsed.timezone || timezone,
            utcOffsetHours,
            source: 'cache',
          };
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  const tzMatch = OFFLINE_CITIES.find((c) => c.timezone === timezone);
  if (tzMatch) {
    return {
      latitude: tzMatch.latitude,
      longitude: tzMatch.longitude,
      locationName: `${tzMatch.name}, ${tzMatch.region} — ${tzMatch.country}`,
      timezone,
      utcOffsetHours,
      source: 'timezone',
    };
  }

  return {
    latitude: -23.5505,
    longitude: -46.6333,
    locationName: 'São Paulo, SP — Brasil',
    timezone,
    utcOffsetHours,
    source: 'default',
  };
}

/**
 * Requests live device coordinates via browser/OS Geolocation API (works offline with device GPS/Wi-Fi).
 * Resolves to null if unsupported or denied by the user.
 */
export function requestDeviceLocation(timeoutMs = 8000): Promise<DeviceLocation | null> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    return Promise.resolve(null);
  }
  const { timezone, utcOffsetHours } = getDeviceTimezoneInfo();

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const latitude = Math.round(pos.coords.latitude * 10000) / 10000;
        const longitude = Math.round(pos.coords.longitude * 10000) / 10000;
        const loc: DeviceLocation = {
          latitude,
          longitude,
          locationName: formatLocationFromCoords(latitude, longitude),
          timezone,
          utcOffsetHours,
          source: 'gps',
        };
        try {
          localStorage.setItem(CACHED_LOC_KEY, JSON.stringify(loc));
        } catch {
          // ignore
        }
        resolve(loc);
      },
      () => {
        resolve(null);
      },
      {
        enableHighAccuracy: false,
        timeout: timeoutMs,
        maximumAge: 10 * 60 * 1000,
      }
    );
  });
}

export function makeCurrentMomentChartInput(loc: DeviceLocation, name = 'Mapa Atual'): ChartInput {
  const now = new Date();
  return {
    name,
    category: 'horary',
    roddenRating: '',
    notes:
      loc.source === 'gps'
        ? 'Gerado automaticamente com a localização atual do dispositivo.'
        : 'Gerado automaticamente com a hora local do dispositivo.',
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
    hour: now.getHours(),
    minute: now.getMinutes(),
    second: now.getSeconds(),
    utcOffsetHours: loc.utcOffsetHours,
    timezone: loc.timezone,
    locationName: loc.locationName,
    latitude: loc.latitude,
    longitude: loc.longitude,
    calendar: 'gregorian',
  };
}
