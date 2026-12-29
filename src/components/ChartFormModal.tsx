import React, { useMemo, useState } from 'react';
import { computeTimezoneOffsetHours, searchOfflineCities } from '../data/cities';
import { requestDeviceLocation, type DeviceLocation } from '../data/geolocation';
import type { CalendarType, ChartInput } from '../engine/types';

interface ChartFormModalProps {
  initial?: ChartInput;
  defaultLocation?: DeviceLocation;
  title: string;
  onClose: () => void;
  onSubmit: (input: ChartInput, saveToAccount: boolean) => Promise<void>;
}

export const ChartFormModal: React.FC<ChartFormModalProps> = ({
  initial,
  defaultLocation,
  title,
  onClose,
  onSubmit,
}) => {
  const now = new Date();
  const [name, setName] = useState(initial?.name ?? 'Novo Mapa');
  const [category, setCategory] = useState<ChartInput['category']>(initial?.category ?? 'natal');
  const [roddenRating, setRoddenRating] = useState<ChartInput['roddenRating']>(initial?.roddenRating ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');

  const [year, setYear] = useState(initial?.year ?? now.getFullYear());
  const [month, setMonth] = useState(initial?.month ?? now.getMonth() + 1);
  const [day, setDay] = useState(initial?.day ?? now.getDate());
  const [hour, setHour] = useState(initial?.hour ?? now.getHours());
  const [minute, setMinute] = useState(initial?.minute ?? now.getMinutes());
  const [second, setSecond] = useState(initial?.second ?? 0);
  const [calendar, setCalendar] = useState<CalendarType>(initial?.calendar ?? 'auto');

  const [locationName, setLocationName] = useState(
    initial?.locationName ?? defaultLocation?.locationName ?? 'São Paulo, SP — Brasil'
  );
  const [latitude, setLatitude] = useState(
    initial?.latitude ?? defaultLocation?.latitude ?? -23.5505
  );
  const [longitude, setLongitude] = useState(
    initial?.longitude ?? defaultLocation?.longitude ?? -46.6333
  );
  const [utcOffsetHours, setUtcOffsetHours] = useState(
    initial?.utcOffsetHours ?? defaultLocation?.utcOffsetHours ?? -3
  );
  const [timezone, setTimezone] = useState(
    initial?.timezone ?? defaultLocation?.timezone ?? 'America/Sao_Paulo'
  );
  const [useLmt, setUseLmt] = useState(initial?.useLmt ?? false);
  const [gpsLoading, setGpsLoading] = useState(false);

  const handleGetGps = async () => {
    setGpsLoading(true);
    try {
      const loc = await requestDeviceLocation(10000);
      if (loc) {
        setLocationName(loc.locationName);
        setLatitude(loc.latitude);
        setLongitude(loc.longitude);
        setTimezone(loc.timezone);
        setUtcOffsetHours(loc.utcOffsetHours);
      }
    } finally {
      setGpsLoading(false);
    }
  };

  const [cityQuery, setCityQuery] = useState('');
  const [showCities, setShowCities] = useState(false);
  const [saveToAccount, setSaveToAccount] = useState(true);

  const cityMatches = useMemo(() => searchOfflineCities(cityQuery), [cityQuery]);

  const selectCity = (c: (typeof cityMatches)[number]) => {
    setLocationName(`${c.name}, ${c.region} — ${c.country}`);
    setLatitude(c.latitude);
    setLongitude(c.longitude);
    setTimezone(c.timezone);
    const computedOffset = computeTimezoneOffsetHours(
      c.timezone,
      year,
      month,
      day,
      hour,
      minute,
      c.longitude,
      c.defaultUtcOffset
    );
    setUtcOffsetHours(computedOffset);
    setCityQuery('');
    setShowCities(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit(
      {
        id: initial?.id,
        name: name.trim() || 'Mapa sem nome',
        category,
        roddenRating,
        notes,
        year,
        month,
        day,
        hour,
        minute,
        second,
        utcOffsetHours,
        useLmt,
        timezone,
        locationName: locationName.trim() || `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`,
        latitude,
        longitude,
        calendar,
      },
      saveToAccount
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="twk-card rounded-xl w-full max-w-xl max-h-[92vh] overflow-y-auto p-5 space-y-4 text-xs shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--twk-border)] pb-2.5">
          <h3 className="text-sm font-semibold text-[var(--twk-gold)]">{title}</h3>
          <button type="button" onClick={onClose} className="text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] cursor-pointer">
            ✕
          </button>
        </div>

        {/* Name & Category */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="sm:col-span-2 text-[11px] text-[var(--twk-text-muted)]">
            Nome do Mapa
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full mt-1 px-2.5 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
            />
          </label>
          <label className="text-[11px] text-[var(--twk-text-muted)]">
            Categoria
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ChartInput['category'])}
              className="w-full mt-1 px-2 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
            >
              <option value="natal">Natal</option>
              <option value="horary">Horária</option>
              <option value="electional">Eletiva</option>
              <option value="mundane">Mundana</option>
              <option value="return">Revolução</option>
              <option value="event">Evento</option>
            </select>
          </label>
        </div>

        {/* Date & Time */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {[
            ['Dia', day, setDay, 1, 31],
            ['Mês', month, setMonth, 1, 12],
            ['Ano', year, setYear, -3000, 3000],
            ['Hora', hour, setHour, 0, 23],
            ['Min', minute, setMinute, 0, 59],
            ['Seg', second, setSecond, 0, 59],
          ].map(([lbl, val, set, min, max]) => (
            <label key={lbl as string} className="text-[11px] text-[var(--twk-text-muted)]">
              {lbl as string}
              <input
                type="number"
                min={min as number}
                max={max as number}
                value={val as number}
                onChange={(e) => (set as (n: number) => void)(Number(e.target.value))}
                className="w-full mt-1 px-2 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] font-mono-deg text-[var(--twk-text)]"
              />
            </label>
          ))}
        </div>

        {/* Calendar & Rodden */}
        <div className="grid grid-cols-2 gap-3">
          <label className="text-[11px] text-[var(--twk-text-muted)]">
            Calendário (Mapas Antigos / Históricos)
            <select
              value={calendar}
              onChange={(e) => setCalendar(e.target.value as CalendarType)}
              className="w-full mt-1 px-2 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
            >
              <option value="auto">Automático (Juliano &lt; 15/10/1582)</option>
              <option value="gregorian">Gregoriano</option>
              <option value="julian">Juliano</option>
            </select>
          </label>
          <label className="text-[11px] text-[var(--twk-text-muted)]">
            Classificação Rodden (opcional)
            <select
              value={roddenRating ?? ''}
              onChange={(e) => setRoddenRating(e.target.value as ChartInput['roddenRating'])}
              className="w-full mt-1 px-2 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
            >
              <option value="">Não definida</option>
              <option value="AA">AA — Certidão / Registro oficial</option>
              <option value="A">A — Memória direta / confiável</option>
              <option value="B">B — Biografia</option>
              <option value="C">C — Aproximado</option>
              <option value="DD">DD — Dados conflitantes</option>
              <option value="X">X — Hora desconhecida</option>
            </select>
          </label>
        </div>

        {/* Offline City Atlas Picker + Device GPS */}
        <div className="space-y-2">
          <div className="flex items-end gap-2">
            <label className="flex-1 block text-[11px] text-[var(--twk-text-muted)] relative">
              Buscar Cidade no Atlas Offline (Brasil & Mundo)
              <input
                type="text"
                placeholder="Digite para buscar (ex: São Paulo, Lisboa, Alexandria, Roma)..."
                value={cityQuery}
                onFocus={() => setShowCities(true)}
                onChange={(e) => {
                  setCityQuery(e.target.value);
                  setShowCities(true);
                }}
                className="w-full mt-1 px-2.5 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
              />
              {showCities && cityMatches.length > 0 && (
                <div className="absolute left-0 right-0 mt-1 max-h-44 overflow-y-auto rounded-lg twk-card shadow-xl z-20">
                  {cityMatches.map((c) => (
                    <button
                      type="button"
                      key={`${c.name}-${c.region}-${c.country}`}
                      onClick={() => selectCity(c)}
                      className="w-full text-left px-3 py-1.5 hover:bg-[var(--twk-surface-3)] flex justify-between cursor-pointer"
                    >
                      <span>{c.name}, {c.region} — {c.country}</span>
                      <span className="font-mono-deg text-[10px] text-[var(--twk-text-muted)]">
                        {c.latitude.toFixed(2)}, {c.longitude.toFixed(2)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </label>
            <button
              type="button"
              disabled={gpsLoading}
              onClick={handleGetGps}
              className="px-2.5 py-1.5 rounded border border-[var(--twk-gold)]/50 bg-[var(--twk-gold-soft)] text-[var(--twk-gold)] hover:bg-[var(--twk-gold)] hover:text-[#0b0e14] font-medium cursor-pointer whitespace-nowrap h-[32px] disabled:opacity-50"
            >
              {gpsLoading ? 'Localizando...' : '📍 Meu Local'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <label className="sm:col-span-2 text-[11px] text-[var(--twk-text-muted)]">
              Localidade
              <input
                type="text"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                className="w-full mt-1 px-2 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
              />
            </label>
            <label className="text-[11px] text-[var(--twk-text-muted)]">
              Latitude (°N+)
              <input
                type="number"
                step="0.0001"
                value={latitude}
                onChange={(e) => setLatitude(Number(e.target.value))}
                className="w-full mt-1 px-2 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] font-mono-deg text-[var(--twk-text)]"
              />
            </label>
            <label className="text-[11px] text-[var(--twk-text-muted)]">
              Longitude (°E+)
              <input
                type="number"
                step="0.0001"
                value={longitude}
                onChange={(e) => setLongitude(Number(e.target.value))}
                className="w-full mt-1 px-2 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] font-mono-deg text-[var(--twk-text)]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="text-[11px] text-[var(--twk-text-muted)] flex items-center gap-2">
              Fuso UTC (horas):
              <input
                type="number"
                step="0.25"
                disabled={useLmt}
                value={utcOffsetHours}
                onChange={(e) => setUtcOffsetHours(Number(e.target.value))}
                className="w-20 px-2 py-1 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] font-mono-deg text-[var(--twk-text)] disabled:opacity-40"
              />
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer text-[11px]">
              <input type="checkbox" checked={useLmt} onChange={(e) => setUseLmt(e.target.checked)} />
              Usar Horário Local Médio (LMT — ideal para datas anteriores a 1884)
            </label>
          </div>
        </div>

        {/* Notes */}
        <label className="block text-[11px] text-[var(--twk-text-muted)]">
          Notas / Pergunta Horária
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full mt-1 px-2.5 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
          />
        </label>

        {/* Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-[var(--twk-border)]">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={saveToAccount} onChange={(e) => setSaveToAccount(e.target.checked)} />
            Salvar na memória da minha conta
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded border border-[var(--twk-border)] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold cursor-pointer"
            >
              Calcular Mapa
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
