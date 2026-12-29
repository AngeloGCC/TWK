import tzlookup from 'tz-lookup';

export interface CityEntry {
  name: string;
  region: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
  defaultUtcOffset: number;
}

/**
 * Built-in offline atlas covering Brazilian capitals, major cities,
 * and major historical/modern cities worldwide.
 */
export const OFFLINE_CITIES: CityEntry[] = [
  // Brasil — Capitais & Principais
  { name: 'São Paulo', region: 'SP', country: 'Brasil', latitude: -23.5505, longitude: -46.6333, timezone: 'America/Sao_Paulo', defaultUtcOffset: -3 },
  { name: 'Rio de Janeiro', region: 'RJ', country: 'Brasil', latitude: -22.9068, longitude: -43.1729, timezone: 'America/Sao_Paulo', defaultUtcOffset: -3 },
  { name: 'Brasília', region: 'DF', country: 'Brasil', latitude: -15.7975, longitude: -47.8919, timezone: 'America/Sao_Paulo', defaultUtcOffset: -3 },
  { name: 'Belo Horizonte', region: 'MG', country: 'Brasil', latitude: -19.9167, longitude: -43.9345, timezone: 'America/Sao_Paulo', defaultUtcOffset: -3 },
  { name: 'Curitiba', region: 'PR', country: 'Brasil', latitude: -25.4284, longitude: -49.2733, timezone: 'America/Sao_Paulo', defaultUtcOffset: -3 },
  { name: 'Porto Alegre', region: 'RS', country: 'Brasil', latitude: -30.0346, longitude: -51.2177, timezone: 'America/Sao_Paulo', defaultUtcOffset: -3 },
  { name: 'Florianópolis', region: 'SC', country: 'Brasil', latitude: -27.5954, longitude: -48.548, timezone: 'America/Sao_Paulo', defaultUtcOffset: -3 },
  { name: 'Salvador', region: 'BA', country: 'Brasil', latitude: -12.9714, longitude: -38.5014, timezone: 'America/Bahia', defaultUtcOffset: -3 },
  { name: 'Recife', region: 'PE', country: 'Brasil', latitude: -8.0476, longitude: -34.877, timezone: 'America/Recife', defaultUtcOffset: -3 },
  { name: 'Fortaleza', region: 'CE', country: 'Brasil', latitude: -3.7319, longitude: -38.5267, timezone: 'America/Fortaleza', defaultUtcOffset: -3 },
  { name: 'Belém', region: 'PA', country: 'Brasil', latitude: -1.4558, longitude: -48.4902, timezone: 'America/Belem', defaultUtcOffset: -3 },
  { name: 'Manaus', region: 'AM', country: 'Brasil', latitude: -3.119, longitude: -60.0217, timezone: 'America/Manaus', defaultUtcOffset: -4 },
  { name: 'Goiânia', region: 'GO', country: 'Brasil', latitude: -16.6869, longitude: -49.2648, timezone: 'America/Sao_Paulo', defaultUtcOffset: -3 },
  { name: 'Vitória', region: 'ES', country: 'Brasil', latitude: -20.3155, longitude: -40.3128, timezone: 'America/Sao_Paulo', defaultUtcOffset: -3 },
  { name: 'Campinas', region: 'SP', country: 'Brasil', latitude: -22.9099, longitude: -47.0626, timezone: 'America/Sao_Paulo', defaultUtcOffset: -3 },
  { name: 'Santos', region: 'SP', country: 'Brasil', latitude: -23.9608, longitude: -46.3336, timezone: 'America/Sao_Paulo', defaultUtcOffset: -3 },
  { name: 'Ribeirão Preto', region: 'SP', country: 'Brasil', latitude: -21.1704, longitude: -47.8103, timezone: 'America/Sao_Paulo', defaultUtcOffset: -3 },
  { name: 'Natal', region: 'RN', country: 'Brasil', latitude: -5.7945, longitude: -35.211, timezone: 'America/Fortaleza', defaultUtcOffset: -3 },
  { name: 'João Pessoa', region: 'PB', country: 'Brasil', latitude: -7.1195, longitude: -34.845, timezone: 'America/Fortaleza', defaultUtcOffset: -3 },
  { name: 'Maceió', region: 'AL', country: 'Brasil', latitude: -9.6658, longitude: -35.735, timezone: 'America/Maceio', defaultUtcOffset: -3 },
  { name: 'Aracaju', region: 'SE', country: 'Brasil', latitude: -10.9472, longitude: -37.0731, timezone: 'America/Maceio', defaultUtcOffset: -3 },
  { name: 'São Luís', region: 'MA', country: 'Brasil', latitude: -2.5307, longitude: -44.3068, timezone: 'America/Fortaleza', defaultUtcOffset: -3 },
  { name: 'Teresina', region: 'PI', country: 'Brasil', latitude: -5.092, longitude: -42.8038, timezone: 'America/Fortaleza', defaultUtcOffset: -3 },
  { name: 'Campo Grande', region: 'MS', country: 'Brasil', latitude: -20.4697, longitude: -54.6201, timezone: 'America/Campo_Grande', defaultUtcOffset: -4 },
  { name: 'Cuiabá', region: 'MT', country: 'Brasil', latitude: -15.6014, longitude: -56.0979, timezone: 'America/Cuiaba', defaultUtcOffset: -4 },
  { name: 'Palmas', region: 'TO', country: 'Brasil', latitude: -10.2491, longitude: -48.3243, timezone: 'America/Araguaina', defaultUtcOffset: -3 },
  { name: 'Porto Velho', region: 'RO', country: 'Brasil', latitude: -8.7612, longitude: -63.9004, timezone: 'America/Porto_Velho', defaultUtcOffset: -4 },
  { name: 'Rio Branco', region: 'AC', country: 'Brasil', latitude: -9.9754, longitude: -67.8249, timezone: 'America/Rio_Branco', defaultUtcOffset: -5 },
  { name: 'Macapá', region: 'AP', country: 'Brasil', latitude: 0.0349, longitude: -51.0694, timezone: 'America/Belem', defaultUtcOffset: -3 },
  { name: 'Boa Vista', region: 'RR', country: 'Brasil', latitude: 2.8235, longitude: -60.6758, timezone: 'America/Boa_Vista', defaultUtcOffset: -4 },
  { name: 'Londrina', region: 'PR', country: 'Brasil', latitude: -23.3045, longitude: -51.1696, timezone: 'America/Sao_Paulo', defaultUtcOffset: -3 },
  { name: 'Joinville', region: 'SC', country: 'Brasil', latitude: -26.3045, longitude: -48.8487, timezone: 'America/Sao_Paulo', defaultUtcOffset: -3 },
  { name: 'Uberlândia', region: 'MG', country: 'Brasil', latitude: -18.9186, longitude: -48.2772, timezone: 'America/Sao_Paulo', defaultUtcOffset: -3 },
  { name: 'Juiz de Fora', region: 'MG', country: 'Brasil', latitude: -21.7642, longitude: -43.3503, timezone: 'America/Sao_Paulo', defaultUtcOffset: -3 },

  // Portugal & Europa & Cidades Históricas da Astrologia Tradicional
  { name: 'Lisboa', region: 'Lisboa', country: 'Portugal', latitude: 38.7223, longitude: -9.1393, timezone: 'Europe/Lisbon', defaultUtcOffset: 0 },
  { name: 'Porto', region: 'Porto', country: 'Portugal', latitude: 41.1579, longitude: -8.6291, timezone: 'Europe/Lisbon', defaultUtcOffset: 0 },
  { name: 'Coimbra', region: 'Coimbra', country: 'Portugal', latitude: 40.2033, longitude: -8.4103, timezone: 'Europe/Lisbon', defaultUtcOffset: 0 },
  { name: 'Londres', region: 'ENG', country: 'Reino Unido', latitude: 51.5074, longitude: -0.1278, timezone: 'Europe/London', defaultUtcOffset: 0 },
  { name: 'Roma', region: 'Lazio', country: 'Itália', latitude: 41.9028, longitude: 12.4964, timezone: 'Europe/Rome', defaultUtcOffset: 1 },
  { name: 'Florença', region: 'Toscana', country: 'Itália', latitude: 43.7696, longitude: 11.2558, timezone: 'Europe/Rome', defaultUtcOffset: 1 },
  { name: 'Veneza', region: 'Vêneto', country: 'Itália', latitude: 45.4408, longitude: 12.3155, timezone: 'Europe/Rome', defaultUtcOffset: 1 },
  { name: 'Paris', region: 'IDF', country: 'França', latitude: 48.8566, longitude: 2.3522, timezone: 'Europe/Paris', defaultUtcOffset: 1 },
  { name: 'Madri', region: 'Madri', country: 'Espanha', latitude: 40.4168, longitude: -3.7038, timezone: 'Europe/Madrid', defaultUtcOffset: 1 },
  { name: 'Toledo', region: 'CLM', country: 'Espanha', latitude: 39.8628, longitude: -4.0273, timezone: 'Europe/Madrid', defaultUtcOffset: 1 },
  { name: 'Berlim', region: 'BE', country: 'Alemanha', latitude: 52.52, longitude: 13.405, timezone: 'Europe/Berlin', defaultUtcOffset: 1 },
  { name: 'Nuremberg', region: 'BY', country: 'Alemanha', latitude: 49.4521, longitude: 11.0767, timezone: 'Europe/Berlin', defaultUtcOffset: 1 },
  { name: 'Viena', region: 'Viena', country: 'Áustria', latitude: 48.2082, longitude: 16.3738, timezone: 'Europe/Vienna', defaultUtcOffset: 1 },
  { name: 'Atenas', region: 'Ática', country: 'Grécia', latitude: 37.9838, longitude: 23.7275, timezone: 'Europe/Athens', defaultUtcOffset: 2 },
  { name: 'Alexandria', region: 'Alexandria', country: 'Egito', latitude: 31.2001, longitude: 29.9187, timezone: 'Africa/Cairo', defaultUtcOffset: 2 },
  { name: 'Bagdá', region: 'Bagdá', country: 'Iraque', latitude: 33.3152, longitude: 44.3661, timezone: 'Asia/Baghdad', defaultUtcOffset: 3 },
  { name: 'Jerusalém', region: 'Jerusalém', country: 'Israel', latitude: 31.7683, longitude: 35.2137, timezone: 'Asia/Jerusalem', defaultUtcOffset: 2 },
  { name: 'Belém (Judeia)', region: 'Belém', country: 'Palestina', latitude: 31.7054, longitude: 35.2024, timezone: 'Asia/Hebron', defaultUtcOffset: 2 },
  { name: 'Istambul', region: 'Istambul', country: 'Turquia', latitude: 41.0082, longitude: 28.9784, timezone: 'Europe/Istanbul', defaultUtcOffset: 3 },

  // Américas & Mundo
  { name: 'Buenos Aires', region: 'CABA', country: 'Argentina', latitude: -34.6037, longitude: -58.3816, timezone: 'America/Argentina/Buenos_Aires', defaultUtcOffset: -3 },
  { name: 'Santiago', region: 'RM', country: 'Chile', latitude: -33.4489, longitude: -70.6693, timezone: 'America/Santiago', defaultUtcOffset: -4 },
  { name: 'Montevidéu', region: 'Montevidéu', country: 'Uruguai', latitude: -34.9011, longitude: -56.1645, timezone: 'America/Montevideo', defaultUtcOffset: -3 },
  { name: 'Bogotá', region: 'DC', country: 'Colômbia', latitude: 4.711, longitude: -74.0721, timezone: 'America/Bogota', defaultUtcOffset: -5 },
  { name: 'Lima', region: 'Lima', country: 'Peru', latitude: -12.0464, longitude: -77.0428, timezone: 'America/Lima', defaultUtcOffset: -5 },
  { name: 'Cidade do México', region: 'CDMX', country: 'México', latitude: 19.4326, longitude: -99.1332, timezone: 'America/Mexico_City', defaultUtcOffset: -6 },
  { name: 'Nova York', region: 'NY', country: 'EUA', latitude: 40.7128, longitude: -74.006, timezone: 'America/New_York', defaultUtcOffset: -5 },
  { name: 'Los Angeles', region: 'CA', country: 'EUA', latitude: 34.0522, longitude: -118.2437, timezone: 'America/Los_Angeles', defaultUtcOffset: -8 },
  { name: 'Chicago', region: 'IL', country: 'EUA', latitude: 41.8781, longitude: -87.6298, timezone: 'America/Chicago', defaultUtcOffset: -6 },
  { name: 'Miami', region: 'FL', country: 'EUA', latitude: 25.7617, longitude: -80.1918, timezone: 'America/New_York', defaultUtcOffset: -5 },
  { name: 'Toronto', region: 'ON', country: 'Canadá', latitude: 43.6532, longitude: -79.3832, timezone: 'America/Toronto', defaultUtcOffset: -5 },
  { name: 'Tóquio', region: 'Tóquio', country: 'Japão', latitude: 35.6762, longitude: 139.6503, timezone: 'Asia/Tokyo', defaultUtcOffset: 9 },
  { name: 'Sydney', region: 'NSW', country: 'Austrália', latitude: -33.8688, longitude: 151.2093, timezone: 'Australia/Sydney', defaultUtcOffset: 10 },
  { name: 'Nova Délhi', region: 'DL', country: 'Índia', latitude: 28.6139, longitude: 77.209, timezone: 'Asia/Kolkata', defaultUtcOffset: 5.5 },
];

