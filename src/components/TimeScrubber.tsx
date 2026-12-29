import React, { useEffect, useState } from 'react';
import type { ChartInput } from '../engine/types';

interface TimeScrubberProps {
  input: ChartInput;
  onChangeTime: (updated: ChartInput) => void;
  onSaveTime?: () => Promise<void>;
}

export type StepUnit =
  | 'sec10'
  | 'min1'
  | 'min4'
  | 'min15'
  | 'hour1'
  | 'day1'
  | 'day7'
  | 'month1'
  | 'year1';

const STEP_LABELS: Record<StepUnit, string> = {
  sec10: '10 seg',
  min1: '1 min (Retif.)',
  min4: '4 min (~1° MC)',
  min15: '15 min',
  hour1: '1 hora',
  day1: '1 dia',
  day7: '7 dias',
  month1: '1 mês',
  year1: '1 ano',
};

export function shiftChartMinutes(input: ChartInput, deltaMinutes: number): ChartInput {
  const d = new Date(
    Date.UTC(input.year, input.month - 1, input.day, input.hour, input.minute, input.second)
  );
  d.setUTCMinutes(d.getUTCMinutes() + deltaMinutes);
  return {
    ...input,
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
  };
}

export function shiftChartSeconds(input: ChartInput, deltaSeconds: number): ChartInput {
  const d = new Date(
    Date.UTC(input.year, input.month - 1, input.day, input.hour, input.minute, input.second)
  );
  d.setUTCSeconds(d.getUTCSeconds() + deltaSeconds);
  return {
    ...input,
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
  };
}

export function shiftChartInput(input: ChartInput, unit: StepUnit, direction: 1 | -1): ChartInput {
  if (unit === 'sec10') return shiftChartSeconds(input, 10 * direction);
  if (unit === 'min1') return shiftChartMinutes(input, 1 * direction);
  if (unit === 'min4') return shiftChartMinutes(input, 4 * direction);
  if (unit === 'min15') return shiftChartMinutes(input, 15 * direction);

  const d = new Date(
    Date.UTC(input.year, input.month - 1, input.day, input.hour, input.minute, input.second)
  );

  switch (unit) {
    case 'hour1':
      d.setUTCHours(d.getUTCHours() + direction);
      break;
    case 'day1':
      d.setUTCDate(d.getUTCDate() + direction);
      break;
    case 'day7':
      d.setUTCDate(d.getUTCDate() + 7 * direction);
      break;
    case 'month1':
      d.setUTCMonth(d.getUTCMonth() + direction);
      break;
    case 'year1':
      d.setUTCFullYear(d.getUTCFullYear() + direction);
      break;
  }

  return {
    ...input,
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
  };
}

export const TimeScrubber: React.FC<TimeScrubberProps> = ({
  input,
  onChangeTime,
  onSaveTime,
}) => {
  const [unit, setUnit] = useState<StepUnit>('min1');
  const [playing, setPlaying] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      onChangeTime(shiftChartInput(input, unit, 1));
    }, 350);
    return () => clearInterval(id);
  }, [playing, unit, input, onChangeTime]);

  const jumpToNow = () => {
    setPlaying(false);
    const now = new Date();
    const offset = -now.getTimezoneOffset() / 60;
    onChangeTime({
      ...input,
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
      hour: now.getHours(),
      minute: now.getMinutes(),
      second: now.getSeconds(),
      utcOffsetHours: offset,
    });
  };

  const handleSave = async () => {
    if (!onSaveTime) return;
    await onSaveTime();
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 2000);
  };

  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-t border-[var(--twk-border)] bg-[var(--twk-surface)] text-xs shrink-0">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] mr-0.5">
          Retificar:
        </span>

        {/* Direct 1-click minute nudges */}
        <button
          onClick={() => onChangeTime(shiftChartMinutes(input, -5))}
          className="px-2 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] hover:border-[var(--twk-gold)] cursor-pointer font-mono-deg text-[11px]"
          title="Recuar 5 minutos"
        >
          −5m
        </button>
        <button
          onClick={() => onChangeTime(shiftChartMinutes(input, -1))}
          className="px-2 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-gold)]/45 text-[var(--twk-gold)] hover:bg-[var(--twk-gold-soft)] cursor-pointer font-mono-deg font-semibold text-[11px]"
          title="Recuar 1 minuto"
        >
          −1m
        </button>
        <button
          onClick={() => onChangeTime(shiftChartMinutes(input, 1))}
          className="px-2 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-gold)]/45 text-[var(--twk-gold)] hover:bg-[var(--twk-gold-soft)] cursor-pointer font-mono-deg font-semibold text-[11px]"
          title="Avançar 1 minuto"
        >
          +1m
        </button>
        <button
          onClick={() => onChangeTime(shiftChartMinutes(input, 5))}
          className="px-2 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] hover:border-[var(--twk-gold)] cursor-pointer font-mono-deg text-[11px]"
          title="Avançar 5 minutos"
        >
          +5m
        </button>

        <span className="mx-0.5 text-[var(--twk-border)]">|</span>

        {/* Step / Animate controls */}
        <button
          onClick={() => onChangeTime(shiftChartInput(input, unit, -1))}
          className="px-2 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] hover:border-[var(--twk-gold)] cursor-pointer font-mono-deg"
          title="Recuar passo selecionado"
        >
          ◀
        </button>
        <button
          onClick={() => setPlaying((p) => !p)}
          className={`px-2 py-1 rounded border cursor-pointer font-medium ${
            playing
              ? 'bg-[var(--twk-gold)] text-[#0b0e14] border-[var(--twk-gold)]'
              : 'bg-[var(--twk-surface-2)] border-[var(--twk-border)] hover:border-[var(--twk-gold)]'
          }`}
        >
          {playing ? '⏸' : '▶'}
        </button>
        <button
          onClick={() => onChangeTime(shiftChartInput(input, unit, 1))}
          className="px-2 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] hover:border-[var(--twk-gold)] cursor-pointer font-mono-deg"
          title="Avançar passo selecionado"
        >
          ▶
        </button>

        <select
          value={unit}
          onChange={(e) => setUnit(e.target.value as StepUnit)}
          className="px-2 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-xs"
        >
          {(Object.keys(STEP_LABELS) as StepUnit[]).map((u) => (
            <option key={u} value={u}>{STEP_LABELS[u]}</option>
          ))}
        </select>

        <button
          onClick={jumpToNow}
          className="px-2 py-1 rounded bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] border border-[var(--twk-gold)]/40 hover:bg-[var(--twk-gold)] hover:text-[#0b0e14] cursor-pointer font-medium"
          title="Ajustar para o instante atual"
        >
          Agora
        </button>

        {onSaveTime && (
          <button
            onClick={handleSave}
            className="px-2 py-1 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 cursor-pointer font-medium text-[11px]"
            title="Salvar hora retificada na conta"
          >
            {savedFlash ? '✓ Salvo!' : 'Salvar Hora'}
          </button>
        )}
      </div>

      <div className="font-mono-deg text-[11px] text-[var(--twk-text-muted)]">
        {String(input.day).padStart(2, '0')}/{String(input.month).padStart(2, '0')}/{input.year}{' '}
        <strong className="text-[var(--twk-text)]">
          {String(input.hour).padStart(2, '0')}:{String(input.minute).padStart(2, '0')}:{String(input.second).padStart(2, '0')}
        </strong>{' '}
        (UTC{input.utcOffsetHours >= 0 ? '+' : ''}{input.utcOffsetHours}) · {input.locationName}
      </div>
    </div>
  );
};
