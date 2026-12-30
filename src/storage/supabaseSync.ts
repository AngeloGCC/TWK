import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_SETTINGS } from '../engine/constants';
import type {
  AccountProfile,
  ArabicPartDefinition,
  ChartInput,
  ChartSettings,
  FixedStarEntry,
  SavedChartRecord,
  SharedChartRecord,
} from '../engine/types';
import {
  db,
  getAccountSettings,
  listCharts,
  listCustomParts,
  listFixedStars,
  makeHandle,
  replaceFixedStars,
  saveAccountSettings,
  saveCustomPart,
  updateAccountProfile,
} from './db';

const RUNTIME_CONFIG_KEY = 'twk_supabase_runtime_config';

export interface SupabaseRuntimeConfig {
  url: string;
  anonKey: string;
}

export interface CloudUserSummary {
  userId: string;
  email: string;
  name: string;
  handle: string;
}

export interface PublicProfileSummary {
  id: string;
  name: string;
  handle: string;
  bio: string;
  avatarColor: string;
  favoriteSchool: string;
  createdAt: string;
  source: 'cloud' | 'local';
}

export interface ProfileSearchResult {
  status: 'ok' | 'not_configured' | 'not_authenticated';
  profiles: PublicProfileSummary[];
}

export interface CloudSyncResult {
  chartsPushed: number;
  chartsPulled: number;
  incomingSharesPulled: number;
  stateDirection: 'pushed' | 'pulled' | 'equal';
  syncedAt: string;
}

let cachedClient: SupabaseClient | null = null;
let cachedConfigSig = '';

function normalizeSupabaseUrl(raw: string): string {
  return raw
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/rest\/v1$/i, '')
    .replace(/\/+$/, '');
}

export function getSupabaseConfig(): SupabaseRuntimeConfig | null {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
  if (envUrl && envKey) {
    return { url: normalizeSupabaseUrl(envUrl), anonKey: envKey };
  }
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(RUNTIME_CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SupabaseRuntimeConfig>;
        if (parsed.url?.trim() && parsed.anonKey?.trim()) {
          return { url: normalizeSupabaseUrl(parsed.url), anonKey: parsed.anonKey.trim() };
        }
      }
    } catch {
      // ignore malformed localStorage
    }
  }
  return null;
}

export function isSupabaseEnvProvided(): boolean {
  return Boolean(
    (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() &&
      (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim()
  );
}

export function saveSupabaseRuntimeConfig(url: string, anonKey: string): void {
  if (typeof localStorage === 'undefined') return;
  const cleanUrl = normalizeSupabaseUrl(url);
  const cleanKey = anonKey.trim();
  if (!cleanUrl || !cleanKey) {
    localStorage.removeItem(RUNTIME_CONFIG_KEY);
  } else {
    localStorage.setItem(RUNTIME_CONFIG_KEY, JSON.stringify({ url: cleanUrl, anonKey: cleanKey }));
  }
  cachedClient = null;
  cachedConfigSig = '';
}

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  const sig = `${cfg.url}|${cfg.anonKey}`;
  if (cachedClient && cachedConfigSig === sig) return cachedClient;
  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  cachedConfigSig = sig;
  return cachedClient;
}

export async function getCloudSession(): Promise<CloudUserSummary | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.auth.getSession();
  if (error || !data.session?.user) return null;
  const user = data.session.user;

  const { data: profile } = await client
    .from('profiles')
    .select('name, handle')
    .eq('id', user.id)
    .maybeSingle();

  const fallbackName = (user.user_metadata?.name as string) || user.email?.split('@')[0] || 'Astrólogo';
  return {
    userId: user.id,
    email: user.email || '',
    name: profile?.name || fallbackName,
    handle: profile?.handle || makeHandle(fallbackName),
  };
}

