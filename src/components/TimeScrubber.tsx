import React, { useEffect, useRef, useState } from 'react';
import { SIGNS } from '../engine/constants';
import type { CalculatedChart, ChartInput, ZodiacPosition } from '../engine/types';

interface TimeScrubberProps {
  input: ChartInput;
  chart?: CalculatedChart | null;
  onChangeTime: (updated: ChartInput) => void;
  onSaveTime?: () => Promise<void>;
  onSnapshotToNewTab?: (snapshot: ChartInput) => void;
  pauseSignal?: number;
}

export type StepUnit =
  | 'sec1'
  | 'sec10'
  | 'min1'
  | 'min4'
  | 'min15'
  | 'hour1'
  | 'day1'
  | 'day7'
  | 'month1'
  | 'year1';

export type PlaybackSpeed = 1 | 2 | 3 | 5 | 10;

const STEP_LABELS: Record<StepUnit, string> = {
  sec1: '1 seg',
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

const STEP_SECONDS_PER_REAL_SEC: Record<StepUnit, number> = {
  sec1: 1,
  sec10: 10,
  min1: 60,
  min4: 240,
  min15: 900,
  hour1: 3600,
  day1: 86400,
  day7: 7 * 86400,
  month1: 30.4375 * 86400,
  year1: 365.2422 * 86400,
};

const SPEED_OPTIONS: PlaybackSpeed[] = [1, 2, 3, 5, 10];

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
  d.setUTCSeconds(d.getUTCSeconds() + Math.round(deltaSeconds));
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
  if (unit === 'sec1') return shiftChartSeconds(input, 1 * direction);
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

function formatArcsecPos(pos: ZodiacPosition): string {
  const pad2 = (n: number) => String(n).padStart(2, '0');
  return `${pos.deg}°${pad2(pos.min)}'${pad2(pos.sec)}" ${SIGNS[pos.signIndex].glyph}`;
}

function makeWallClockInput(base: ChartInput): ChartInput {
  const now = new Date();
  const offset = -now.getTimezoneOffset() / 60;
  return {
    ...base,
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
    hour: now.getHours(),
    minute: now.getMinutes(),
    second: now.getSeconds(),
    utcOffsetHours: offset,
  };
}

export const TimeScrubber: React.FC<TimeScrubberProps> = ({
  input,
  chart,
  onChangeTime,
  onSaveTime,
  onSnapshotToNewTab,
  pauseSignal = 0,
}) => {
  const [unit, setUnit] = useState<StepUnit>('min1');
  const [liveMode, setLiveMode] = useState(false);
  const [playDirection, setPlayDirection] = useState<-1 | 0 | 1>(0);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [savedFlash, setSavedFlash] = useState(false);
  const [snapshotFlash, setSnapshotFlash] = useState(false);

  const inputRef = useRef(input);
  const onChangeTimeRef = useRef(onChangeTime);
  inputRef.current = input;
  onChangeTimeRef.current = onChangeTime;

  // Pause live clock & animation whenever the user drags a planet on the wheel
  useEffect(() => {
    if (pauseSignal > 0) {
      setLiveMode(false);
      setPlayDirection(0);
    }
  }, [pauseSignal]);

  // Mode 1: Real-time 1-second live clock synced to device time
  useEffect(() => {
    if (!liveMode) return;
    onChangeTimeRef.current(makeWallClockInput(inputRef.current));
    const id = setInterval(() => {
      onChangeTimeRef.current(makeWallClockInput(inputRef.current));
    }, 1000);
    return () => clearInterval(id);
  }, [liveMode]);

  // Mode 2: Smooth animated playback (1x, 2x, 3x, 5x, 10x forward or reverse)
  useEffect(() => {
    if (playDirection === 0 || liveMode) return;

    const secsPerRealSec = STEP_SECONDS_PER_REAL_SEC[unit] * speed;

    // For 1-second base unit, tick cleanly by exact 1-second increments at 1000/speed ms
    if (unit === 'sec1') {
      const intervalMs = Math.max(100, Math.round(1000 / speed));
      const id = setInterval(() => {
        onChangeTimeRef.current(shiftChartSeconds(inputRef.current, playDirection));
      }, intervalMs);
      return () => clearInterval(id);
    }

    // For larger units (>= 10s), run smoothly at 10 FPS (100ms) with fractional accumulation
    const tickMs = 100;
    const stepPerTick = (secsPerRealSec * tickMs) / 1000;
    let carry = 0;

    const id = setInterval(() => {
      carry += stepPerTick * playDirection;
      const wholeSec = carry >= 0 ? Math.floor(carry) : Math.ceil(carry);
      if (wholeSec !== 0) {
        carry -= wholeSec;
        onChangeTimeRef.current(shiftChartSeconds(inputRef.current, wholeSec));
      }
    }, tickMs);

    return () => clearInterval(id);
  }, [playDirection, liveMode, unit, speed]);

  const stopMotion = () => {
    setLiveMode(false);
    setPlayDirection(0);
  };

  const nudgeManual = (updated: ChartInput) => {
    stopMotion();
    onChangeTime(updated);
  };

  const toggleLiveMode = () => {
    setPlayDirection(0);
    setLiveMode((prev) => !prev);
  };

  const togglePlay = (dir: 1 | -1) => {
    setLiveMode(false);
    setPlayDirection((prev) => (prev === dir ? 0 : dir));
  };

  const selectSpeed = (nextSpeed: PlaybackSpeed) => {
    setSpeed(nextSpeed);
    if (liveMode) {
      setLiveMode(false);
      setPlayDirection(1);
    } else if (playDirection === 0) {
      setPlayDirection(1);
    }
  };

  const jumpToNow = () => {
    stopMotion();
    onChangeTime(makeWallClockInput(input));
  };

  const handleSave = async () => {
    if (!onSaveTime) return;
    await onSaveTime();
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 2000);
  };

  const handleSnapshot = () => {
    if (!onSnapshotToNewTab) return;
    const p2 = (n: number) => String(n).padStart(2, '0');
    const stamp = `${p2(input.hour)}:${p2(input.minute)}:${p2(input.second)}`;
    const dateStr = `${p2(input.day)}/${p2(input.month)}/${input.year}`;
    const baseName = input.name.replace(/^Captura\s+\d{2}:\d{2}:\d{2}\s+—\s+/, '');
    const snapshot: ChartInput = {
      ...input,
      id: undefined,
      name: `Captura ${stamp} — ${baseName}`,
      notes: `${input.notes ? input.notes + '\n' : ''}[Instante capturado em ${dateStr} às ${stamp}]`,
    };
    onSnapshotToNewTab(snapshot);
    setSnapshotFlash(true);
    setTimeout(() => setSnapshotFlash(false), 1800);
  };

  const moon = chart?.planets.find((p) => p.id === 'moon');
  const isAnimating = liveMode || playDirection !== 0;

  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-t border-[var(--twk-border)] bg-[var(--twk-surface)] text-xs shrink-0">
      <div className="flex flex-wrap items-center gap-1.5">
        {/* Live 1-Second Real-Time Clock Toggle */}
        <button
          onClick={toggleLiveMode}
          className={`px-2 py-1 rounded border cursor-pointer font-semibold text-[11px] flex items-center gap-1.5 transition-colors ${
            liveMode
              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-[0_0_8px_rgba(52,211,153,0.25)]'
              : 'bg-[var(--twk-surface-2)] border-[var(--twk-border)] text-[var(--twk-text)] hover:border-emerald-400 hover:text-emerald-300'
          }`}
          title="Atualiza o mapa automaticamente a cada 1 segundo em tempo real (ideal para observar Lua e Ascendente ao vivo)"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              liveMode ? 'bg-emerald-400 animate-pulse' : 'bg-[var(--twk-text-muted)]'
            }`}
          />
          <span>{liveMode ? 'Ao Vivo (1s)' : 'Ao Vivo'}</span>
        </button>

        {onSnapshotToNewTab && (
          <button
            onClick={handleSnapshot}
            className={`px-2 py-1 rounded border cursor-pointer font-medium text-[11px] transition-colors ${
              snapshotFlash
                ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                : 'bg-[var(--twk-gold-soft)] border-[var(--twk-gold)]/50 text-[var(--twk-gold)] hover:bg-[var(--twk-gold)] hover:text-[#0b0e14]'
            }`}
            title="Salva o instante exato atual em uma nova aba sem interromper o modo Ao Vivo / animação"
          >
            {snapshotFlash ? '✓ Aba Criada!' : '📸 Capturar Aba'}
          </button>
        )}

        <span className="mx-0.5 text-[var(--twk-border)]">|</span>

        {/* Direct 1-click minute nudges for rectification */}
        <button
          onClick={() => nudgeManual(shiftChartMinutes(input, -5))}
          className="px-1.5 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] hover:border-[var(--twk-gold)] cursor-pointer font-mono-deg text-[11px]"
          title="Recuar 5 minutos"
        >
          −5m
        </button>
        <button
          onClick={() => nudgeManual(shiftChartMinutes(input, -1))}
          className="px-1.5 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-gold)]/45 text-[var(--twk-gold)] hover:bg-[var(--twk-gold-soft)] cursor-pointer font-mono-deg font-semibold text-[11px]"
          title="Recuar 1 minuto"
        >
          −1m
        </button>
        <button
          onClick={() => nudgeManual(shiftChartMinutes(input, 1))}
          className="px-1.5 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-gold)]/45 text-[var(--twk-gold)] hover:bg-[var(--twk-gold-soft)] cursor-pointer font-mono-deg font-semibold text-[11px]"
          title="Avançar 1 minuto"
        >
          +1m
        </button>
        <button
          onClick={() => nudgeManual(shiftChartMinutes(input, 5))}
          className="px-1.5 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] hover:border-[var(--twk-gold)] cursor-pointer font-mono-deg text-[11px]"
          title="Avançar 5 minutos"
        >
          +5m
        </button>

        <span className="mx-0.5 text-[var(--twk-border)]">|</span>

        {/* Step + Reverse/Forward Play */}
        <button
          onClick={() => nudgeManual(shiftChartInput(input, unit, -1))}
          className="px-1.5 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] hover:border-[var(--twk-gold)] cursor-pointer font-mono-deg"
          title="Recuar 1 passo selecionado"
        >
          ⏮
        </button>
        <button
          onClick={() => togglePlay(-1)}
          className={`px-2 py-1 rounded border cursor-pointer font-medium text-[11px] ${
            playDirection === -1
              ? 'bg-[var(--twk-gold)] text-[#0b0e14] border-[var(--twk-gold)]'
              : 'bg-[var(--twk-surface-2)] border-[var(--twk-border)] hover:border-[var(--twk-gold)]'
          }`}
          title="Reproduzir tempo para trás"
        >
          {playDirection === -1 ? '⏸' : '◀'}
        </button>
        <button
          onClick={() => togglePlay(1)}
          className={`px-2 py-1 rounded border cursor-pointer font-medium text-[11px] ${
            playDirection === 1
              ? 'bg-[var(--twk-gold)] text-[#0b0e14] border-[var(--twk-gold)]'
              : 'bg-[var(--twk-surface-2)] border-[var(--twk-border)] hover:border-[var(--twk-gold)]'
          }`}
          title="Passar o tempo continuamente para frente"
        >
          {playDirection === 1 ? '⏸' : '▶'}
        </button>
        <button
          onClick={() => nudgeManual(shiftChartInput(input, unit, 1))}
          className="px-1.5 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] hover:border-[var(--twk-gold)] cursor-pointer font-mono-deg"
          title="Avançar 1 passo selecionado"
        >
          ⏭
        </button>

        {/* Base Step Unit */}
        <select
          value={unit}
          onChange={(e) => setUnit(e.target.value as StepUnit)}
          title="Unidade base por segundo na animação (e tamanho do passo manual)"
          className="px-2 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-xs"
        >
          {(Object.keys(STEP_LABELS) as StepUnit[]).map((u) => (
            <option key={u} value={u}>
              {STEP_LABELS[u]}
            </option>
          ))}
        </select>

        {/* Speed Multipliers: 1x, 2x, 3x, 5x, 10x */}
        <div
          className="flex items-center rounded border border-[var(--twk-border)] bg-[var(--twk-surface-2)] overflow-hidden"
          title="Velocidade da passagem do tempo (clique para acelerar)"
        >
          {SPEED_OPTIONS.map((sp) => {
            const active = playDirection !== 0 && speed === sp;
            const selectedIdle = playDirection === 0 && speed === sp;
            return (
              <button
                key={sp}
                onClick={() => selectSpeed(sp)}
                className={`px-1.5 py-1 font-mono-deg text-[10.5px] cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--twk-gold)] text-[#0b0e14] font-bold'
                    : selectedIdle
                      ? 'bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] font-semibold'
                      : 'text-[var(--twk-text-muted)] hover:text-[var(--twk-gold)]'
                }`}
              >
                {sp}×
              </button>
            );
          })}
        </div>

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

      {/* Live arcsecond readout (when animating/live) + Date/Time stamp */}
      <div className="flex flex-wrap items-center gap-2 font-mono-deg text-[11px] text-[var(--twk-text-muted)]">
        {isAnimating && chart && (
          <span className="px-2 py-0.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-gold)]/35 text-[10.5px] text-[var(--twk-gold)]">
            {liveMode
              ? 'AO VIVO'
              : `${playDirection < 0 ? '◀' : '▶'} ${speed}× (${STEP_LABELS[unit].split(' (')[0]}/s)`}
            {' · '}AC {formatArcsecPos(chart.ascendant)}
            {moon ? ` · ☽ ${formatArcsecPos(moon.position)}` : ''}
          </span>
        )}
        <span>
          {String(input.day).padStart(2, '0')}/{String(input.month).padStart(2, '0')}/{input.year}{' '}
          <strong className="text-[var(--twk-text)]">
            {String(input.hour).padStart(2, '0')}:{String(input.minute).padStart(2, '0')}:
            {String(input.second).padStart(2, '0')}
          </strong>{' '}
          (UTC{input.utcOffsetHours >= 0 ? '+' : ''}
          {input.utcOffsetHours}) · {input.locationName}
        </span>
      </div>
    </div>
  );
};
