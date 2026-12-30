import React, { useEffect, useMemo, useState } from 'react';
import { BookMarked, Layers, Plus, Save, Search, X } from 'lucide-react';
import {
  HISTORICAL_DATABASE,
  HISTORICAL_SUBCATEGORY_LABELS,
  type HistoricalChartEntry,
  type HistoricalKind,
  type HistoricalSubcategory,
} from '../data/historicalDatabase';
import type { ChartInput } from '../engine/types';

interface HistoricalDatabaseModalProps {
  onClose: () => void;
  onOpenNewTab: (input: ChartInput) => void;
  onOverlayCompare: (input: ChartInput, label: string) => void;
  onSaveToAccount: (input: ChartInput) => Promise<void>;
}

export const HistoricalDatabaseModal: React.FC<HistoricalDatabaseModalProps> = ({
  onClose,
  onOpenNewTab,
  onOverlayCompare,
  onSaveToAccount,
}) => {
  const [kindFilter, setKindFilter] = useState<'all' | HistoricalKind>('all');
  const [subFilter, setSubFilter] = useState<'all' | HistoricalSubcategory>('all');
  const [query, setQuery] = useState('');
  const [savedId, setSavedId] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return HISTORICAL_DATABASE.filter((entry) => {
      if (kindFilter !== 'all' && entry.kind !== kindFilter) return false;
      if (subFilter !== 'all' && entry.subcategory !== subFilter) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.subtitle.toLowerCase().includes(q) ||
        entry.era.toLowerCase().includes(q) ||
        entry.input.locationName.toLowerCase().includes(q) ||
        entry.sourceNote.toLowerCase().includes(q)
      );
    });
  }, [kindFilter, subFilter, query]);

  const personalitiesCount = HISTORICAL_DATABASE.filter((x) => x.kind === 'personality').length;
  const eventsCount = HISTORICAL_DATABASE.filter((x) => x.kind === 'event').length;

  const handleSave = async (entry: HistoricalChartEntry) => {
    await onSaveToAccount(entry.input);
    setSavedId(entry.id);
    setTimeout(() => setSavedId((cur) => (cur === entry.id ? null : cur)), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="twk-card rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-[var(--twk-gold)]/35">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--twk-border)] flex items-center justify-between gap-3 shrink-0 bg-[var(--twk-surface)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--twk-gold-soft)] border border-[var(--twk-gold)]/40 flex items-center justify-center text-[var(--twk-gold)] shrink-0">
              <BookMarked className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-semibold text-base text-[var(--twk-gold)] truncate">
                Acervo Histórico — Personalidades & Grandes Eventos (Offline)
              </h2>
              <p className="text-[11px] text-[var(--twk-text-muted)]">
                {personalitiesCount} personalidades famosas e {eventsCount} eventos históricos documentados (Rodden AA/A/B · Juliano e Gregoriano)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] hover:bg-[var(--twk-surface-2)] cursor-pointer shrink-0"
            title="Fechar (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Filters */}
        <div className="px-5 py-3 border-b border-[var(--twk-border-subtle)] bg-[var(--twk-surface-2)]/60 space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[var(--twk-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar personalidade, evento, cidade ou século (ex.: Lilly, Einstein, Senna, Independência, Apollo...)"
                className="w-full pl-9 pr-8 py-1.5 rounded-lg bg-[var(--twk-surface)] border border-[var(--twk-border)] focus:border-[var(--twk-gold)] outline-none text-xs"
              />
              {query && (
                <button
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center bg-[var(--twk-surface)] border border-[var(--twk-border)] rounded-lg p-0.5 text-[11px]">
              {(
                [
                  ['all', `Todos (${HISTORICAL_DATABASE.length})`],
                  ['personality', `Personalidades (${personalitiesCount})`],
                  ['event', `Eventos (${eventsCount})`],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  onClick={() => {
                    setKindFilter(k);
                    setSubFilter('all');
                  }}
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                    kindFilter === k
                      ? 'bg-[var(--twk-gold)] text-[#0b0e14] font-semibold'
                      : 'text-[var(--twk-text-muted)] hover:text-[var(--twk-text)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {/* Subcategory Chips */}
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            <button
              onClick={() => setSubFilter('all')}
              className={`px-2.5 py-0.5 rounded-full border cursor-pointer ${
                subFilter === 'all'
                  ? 'border-[var(--twk-gold)] bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] font-semibold'
                  : 'border-[var(--twk-border)] bg-[var(--twk-surface)] text-[var(--twk-text-muted)] hover:text-[var(--twk-text)]'
              }`}
            >
              Todas as áreas
            </button>
            {(Object.keys(HISTORICAL_SUBCATEGORY_LABELS) as HistoricalSubcategory[]).map((sub) => (
              <button
                key={sub}
                onClick={() => setSubFilter(sub)}
                className={`px-2.5 py-0.5 rounded-full border cursor-pointer ${
                  subFilter === sub
                    ? 'border-[var(--twk-gold)] bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] font-semibold'
                    : 'border-[var(--twk-border)] bg-[var(--twk-surface)] text-[var(--twk-text-muted)] hover:text-[var(--twk-text)]'
                }`}
              >
                {HISTORICAL_SUBCATEGORY_LABELS[sub]}
              </button>
            ))}
          </div>
        </div>

        {/* Grid of Historical Entries */}
        <div className="flex-1 overflow-y-auto p-5">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-xs text-[var(--twk-text-muted)]">
              Nenhum registro encontrado para “{query}”.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filtered.map((entry) => {
                const inp = entry.input;
                const p2 = (n: number) => String(n).padStart(2, '0');
                const dateStr = `${p2(inp.day)}/${p2(inp.month)}/${inp.year} ${p2(inp.hour)}:${p2(inp.minute)}`;
                return (
                  <div
                    key={entry.id}
                    className="twk-panel rounded-xl p-3.5 border border-[var(--twk-border-subtle)] hover:border-[var(--twk-gold)]/55 transition-colors flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-[var(--twk-text)] flex items-center gap-1.5 flex-wrap">
                            <span>{entry.title}</span>
                            <span
                              className={`text-[9.5px] px-1.5 py-0.2 rounded font-semibold ${
                                entry.kind === 'personality'
                                  ? 'bg-[var(--twk-gold-soft)] text-[var(--twk-gold)]'
                                  : 'bg-sky-500/15 text-sky-300'
                              }`}
                            >
                              {entry.kind === 'personality' ? 'Personalidade' : 'Evento'}
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--twk-text-muted)]">{entry.subtitle}</div>
                        </div>
                        <span
                          className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-mono-deg text-[10px] font-bold shrink-0"
                          title="Classificação Rodden de confiabilidade do horário"
                        >
                          {entry.roddenRating}
                        </span>
                      </div>

                      <div className="font-mono-deg text-[11px] text-[var(--twk-gold)]/90">
                        {dateStr} {inp.calendar === 'julian' ? '(Juliano)' : ''} · {inp.locationName}
                      </div>
                      <div className="text-[10.5px] text-[var(--twk-text-muted)] italic">
                        {entry.sourceNote}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--twk-border-subtle)]">
                      <button
                        onClick={() => {
                          onOpenNewTab(entry.input);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold text-[11px] flex items-center gap-1 cursor-pointer hover:opacity-90"
                      >
                        <Plus className="w-3 h-3" />
                        Abrir em Aba
                      </button>
                      <button
                        onClick={() => {
                          onOverlayCompare(entry.input, entry.title);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded border border-sky-500/45 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                        title="Sobrepor no mapa atual para comparar (Sinastria / Bi-Roda)"
                      >
                        <Layers className="w-3 h-3" />
                        Comparar
                      </button>
                      <button
                        onClick={() => handleSave(entry)}
                        className="px-2 py-1 rounded border border-[var(--twk-border)] bg-[var(--twk-surface)] hover:border-[var(--twk-gold)] text-[11px] text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)] flex items-center gap-1 cursor-pointer"
                      >
                        <Save className="w-3 h-3" />
                        {savedId === entry.id ? '✓ Salvo!' : 'Salvar'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
