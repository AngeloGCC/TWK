import React, { useMemo, useRef, useState } from 'react';
import { DEFAULT_FIXED_STARS } from '../engine/constants';
import { formatFixedStarPosition, formatOrb, parseZodiacString } from '../engine/math';
import type { CalculatedChart, ChartSettings, FixedStarEntry } from '../engine/types';
import {
  fixedStarsToCsv,
  fixedStarsToXlsxBuffer,
  parseFixedStarsCsv,
  parseFixedStarsXlsx,
  triggerFileDownload,
} from '../storage/fixedStarsIO';

interface FixedStarsManagerProps {
  stars: FixedStarEntry[];
  chart: CalculatedChart;
  settings: ChartSettings;
  onUpdateSettings: (patch: Partial<ChartSettings>) => void;
  onSaveStar: (star: FixedStarEntry) => Promise<void>;
  onDeleteStar: (starId: string) => Promise<void>;
  onReplaceAllStars: (stars: FixedStarEntry[]) => Promise<void>;
}

export const FixedStarsManager: React.FC<FixedStarsManagerProps> = ({
  stars,
  chart,
  settings,
  onUpdateSettings,
  onSaveStar,
  onDeleteStar,
  onReplaceAllStars,
}) => {
  const [search, setSearch] = useState('');
  const [onlyConjoined, setOnlyConjoined] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');

  // Add new star form state (Exact 5 columns requested by user)
  const [nome, setNome] = useState('');
  const [starId, setStarId] = useState('');
  const [constelacao, setConstelacao] = useState('');
  const [posicao, setPosicao] = useState('');
  const [grauDeOrbe, setGrauDeOrbe] = useState('2.0');

  // Inline edit state
  const [editDraft, setEditDraft] = useState<FixedStarEntry | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const conjMap = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const c of chart.fixedStarConjunctions) {
      const list = m.get(c.star.id) ?? [];
      list.push(`${c.targetGlyph} ${c.targetLabel} (${formatOrb(c.orb)})`);
      m.set(c.star.id, list);
    }
    return m;
  }, [chart.fixedStarConjunctions]);

  const filteredStars = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stars.filter((s) => {
      if (onlyConjoined && !conjMap.has(s.id)) return false;
      if (!q) return true;
      return (
        s.nome.toLowerCase().includes(q) ||
        s.starId.toLowerCase().includes(q) ||
        s.constelacao.toLowerCase().includes(q) ||
        s.posicao.toLowerCase().includes(q)
      );
    });
  }, [stars, search, onlyConjoined, conjMap]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    if (!nome.trim()) {
      setErrorMsg('Informe o Nome da estrela fixa.');
      return;
    }
    const lon = parseZodiacString(posicao);
    if (lon === null) {
      setErrorMsg("Posição inválida. Use o formato como \"Ari 1°17'\", \"Leo 29°50'\" ou \"Tou 26°32'\".");
      return;
    }
    const orb = Number(grauDeOrbe.replace(',', '.'));
    if (!Number.isFinite(orb) || orb <= 0 || orb > 15) {
      setErrorMsg('Grau de Orbe deve ser um número positivo (ex: 1.5 ou 2.5).');
      return;
    }

    await onSaveStar({
      id: `fs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nome: nome.trim(),
      starId: starId.trim() || '★',
      constelacao: constelacao.trim() || '—',
      posicao: formatFixedStarPosition(lon),
      grauDeOrbe: orb,
    });

    setNome('');
    setStarId('');
    setConstelacao('');
    setPosicao('');
    setGrauDeOrbe('1.5');
    setStatusMsg('Estrela adicionada à tabela e recalculada no mapa.');
  };

  const handleCommitEdit = async () => {
    if (!editDraft) return;
    setErrorMsg(null);
    const lon = parseZodiacString(editDraft.posicao);
    if (lon === null) {
      setErrorMsg("Posição inválida na edição. Ex: \"Ari 1°17'\".");
      return;
    }
    await onSaveStar({
      ...editDraft,
      posicao: formatFixedStarPosition(lon),
      grauDeOrbe: Number(editDraft.grauDeOrbe) || 1.5,
    });
    setEditingId(null);
    setEditDraft(null);
    setStatusMsg('Estrela atualizada.');
  };

  const handleExportCsv = () => {
    const csv = fixedStarsToCsv(stars, ',');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    triggerFileDownload(blob, 'TWK-Estrelas-Fixas.csv');
    setStatusMsg(`Exportadas ${stars.length} estrelas em CSV.`);
  };

  const handleExportXlsx = async () => {
    const buffer = await fixedStarsToXlsxBuffer(stars);
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    triggerFileDownload(blob, 'TWK-Estrelas-Fixas.xlsx');
    setStatusMsg(`Exportadas ${stars.length} estrelas em XLSX (Excel).`);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      let imported: FixedStarEntry[] = [];
      if (file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.xls')) {
        const buf = await file.arrayBuffer();
        imported = await parseFixedStarsXlsx(buf);
      } else {
        const text = await file.text();
        imported = parseFixedStarsCsv(text);
      }

      if (imported.length === 0) {
        setErrorMsg('Nenhuma estrela válida encontrada no arquivo. Verifique as colunas: Nome, Id, Constelação, Posição, Grau de Orbe.');
        return;
      }

      if (importMode === 'replace') {
        await onReplaceAllStars(imported);
        setStatusMsg(`Tabela substituída com ${imported.length} estrelas importadas de ${file.name}.`);
      } else {
        const merged = [...stars, ...imported];
        await onReplaceAllStars(merged);
        setStatusMsg(`${imported.length} estrelas adicionadas de ${file.name}.`);
      }
    } catch (err) {
      setErrorMsg(`Erro ao importar arquivo: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="h-full flex flex-col p-4 gap-3 overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold flex items-center gap-2">
            <span className="text-[var(--twk-gold)]">★</span> Tabela de Estrelas Fixas (Manual · CSV / XLSX)
          </h2>
          <p className="text-xs text-[var(--twk-text-muted)]">
            As estrelas são marcadas no mapa automaticamente quando formam conjunção (dentro do seu <strong>Grau de Orbe</strong> individual) com planetas, cúspides, partes árabes ou nodos.
          </p>
        </div>

        {/* Import / Export Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={importMode}
            onChange={(e) => setImportMode(e.target.value as 'merge' | 'replace')}
            className="px-2 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-xs"
            title="Modo de importação"
          >
            <option value="merge">Importar: Mesclar</option>
            <option value="replace">Importar: Substituir tudo</option>
          </select>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold text-xs cursor-pointer hover:opacity-90"
          >
            Importar CSV / XLSX
          </button>
          <button
            onClick={handleExportCsv}
            className="px-3 py-1.5 rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] hover:border-[var(--twk-gold)] text-xs cursor-pointer"
          >
            Exportar CSV
          </button>
          <button
            onClick={handleExportXlsx}
            className="px-3 py-1.5 rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] hover:border-[var(--twk-gold)] text-xs cursor-pointer"
          >
            Exportar XLSX
          </button>
        </div>
      </div>

      {/* Wheel visibility & Precession controls */}
      <div className="twk-panel rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.showFixedStarsInConjunction}
              onChange={(e) => onUpdateSettings({ showFixedStarsInConjunction: e.target.checked })}
            />
            Marcar estrelas em conjunção no mapa
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.showAllFixedStars}
              onChange={(e) => onUpdateSettings({ showAllFixedStars: e.target.checked })}
            />
            Exibir todas as estrelas no anel externo
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.applyFixedStarPrecession}
              onChange={(e) => onUpdateSettings({ applyFixedStarPrecession: e.target.checked })}
            />
            Aplicar precessão automática (época base:
            <input
              type="number"
              value={settings.fixedStarEpochYear}
              onChange={(e) => onUpdateSettings({ fixedStarEpochYear: Number(e.target.value) || 2026 })}
              className="w-16 px-1.5 py-0.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] font-mono-deg text-center"
            />
            )
          </label>
        </div>

        <button
          onClick={() => onReplaceAllStars(DEFAULT_FIXED_STARS)}
          className="text-[11px] text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] underline cursor-pointer"
        >
          Restaurar catálogo padrão ({DEFAULT_FIXED_STARS.length} estrelas)
        </button>
      </div>

      {/* Status / Error banner */}
      {statusMsg && (
        <div className="px-3 py-1.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="px-3 py-1.5 rounded bg-rose-500/15 border border-rose-500/35 text-rose-300 text-xs">
          {errorMsg}
        </div>
      )}

      {/* Manual Add Row Form (Exact 5 columns) */}
      <form onSubmit={handleAdd} className="twk-card rounded-lg p-3 grid grid-cols-2 md:grid-cols-6 gap-2 items-end">
        <label className="text-[11px] text-[var(--twk-text-muted)]">
          Nome
          <input
            type="text"
            placeholder="Ex: Regulus"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className="w-full mt-1 px-2.5 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-xs text-[var(--twk-text)]"
          />
        </label>
        <label className="text-[11px] text-[var(--twk-text-muted)]">
          Id (letra grega / nº)
          <input
            type="text"
            placeholder="Ex: α, beta, 16"
            value={starId}
            onChange={(e) => setStarId(e.target.value)}
            className="w-full mt-1 px-2.5 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-xs text-[var(--twk-text)]"
          />
        </label>
        <label className="text-[11px] text-[var(--twk-text-muted)]">
          Constelação
          <input
            type="text"
            placeholder="Ex: Leo"
            value={constelacao}
            onChange={(e) => setConstelacao(e.target.value)}
            className="w-full mt-1 px-2.5 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-xs text-[var(--twk-text)]"
          />
        </label>
        <label className="text-[11px] text-[var(--twk-text-muted)]">
          Posição (Ex: Ari 1°17')
          <input
            type="text"
            placeholder="Ari 1°17'"
            value={posicao}
            onChange={(e) => setPosicao(e.target.value)}
            className="w-full mt-1 px-2.5 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-xs text-[var(--twk-text)] font-mono-deg"
          />
        </label>
        <label className="text-[11px] text-[var(--twk-text-muted)]">
          Grau de Orbe (°)
          <input
            type="number"
            step="0.1"
            min="0.1"
            max="10"
            value={grauDeOrbe}
            onChange={(e) => setGrauDeOrbe(e.target.value)}
            className="w-full mt-1 px-2.5 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-xs text-[var(--twk-text)] font-mono-deg"
          />
        </label>
        <button
          type="submit"
          className="py-1.5 px-3 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold text-xs cursor-pointer hover:opacity-90 h-[34px]"
        >
          + Adicionar Estrela
        </button>
      </form>

      {/* Filter Bar */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          <input
            type="text"
            placeholder="Filtrar por nome, id, constelação ou posição..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-72 px-2.5 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] text-xs"
          />
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyConjoined}
              onChange={(e) => setOnlyConjoined(e.target.checked)}
            />
            Somente em conjunção no mapa atual ({conjMap.size})
          </label>
        </div>
        <span className="text-[var(--twk-text-muted)]">{filteredStars.length} de {stars.length} estrelas</span>
      </div>

      {/* Main Editable Table */}
      <div className="flex-1 overflow-auto twk-card rounded-lg">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-[var(--twk-surface-2)] z-10 border-b border-[var(--twk-border)]">
            <tr className="text-[var(--twk-gold)]">
              <th className="text-left py-2 px-3">Nome</th>
              <th className="text-left py-2 px-2">Id</th>
              <th className="text-left py-2 px-2">Constelação</th>
              <th className="text-left py-2 px-2">Posição</th>
              <th className="text-center py-2 px-2">Grau de Orbe</th>
              <th className="text-left py-2 px-2">Conjunções no Mapa Atual</th>
              <th className="text-right py-2 px-3">Ações</th>
            </tr>
          </thead>
          <tbody>
            {filteredStars.map((s) => {
              const isEditing = editingId === s.id && editDraft;
              const activeConjs = conjMap.get(s.id) ?? [];

              return (
                <tr
                  key={s.id}
                  className={`border-b border-[var(--twk-border-subtle)] hover:bg-[var(--twk-surface-2)]/70 ${
                    activeConjs.length > 0 ? 'bg-[var(--twk-gold-soft)]/50' : ''
                  }`}
                >
                  <td className="py-1.5 px-3 font-medium">
                    {isEditing ? (
                      <input
                        value={editDraft.nome}
                        onChange={(e) => setEditDraft({ ...editDraft, nome: e.target.value })}
                        className="w-full px-1.5 py-0.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)]"
                      />
                    ) : (
                      <span className={activeConjs.length > 0 ? 'text-[var(--twk-gold)] font-semibold' : ''}>
                        {activeConjs.length > 0 ? '★ ' : ''}{s.nome}
                      </span>
                    )}
                  </td>
                  <td className="py-1.5 px-2 font-mono-deg">
                    {isEditing ? (
                      <input
                        value={editDraft.starId}
                        onChange={(e) => setEditDraft({ ...editDraft, starId: e.target.value })}
                        className="w-16 px-1.5 py-0.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)]"
                      />
                    ) : (
                      s.starId
                    )}
                  </td>
                  <td className="py-1.5 px-2">
                    {isEditing ? (
                      <input
                        value={editDraft.constelacao}
                        onChange={(e) => setEditDraft({ ...editDraft, constelacao: e.target.value })}
                        className="w-full px-1.5 py-0.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)]"
                      />
                    ) : (
                      s.constelacao
                    )}
                  </td>
                  <td className="py-1.5 px-2 font-mono-deg">
                    {isEditing ? (
                      <input
                        value={editDraft.posicao}
                        onChange={(e) => setEditDraft({ ...editDraft, posicao: e.target.value })}
                        className="w-28 px-1.5 py-0.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)]"
                      />
                    ) : (
                      s.posicao
                    )}
                  </td>
                  <td className="py-1.5 px-2 text-center font-mono-deg">
                    {isEditing ? (
                      <input
                        type="number"
                        step="0.1"
                        value={editDraft.grauDeOrbe}
                        onChange={(e) => setEditDraft({ ...editDraft, grauDeOrbe: Number(e.target.value) })}
                        className="w-16 px-1.5 py-0.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] text-center"
                      />
                    ) : (
                      `${s.grauDeOrbe.toFixed(1)}°`
                    )}
                  </td>
                  <td className="py-1.5 px-2 text-[11px]">
                    {activeConjs.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {activeConjs.map((lbl, idx) => (
                          <span key={idx} className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-medium">
                            ☌ {lbl}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[var(--twk-text-muted)]">—</span>
                    )}
                  </td>
                  <td className="py-1.5 px-3 text-right whitespace-nowrap space-x-2">
                    {isEditing ? (
                      <>
                        <button onClick={handleCommitEdit} className="text-emerald-400 hover:underline cursor-pointer">
                          Salvar
                        </button>
                        <button
                          onClick={() => {
                            setEditingId(null);
                            setEditDraft(null);
                          }}
                          className="text-[var(--twk-text-muted)] hover:underline cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => {
                            setEditingId(s.id);
                            setEditDraft({ ...s });
                          }}
                          className="text-sky-400 hover:underline cursor-pointer"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() => onDeleteStar(s.id)}
                          className="text-rose-400 hover:underline cursor-pointer"
                        >
                          Excluir
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