export async function signUpCloud(
  email: string,
  password: string,
  name: string,
  handle?: string
): Promise<{ user: CloudUserSummary | null; needsEmailConfirmation: boolean }> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase não configurado.');

  const cleanName = name.trim() || email.split('@')[0];
  const rawHandle = handle?.trim() ? handle.trim() : makeHandle(cleanName);
  const cleanHandle = (rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`).toLowerCase();

  const redirectUrl =
    typeof window !== 'undefined' && window.location.protocol.startsWith('http')
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://angelogcc.github.io/TWK/';

  const { data, error } = await client.auth.signUp({
    email: email.trim(),
    password,
    options: {
      emailRedirectTo: redirectUrl,
      data: { name: cleanName, handle: cleanHandle },
    },
  });
  if (error) throw new Error(error.message);

  if (!data.session) {
    return { user: null, needsEmailConfirmation: true };
  }

  // Ensure profile row matches chosen handle/name
  await client.from('profiles').upsert({
    id: data.user!.id,
    name: cleanName,
    handle: cleanHandle,
    updated_at: new Date().toISOString(),
  });

  return {
    user: {
      userId: data.user!.id,
      email: data.user!.email || email.trim(),
      name: cleanName,
      handle: cleanHandle,
    },
    needsEmailConfirmation: false,
  };
}

export async function signInCloud(email: string, password: string): Promise<CloudUserSummary> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase não configurado.');

  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error || !data.user) throw new Error(error?.message || 'Falha no login.');

  const sessionSummary = await getCloudSession();
  if (!sessionSummary) throw new Error('Sessão inválida após login.');
  return sessionSummary;
}

export async function signOutCloud(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}

/**
 * Bidirectional Offline-First Sync between local IndexedDB account and Supabase Cloud.
 */
export async function syncLocalAccountWithCloud(
  localAccount: AccountProfile
): Promise<CloudSyncResult> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase não configurado.');

  const session = await getCloudSession();
  if (!session) throw new Error('Faça login na conta Supabase antes de sincronizar.');

  const userId = session.userId;
  const nowIso = new Date().toISOString();

  // 1. Sync profile metadata
  await client.from('profiles').upsert({
    id: userId,
    name: localAccount.name,
    handle: (localAccount.handle || makeHandle(localAccount.name)).toLowerCase(),
    bio: localAccount.bio || '',
    avatar_color: localAccount.avatarColor || '#d4a853',
    favorite_school: localAccount.favoriteSchool || 'Bonatti / Lilly / Frawley',
    updated_at: nowIso,
  });

  await updateAccountProfile(localAccount.id, {
    handle: (localAccount.handle || session.handle).toLowerCase(),
  });
  await db.accounts.update(localAccount.id, { cloudUserId: userId, syncStatus: 'synced' });

  // 2. Sync Charts (last-write-wins merge by id)
  const localCharts = await listCharts(localAccount.id);
  const { data: remoteChartsRaw, error: chartErr } = await client
    .from('charts')
    .select('id, chart_input, shared_by, created_at, updated_at')
    .eq('user_id', userId);
  if (chartErr) throw new Error(`Erro ao baixar mapas: ${chartErr.message}`);

  const remoteMap = new Map<string, (typeof remoteChartsRaw)[number]>();
  for (const r of remoteChartsRaw ?? []) remoteMap.set(r.id, r);

  const localMap = new Map<string, SavedChartRecord>();
  for (const l of localCharts) localMap.set(l.id, l);

  let chartsPushed = 0;
  let chartsPulled = 0;

  // Push local charts that are new or newer than remote
  const toUpsertRemote: Array<{
    id: string;
    user_id: string;
    chart_input: ChartInput;
    shared_by: string | null;
    created_at: string;
    updated_at: string;
  }> = [];

  for (const loc of localCharts) {
    const rem = remoteMap.get(loc.id);
    if (!rem || new Date(loc.updatedAt).getTime() > new Date(rem.updated_at).getTime()) {
      toUpsertRemote.push({
        id: loc.id,
        user_id: userId,
        chart_input: loc.input,
        shared_by: loc.sharedBy ?? null,
        created_at: loc.createdAt,
        updated_at: loc.updatedAt,
      });
    }
  }

  if (toUpsertRemote.length > 0) {
    const { error: pushErr } = await client.from('charts').upsert(toUpsertRemote);
    if (pushErr) throw new Error(`Erro ao enviar mapas: ${pushErr.message}`);
    chartsPushed = toUpsertRemote.length;
    for (const item of toUpsertRemote) {
      await db.charts.update(item.id, { syncStatus: 'synced' });
    }
  }

  // Pull remote charts that are missing locally or newer than local
  for (const rem of remoteChartsRaw ?? []) {
    const loc = localMap.get(rem.id);
    if (!loc || new Date(rem.updated_at).getTime() > new Date(loc.updatedAt).getTime()) {
      await db.charts.put({
        id: rem.id,
        accountId: localAccount.id,
        input: { ...(rem.chart_input as ChartInput), id: rem.id },
        sharedBy: rem.shared_by ?? undefined,
        createdAt: rem.created_at,
        updatedAt: rem.updated_at,
        syncStatus: 'synced',
      });
      chartsPulled++;
    }
  }

  // 3. Pull incoming shared charts sent to this user via @handle
  const { data: remoteShares, error: shareErr } = await client
    .from('shared_charts')
    .select('id, from_user_id, from_name, from_handle, message, chart_input, accepted, shared_at')
    .eq('to_user_id', userId)
    .order('shared_at', { ascending: false });
  if (shareErr) throw new Error(`Erro ao buscar compartilhamentos: ${shareErr.message}`);

  let incomingSharesPulled = 0;
  for (const rs of remoteShares ?? []) {
    const exists = await db.sharedCharts.get(rs.id);
    if (!exists) {
      const rec: SharedChartRecord = {
        id: rs.id,
        fromAccountId: rs.from_user_id,
        fromName: rs.from_name,
        fromHandle: rs.from_handle,
        toAccountId: localAccount.id,
        message: rs.message || '',
        chartInput: rs.chart_input as ChartInput,
        sharedAt: rs.shared_at,
        accepted: Boolean(rs.accepted),
      };
      await db.sharedCharts.put(rec);
      incomingSharesPulled++;
    }
  }

  // 4. Sync Fixed Stars, Custom Parts & Settings (`user_state`)
  const localPrefs = await getAccountSettings(localAccount.id);
  const localPrefsRow = await db.accountSettings.get(localAccount.id);
  const localStars = await listFixedStars(localAccount.id);
  const localParts = await listCustomParts(localAccount.id);
  const localUpdatedAt = localPrefsRow?.updatedAt ?? localAccount.updatedAt;

  const { data: remoteState } = await client
    .from('user_state')
    .select('settings, theme, fixed_stars, custom_parts, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  let stateDirection: CloudSyncResult['stateDirection'] = 'equal';
  if (!remoteState || new Date(localUpdatedAt).getTime() > new Date(remoteState.updated_at).getTime()) {
    const { error: stErr } = await client.from('user_state').upsert({
      user_id: userId,
      settings: localPrefs.settings,
      theme: localPrefs.theme,
      fixed_stars: localStars,
      custom_parts: localParts,
      updated_at: nowIso,
    });
    if (stErr) throw new Error(`Erro ao enviar configurações/estrelas: ${stErr.message}`);
    stateDirection = 'pushed';
  } else if (new Date(remoteState.updated_at).getTime() > new Date(localUpdatedAt).getTime()) {
    const mergedSettings: ChartSettings = {
      ...DEFAULT_SETTINGS,
      ...(remoteState.settings as Partial<ChartSettings>),
    };
    await saveAccountSettings(
      localAccount.id,
      mergedSettings,
      (remoteState.theme as 'dark' | 'light') || 'dark'
    );
    const remoteStars = (remoteState.fixed_stars as FixedStarEntry[]) ?? [];
    if (remoteStars.length > 0) {
      await replaceFixedStars(localAccount.id, remoteStars);
    }
    const remoteParts = (remoteState.custom_parts as ArabicPartDefinition[]) ?? [];
    await db.customParts.where('accountId').equals(localAccount.id).delete();
    for (const pt of remoteParts) {
      await saveCustomPart(localAccount.id, pt);
    }
    stateDirection = 'pulled';
  }

  return {
    chartsPushed,
    chartsPulled,
    incomingSharesPulled,
    stateDirection,
    syncedAt: nowIso,
  };
}

/**
 * Sends a chart directly online to another TWK user on Supabase using their @handle!
 */
export async function sendChartToCloudHandle(
  recipientHandle: string,
  chartInput: ChartInput,
  message = ''
): Promise<{ recipientName: string; recipientHandle: string }> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase não configurado.');

  const sender = await getCloudSession();
  if (!sender) throw new Error('Faça login na conta Supabase para enviar por @handle online.');

  const normalized = (
    recipientHandle.trim().startsWith('@')
      ? recipientHandle.trim()
      : `@${recipientHandle.trim()}`
  ).toLowerCase();

  const { data: target, error: findErr } = await client
    .from('profiles')
    .select('id, name, handle')
    .ilike('handle', normalized)
    .maybeSingle();

  if (findErr) throw new Error(`Erro ao buscar perfil: ${findErr.message}`);
  if (!target) {
    throw new Error(`Perfil "${normalized}" não encontrado no Supabase. Verifique o @handle do destinatário.`);
  }

  const { error: insErr } = await client.from('shared_charts').insert({
    from_user_id: sender.userId,
    from_name: sender.name,
    from_handle: sender.handle,
    to_user_id: target.id,
    message: message.trim(),
    chart_input: { ...chartInput, id: undefined },
    accepted: false,
  });

  if (insErr) throw new Error(`Erro ao enviar mapa: ${insErr.message}`);
  return { recipientName: target.name, recipientHandle: target.handle };
}

function sanitizePostgrestQuery(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, '')
    .replace(/[,()*\\]/g, ' ')
    .replace(/[%_]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Searches public user profiles registered on Supabase (by @handle, name, or favorite school).
 * Passing an empty query returns the most recently created profiles so users can browse handles.
 */
export async function searchCloudProfiles(
  query = '',
  limit = 100
): Promise<ProfileSearchResult> {
  const client = getSupabaseClient();
  if (!client) {
    return { status: 'not_configured', profiles: [] };
  }

  const session = await getCloudSession();
  if (!session) {
    return { status: 'not_authenticated', profiles: [] };
  }

  const cleaned = sanitizePostgrestQuery(query);
  let req = client
    .from('profiles')
    .select('id, name, handle, bio, avatar_color, favorite_school, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (cleaned) {
    req = req.or(
      `handle.ilike.%${cleaned}%,name.ilike.%${cleaned}%,favorite_school.ilike.%${cleaned}%`
    );
  }

  const { data, error } = await req;
  if (error) throw new Error(`Erro ao buscar perfis: ${error.message}`);

  const profiles: PublicProfileSummary[] = (data ?? []).map((row) => ({
    id: row.id as string,
    name: (row.name as string) || 'Astrólogo',
    handle: (row.handle as string) || '@astrologo',
    bio: (row.bio as string) || '',
    avatarColor: (row.avatar_color as string) || '#d4a853',
    favoriteSchool: (row.favorite_school as string) || '',
    createdAt: (row.created_at as string) || '',
    source: 'cloud',
  }));

  return { status: 'ok', profiles };
}

/**
 * Updates the currently signed-in user's public profile fields on Supabase.
 */
export async function updateCloudProfile(patch: {
  name: string;
  handle: string;
  bio?: string;
  avatarColor?: string;
  favoriteSchool?: string;
}): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  const session = await getCloudSession();
  if (!session) return;

  const rawHandle = patch.handle.trim() || makeHandle(patch.name);
  const cleanHandle = (rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`).toLowerCase();

  const { error } = await client
    .from('profiles')
    .upsert({
      id: session.userId,
      name: patch.name.trim() || 'Astrólogo',
      handle: cleanHandle,
      bio: patch.bio?.trim() ?? '',
      avatar_color: patch.avatarColor || '#d4a853',
      favorite_school: patch.favoriteSchool?.trim() || 'Bonatti / Lilly / Frawley',
      updated_at: new Date().toISOString(),
    });

  if (error) {
    if (error.code === '23505') {
      throw new Error(`O handle "${cleanHandle}" já está em uso por outro perfil.`);
    }
    throw new Error(`Erro ao atualizar perfil online: ${error.message}`);
  }
}
