import React, { useEffect, useRef, useState } from 'react';
import type {
  AccountProfile,
  ChartInput,
  SavedChartRecord,
  SharedChartRecord,
} from '../engine/types';
import {
  acceptSharedChart,
  deleteSharedChart,
  exportAccountBackup,
  importAccountBackup,
  updateAccountProfile,
  verifyAccountPassword,
  type AccountBackupPayload,
} from '../storage/db';
import { triggerFileDownload } from '../storage/fixedStarsIO';
import {
  getCloudSession,
  getSupabaseConfig,
  isSupabaseEnvProvided,
  saveSupabaseRuntimeConfig,
  searchCloudProfiles,
  signInCloud,
  signOutCloud,
  signUpCloud,
  syncLocalAccountWithCloud,
  updateCloudProfile,
  type CloudUserSummary,
  type PublicProfileSummary,
} from '../storage/supabaseSync';

export type AccountModalSection = 'charts' | 'shared' | 'directory' | 'accounts' | 'backup';

interface AccountModalProps {
  activeAccount: AccountProfile;
  accounts: AccountProfile[];
  savedCharts: SavedChartRecord[];
  incomingShares: SharedChartRecord[];
  initialSection?: AccountModalSection;
  onClose: () => void;
  onSwitchAccount: (account: AccountProfile) => Promise<void>;
  onCreateAccount: (name: string, email: string, password: string, handle?: string, bio?: string) => Promise<void>;
  onDeleteAccount: (accountId: string) => Promise<void>;
  onOpenChart: (record: SavedChartRecord) => void;
  onOpenChartInput: (input: ChartInput) => void;
  onOpenAsBiWheel: (input: ChartInput, label: string) => void;
  onShareChart: (input: ChartInput) => void;
  onShareToHandle?: (handle: string) => void;
  onOpenReceiveShare: () => void;
  onDeleteChart: (chartId: string) => Promise<void>;
  onReloadAccountData: () => Promise<void>;
}

const AVATAR_PALETTE = ['#d4a853', '#6fa4f5', '#63c7b2', '#e68bb5', '#e06c5c', '#9c86f5'];

