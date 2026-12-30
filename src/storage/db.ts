import Dexie, { type Table } from 'dexie';
import { DEFAULT_FIXED_STARS, DEFAULT_SETTINGS } from '../engine/constants';
import { applyProportionalOrbsToStars } from '../engine/fixedStars';
import type {
  AccountProfile,
  ArabicPartDefinition,
  ChartInput,
  ChartSettings,
  FixedStarEntry,
  SavedChartRecord,
  SharedChartRecord,
} from '../engine/types';

export interface StoredFixedStar extends FixedStarEntry {
  accountId: string;
}

export interface StoredCustomPart extends ArabicPartDefinition {
  accountId: string;
}

export interface AccountSettingsRecord {
  accountId: string;
  settings: ChartSettings;
  theme: 'dark' | 'light';
  updatedAt: string;
}

export interface AccountBackupPayload {
  format: 'twk-backup-v1';
  exportedAt: string;
  accountName: string;
  settings: ChartSettings;
  theme: 'dark' | 'light';
  charts: ChartInput[];
  fixedStars: FixedStarEntry[];
  customParts: ArabicPartDefinition[];
}

export interface PortableSharedChartPayload {
  format: 'twk-share-v1';
  sharedAt: string;
  fromName: string;
  fromHandle: string;
  message: string;
  chartInput: ChartInput;
}

/**
 * Sync adapter contract for optional cloud synchronization (e.g. Supabase / REST API).
 * The app operates 100% offline against IndexedDB; when a SyncProvider is configured,
 * pending local changes can be pushed/pulled without disrupting offline reliability.
 */
export interface CloudSyncProvider {
  name: string;
  isConfigured(): boolean;
  pushAccount(accountId: string, payload: AccountBackupPayload): Promise<void>;
  pullAccount(accountId: string): Promise<AccountBackupPayload | null>;
}

const AVATAR_COLORS = ['#d4a853', '#6fa4f5', '#63c7b2', '#e68bb5', '#e06c5c', '#9c86f5'];

export class TwkDatabase extends Dexie {
  accounts!: Table<AccountProfile, string>;
  charts!: Table<SavedChartRecord, string>;
  sharedCharts!: Table<SharedChartRecord, string>;
  fixedStars!: Table<StoredFixedStar, string>;
  customParts!: Table<StoredCustomPart, string>;
  accountSettings!: Table<AccountSettingsRecord, string>;

  constructor() {
    super('twk_three_wise_kings_db');
    this.version(1).stores({
      accounts: 'id, email, name, syncStatus',
      charts: 'id, accountId, updatedAt, syncStatus',
      fixedStars: 'id, accountId, nome, constelacao',
      customParts: 'id, accountId, name',
      accountSettings: 'accountId',
    });
    this.version(2)
      .stores({
        accounts: 'id, handle, email, name, syncStatus',
        charts: 'id, accountId, updatedAt, syncStatus',
        sharedCharts: 'id, toAccountId, fromAccountId, sharedAt, accepted',
        fixedStars: 'id, accountId, nome, constelacao',
        customParts: 'id, accountId, name',
        accountSettings: 'accountId',
      })
      .upgrade((tx) => {
        return tx
          .table('accounts')
          .toCollection()
          .modify((acc: Partial<AccountProfile>) => {
            if (!acc.handle) {
              acc.handle = makeHandle(acc.name || 'astrologo');
            }
            if (!acc.avatarColor) {
              acc.avatarColor = AVATAR_COLORS[0];
            }
          });
      });
  }
}

export const db = new TwkDatabase();

function uuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `twk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function makeHandle(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  return `@${slug || 'astrologo'}`;
}

async function hashSecret(secret: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      enc.encode(secret),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const bits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: enc.encode(saltHex),
        iterations: 100_000,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    return Array.from(new Uint8Array(bits))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  const combined = `${saltHex}:${secret}`;
  for (let i = 0; i < combined.length; i++) {
    h ^= combined.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function generateSalt(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    return Array.from(arr)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return Math.random().toString(36).slice(2);
}

export const SAMPLE_STARTER_CHARTS: ChartInput[] = [
  {
    name: 'Mapa Atual (São Paulo)',
    category: 'horary',
    roddenRating: '',
    notes: 'Mapa de exemplo pronto para consulta horária ou trânsitos.',
    tags: ['Horária', 'Exemplo'],
    year: 2026,
    month: 12,
    day: 29,
    hour: 18,
    minute: 0,
    second: 0,
    utcOffsetHours: -3,
    timezone: 'America/Sao_Paulo',
    locationName: 'São Paulo, SP — Brasil',
    latitude: -23.5505,
    longitude: -46.6333,
    calendar: 'gregorian',
  },
  {
    name: 'William Lilly (Histórico — Juliano)',
    category: 'natal',
    roddenRating: 'AA',
    notes: 'Autor de Christian Astrology (1647). Exemplo de mapa histórico em calendário Juliano (1º de Maio de 1602, Diseworth, Inglaterra).',
    tags: ['Histórico', 'Renascença', 'Horária'],
    year: 1602,
    month: 5,
    day: 1,
    hour: 2,
    minute: 7,
    second: 0,
    utcOffsetHours: -0.09,
    useLmt: true,
    locationName: 'Diseworth, Inglaterra',
    latitude: 52.8167,
    longitude: -1.3167,
    calendar: 'julian',
  },
  {
    name: 'Grande Conjunção 2020 (0° Aquário)',
    category: 'mundane',
    roddenRating: 'AA',
    notes: 'Grande Conjunção Júpiter-Saturno em 0°29\' de Aquário — início da triplicidade de Ar.',
    tags: ['Mundana', 'Grande Conjunção'],
    year: 2020,
    month: 12,
    day: 21,
    hour: 15,
    minute: 20,
    second: 0,
    utcOffsetHours: -3,
    timezone: 'America/Sao_Paulo',
    locationName: 'Brasília, DF — Brasil',
    latitude: -15.7975,
    longitude: -47.8919,
    calendar: 'gregorian',
  },
];

export const ACTIVE_ACCOUNT_KEY = 'twk_active_account_id';

export async function ensureDefaultAccount(): Promise<AccountProfile> {
  const existing = await db.accounts.toArray();
  if (existing.length > 0) {
    const savedId = typeof localStorage !== 'undefined' ? localStorage.getItem(ACTIVE_ACCOUNT_KEY) : null;
    const match = existing.find((a) => a.id === savedId) ?? existing[0];
    if (!match.handle) {
      match.handle = makeHandle(match.name);
      await db.accounts.put(match);
    }
    return match;
  }
  return createAccount('Astrólogo Local', 'local@twk.app', '', '@astrologo');
}

export async function createAccount(
  name: string,
  email: string,
  password: string,
  handle?: string,
  bio?: string
): Promise<AccountProfile> {
  const now = new Date().toISOString();
  const salt = generateSalt();
  const passwordHash = password ? await hashSecret(password, salt) : '';
  const existingCount = await db.accounts.count();
  const cleanName = name.trim() || 'Astrólogo';
  const cleanHandle = handle?.trim()
    ? (handle.trim().startsWith('@') ? handle.trim().toLowerCase() : `@${handle.trim().toLowerCase()}`)
    : makeHandle(cleanName);

  const account: AccountProfile = {
    id: uuid(),
    name: cleanName,
    handle: cleanHandle,
    email: email.trim().toLowerCase(),
    bio: bio?.trim() || 'Estudante de Astrologia Tradicional Ocidental',
    avatarColor: AVATAR_COLORS[existingCount % AVATAR_COLORS.length],
    favoriteSchool: 'Bonatti / Lilly / Frawley',
    passwordHash,
    salt,
    createdAt: now,
    updatedAt: now,
    syncStatus: 'local',
  };

  await db.accounts.add(account);

  await db.accountSettings.put({
    accountId: account.id,
    settings: { ...DEFAULT_SETTINGS },
    theme: 'dark',
    updatedAt: now,
  });

  await db.fixedStars.bulkPut(
    DEFAULT_FIXED_STARS.map((s) => ({
      ...s,
      id: `${account.id}-${s.id}`,
      accountId: account.id,
    }))
  );

  await db.charts.bulkAdd(
    SAMPLE_STARTER_CHARTS.map((c) => ({
      id: uuid(),
      accountId: account.id,
      input: { ...c },
      createdAt: now,
      updatedAt: now,
      syncStatus: 'local',
    }))
  );

  return account;
}

export async function updateAccountProfile(
  accountId: string,
  patch: Partial<Pick<AccountProfile, 'name' | 'handle' | 'email' | 'bio' | 'avatarColor' | 'favoriteSchool'>>
): Promise<AccountProfile | undefined> {
  const existing = await db.accounts.get(accountId);
  if (!existing) return undefined;
  const updated: AccountProfile = {
    ...existing,
    ...patch,
    handle: patch.handle
      ? (patch.handle.trim().startsWith('@') ? patch.handle.trim().toLowerCase() : `@${patch.handle.trim().toLowerCase()}`)
      : existing.handle,
    updatedAt: new Date().toISOString(),
    syncStatus: 'pending',
  };
  await db.accounts.put(updated);
  return updated;
}

export async function verifyAccountPassword(
  account: AccountProfile,
  password: string
): Promise<boolean> {
  if (!account.passwordHash) return true;
  const computed = await hashSecret(password, account.salt);
  return computed === account.passwordHash;
}

export async function listAccounts(): Promise<AccountProfile[]> {
  return db.accounts.toArray();
}

export async function deleteAccount(accountId: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.accounts, db.charts, db.sharedCharts, db.fixedStars, db.customParts, db.accountSettings],
    async () => {
      await db.charts.where('accountId').equals(accountId).delete();
      await db.sharedCharts.where('toAccountId').equals(accountId).delete();
      await db.fixedStars.where('accountId').equals(accountId).delete();
      await db.customParts.where('accountId').equals(accountId).delete();
      await db.accountSettings.delete(accountId);
      await db.accounts.delete(accountId);
    }
  );
}

// --- Charts CRUD ---

export async function listCharts(accountId: string): Promise<SavedChartRecord[]> {
  const rows = await db.charts.where('accountId').equals(accountId).toArray();
  rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return rows;
}

export async function saveChart(
  accountId: string,
  input: ChartInput,
  existingId?: string,
  sharedBy?: string
): Promise<SavedChartRecord> {
  const now = new Date().toISOString();
  const id = existingId || input.id || uuid();
  const existing = await db.charts.get(id);
  const record: SavedChartRecord = {
    id,
    accountId,
    input: { ...input, id },
    sharedBy: sharedBy ?? existing?.sharedBy,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    syncStatus: 'pending',
  };
  await db.charts.put(record);
  return record;
}

export async function deleteChart(chartId: string): Promise<void> {
  await db.charts.delete(chartId);
}

// --- Profile-to-Profile & Portable Offline Chart Sharing ---

export async function shareChartToLocalProfile(
  fromAccount: AccountProfile,
  toAccountId: string,
  chartInput: ChartInput,
  message = ''
): Promise<SharedChartRecord> {
  const rec: SharedChartRecord = {
    id: uuid(),
    fromAccountId: fromAccount.id,
    fromName: fromAccount.name,
    fromHandle: fromAccount.handle || makeHandle(fromAccount.name),
    toAccountId,
    message: message.trim(),
    chartInput: { ...chartInput, id: undefined },
    sharedAt: new Date().toISOString(),
    accepted: false,
  };
  await db.sharedCharts.add(rec);
  return rec;
}

export async function listIncomingSharedCharts(accountId: string): Promise<SharedChartRecord[]> {
  const rows = await db.sharedCharts.where('toAccountId').equals(accountId).toArray();
  rows.sort((a, b) => b.sharedAt.localeCompare(a.sharedAt));
  return rows;
}

export async function acceptSharedChart(
  sharedId: string,
  accountId: string
): Promise<SavedChartRecord | null> {
  const rec = await db.sharedCharts.get(sharedId);
  if (!rec) return null;
  const saved = await saveChart(
    accountId,
    {
      ...rec.chartInput,
      notes: rec.message
        ? `${rec.chartInput.notes ? rec.chartInput.notes + '\n' : ''}[Compartilhado por ${rec.fromName} (${rec.fromHandle}): ${rec.message}]`
        : rec.chartInput.notes,
    },
    undefined,
    `${rec.fromName} (${rec.fromHandle})`
  );
  await db.sharedCharts.update(sharedId, { accepted: true });
  return saved;
}

export async function deleteSharedChart(sharedId: string): Promise<void> {
  await db.sharedCharts.delete(sharedId);
}

/**
 * Encodes a chart into a compact portable offline sharing code (`TWK1:...`)
 * that users can copy/paste via WhatsApp, Telegram, email, or QR across any OS.
 */
export function encodeChartShareCode(
  fromAccount: Pick<AccountProfile, 'name' | 'handle'>,
  chartInput: ChartInput,
  message = ''
): string {
  const payload: PortableSharedChartPayload = {
    format: 'twk-share-v1',
    sharedAt: new Date().toISOString(),
    fromName: fromAccount.name,
    fromHandle: fromAccount.handle || makeHandle(fromAccount.name),
    message: message.trim(),
    chartInput: { ...chartInput, id: undefined },
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `TWK1:${b64}`;
}

/**
 * Decodes either a `TWK1:...` share code OR a raw `.twk-chart.json` string.
 */
export function decodeChartShareCode(raw: string): PortableSharedChartPayload {
  const trimmed = raw.trim();
  let jsonStr = trimmed;
  if (trimmed.startsWith('TWK1:')) {
    const b64url = trimmed.slice(5).replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64url.length % 4 === 0 ? '' : '='.repeat(4 - (b64url.length % 4));
    const binary = atob(b64url + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    jsonStr = new TextDecoder().decode(bytes);
  }
  const parsed = JSON.parse(jsonStr) as PortableSharedChartPayload;
  if (parsed.format !== 'twk-share-v1' || !parsed.chartInput) {
    throw new Error('Código ou arquivo de mapa TWK inválido.');
  }
  return parsed;
}

// --- Fixed Stars CRUD ---

export async function listFixedStars(accountId: string): Promise<FixedStarEntry[]> {
  const rows = await db.fixedStars.where('accountId').equals(accountId).toArray();
  const clean = rows.map(({ accountId: _acc, ...rest }) => rest);

  // One-time seamless migration for existing local accounts created before Magnitude / Terebellum proportional orbs
  const needsMigration =
    clean.length > 0 &&
    clean.every((s) => s.orbAuto === undefined) &&
    clean.some((s) => s.nome.toLowerCase() === 'sirius') &&
    !clean.some((s) => s.nome.toLowerCase() === 'terebellum');

  if (needsMigration) {
    const defaultByName = new Map(DEFAULT_FIXED_STARS.map((d) => [d.nome.toLowerCase(), d]));
    const enriched: FixedStarEntry[] = clean.map((s) => {
      const def = defaultByName.get(s.nome.toLowerCase());
      return {
        ...s,
        magnitude: def?.magnitude ?? s.magnitude,
        latitude: s.latitude ?? def?.latitude,
        orbAuto: typeof (def?.magnitude ?? s.magnitude) === 'number',
      };
    });
    const terebellum = DEFAULT_FIXED_STARS.find((d) => d.id === 'fs-terebellum');
    if (terebellum) enriched.push({ ...terebellum });
    const migrated = applyProportionalOrbsToStars(enriched, true);
    return replaceFixedStars(accountId, migrated);
  }

  return clean;
}

export async function saveFixedStar(
  accountId: string,
  star: FixedStarEntry
): Promise<FixedStarEntry> {
  const id = star.id || uuid();
  const record: StoredFixedStar = { ...star, id, accountId };
  await db.fixedStars.put(record);
  const { accountId: _acc, ...clean } = record;
  return clean;
}

export async function replaceFixedStars(
  accountId: string,
  stars: FixedStarEntry[]
): Promise<FixedStarEntry[]> {
  const stored: StoredFixedStar[] = stars.map((s) => ({
    ...s,
    id: s.id || uuid(),
    accountId,
  }));
  await db.transaction('rw', db.fixedStars, async () => {
    await db.fixedStars.where('accountId').equals(accountId).delete();
    await db.fixedStars.bulkPut(stored);
  });
  return stored.map(({ accountId: _acc, ...rest }) => rest);
}

export async function deleteFixedStar(starId: string): Promise<void> {
  await db.fixedStars.delete(starId);
}

// --- Custom Arabic Parts CRUD ---

export async function listCustomParts(accountId: string): Promise<ArabicPartDefinition[]> {
  const rows = await db.customParts.where('accountId').equals(accountId).toArray();
  return rows.map(({ accountId: _acc, ...rest }) => rest);
}

export async function saveCustomPart(
  accountId: string,
  part: ArabicPartDefinition
): Promise<ArabicPartDefinition> {
  const id = part.id || `custom-${uuid()}`;
  const stored: StoredCustomPart = { ...part, id, isCustom: true, accountId };
  await db.customParts.put(stored);
  const { accountId: _acc, ...clean } = stored;
  return clean;
}

export async function deleteCustomPart(partId: string): Promise<void> {
  await db.customParts.delete(partId);
}

// --- Settings CRUD ---

export async function getAccountSettings(
  accountId: string
): Promise<{ settings: ChartSettings; theme: 'dark' | 'light' }> {
  const rec = await db.accountSettings.get(accountId);
  if (!rec) {
    return { settings: { ...DEFAULT_SETTINGS }, theme: 'dark' };
  }
  return {
    settings: { ...DEFAULT_SETTINGS, ...rec.settings },
    theme: rec.theme ?? 'dark',
  };
}

export async function saveAccountSettings(
  accountId: string,
  settings: ChartSettings,
  theme: 'dark' | 'light'
): Promise<void> {
  await db.accountSettings.put({
    accountId,
    settings,
    theme,
    updatedAt: new Date().toISOString(),
  });
}

// --- Offline Account Backup / Restore ---

export async function exportAccountBackup(accountId: string): Promise<AccountBackupPayload> {
  const account = await db.accounts.get(accountId);
  const { settings, theme } = await getAccountSettings(accountId);
  const charts = (await listCharts(accountId)).map((c) => c.input);
  const fixedStars = await listFixedStars(accountId);
  const customParts = await listCustomParts(accountId);

  return {
    format: 'twk-backup-v1',
    exportedAt: new Date().toISOString(),
    accountName: account?.name ?? 'TWK',
    settings,
    theme,
    charts,
    fixedStars,
    customParts,
  };
}

export async function importAccountBackup(
  accountId: string,
  payload: AccountBackupPayload
): Promise<{ chartsCount: number; starsCount: number }> {
  if (payload.format !== 'twk-backup-v1') {
    throw new Error('Formato de backup inválido. Esperado: twk-backup-v1.');
  }
  const now = new Date().toISOString();
  await saveAccountSettings(accountId, { ...DEFAULT_SETTINGS, ...payload.settings }, payload.theme || 'dark');

  if (Array.isArray(payload.fixedStars) && payload.fixedStars.length > 0) {
    await replaceFixedStars(accountId, payload.fixedStars);
  }
  if (Array.isArray(payload.customParts)) {
    await db.customParts.where('accountId').equals(accountId).delete();
    for (const part of payload.customParts) {
      await saveCustomPart(accountId, part);
    }
  }
  let chartsCount = 0;
  if (Array.isArray(payload.charts)) {
    for (const c of payload.charts) {
      await db.charts.put({
        id: uuid(),
        accountId,
        input: { ...c },
        createdAt: now,
        updatedAt: now,
        syncStatus: 'pending',
      });
      chartsCount++;
    }
  }
  return { chartsCount, starsCount: payload.fixedStars?.length ?? 0 };
}
