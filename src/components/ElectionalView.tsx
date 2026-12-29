import React, { useState } from 'react';
import { scanElectionalWindows } from '../engine/elections';
import type {
  ArabicPartDefinition,
  ChartInput,
  ChartSettings,
  ElectionCandidate,
  ElectionCriteria,
  FixedStarEntry,
} from '../engine/types';

interface ElectionalViewProps {
  baseInput: ChartInput;
  settings: ChartSettings;
  fixedStars: FixedStarEntry[];
  customParts: ArabicPartDefinition[];
  onOpenChart: (input: ChartInput) => void;
}

export const ElectionalView: React.FC<ElectionalViewProps> = ({
  baseInput,
  settings,
  fixedStars,
  customParts,
  onOpenChart,
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const nextWeekIso = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(nextWeekIso);
  const [stepHours, setStepHours] = useState(2);
  const [moonNotVoc, setMoonNotVoc] = useState(true);
  const [moonWaxing, setMoonWaxing] = useState(false);
  const [moonNotCombust, setMoonNotCombust] = useState(true);
  const [moonNotViaCombusta, setMoonNotViaCombusta] = useState(true);
  const [ascRulerDig, setAscRulerDig] = useState(false);
  const [ascRulerDirect, setAscRulerDirect] = useState(true);
  const [beneficAngles, setBeneficAngles] = useState(false);
  const [maleficNoAngles, setMaleficNoAngles] = useState(true);
  const [moonBenefic, setMoonBenefic] = useState(false);
  const [starFilter, setStarFilter] = useState('');

  const [results, setResults] = useState<ElectionCandidate[]>([]);
  const [scanning, setScanning] = useState(false);
  const [hasScanned, setHasScanned] = useState(false);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setScanning(true);
    try {
      const criteria: ElectionCriteria = {
        startDateIso: `${startDate}T00:00:00Z`,
        endDateIso: `${endDate}T23:59:59Z`,
        stepHours,
        latitude: baseInput.latitude,
        longitude: baseInput.longitude,
        utcOffsetHours: baseInput.utcOffsetHours,
        locationName: baseInput.locationName,
        moonNotVoidOfCourse: moonNotVoc,
        moonWaxingOnly: moonWaxing,
        moonNotCombust: moonNotCombust,
        moonNotViaCombusta: moonNotViaCombusta,
        ascRulerDignified: ascRulerDig,
        ascRulerNotRetrograde: ascRulerDirect,
        beneficInAngles: beneficAngles,
        maleficNotInAngles: maleficNoAngles,
        moonApplyingBenefic: moonBenefic,
        requireFixedStarName: starFilter,
      };
      const found = await scanElectionalWindows(criteria, settings, fixedStars, customParts, 35);
      setResults(found);
      setHasScanned(true);
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4">
      <div>
        <h2 className="text-base font-semibold text-[var(--twk-gold)]">
          Buscador de Eleições Tradicionais (Offline)
        </h2>
        <p className="text-xs text-[var(--twk-text-muted)]">
          Varre efemérides localmente para encontrar janelas eletivas ideais em <strong>{baseInput.locationName}</strong> segundo regras clássicas da Lua, Regente do Ascendente, Ângulos e Estrelas Fixas.
        </p>
      </div>

      <form onSubmit={handleScan} className="twk-card rounded-lg p-4 space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <label className="text-[11px] text-[var(--twk-text-muted)]">
            Data Inicial
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full mt-1 px-2.5 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
            />
          </label>
          <label className="text-[11px] text-[var(--twk-text-muted)]">
            Data Final
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full mt-1 px-2.5 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
            />
          </label>
          <label className="text-[11px] text-[var(--twk-text-muted)]">
            Intervalo de Varredura
            <select
              value={stepHours}
              onChange={(e) => setStepHours(Number(e.target.value))}
              className="w-full mt-1 px-2.5 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
            >
              <option value={1}>A cada 1 hora</option>
              <option value={2}>A cada 2 horas</option>
              <option value={4}>A cada 4 horas</option>
              <option value={6}>A cada 6 horas</option>
              <option value={12}>A cada 12 horas</option>
            </select>
          </label>
          <label className="text-[11px] text-[var(--twk-text-muted)]">
            Exigir Estrela Fixa em Conjunção (opcional)
            <select
              value={starFilter}
              onChange={(e) => setStarFilter(e.target.value)}
              className="w-full mt-1 px-2.5 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
            >
              <option value="">Qualquer (não exigir)</option>
              {fixedStars.map((s) => (
                <option key={s.id} value={s.nome}>★ {s.nome} ({s.posicao})</option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
          {[
            ['Lua não Fora de Curso', moonNotVoc, setMoonNotVoc],
            ['Lua Crescente apenas', moonWaxing, setMoonWaxing],
            ['Lua não Combusta / Sob Raios', moonNotCombust, setMoonNotCombust],
            ['Lua fora da Via Combusta', moonNotViaCombusta, setMoonNotViaCombusta],
            ['Regente do ASC dignificado', ascRulerDig, setAscRulerDig],
            ['Regente do ASC direto', ascRulerDirect, setAscRulerDirect],
            ['Benéfico (♃/♀) nos Ângulos', beneficAngles, setBeneficAngles],
            ['Sem Maléfico (♂/♄) nos Ângulos', maleficNoAngles, setMaleficNoAngles],
            ['Lua aplicando a Benéfico', moonBenefic, setMoonBenefic],
          ].map(([label, checked, setter]) => (
            <label key={label as string} className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={checked as boolean}
                onChange={(e) => (setter as (v: boolean) => void)(e.target.checked)}
              />
              <span>{label as string}</span>
            </label>
          ))}
        </div>

        <button
          type="submit"
          disabled={scanning}
          className="px-4 py-2 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold text-xs cursor-pointer disabled:opacity-50"
        >
          {scanning ? 'Calculando efemérides...' : 'Buscar Janelas Eletivas'}
        </button>
      </form>

      {/* Results */}
      {hasScanned && (
        <div className="space-y-2">
          <div className="text-xs font-semibold">
            Melhores Janelas Encontradas ({results.length})
          </div>
          {results.length === 0 ? (
            <div className="twk-panel rounded-lg p-4 text-xs text-[var(--twk-text-muted)]">
              Nenhum momento atendeu a todos os critérios rígidos neste intervalo. Tente relaxar 1 ou 2 filtros ou ampliar as datas.
            </div>
          ) : (
            <div className="space-y-2">
              {results.map((c, idx) => (
                <div key={idx} className="twk-card rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] font-mono-deg font-bold">
                        Score {c.score}
                      </span>
                      <span className="font-semibold font-mono-deg">
                        {String(c.input.day).padStart(2, '0')}/{String(c.input.month).padStart(2, '0')}/{c.input.year}{' '}
                        {String(c.input.hour).padStart(2, '0')}:{String(c.input.minute).padStart(2, '0')}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {c.summary.map((s, i) => (
                        <span key={i} className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10.5px]">
                          {s}
                        </span>
                      ))}
                      {c.warnings.map((w, i) => (
                        <span key={i} className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10.5px]">
                          {w}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={() => onOpenChart(c.input)}
                    className="px-3 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-gold)]/50 text-[var(--twk-gold)] hover:bg-[var(--twk-gold)] hover:text-[#0b0e14] transition-colors cursor-pointer font-medium"
                  >
                    Abrir Mapa
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