export interface CapitalEntry {
  country: string;
  capital: string;
  latitude: number;
  longitude: number;
  timezone: string;
  defaultUtcOffset: number;
}

/**
 * Offline database of Country Capitals for Guido Bonatti's Mundane Year Ingress method (0°00'00" Aries).
 */
export const WORLD_CAPITALS: CapitalEntry[] = [
  { country: 'Brasil', capital: 'Brasília', latitude: -15.7975, longitude: -47.8919, timezone: 'America/Sao_Paulo', defaultUtcOffset: -3 },
  { country: 'Portugal', capital: 'Lisboa', latitude: 38.7223, longitude: -9.1393, timezone: 'Europe/Lisbon', defaultUtcOffset: 0 },
  { country: 'Estados Unidos', capital: 'Washington, D.C.', latitude: 38.9072, longitude: -77.0369, timezone: 'America/New_York', defaultUtcOffset: -4 },
  { country: 'Reino Unido', capital: 'Londres', latitude: 51.5074, longitude: -0.1278, timezone: 'Europe/London', defaultUtcOffset: 0 },
  { country: 'Itália', capital: 'Roma', latitude: 41.9028, longitude: 12.4964, timezone: 'Europe/Rome', defaultUtcOffset: 1 },
  { country: 'Vaticano', capital: 'Cidade do Vaticano', latitude: 41.9029, longitude: 12.4534, timezone: 'Europe/Vatican', defaultUtcOffset: 1 },
  { country: 'França', capital: 'Paris', latitude: 48.8566, longitude: 2.3522, timezone: 'Europe/Paris', defaultUtcOffset: 1 },
  { country: 'Espanha', capital: 'Madri', latitude: 40.4168, longitude: -3.7038, timezone: 'Europe/Madrid', defaultUtcOffset: 1 },
  { country: 'Alemanha', capital: 'Berlim', latitude: 52.52, longitude: 13.405, timezone: 'Europe/Berlin', defaultUtcOffset: 1 },
  { country: 'Argentina', capital: 'Buenos Aires', latitude: -34.6037, longitude: -58.3816, timezone: 'America/Argentina/Buenos_Aires', defaultUtcOffset: -3 },
  { country: 'Chile', capital: 'Santiago', latitude: -33.4489, longitude: -70.6693, timezone: 'America/Santiago', defaultUtcOffset: -3 },
  { country: 'Uruguai', capital: 'Montevidéu', latitude: -34.9011, longitude: -56.1645, timezone: 'America/Montevideo', defaultUtcOffset: -3 },
  { country: 'Paraguai', capital: 'Assunção', latitude: -25.2637, longitude: -57.5759, timezone: 'America/Asuncion', defaultUtcOffset: -3 },
  { country: 'Colômbia', capital: 'Bogotá', latitude: 4.711, longitude: -74.0721, timezone: 'America/Bogota', defaultUtcOffset: -5 },
  { country: 'Peru', capital: 'Lima', latitude: -12.0464, longitude: -77.0428, timezone: 'America/Lima', defaultUtcOffset: -5 },
  { country: 'México', capital: 'Cidade do México', latitude: 19.4326, longitude: -99.1332, timezone: 'America/Mexico_City', defaultUtcOffset: -6 },
  { country: 'Canadá', capital: 'Ottawa', latitude: 45.4215, longitude: -75.6972, timezone: 'America/Toronto', defaultUtcOffset: -4 },
  { country: 'Rússia', capital: 'Moscou', latitude: 55.7558, longitude: 37.6173, timezone: 'Europe/Moscow', defaultUtcOffset: 3 },
  { country: 'China', capital: 'Pequim', latitude: 39.9042, longitude: 116.4074, timezone: 'Asia/Shanghai', defaultUtcOffset: 8 },
  { country: 'Japão', capital: 'Tóquio', latitude: 35.6762, longitude: 139.6503, timezone: 'Asia/Tokyo', defaultUtcOffset: 9 },
  { country: 'Índia', capital: 'Nova Délhi', latitude: 28.6139, longitude: 77.209, timezone: 'Asia/Kolkata', defaultUtcOffset: 5.5 },
  { country: 'Israel', capital: 'Jerusalém', latitude: 31.7683, longitude: 35.2137, timezone: 'Asia/Jerusalem', defaultUtcOffset: 2 },
  { country: 'Egito', capital: 'Cairo', latitude: 30.0444, longitude: 31.2357, timezone: 'Africa/Cairo', defaultUtcOffset: 2 },
  { country: 'Grécia', capital: 'Atenas', latitude: 37.9838, longitude: 23.7275, timezone: 'Europe/Athens', defaultUtcOffset: 2 },
  { country: 'Turquia', capital: 'Ancara', latitude: 39.9334, longitude: 32.8597, timezone: 'Europe/Istanbul', defaultUtcOffset: 3 },
  { country: 'Irã', capital: 'Teerã', latitude: 35.6892, longitude: 51.389, timezone: 'Asia/Tehran', defaultUtcOffset: 3.5 },
  { country: 'Arábia Saudita', capital: 'Riade', latitude: 24.7136, longitude: 46.6753, timezone: 'Asia/Riyadh', defaultUtcOffset: 3 },
  { country: 'Ucrânia', capital: 'Kiev', latitude: 50.4501, longitude: 30.5234, timezone: 'Europe/Kyiv', defaultUtcOffset: 2 },
  { country: 'Polônia', capital: 'Varsóvia', latitude: 52.2297, longitude: 21.0122, timezone: 'Europe/Warsaw', defaultUtcOffset: 1 },
  { country: 'Suíça', capital: 'Berna', latitude: 46.948, longitude: 7.4474, timezone: 'Europe/Zurich', defaultUtcOffset: 1 },
  { country: 'Áustria', capital: 'Viena', latitude: 48.2082, longitude: 16.3738, timezone: 'Europe/Vienna', defaultUtcOffset: 1 },
  { country: 'Austrália', capital: 'Camberra', latitude: -35.2809, longitude: 149.13, timezone: 'Australia/Sydney', defaultUtcOffset: 11 },
  { country: 'África do Sul', capital: 'Pretória', latitude: -25.7479, longitude: 28.2293, timezone: 'Africa/Johannesburg', defaultUtcOffset: 2 },
];

