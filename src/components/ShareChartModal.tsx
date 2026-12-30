import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AccountProfile, ChartInput } from '../engine/types';
import {
  decodeChartShareCode,
  encodeChartShareCode,
  shareChartToLocalProfile,
  type PortableSharedChartPayload,
} from '../storage/db';
import { triggerFileDownload } from '../storage/fixedStarsIO';
import {
  getCloudSession,
  searchCloudProfiles,
  sendChartToCloudHandle,
  type PublicProfileSummary,
} from '../storage/supabaseSync';

interface ShareChartModalProps {
  activeAccount: AccountProfile;
  accounts: AccountProfile[];
  chartInput: ChartInput;
  initialMode?: 'send' | 'receive';
  initialRecipientHandle?: string;
  onClose: () => void;
  onImportReceivedChart: (payload: PortableSharedChartPayload, saveToAccount: boolean) => Promise<void>;
}

export const ShareChartModal: React.FC<ShareChartModalProps> = ({
  activeAccount,
  accounts,
  chartInput,
  initialMode = 'send',
  initialRecipientHandle = '',
  onClose,
  onImportReceivedChart,
}) => {
  const [mode, setMode] = useState<'send' | 'receive'>(initialMode);
  const [message, setMessage] = useState('');
  const [targetAccountId, setTargetAccountId] = useState<string>(
    accounts.find((a) => a.id !== activeAccount.id)?.id ?? ''
  );
  const [receiveCode, setReceiveCode] = useState('');
  const [previewPayload, setPreviewPayload] = useState<PortableSharedChartPayload | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cloudHandleTarget, setCloudHandleTarget] = useState(initialRecipientHandle);
  const [cloudConnected, setCloudConnected] = useState(false);
  const [cloudUserId, setCloudUserId] = useState<string | null>(null);
  const [sendingCloud, setSendingCloud] = useState(false);
  const [showProfilePicker, setShowProfilePicker] = useState(false);
  const [pickerResults, setPickerResults] = useState<PublicProfileSummary[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    getCloudSession()
      .then((u) => {
        setCloudConnected(Boolean(u));
        setCloudUserId(u?.userId ?? null);
      })
      .catch(() => {
        setCloudConnected(false);
        setCloudUserId(null);
      });
  }, []);

  useEffect(() => {
    if (!showProfilePicker || !cloudConnected) return;
    let cancelled = false;
    setPickerLoading(true);
    const timer = window.setTimeout(() => {
      searchCloudProfiles(cloudHandleTarget, 30)
        .then((res) => {
          if (cancelled) return;
          setPickerResults(res.profiles);
        })
        .catch(() => {
          if (!cancelled) setPickerResults([]);
        })
        .finally(() => {
          if (!cancelled) setPickerLoading(false);
        });
    }, cloudHandleTarget.trim() ? 200 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [showProfilePicker, cloudConnected, cloudHandleTarget]);

  const handleSendOnlineByHandle = async () => {
    setError(null);
    setStatus(null);
    if (!cloudHandleTarget.trim()) {
      setError('Digite o @handle do destinatário (ex: @maria).');
      return;
    }
    setSendingCloud(true);
    try {
      const res = await sendChartToCloudHandle(cloudHandleTarget, chartInput, message);
      setStatus(`Mapa enviado online via Supabase para ${res.recipientName} (${res.recipientHandle})!`);
      setCloudHandleTarget('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSendingCloud(false);
    }
  };

  const otherAccounts = accounts.filter((a) => a.id !== activeAccount.id);

  const shareCode = useMemo(
    () => encodeChartShareCode(activeAccount, chartInput, message),
    [activeAccount, chartInput, message]
  );

  const handleCopyCode = async () => {
    setError(null);
    try {
      await navigator.clipboard.writeText(shareCode);
      setStatus('Código TWK copiado! Envie para outro usuário por WhatsApp, e-mail ou mensagem.');
    } catch {
      setStatus('Selecione e copie o código manualmente acima.');
    }
  };

  const handleDownloadFile = () => {
    const payload: PortableSharedChartPayload = {
      format: 'twk-share-v1',
      sharedAt: new Date().toISOString(),
      fromName: activeAccount.name,
      fromHandle: activeAccount.handle,
      message: message.trim(),
      chartInput: { ...chartInput, id: undefined },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    triggerFileDownload(blob, `TWK-Mapa-${chartInput.name.replace(/[^a-z0-9]/gi, '_')}.twk-chart.json`);
    setStatus('Arquivo .twk-chart.json exportado para envio direto.');
  };

  const handleSendToLocalProfile = async () => {
    setError(null);
    if (!targetAccountId) {
      setError('Selecione um perfil destinatário.');
      return;
    }
    const target = otherAccounts.find((a) => a.id === targetAccountId);
    await shareChartToLocalProfile(activeAccount, targetAccountId, chartInput, message);
    setStatus(`Mapa enviado para a caixa de entrada de ${target?.name ?? 'destinatário'} (${target?.handle ?? ''})!`);
  };

  const handleParseReceive = (text: string) => {
    setReceiveCode(text);
    setError(null);
    if (!text.trim()) {
      setPreviewPayload(null);
      return;
    }
    try {
      const parsed = decodeChartShareCode(text);
      setPreviewPayload(parsed);
    } catch (e) {
      setPreviewPayload(null);
      setError(e instanceof Error ? e.message : 'Código inválido.');
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    handleParseReceive(text);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleAcceptPreview = async (saveToAccount: boolean) => {
    if (!previewPayload) return;
    await onImportReceivedChart(previewPayload, saveToAccount);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="twk-card rounded-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden text-xs shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--twk-border)]">
          <div>
            <h3 className="text-sm font-semibold text-[var(--twk-gold)]">
              Compartilhar Mapas entre Perfis TWK
            </h3>
            <div className="text-[11px] text-[var(--twk-text-muted)]">
              Seu perfil: <strong>{activeAccount.name}</strong> ({activeAccount.handle})
            </div>
          </div>
          <button onClick={onClose} className="text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] cursor-pointer">
            ✕
          </button>
        </div>

        <div className="flex border-b border-[var(--twk-border)] px-4 pt-2 gap-1">
          <button
            onClick={() => {
              setMode('send');
              setError(null);
              setStatus(null);
            }}
            className={`px-3 py-1.5 rounded-t border-b-2 font-medium cursor-pointer ${
              mode === 'send'
                ? 'border-[var(--twk-gold)] text-[var(--twk-gold)] bg-[var(--twk-surface-2)]'
                : 'border-transparent text-[var(--twk-text-muted)]'
            }`}
          >
            Enviar Mapa Atual
          </button>
          <button
            onClick={() => {
              setMode('receive');
              setError(null);
              setStatus(null);
            }}
            className={`px-3 py-1.5 rounded-t border-b-2 font-medium cursor-pointer ${
              mode === 'receive'
                ? 'border-[var(--twk-gold)] text-[var(--twk-gold)] bg-[var(--twk-surface-2)]'
                : 'border-transparent text-[var(--twk-text-muted)]'
            }`}
          >
            Receber / Importar Mapa
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {status && (
            <div className="p-2 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
              {status}
            </div>
          )}
          {error && (
            <div className="p-2 rounded bg-rose-500/15 border border-rose-500/35 text-rose-300">
              {error}
            </div>
          )}

          {mode === 'send' && (
            <>
              <div className="twk-panel rounded-lg p-3 space-y-1">
                <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">Mapa Selecionado</div>
                <div className="font-semibold text-sm">{chartInput.name}</div>
                <div className="text-[11px] text-[var(--twk-text-muted)] font-mono-deg">
                  {String(chartInput.day).padStart(2, '0')}/{String(chartInput.month).padStart(2, '0')}/{chartInput.year}{' '}
                  {String(chartInput.hour).padStart(2, '0')}:{String(chartInput.minute).padStart(2, '0')} · {chartInput.locationName}
                </div>
              </div>

              <label className="block text-[11px] text-[var(--twk-text-muted)]">
                Mensagem / Comentário Astrológico (opcional)
                <input
                  type="text"
                  placeholder="Ex: Veja o Cronocrator desta Revolução Solar..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full mt-1 px-2.5 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
                />
              </label>

              {/* Online Supabase send by @handle */}
              <div className="twk-panel rounded-lg p-3 space-y-2 border border-sky-500/30">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-sky-400">
                    1. Enviar Online via Supabase (por @handle de outro usuário)
                  </div>
                  {cloudConnected && (
                    <button
                      type="button"
                      onClick={() => setShowProfilePicker((v) => !v)}
                      className="px-2 py-0.5 rounded border border-sky-500/40 text-sky-300 hover:bg-sky-500/15 text-[10.5px] cursor-pointer"
                    >
                      {showProfilePicker ? 'Fechar lista' : 'Procurar perfis'}
                    </button>
                  )}
                </div>
                {cloudConnected ? (
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="@handle do usuário (ex: @joao)"
                        value={cloudHandleTarget}
                        onFocus={() => setShowProfilePicker(true)}
                        onChange={(e) => setCloudHandleTarget(e.target.value)}
                        className="flex-1 px-2.5 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] font-mono-deg"
                      />
                      <button
                        disabled={sendingCloud}
                        onClick={handleSendOnlineByHandle}
                        className="px-3 py-1.5 rounded bg-sky-500 text-[#0b0e14] font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {sendingCloud ? 'Enviando...' : 'Enviar Online'}
                      </button>
                    </div>

                    {showProfilePicker && (
                      <div className="rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] max-h-44 overflow-y-auto divide-y divide-[var(--twk-border-subtle)]">
                        {pickerLoading ? (
                          <div className="p-2.5 text-[11px] text-[var(--twk-text-muted)] text-center">
                            Buscando perfis cadastrados...
                          </div>
                        ) : pickerResults.length === 0 ? (
                          <div className="p-2.5 text-[11px] text-[var(--twk-text-muted)] text-center">
                            Nenhum perfil encontrado.
                          </div>
                        ) : (
                          pickerResults.map((p) => {
                            const isSelf = p.id === cloudUserId;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => {
                                  setCloudHandleTarget(p.handle);
                                  setShowProfilePicker(false);
                                }}
                                className="w-full px-2.5 py-1.5 text-left hover:bg-[var(--twk-surface-2)] flex items-center justify-between gap-2 cursor-pointer"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-[#0b0e14] shrink-0"
                                    style={{ backgroundColor: p.avatarColor || '#d4a853' }}
                                  >
                                    {p.name.slice(0, 2).toUpperCase()}
                                  </span>
                                  <span className="font-medium truncate">{p.name}</span>
                                  <span className="font-mono-deg text-[10.5px] text-[var(--twk-gold)] shrink-0">
                                    {p.handle}
                                  </span>
                                </div>
                                {isSelf && (
                                  <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] shrink-0">
                                    Você
                                  </span>
                                )}
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-[var(--twk-text-muted)]">
                    Conecte sua conta na aba <strong>Perfil → Backup & Sync → Supabase</strong> para enviar mapas online diretamente pelo <code>@handle</code>.
                  </p>
                )}
              </div>

              {/* Direct send to another local profile */}
              <div className="twk-panel rounded-lg p-3 space-y-2">
                <div className="font-semibold text-[var(--twk-gold)]">
                  2. Enviar Direto para Outro Perfil (neste dispositivo)
                </div>
                {otherAccounts.length === 0 ? (
                  <p className="text-[11px] text-[var(--twk-text-muted)]">
                    Crie um segundo perfil na aba <strong>Contas & Perfis</strong> para trocar mapas diretamente aqui, ou use o código portátil abaixo para enviar para outro aparelho.
                  </p>
                ) : (
                  <div className="flex gap-2">
                    <select
                      value={targetAccountId}
                      onChange={(e) => setTargetAccountId(e.target.value)}
                      className="flex-1 px-2 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)]"
                    >
                      {otherAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} ({acc.handle})
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={handleSendToLocalProfile}
                      className="px-3 py-1.5 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold cursor-pointer"
                    >
                      Enviar ao Perfil
                    </button>
                  </div>
                )}
              </div>

              {/* Portable Offline Share Code (Cross-Device) */}
              <div className="twk-panel rounded-lg p-3 space-y-2">
                <div className="font-semibold text-[var(--twk-gold)]">
                  3. Código Portátil Offline (qualquer usuário · Windows / Linux / Apple / Android)
                </div>
                <textarea
                  readOnly
                  rows={3}
                  value={shareCode}
                  className="w-full p-2 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] font-mono-deg text-[10.5px] text-[var(--twk-text-muted)]"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleCopyCode}
                    className="px-3 py-1.5 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold cursor-pointer"
                  >
                    Copiar Código TWK1
                  </button>
                  <button
                    onClick={handleDownloadFile}
                    className="px-3 py-1.5 rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] hover:border-[var(--twk-gold)] cursor-pointer"
                  >
                    Exportar Arquivo (.twk-chart.json)
                  </button>
                </div>
              </div>
            </>
          )}

          {mode === 'receive' && (
            <div className="space-y-3">
              <label className="block text-[11px] text-[var(--twk-text-muted)]">
                Cole aqui um código <code className="font-mono-deg">TWK1:...</code> recebido de outro usuário:
                <textarea
                  rows={4}
                  placeholder="TWK1:eyJmb3JtYXQiOiJ0d2stc2hhcmUtdjEi..."
                  value={receiveCode}
                  onChange={(e) => handleParseReceive(e.target.value)}
                  className="w-full mt-1 p-2 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] font-mono-deg text-[11px] text-[var(--twk-text)]"
                />
              </label>

              <div className="flex items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,.twk-chart.json"
                  onChange={handleFileImport}
                  className="hidden"
                />
                <button
                  onClick={() => fileRef.current?.click()}
                  className="px-3 py-1.5 rounded border border-[var(--twk-border)] bg-[var(--twk-surface-2)] hover:border-[var(--twk-gold)] cursor-pointer"
                >
                  Ou carregar arquivo .twk-chart.json
                </button>
              </div>

              {previewPayload && (
                <div className="twk-panel rounded-lg p-3 border border-[var(--twk-gold)] space-y-2">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)]">
                    Mapa Compartilhado Identificado
                  </div>
                  <div className="font-semibold text-sm">{previewPayload.chartInput.name}</div>
                  <div className="text-[11px] text-[var(--twk-text-muted)]">
                    Enviado por: <strong>{previewPayload.fromName}</strong> ({previewPayload.fromHandle})
                  </div>
                  <div className="text-[11px] font-mono-deg text-[var(--twk-text-muted)]">
                    {String(previewPayload.chartInput.day).padStart(2, '0')}/{String(previewPayload.chartInput.month).padStart(2, '0')}/{previewPayload.chartInput.year}{' '}
                    {String(previewPayload.chartInput.hour).padStart(2, '0')}:{String(previewPayload.chartInput.minute).padStart(2, '0')} · {previewPayload.chartInput.locationName}
                  </div>
                  {previewPayload.message && (
                    <div className="text-[11px] italic border-l-2 border-[var(--twk-gold)] pl-2">
                      "{previewPayload.message}"
                    </div>
                  )}
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => handleAcceptPreview(true)}
                      className="px-3 py-1.5 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold cursor-pointer"
                    >
                      Salvar no Meu Perfil e Abrir
                    </button>
                    <button
                      onClick={() => handleAcceptPreview(false)}
                      className="px-3 py-1.5 rounded border border-[var(--twk-border)] cursor-pointer"
                    >
                      Apenas Visualizar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
