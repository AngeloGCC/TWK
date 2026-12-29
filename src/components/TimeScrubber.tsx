import React, { useEffect, useState } from 'react';
import type { ChartInput } from '../engine/types';

interface TimeScrubberProps {
  input: ChartInput;
  onChangeTime: (updated: ChartInput) => void;
}

type StepUnit = 'min1' | 'min4' | 'min15' | 'hour1' | 'day1' | 'day7' | 'month1' | 'year1';

const STEP_LABELS: Record<StepUnit, string> = {
  min1: '1 min',
  min4: '4 min (~1° MC)',
  min15: '15 min',
  hour1: '1 hora',
  day1: '1 dia',
  day7: '7 dias',
  month1: '1 mês',
  year1: '1 ano',
};

function shiftChartInput(input: ChartInput, unit: StepUnit, direction: 1 | -1): ChartInput {
  const d = new Date(
    Date.UTC(input.year, input.month - 1, input.day, input.hour, input.minute, input.second)
  );

  switch (unit) {
    case 'min1':
      d.setUTCMinutes(d.getUTCMinutes() + direction);
      break;
    case 'min4':
      d.setUTCMinutes(d.getUTCMinutes() + 4 * direction);
      break;
    case 'min15':
      d.setUTCMinutes(d.getUTCMinutes() + 15 * direction);
      break;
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

export const TimeScrubber: React.FC<TimeScrubberProps> = ({ input, onChangeTime }) => {
  const [unit, setUnit] = useState<StepUnit>('hour1');
  const [playing, setPlaying] = useState(false);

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

  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-t border-[var(--twk-border)] bg-[var(--twk-surface)] text-xs shrink-0">
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] mr-1">
          Animar / Retificar:
        </span>
        <button
          onClick={() => onChangeTime(shiftChartInput(input, unit, -1))}
          className="px-2.5 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] hover:border-[var(--twk-gold)] cursor-pointer font-mono-deg"
          title="Recuar"
        >
          ◀ −
        </button>
        <button
          onClick={() => setPlaying((p) => !p)}
          className={`px-2.5 py-1 rounded border cursor-pointer font-medium ${
            playing
              ? 'bg-[var(--twk-gold)] text-[#0b0e14] border-[var(--twk-gold)]'
              : 'bg-[var(--twk-surface-2)] border-[var(--twk-border)] hover:border-[var(--twk-gold)]'
          }`}
        >
          {playing ? '⏸ Pausar' : '▶ Animar'}
        </button>
        <button
          onClick={() => onChangeTime(shiftChartInput(input, unit, 1))}
          className="px-2.5 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] hover:border-[var(--twk-gold)] cursor-pointer font-mono-deg"
          title="Avançar"
        >
          + ▶
        </button>

        <select
          value={unit}
          onChange={(e) => setUnit(e.target.value as StepUnit)}
          className="ml-1 px-2 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-xs"
        >
          {(Object.keys(STEP_LABELS) as StepUnit[]).map((u) => (
            <option key={u} value={u}>{STEP_LABELS[u]}</option>
          ))}
        </select>

        <button
          onClick={jumpToNow}
          className="ml-1 px-2.5 py-1 rounded bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] border border-[var(--twk-gold)]/40 hover:bg-[var(--twk-gold)] hover:text-[#0b0e14] cursor-pointer font-medium"
          title="Ajustar para o instante atual (Horária)"
        >
          Agora
        </button>
      </div>

      <div className="font-mono-deg text-[11px] text-[var(--twk-text-muted)]">
        {String(input.day).padStart(2, '0')}/{String(input.month).padStart(2, '0')}/{input.year}{' '}
        {String(input.hour).padStart(2, '0')}:{String(input.minute).padStart(2, '0')}:{String(input.second).padStart(2, '0')}{' '}
        (UTC{input.utcOffsetHours >= 0 ? '+' : ''}{input.utcOffsetHours}) · {input.locationName}
      </div>
    </div>
  );
};