// Compact tuple format stored in public/atlas-cities.json:
// [name, region/UF, countryCode, lat, lon, ianaTimezone]
type CompactCityTuple = [string, string, string, number, number, string];

const COUNTRY_NAME_PT: Record<string, string> = {
  BR: 'Brasil', PT: 'Portugal', US: 'EUA', GB: 'Reino Unido', IT: 'Itália',
  FR: 'França', ES: 'Espanha', DE: 'Alemanha', AR: 'Argentina', CL: 'Chile',
  UY: 'Uruguai', PY: 'Paraguai', CO: 'Colômbia', PE: 'Peru', MX: 'México',
  CA: 'Canadá', JP: 'Japão', CN: 'China', RU: 'Rússia', IN: 'Índia',
  AU: 'Austrália', IL: 'Israel', EG: 'Egito', GR: 'Grécia', TR: 'Turquia',
  CH: 'Suíça', AT: 'Áustria', PL: 'Polônia', NL: 'Países Baixos', BE: 'Bélgica',
  IE: 'Irlanda', ZA: 'África do Sul', BO: 'Bolívia', EC: 'Equador', VE: 'Venezuela',
  AO: 'Angola', MZ: 'Moçambique', CV: 'Cabo Verde',
};

let loadedAtlas: Array<CityEntry & { _search: string; _nameNorm: string }> | null = null;
let atlasPromise: Promise<CityEntry[]> | null = null;