export const AccountModal: React.FC<AccountModalProps> = ({
  activeAccount,
  accounts,
  savedCharts,
  incomingShares,
  initialSection = 'charts',
  onClose,
  onSwitchAccount,
  onCreateAccount,
  onDeleteAccount,
  onOpenChart,
  onOpenChartInput,
  onOpenAsBiWheel,
  onShareChart,
  onShareToHandle,
  onOpenReceiveShare,
  onDeleteChart,
  onReloadAccountData,
}) => {
  const [section, setSection] = useState<AccountModalSection>(initialSection);
  const [chartSearch, setChartSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');

  // Profile directory search state
  const [dirQuery, setDirQuery] = useState('');
  const [dirScope, setDirScope] = useState<'all' | 'cloud' | 'local'>('all');
  const [dirCloudProfiles, setDirCloudProfiles] = useState<PublicProfileSummary[]>([]);
  const [dirStatus, setDirStatus] = useState<'idle' | 'loading' | 'ok' | 'not_configured' | 'not_authenticated' | 'error'>('idle');
  const [dirError, setDirError] = useState<string | null>(null);
  const [dirRefreshTick, setDirRefreshTick] = useState(0);
  const [copiedHandle, setCopiedHandle] = useState<string | null>(null);

  // Edit active profile
  const [editName, setEditName] = useState(activeAccount.name);
  const [editHandle, setEditHandle] = useState(activeAccount.handle || '');
  const [editBio, setEditBio] = useState(activeAccount.bio || '');
  const [editSchool, setEditSchool] = useState(activeAccount.favoriteSchool || 'Bonatti / Lilly / Frawley');
  const [editColor, setEditColor] = useState(activeAccount.avatarColor || '#d4a853');

  // Create account form
  const [newName, setNewName] = useState('');
  const [newHandle, setNewHandle] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newBio, setNewBio] = useState('');

  // Password prompt when switching to protected account
  const [unlockTarget, setUnlockTarget] = useState<AccountProfile | null>(null);
  const [unlockPass, setUnlockPass] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const backupInputRef = useRef<HTMLInputElement | null>(null);

  // Supabase Cloud Auth & Sync state
  const [sbUrl, setSbUrl] = useState(() => getSupabaseConfig()?.url ?? '');
  const [sbKey, setSbKey] = useState(() => getSupabaseConfig()?.anonKey ?? '');
  const [sbConfigured, setSbConfigured] = useState(() => Boolean(getSupabaseConfig()));
  const [cloudUser, setCloudUser] = useState<CloudUserSummary | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [cloudEmail, setCloudEmail] = useState('');
  const [cloudPassword, setCloudPassword] = useState('');
  const [cloudName, setCloudName] = useState(activeAccount.name);
  const [cloudHandle, setCloudHandle] = useState(activeAccount.handle || '');
  const [cloudBusy, setCloudBusy] = useState(false);

  useEffect(() => {
    if (!sbConfigured) {
      setCloudUser(null);
      return;
    }
    getCloudSession()
      .then((u) => setCloudUser(u))
      .catch(() => setCloudUser(null));
  }, [sbConfigured]);

  // Search cloud profiles whenever user views the directory tab or changes query
  useEffect(() => {
    if (section !== 'directory') return;
    let cancelled = false;
    setDirStatus('loading');
    setDirError(null);
    const timer = window.setTimeout(() => {
      searchCloudProfiles(dirQuery)
        .then((res) => {
          if (cancelled) return;
          setDirStatus(res.status);
          setDirCloudProfiles(res.profiles);
        })
        .catch((e) => {
          if (cancelled) return;
          setDirStatus('error');
          setDirError(e instanceof Error ? e.message : String(e));
        });
    }, dirQuery.trim() ? 220 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [section, dirQuery, cloudUser, sbConfigured, dirRefreshTick]);

  const handleCopyHandle = async (handle: string) => {
    try {
      await navigator.clipboard.writeText(handle);
      setCopiedHandle(handle);
      window.setTimeout(() => setCopiedHandle((cur) => (cur === handle ? null : cur)), 1800);
    } catch {
      setMsg(`Handle: ${handle}`);
    }
  };

  const handleSaveSupabaseConfig = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    saveSupabaseRuntimeConfig(sbUrl, sbKey);
    const active = Boolean(getSupabaseConfig());
    setSbConfigured(active);
    setMsg(active ? 'Conexão Supabase salva neste navegador.' : 'Configuração Supabase removida (modo local).');
  };

  const handleCloudAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    setCloudBusy(true);
    try {
      if (authMode === 'signup') {
        const res = await signUpCloud(cloudEmail, cloudPassword, cloudName, cloudHandle);
        if (res.needsEmailConfirmation) {
          setMsg('Conta criada! Verifique seu e-mail para confirmar o cadastro e depois faça login.');
        } else {
          setCloudUser(res.user);
          setMsg(`Conta na nuvem conectada como ${res.user?.handle}!`);
        }
      } else {
        const user = await signInCloud(cloudEmail, cloudPassword);
        setCloudUser(user);
        setMsg(`Conectado à nuvem Supabase como ${user.name} (${user.handle}).`);
      }
      setCloudPassword('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setCloudBusy(false);
    }
  };

  const handleCloudSync = async () => {
    setErr(null);
    setMsg(null);
    setCloudBusy(true);
    try {
      const res = await syncLocalAccountWithCloud(activeAccount);
      await onReloadAccountData();
      setMsg(
        `Sincronização concluída! ↑ ${res.chartsPushed} mapa(s) enviados · ↓ ${res.chartsPulled} baixados · ${res.incomingSharesPulled} compartilhamento(s) novos.`
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setCloudBusy(false);
    }
  };

  const handleCloudLogout = async () => {
    await signOutCloud();
    setCloudUser(null);
    setMsg('Desconectado da nuvem (seus dados locais permanecem intactos offline).');
  };

  const unreadCount = incomingShares.filter((s) => !s.accepted).length;

  const filteredCharts = savedCharts.filter((rec) => {
    if (catFilter !== 'all' && rec.input.category !== catFilter) return false;
    if (!chartSearch.trim()) return true;
    const q = chartSearch.toLowerCase();
    return (
      rec.input.name.toLowerCase().includes(q) ||
      rec.input.locationName.toLowerCase().includes(q) ||
      (rec.input.notes ?? '').toLowerCase().includes(q)
    );
  });

  const handleSelectAccount = async (acc: AccountProfile) => {
    setErr(null);
    setMsg(null);
    if (acc.id === activeAccount.id) return;
    if (acc.passwordHash) {
      setUnlockTarget(acc);
      setUnlockPass('');
      return;
    }
    await onSwitchAccount(acc);
    setMsg(`Perfil "${acc.name}" ativado.`);
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockTarget) return;
    const ok = await verifyAccountPassword(unlockTarget, unlockPass);
    if (!ok) {
      setErr('Senha ou PIN incorreto.');
      return;
    }
    await onSwitchAccount(unlockTarget);
    setUnlockTarget(null);
    setUnlockPass('');
    setMsg(`Perfil "${unlockTarget.name}" desbloqueado.`);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const nextName = editName.trim() || activeAccount.name;
    const nextHandle = editHandle.trim();
    const nextBio = editBio.trim();
    const nextSchool = editSchool.trim();
    await updateAccountProfile(activeAccount.id, {
      name: nextName,
      handle: nextHandle,
      bio: nextBio,
      favoriteSchool: nextSchool,
      avatarColor: editColor,
    });
    if (cloudUser) {
      try {
        await updateCloudProfile({
          name: nextName,
          handle: nextHandle,
          bio: nextBio,
          favoriteSchool: nextSchool,
          avatarColor: editColor,
        });
        setCloudUser((prev) =>
          prev
            ? {
                ...prev,
                name: nextName,
                handle: (nextHandle.startsWith('@') ? nextHandle : `@${nextHandle}`).toLowerCase(),
              }
            : prev
        );
        setMsg('Perfil atualizado localmente e no diretório online (Supabase).');
      } catch (error) {
        setErr(error instanceof Error ? error.message : String(error));
        await onReloadAccountData();
        return;
      }
    } else {
      setMsg('Perfil atualizado.');
    }
    await onReloadAccountData();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!newName.trim()) {
      setErr('Informe o nome do perfil.');
      return;
    }
    await onCreateAccount(newName, newEmail, newPass, newHandle, newBio);
    setNewName('');
    setNewHandle('');
    setNewEmail('');
    setNewPass('');
    setNewBio('');
    setMsg('Novo perfil criado e ativado.');
  };

  const handleAcceptShare = async (share: SharedChartRecord) => {
    await acceptSharedChart(share.id, activeAccount.id);
    await onReloadAccountData();
    setMsg(`Mapa "${share.chartInput.name}" salvo na sua memória de mapas!`);
  };

  const handleDeleteShare = async (shareId: string) => {
    await deleteSharedChart(shareId);
    await onReloadAccountData();
  };

  const handleExportBackup = async () => {
    const payload = await exportAccountBackup(activeAccount.id);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    triggerFileDownload(blob, `TWK-Backup-${activeAccount.name.replace(/[^a-z0-9]/gi, '_')}.twk.json`);
    setMsg('Backup completo do perfil exportado (mapas, estrelas fixas, partes e configurações).');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AccountBackupPayload;
      const res = await importAccountBackup(activeAccount.id, parsed);
      await onReloadAccountData();
      setMsg(`Backup importado: ${res.chartsCount} mapas e ${res.starsCount} estrelas fixas restaurados.`);
    } catch (error) {
      setErr(`Erro ao restaurar backup: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      if (backupInputRef.current) backupInputRef.current.value = '';
    }
  };

  const initials = (name: string) =>
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() ?? '')
      .join('');

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="twk-card rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden text-xs shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--twk-border)]">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-[#0b0e14] text-xs shrink-0"
              style={{ backgroundColor: activeAccount.avatarColor || '#d4a853' }}
            >
              {initials(activeAccount.name)}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[var(--twk-gold)]">
                {activeAccount.name} <span className="font-mono-deg font-normal text-xs text-[var(--twk-text-muted)]">{activeAccount.handle}</span>
              </h3>
              <div className="text-[11px] text-[var(--twk-text-muted)]">
                {activeAccount.bio || 'Perfil pessoal TWK'} · {savedCharts.length} mapas salvos offline
              </div>
            </div>
          </div>
          <button onClick={onClose} className="text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] cursor-pointer">
            ✕
          </button>
        </div>

        {/* Sub-nav */}
        <div className="flex border-b border-[var(--twk-border)] px-4 pt-2 gap-1 overflow-x-auto">
          {[
            ['charts', `Memória de Mapas (${savedCharts.length})`],
            ['shared', `Compartilhados (${incomingShares.length}${unreadCount > 0 ? ` · ${unreadCount} novo` : ''})`],
            ['directory', 'Buscar Perfis'],
            ['accounts', `Meus Perfis (${accounts.length})`],
            ['backup', 'Backup & Sync'],
          ].map(([id, lbl]) => (
            <button
              key={id}
              onClick={() => setSection(id as AccountModalSection)}
              className={`px-3 py-1.5 rounded-t border-b-2 text-xs font-medium cursor-pointer whitespace-nowrap ${
                section === id
                  ? 'border-[var(--twk-gold)] text-[var(--twk-gold)] bg-[var(--twk-surface-2)]'
                  : 'border-transparent text-[var(--twk-text-muted)]'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {msg && <div className="p-2 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">{msg}</div>}
          {err && <div className="p-2 rounded bg-rose-500/15 border border-rose-500/35 text-rose-300">{err}</div>}

          {/* SECTION 1: SAVED CHARTS */}
          {section === 'charts' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  placeholder="Buscar por nome, local ou nota..."
                  value={chartSearch}
                  onChange={(e) => setChartSearch(e.target.value)}
                  className="flex-1 min-w-48 px-2.5 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)]"
                />
                <select
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)]"
                >
                  <option value="all">Todas categorias</option>
                  <option value="natal">Natal</option>
                  <option value="horary">Horária</option>
                  <option value="electional">Eletiva</option>
                  <option value="mundane">Mundana</option>
                  <option value="return">Revolução</option>
                </select>
                <button
                  onClick={() => {
                    onClose();
                    onOpenReceiveShare();
                  }}
                  className="px-2.5 py-1.5 rounded border border-[var(--twk-gold)]/50 text-[var(--twk-gold)] hover:bg-[var(--twk-gold-soft)] cursor-pointer font-medium"
                >
                  + Receber Código TWK1
                </button>
              </div>

              {filteredCharts.length === 0 ? (
                <div className="twk-panel rounded-lg p-6 text-center text-[var(--twk-text-muted)]">
                  Nenhum mapa encontrado neste perfil.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {filteredCharts.map((rec) => (
                    <div key={rec.id} className="twk-panel rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold flex flex-wrap items-center gap-1.5">
                          {rec.input.name}
                          <span className="px-1.5 py-0.5 rounded bg-[var(--twk-surface-3)] text-[10px] uppercase text-[var(--twk-text-muted)]">
                            {rec.input.category}
                          </span>
                          {rec.input.roddenRating && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono-deg">
                              Rodden {rec.input.roddenRating}
                            </span>
                          )}
                          {rec.sharedBy && (
                            <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 text-[10px]">
                              de {rec.sharedBy}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--twk-text-muted)] font-mono-deg">
                          {String(rec.input.day).padStart(2, '0')}/{String(rec.input.month).padStart(2, '0')}/{rec.input.year}{' '}
                          {String(rec.input.hour).padStart(2, '0')}:{String(rec.input.minute).padStart(2, '0')} · {rec.input.locationName}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            onOpenChart(rec);
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold cursor-pointer"
                        >
                          Abrir
                        </button>
                        <button
                          onClick={() => {
                            onOpenAsBiWheel(rec.input, rec.input.name);
                            onClose();
                          }}
                          className="px-2 py-1 rounded border border-[var(--twk-border)] hover:border-sky-400 text-sky-400 cursor-pointer"
                        >
                          Bi-Roda
                        </button>
                        <button
                          onClick={() => {
                            onClose();
                            onShareChart(rec.input);
                          }}
                          className="px-2 py-1 rounded border border-[var(--twk-border)] hover:border-[var(--twk-gold)] text-[var(--twk-gold)] cursor-pointer"
                          title="Compartilhar este mapa com outro perfil ou código TWK1"
                        >
                          Compartilhar
                        </button>
                        <button
                          onClick={() => onDeleteChart(rec.id)}
                          className="px-2 py-1 rounded text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                          title="Excluir mapa"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SECTION 2: INCOMING SHARED CHARTS */}
          {section === 'shared' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-[11px] text-[var(--twk-text-muted)]">
                  Mapas enviados para <strong>{activeAccount.name} ({activeAccount.handle})</strong> por outros perfis.
                </div>
                <button
                  onClick={() => {
                    onClose();
                    onOpenReceiveShare();
                  }}
                  className="px-3 py-1.5 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold cursor-pointer"
                >
                  Importar Código TWK1 / Arquivo
                </button>
              </div>

              {incomingShares.length === 0 ? (
                <div className="twk-panel rounded-lg p-6 text-center text-[var(--twk-text-muted)]">
                  Nenhum mapa recebido ainda. Outros perfis podem enviar mapas diretamente para o seu perfil ou via código portátil <code>TWK1:...</code>.
                </div>
              ) : (
                <div className="space-y-2">
                  {incomingShares.map((s) => (
                    <div
                      key={s.id}
                      className={`twk-panel rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 ${
                        !s.accepted ? 'border-l-2 border-l-[var(--twk-gold)]' : ''
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="font-semibold flex items-center gap-2">
                          {s.chartInput.name}
                          {!s.accepted && (
                            <span className="px-1.5 py-0.5 rounded bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] text-[10px]">
                              Novo
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--twk-text-muted)]">
                          De <strong>{s.fromName}</strong> ({s.fromHandle}) ·{' '}
                          {new Date(s.sharedAt).toLocaleString('pt-BR')}
                        </div>
                        {s.message && (
                          <div className="text-[11px] italic text-[var(--twk-text)]">"{s.message}"</div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {!s.accepted && (
                          <button
                            onClick={() => handleAcceptShare(s)}
                            className="px-2.5 py-1 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold cursor-pointer"
                          >
                            Salvar na Minha Conta
                          </button>
                        )}
                        <button
                          onClick={() => {
                            onOpenChartInput(s.chartInput);
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded border border-[var(--twk-border)] hover:border-[var(--twk-gold)] cursor-pointer"
                        >
                          Abrir
                        </button>
                        <button
                          onClick={() => handleDeleteShare(s.id)}
                          className="px-2 py-1 rounded text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SECTION 2.5: SEARCH PROFILES DIRECTORY */}
          {section === 'directory' && (() => {
            const qNorm = dirQuery.trim().toLowerCase().replace(/^@+/, '');
            const localProfiles: PublicProfileSummary[] = accounts.map((acc) => ({
              id: acc.id,
              name: acc.name,
              handle: acc.handle || '@astrologo',
              bio: acc.bio || '',
              avatarColor: acc.avatarColor || '#d4a853',
              favoriteSchool: acc.favoriteSchool || '',
              createdAt: acc.createdAt,
              source: 'local',
            }));

            const cloudHandles = new Set(dirCloudProfiles.map((p) => p.handle.toLowerCase()));
            const cloudIds = new Set(dirCloudProfiles.map((p) => p.id));

            const matchesQuery = (p: PublicProfileSummary) => {
              if (!qNorm) return true;
              return (
                p.handle.toLowerCase().includes(qNorm) ||
                p.name.toLowerCase().includes(qNorm) ||
                p.favoriteSchool.toLowerCase().includes(qNorm) ||
                p.bio.toLowerCase().includes(qNorm)
              );
            };

            const filteredLocal = localProfiles.filter(matchesQuery);
            const mergedList: Array<PublicProfileSummary & { alsoLocal?: boolean; localAccount?: AccountProfile }> = [];

            if (dirScope === 'all' || dirScope === 'cloud') {
              for (const cp of dirCloudProfiles) {
                const matchLocal = accounts.find(
                  (a) => a.cloudUserId === cp.id || a.handle?.toLowerCase() === cp.handle.toLowerCase()
                );
                mergedList.push({ ...cp, alsoLocal: Boolean(matchLocal), localAccount: matchLocal });
              }
            }

            if (dirScope === 'all' || dirScope === 'local') {
              for (const lp of filteredLocal) {
                const localAcc = accounts.find((a) => a.id === lp.id);
                const alreadyInCloud =
                  dirScope === 'all' &&
                  ((localAcc?.cloudUserId && cloudIds.has(localAcc.cloudUserId)) ||
                    cloudHandles.has(lp.handle.toLowerCase()));
                if (!alreadyInCloud) {
                  mergedList.push({ ...lp, localAccount: localAcc });
                }
              }
            }

            return (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-52">
                    <input
                      type="text"
                      autoFocus
                      placeholder="Buscar por @handle, nome ou escola (ex: @angelo, Lilly)..."
                      value={dirQuery}
                      onChange={(e) => setDirQuery(e.target.value)}
                      className="w-full pl-3 pr-7 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)]"
                    />
                    {dirQuery && (
                      <button
                        type="button"
                        onClick={() => setDirQuery('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] cursor-pointer"
                        title="Limpar busca"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDirRefreshTick((v) => v + 1)}
                    className="px-2.5 py-1.5 rounded border border-[var(--twk-border)] bg-[var(--twk-surface-2)] hover:border-[var(--twk-gold)] cursor-pointer"
                    title="Atualizar lista de perfis"
                  >
                    Atualizar
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {(
                      [
                        ['all', 'Todos'],
                        ['cloud', `Online (${dirCloudProfiles.length})`],
                        ['local', `Neste Dispositivo (${filteredLocal.length})`],
                      ] as Array<['all' | 'cloud' | 'local', string]>
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setDirScope(id)}
                        className={`px-2.5 py-1 rounded text-[11px] cursor-pointer ${
                          dirScope === id
                            ? 'bg-[var(--twk-gold)] text-[#0b0e14] font-semibold'
                            : 'bg-[var(--twk-surface-2)] text-[var(--twk-text-muted)] hover:text-[var(--twk-text)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="text-[11px] text-[var(--twk-text-muted)]">
                    {dirStatus === 'loading'
                      ? 'Buscando contas online...'
                      : `${mergedList.length} perfil(is) encontrado(s)`}
                  </div>
                </div>

                {/* Cloud Auth Status Banner */}
                {dirStatus === 'not_authenticated' && (
                  <div className="p-2.5 rounded-lg bg-sky-500/12 border border-sky-500/35 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] text-sky-300">
                      Entre na sua conta Supabase para listar e pesquisar todos os perfis e <code>@handles</code> criados online no TWK.
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('backup')}
                      className="px-2.5 py-1 rounded bg-sky-500 text-[#0b0e14] font-semibold cursor-pointer"
                    >
                      Entrar no Supabase
                    </button>
                  </div>
                )}

                {dirStatus === 'not_configured' && (
                  <div className="p-2.5 rounded-lg bg-amber-500/12 border border-amber-500/35 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] text-amber-300">
                      Modo offline local: configure o Supabase para buscar contas criadas por outros usuários na nuvem.
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('backup')}
                      className="px-2.5 py-1 rounded border border-amber-500/50 text-amber-300 font-semibold cursor-pointer"
                    >
                      Configurar Supabase
                    </button>
                  </div>
                )}

                {dirStatus === 'error' && dirError && (
                  <div className="p-2 rounded bg-rose-500/15 border border-rose-500/35 text-rose-300 text-[11px]">
                    {dirError}
                  </div>
                )}

                {mergedList.length === 0 ? (
                  <div className="twk-panel rounded-lg p-6 text-center text-[var(--twk-text-muted)]">
                    {dirStatus === 'loading'
                      ? 'Carregando diretório de perfis...'
                      : dirQuery.trim()
                        ? `Nenhum perfil encontrado para "${dirQuery.trim()}".`
                        : 'Nenhum perfil cadastrado ainda.'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {mergedList.map((profile) => {
                      const isSelf =
                        (profile.source === 'cloud' && cloudUser?.userId === profile.id) ||
                        (profile.source === 'local' && profile.id === activeAccount.id) ||
                        profile.localAccount?.id === activeAccount.id;
                      const formattedDate = profile.createdAt
                        ? new Date(profile.createdAt).toLocaleDateString('pt-BR')
                        : '';
                      return (
                        <div
                          key={`${profile.source}-${profile.id}`}
                          className={`twk-panel rounded-lg p-3 flex flex-wrap items-center justify-between gap-3 ${
                            isSelf ? 'border-[var(--twk-gold)]/55' : ''
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <div
                              className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-[#0b0e14] text-xs shrink-0 mt-0.5"
                              style={{ backgroundColor: profile.avatarColor || '#d4a853' }}
                            >
                              {initials(profile.name)}
                            </div>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-[var(--twk-text)]">{profile.name}</span>
                                <span className="font-mono-deg text-[11px] font-medium text-[var(--twk-gold)]">
                                  {profile.handle}
                                </span>
                                {isSelf && (
                                  <span className="px-1.5 py-0.5 rounded bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] text-[10px]">
                                    Você
                                  </span>
                                )}
                                {profile.source === 'cloud' ? (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px]">
                                    {profile.alsoLocal ? 'Online + Local' : 'Online'}
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.5 rounded bg-[var(--twk-surface-3)] text-[var(--twk-text-muted)] text-[10px]">
                                    Local
                                  </span>
                                )}
                              </div>
                              {profile.bio && (
                                <div className="text-[11px] text-[var(--twk-text)]/85 truncate">
                                  {profile.bio}
                                </div>
                              )}
                              <div className="text-[10.5px] text-[var(--twk-text-muted)] flex flex-wrap gap-x-2">
                                {profile.favoriteSchool && <span>Escola: {profile.favoriteSchool}</span>}
                                {formattedDate && <span>· Membro desde {formattedDate}</span>}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleCopyHandle(profile.handle)}
                              className="px-2 py-1 rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] hover:border-[var(--twk-gold)] text-[11px] cursor-pointer font-mono-deg"
                              title="Copiar @handle"
                            >
                              {copiedHandle === profile.handle ? 'Copiado!' : 'Copiar @'}
                            </button>

                            {!isSelf && profile.source === 'cloud' && onShareToHandle && (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onShareToHandle(profile.handle);
                                }}
                                className="px-2.5 py-1 rounded bg-sky-500 text-[#0b0e14] font-semibold text-[11px] cursor-pointer hover:opacity-90"
                                title={`Enviar o mapa aberto para ${profile.handle}`}
                              >
                                Enviar Mapa
                              </button>
                            )}

                            {profile.localAccount && profile.localAccount.id !== activeAccount.id && (
                              <button
                                type="button"
                                onClick={() => handleSelectAccount(profile.localAccount!)}
                                className="px-2.5 py-1 rounded bg-[var(--twk-surface-3)] hover:bg-[var(--twk-gold)] hover:text-[#0b0e14] text-[11px] cursor-pointer"
                              >
                                Entrar
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* SECTION 3: PROFILES & ACCOUNTS */}
          {section === 'accounts' && (
            <div className="space-y-4">
              {/* Edit Current Profile */}
              <form onSubmit={handleSaveProfile} className="twk-panel rounded-lg p-3 space-y-2">
                <div className="font-semibold text-[var(--twk-gold)]">Editar Meu Perfil Ativo</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Nome"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="px-2.5 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)]"
                  />
                  <input
                    type="text"
                    placeholder="@handle"
                    value={editHandle}
                    onChange={(e) => setEditHandle(e.target.value)}
                    className="px-2.5 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] font-mono-deg"
                  />
                  <input
                    type="text"
                    placeholder="Escola favorita (ex: Bonatti / Lilly)"
                    value={editSchool}
                    onChange={(e) => setEditSchool(e.target.value)}
                    className="px-2.5 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)]"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Bio curta"
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)]"
                />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-[var(--twk-text-muted)]">Cor do avatar:</span>
                    {AVATAR_PALETTE.map((col) => (
                      <button
                        type="button"
                        key={col}
                        onClick={() => setEditColor(col)}
                        className={`w-5 h-5 rounded-full cursor-pointer border-2 ${
                          editColor === col ? 'border-white scale-110' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: col }}
                      />
                    ))}
                  </div>
                  <button type="submit" className="px-3 py-1 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold cursor-pointer">
                    Salvar Perfil
                  </button>
                </div>
              </form>

              {/* List All Profiles */}
              <div className="space-y-2">
                <div className="text-[11px] uppercase tracking-wider text-[var(--twk-text-muted)]">
                  Perfis Neste Dispositivo
                </div>
                {accounts.map((acc) => (
                  <div
                    key={acc.id}
                    className={`twk-panel rounded-lg p-3 flex items-center justify-between ${
                      acc.id === activeAccount.id ? 'border-[var(--twk-gold)]' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-[#0b0e14] text-[11px]"
                        style={{ backgroundColor: acc.avatarColor || '#d4a853' }}
                      >
                        {initials(acc.name)}
                      </div>
                      <div>
                        <div className="font-semibold flex items-center gap-2">
                          {acc.name} <span className="font-mono-deg font-normal text-[11px] text-[var(--twk-text-muted)]">{acc.handle}</span>
                          {acc.id === activeAccount.id && (
                            <span className="px-1.5 py-0.5 rounded bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] text-[10px]">
                              Ativo
                            </span>
                          )}
                          {acc.passwordHash && (
                            <span className="text-[10px] text-[var(--twk-text-muted)]">🔒</span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--twk-text-muted)]">{acc.bio || acc.email || 'Perfil local'}</div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {acc.id !== activeAccount.id && (
                        <>
                          <button
                            onClick={() => handleSelectAccount(acc)}
                            className="px-2.5 py-1 rounded bg-[var(--twk-surface-3)] hover:bg-[var(--twk-gold)] hover:text-[#0b0e14] cursor-pointer"
                          >
                            Entrar
                          </button>
                          <button
                            onClick={() => onDeleteAccount(acc.id)}
                            className="px-2 py-1 rounded text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                          >
                            Excluir
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {unlockTarget && (
                <form onSubmit={handleUnlockSubmit} className="twk-panel rounded-lg p-3 border border-[var(--twk-gold)] space-y-2">
                  <div className="font-semibold">Desbloquear perfil "{unlockTarget.name}"</div>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      placeholder="Digite a senha ou PIN"
                      value={unlockPass}
                      onChange={(e) => setUnlockPass(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)]"
                    />
                    <button type="submit" className="px-3 py-1.5 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold cursor-pointer">
                      Desbloquear
                    </button>
                  </div>
                </form>
              )}

              {/* Create New Profile */}
              <form onSubmit={handleCreate} className="twk-panel rounded-lg p-3 space-y-2">
                <div className="font-semibold text-[var(--twk-gold)]">+ Criar Novo Perfil de Usuário</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Nome (ex: Angelo)"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="px-2.5 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)]"
                  />
                  <input
                    type="text"
                    placeholder="@handle (opcional, ex: @angelo)"
                    value={newHandle}
                    onChange={(e) => setNewHandle(e.target.value)}
                    className="px-2.5 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] font-mono-deg"
                  />
                  <input
                    type="email"
                    placeholder="E-mail (opcional)"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="px-2.5 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)]"
                  />
                  <input
                    type="password"
                    placeholder="Senha / PIN (opcional)"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    className="px-2.5 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)]"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Bio curta (opcional)"
                  value={newBio}
                  onChange={(e) => setNewBio(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)]"
                />
                <button type="submit" className="px-3 py-1.5 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold cursor-pointer">
                  Criar Perfil
                </button>
              </form>
            </div>
          )}

          {/* SECTION 4: BACKUP & CLOUD SYNC (SUPABASE) */}
          {section === 'backup' && (
            <div className="space-y-4">
              {/* Supabase Cloud Auth & Sync Card */}
              <div className="twk-panel rounded-lg p-4 space-y-3 border border-[var(--twk-gold)]/35">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[var(--twk-gold)]">
                      Sincronização na Nuvem & Contas Online (Supabase)
                    </div>
                    <div className="text-[11px] text-[var(--twk-text-muted)]">
                      Sincroniza seus mapas, tabela de Estrelas Fixas, partes árabes e compartilhamentos por <code>@handle</code> entre todos os dispositivos.
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                      cloudUser
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : sbConfigured
                          ? 'bg-sky-500/20 text-sky-300'
                          : 'bg-[var(--twk-surface-3)] text-[var(--twk-text-muted)]'
                    }`}
                  >
                    {cloudUser
                      ? `Conectado (${cloudUser.handle})`
                      : sbConfigured
                        ? 'Supabase Pronto'
                        : 'Offline Local'}
                  </span>
                </div>

                {/* Runtime config form if not hardcoded via GitHub Secrets / .env */}
                {!isSupabaseEnvProvided() && (
                  <details open={!sbConfigured} className="rounded bg-[var(--twk-surface)] p-2.5 border border-[var(--twk-border)]">
                    <summary className="cursor-pointer font-medium text-[11px]">
                      Configurar Projeto Supabase (URL & Chave Anon)
                    </summary>
                    <form onSubmit={handleSaveSupabaseConfig} className="mt-2 space-y-2">
                      <input
                        type="url"
                        placeholder="https://SEU-PROJETO.supabase.co"
                        value={sbUrl}
                        onChange={(e) => setSbUrl(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] font-mono-deg text-[11px]"
                      />
                      <input
                        type="password"
                        placeholder="Chave pública anon (eyJ... ou sb_publishable_...)"
                        value={sbKey}
                        onChange={(e) => setSbKey(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] font-mono-deg text-[11px]"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold cursor-pointer"
                      >
                        Salvar Conexão Supabase
                      </button>
                    </form>
                  </details>
                )}

                {sbConfigured && !cloudUser && (
                  <form onSubmit={handleCloudAuth} className="space-y-2 pt-1">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setAuthMode('login')}
                        className={`px-2.5 py-1 rounded text-[11px] cursor-pointer ${
                          authMode === 'login'
                            ? 'bg-[var(--twk-gold)] text-[#0b0e14] font-semibold'
                            : 'bg-[var(--twk-surface)] text-[var(--twk-text-muted)]'
                        }`}
                      >
                        Entrar na Nuvem
                      </button>
                      <button
                        type="button"
                        onClick={() => setAuthMode('signup')}
                        className={`px-2.5 py-1 rounded text-[11px] cursor-pointer ${
                          authMode === 'signup'
                            ? 'bg-[var(--twk-gold)] text-[#0b0e14] font-semibold'
                            : 'bg-[var(--twk-surface)] text-[var(--twk-text-muted)]'
                        }`}
                      >
                        Criar Conta Online
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="email"
                        required
                        placeholder="E-mail"
                        value={cloudEmail}
                        onChange={(e) => setCloudEmail(e.target.value)}
                        className="px-2.5 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)]"
                      />
                      <input
                        type="password"
                        required
                        minLength={6}
                        placeholder="Senha (mín. 6 caracteres)"
                        value={cloudPassword}
                        onChange={(e) => setCloudPassword(e.target.value)}
                        className="px-2.5 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)]"
                      />
                      {authMode === 'signup' && (
                        <>
                          <input
                            type="text"
                            placeholder="Seu nome"
                            value={cloudName}
                            onChange={(e) => setCloudName(e.target.value)}
                            className="px-2.5 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)]"
                          />
                          <input
                            type="text"
                            placeholder="@handle único (ex: @angelo)"
                            value={cloudHandle}
                            onChange={(e) => setCloudHandle(e.target.value)}
                            className="px-2.5 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] font-mono-deg"
                          />
                        </>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={cloudBusy}
                      className="px-4 py-1.5 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {cloudBusy ? 'Conectando...' : authMode === 'signup' ? 'Cadastrar & Conectar' : 'Entrar'}
                    </button>
                  </form>
                )}

                {sbConfigured && cloudUser && (
                  <div className="space-y-2 pt-1">
                    <div className="text-[11px]">
                      Logado como <strong>{cloudUser.name}</strong> (<span className="font-mono-deg text-[var(--twk-gold)]">{cloudUser.handle}</span> · {cloudUser.email})
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        disabled={cloudBusy}
                        onClick={handleCloudSync}
                        className="px-4 py-1.5 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {cloudBusy ? 'Sincronizando...' : 'Sincronizar Agora (↑↓)'}
                      </button>
                      <button
                        onClick={handleCloudLogout}
                        className="px-3 py-1.5 rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] hover:border-rose-400 text-rose-300 cursor-pointer"
                      >
                        Desconectar
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="twk-panel rounded-lg p-4 space-y-2">
                <div className="font-semibold text-[var(--twk-gold)]">
                  Backup Offline Manual (Windows, Linux, Apple, Android)
                </div>
                <p className="text-[11px] text-[var(--twk-text-muted)]">
                  Exporte toda a memória deste perfil (mapas salvos, tabela manual de estrelas fixas, partes customizadas e preferências) em um arquivo <code className="font-mono-deg">.twk.json</code>.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    onClick={handleExportBackup}
                    className="px-3 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-gold)]/50 text-[var(--twk-gold)] font-semibold cursor-pointer hover:bg-[var(--twk-gold-soft)]"
                  >
                    Exportar Backup (.twk.json)
                  </button>
                  <input
                    ref={backupInputRef}
                    type="file"
                    accept=".json,.twk.json"
                    onChange={handleImportBackup}
                    className="hidden"
                  />
                  <button
                    onClick={() => backupInputRef.current?.click()}
                    className="px-3 py-1.5 rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] hover:border-[var(--twk-gold)] cursor-pointer"
                  >
                    Importar Backup
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