function normSearch(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function lookupTimezoneOffline(latitude: number, longitude: number): string {
  try {
    return tzlookup(latitude, longitude);
  } catch {
    return 'UTC';
  }
}

export function getLoadedAtlasCities(): CityEntry[] {
  return loadedAtlas ?? OFFLINE_CITIES;
}

/**
 * Lazy-loads the complete 29,295-city offline atlas (all 5,571 Brazilian IBGE municipalities + world cities)
 * from public/atlas-cities.json (cached offline by the PWA Service Worker & Electron local bundle).
 */
export async function loadFullOfflineAtlas(): Promise<CityEntry[]> {
  if (loadedAtlas) return loadedAtlas;
  if (typeof fetch === 'undefined') return OFFLINE_CITIES;
  if (!atlasPromise) {
    atlasPromise = (async () => {
      try {
        const base = (import.meta.env.BASE_URL as string | undefined) || './';
        const url = `${base.endsWith('/') ? base : `${base}/`}atlas-cities.json`;
        const res = await fetch(url);
        if (!res.ok) return OFFLINE_CITIES;
        const tuples = (await res.json()) as CompactCityTuple[];
        const built: Array<CityEntry & { _search: string; _nameNorm: string }> = [];

        // Keep curated historical cities (like Alexandria, Belém da Judeia, Diseworth, etc.) indexed too
        const seen = new Set<string>();
        for (const t of tuples) {
          const countryLabel = COUNTRY_NAME_PT[t[2]] ?? t[2];
          const tz = t[5] || lookupTimezoneOffline(t[3], t[4]);
          const entry: CityEntry = {
            name: t[0],
            region: t[1],
            country: countryLabel,
            latitude: t[3],
            longitude: t[4],
            timezone: tz,
            defaultUtcOffset: Math.round((t[4] / 15) * 2) / 2,
          };
          const k = `${normSearch(entry.name)}|${normSearch(entry.region)}|${t[2]}`;
          seen.add(k);
          built.push({
            ...entry,
            _nameNorm: normSearch(entry.name),
            _search: normSearch(`${entry.name} ${entry.region} ${entry.country} ${t[2]}`),
          });
        }
        for (const c of OFFLINE_CITIES) {
          const k = `${normSearch(c.name)}|${normSearch(c.region)}|${normSearch(c.country)}`;
          if (!seen.has(k)) {
            built.push({
              ...c,
              _nameNorm: normSearch(c.name),
              _search: normSearch(`${c.name} ${c.region} ${c.country}`),
            });
          }
        }
        loadedAtlas = built;
        return built;
      } catch {
        return OFFLINE_CITIES;
      }
    })();
  }
  return atlasPromise;
}

export function searchOfflineCities(query: string): CityEntry[] {
  const q = normSearch(query);
  const pool = loadedAtlas;

  if (!q) {
    return OFFLINE_CITIES.slice(0, 15);
  }

  if (!pool) {
    return OFFLINE_CITIES.filter((c) =>
      normSearch(`${c.name} ${c.region} ${c.country}`).includes(q)
    ).slice(0, 20);
  }

  const exact: CityEntry[] = [];
  const startsWith: CityEntry[] = [];
  const contains: CityEntry[] = [];

  for (let i = 0; i < pool.length; i++) {
    const c = pool[i];
    if (c._nameNorm === q) {
      exact.push(c);
    } else if (c._nameNorm.startsWith(q)) {
      startsWith.push(c);
    } else if (c._search.includes(q)) {
      contains.push(c);
    }
    if (exact.length + startsWith.length >= 30 && contains.length >= 15) break;
  }

  return [...exact, ...startsWith, ...contains].slice(0, 25);
}

/**
 * Optional online OpenStreetMap Nominatim search for tiny villages, neighborhoods, or addresses
 * when the user is connected to the internet. Automatically resolves exact offline IANA timezone via tz-lookup.
 */
export async function searchOnlineNominatim(query: string): Promise<CityEntry[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=8&accept-language=pt-BR&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as Array<{
    display_name: string;
    lat: string;
    lon: string;
  }>;
  return data.map((item) => {
    const lat = Math.round(Number(item.lat) * 10000) / 10000;
    const lon = Math.round(Number(item.lon) * 10000) / 10000;
    const parts = item.display_name.split(',').map((s) => s.trim());
    const name = parts[0] || q;
    const country = parts[parts.length - 1] || '';
    const region = parts.length > 2 ? parts[1] : '';
    const timezone = lookupTimezoneOffline(lat, lon);
    return {
      name,
      region,
      country,
      latitude: lat,
      longitude: lon,
      timezone,
      defaultUtcOffset: Math.round((lon / 15) * 2) / 2,
    };
  });
}

/**
 * Computes exact UTC offset in hours for a given IANA timezone and local date
 * using the browser/OS offline ICU timezone database (Intl.DateTimeFormat).
 * Falls back to Local Mean Time (longitude / 15) for historical pre-1900 dates.
 */
export function computeTimezoneOffsetHours(
  timezone: string,
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  longitude: number,
  fallbackOffset: number
): number {
  if (year < 1884) {
    // Before standard timezones, Local Mean Time was standard
    return Math.round((longitude / 15) * 60) / 60;
  }
  try {
    const utcDate = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const parts = dtf.formatToParts(utcDate);
    const map: Record<string, number> = {};
    for (const p of parts) {
      if (p.type !== 'literal') map[p.type] = Number(p.value);
    }
    const localAsUtc = Date.UTC(
      map.year,
      map.month - 1,
      map.day,
      map.hour === 24 ? 0 : map.hour,
      map.minute,
      map.second
    );
    const diffHours = (localAsUtc - utcDate.getTime()) / 3600000;
    return Number.isFinite(diffHours) ? Math.round(diffHours * 4) / 4 : fallbackOffset;
  } catch {
    return fallbackOffset;
  }
}
