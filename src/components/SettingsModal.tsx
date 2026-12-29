import React from 'react';
import { HOUSE_SYSTEMS, TRADITION_PRESETS } from '../engine/constants';
import type {
  AspectModeId,
  ChartSettings,
  FirdariaNocturnalMode,
  FortuneFormulaMode,
  HouseSystemId,
  NodeModeId,
  OuterPlanetMode,
  TermSystemId,
  TriplicitySystemId,
  ZodiacType,
} from '../engine/types';

interface SettingsModalProps {
  settings: ChartSettings;
  onUpdate: (patch: Partial<ChartSettings>) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onUpdate, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="twk-card rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 space-y-4 text-xs shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--twk-border)] pb-2.5">
          <h3 className="text-sm font-semibold text-[var(--twk-gold)]">
            Configurações Tradicionais & Perfis de Escola
          </h3>
          <button onClick={onClose} className="text-[var(--twk-text-muted)] hover:text-[var(--twk-text)] cursor-pointer">
            ✕
          </button>
        </div>

        {/* School Templates */}
        <div className="space-y-1.5">
          <div className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)]">
            Perfis Prontos por Vertente (1 clique)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(Object.entries(TRADITION_PRESETS) as Array<[keyof typeof TRADITION_PRESETS, (typeof TRADITION_PRESETS)[keyof typeof TRADITION_PRESETS]]>).map(
              ([id, preset]) => (
                <button
                  key={id}
                  onClick={() => onUpdate(preset.patch)}
                  className={`text-left p-2.5 rounded-lg border cursor-pointer transition-colors ${
                    settings.presetId === id
                      ? 'border-[var(--twk-gold)] bg-[var(--twk-gold-soft)]'
                      : 'border-[var(--twk-border)] bg-[var(--twk-surface-2)] hover:border-[var(--twk-gold)]/50'
                  }`}
                >
                  <div className="font-semibold">{preset.namePt}</div>
                  <div className="text-[10.5px] text-[var(--twk-text-muted)]">{preset.subtitle}</div>
                </button>
              )
            )}
          </div>
        </div>

        {/* House Systems (Placidus & Regiomontanus featured) */}
        <div className="space-y-1.5">
          <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)]">
            Sistema de Casas (Placidus & Regiomontanus em Destaque)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {HOUSE_SYSTEMS.map((hs) => (
              <button
                key={hs.id}
                onClick={() => onUpdate({ houseSystem: hs.id as HouseSystemId, presetId: 'custom' })}
                className={`text-left p-2 rounded-lg border cursor-pointer ${
                  settings.houseSystem === hs.id
                    ? 'border-[var(--twk-gold)] bg-[var(--twk-gold-soft)]'
                    : 'border-[var(--twk-border)] bg-[var(--twk-surface-2)]'
                }`}
              >
                <div className="font-semibold flex items-center gap-1.5">
                  {hs.namePt}
                  {hs.featured && (
                    <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[9px] uppercase">
                      Principal
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-[var(--twk-text-muted)]">{hs.description}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Traditional Rules Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-[11px] text-[var(--twk-text-muted)]">
            Zodíaco
            <select
              value={settings.zodiac}
              onChange={(e) => onUpdate({ zodiac: e.target.value as ZodiacType })}
              className="w-full mt-1 px-2 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
            >
              <option value="tropical">Tropical (Padrão Ocidental Tradicional)</option>
              <option value="sidereal_fagan">Sideral — Fagan-Bradley</option>
              <option value="sidereal_lahiri">Sideral — Lahiri</option>
              <option value="sidereal_aldebaran">Sideral — Aldebaran 15° Touro</option>
            </select>
          </label>

          <label className="text-[11px] text-[var(--twk-text-muted)]">
            Tabela de Termos / Limites
            <select
              value={settings.termSystem}
              onChange={(e) => onUpdate({ termSystem: e.target.value as TermSystemId, presetId: 'custom' })}
              className="w-full mt-1 px-2 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
            >
              <option value="egyptian">Egípcios (Valens / Doroteu)</option>
              <option value="ptolemaic">Ptolomaicos (Tetrabiblos)</option>
              <option value="lilly">William Lilly (Christian Astrology)</option>
              <option value="chaldean">Caldeus</option>
            </select>
          </label>

          <label className="text-[11px] text-[var(--twk-text-muted)]">
            Triplicidades
            <select
              value={settings.triplicitySystem}
              onChange={(e) => onUpdate({ triplicitySystem: e.target.value as TriplicitySystemId, presetId: 'custom' })}
              className="w-full mt-1 px-2 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
            >
              <option value="dorothean">Doroteu (Diurno / Noturno / Participante)</option>
              <option value="ptolemaic">Ptolomeu</option>
              <option value="lilly">William Lilly</option>
            </select>
          </label>

          <label className="text-[11px] text-[var(--twk-text-muted)]">
            Cálculo de Aspectos
            <select
              value={settings.aspectMode}
              onChange={(e) => onUpdate({ aspectMode: e.target.value as AspectModeId, presetId: 'custom' })}
              className="w-full mt-1 px-2 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
            >
              <option value="moiety">Moiety Tradicional (Média das orbes planetárias)</option>
              <option value="wholesign">Por Signo Inteiro (Helenístico)</option>
              <option value="custom">Orbes Fixas Padrão</option>
            </select>
          </label>

          <label className="text-[11px] text-[var(--twk-text-muted)]">
            Parte da Fortuna
            <select
              value={settings.fortuneFormula}
              onChange={(e) => onUpdate({ fortuneFormula: e.target.value as FortuneFormulaMode })}
              className="w-full mt-1 px-2 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
            >
              <option value="traditional">Tradicional (Inverte em mapas noturnos)</option>
              <option value="ptolemaic">Ptolomaica / Lilly (Sempre ASC + Lua − Sol)</option>
            </select>
          </label>

          <label className="text-[11px] text-[var(--twk-text-muted)]">
            Firdaria (Mapas Noturnos — Nodos)
            <select
              value={settings.firdariaNocturnalMode}
              onChange={(e) => onUpdate({ firdariaNocturnalMode: e.target.value as FirdariaNocturnalMode })}
              className="w-full mt-1 px-2 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
            >
              <option value="bonatti">Bonatti / Al-Biruni (Nodos ao final)</option>
              <option value="abumashar">Abu Ma'shar (Nodos após Marte)</option>
            </select>
          </label>

          <label className="text-[11px] text-[var(--twk-text-muted)]">
            Nodos Lunares
            <select
              value={settings.nodeMode}
              onChange={(e) => onUpdate({ nodeMode: e.target.value as NodeModeId })}
              className="w-full mt-1 px-2 py-1.5 rounded bg-[var(--twk-surface-2)] border border-[var(--twk-border)] text-[var(--twk-text)]"
            >
              <option value="mean">Nodo Médio (Tradicional)</option>
              <option value="true">Nodo Verdadeiro</option>
            </select>
          </label>
        </div>

        {/* Uranus & Neptune as Moving Fixed Stars + Dignity Scoring */}
        <div className="twk-panel rounded-lg p-3 space-y-2.5">
          <div className="text-[10px] uppercase tracking-wider text-[var(--twk-gold)]">
            Urano & Netuno (Estrelas Fixas Moventes) & Pontuação de Dignidades
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-[11px] text-[var(--twk-text-muted)]">
              Comportamento de Urano (♅) e Netuno (♆)
              <select
                value={settings.outerPlanetMode ?? 'moving_stars'}
                onChange={(e) =>
                  onUpdate({
                    outerPlanetMode: e.target.value as OuterPlanetMode,
                    includeOuterPlanets: e.target.value === 'all',
                  })
                }
                className="w-full mt-1 px-2 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] text-[var(--twk-text)]"
              >
                <option value="moving_stars">Estrelas Fixas Moventes (só aparecem em Conj. ou Opos.)</option>
                <option value="hidden">Ocultar completamente (somente 7 clássicos)</option>
                <option value="all">Exibir sempre no mapa (inclui ♅ ♆ ♇)</option>
              </select>
            </label>
            <label className="text-[11px] text-[var(--twk-text-muted)]">
              Orbe de Conjunção/Oposição (♅ / ♆)
              <input
                type="number"
                step="0.25"
                min="0.5"
                max="6"
                value={settings.outerPlanetOrb ?? 2.0}
                onChange={(e) => onUpdate({ outerPlanetOrb: Number(e.target.value) || 2.0 })}
                className="w-full mt-1 px-2 py-1.5 rounded bg-[var(--twk-surface)] border border-[var(--twk-border)] font-mono-deg text-[var(--twk-text)]"
              />
            </label>
          </div>

          <div className="text-[10.5px] text-[var(--twk-text-muted)]">
            Pontuação tradicional ativa: <strong className="text-[var(--twk-text)]">Domicílio +5 · Exílio −5 · Exaltação +4 · Queda −4 · Triplicidade +3 · Termo +2 · Face +1</strong> (Bonatti, Lilly, Frawley, Zoller).
          </div>
          <label className="flex items-center gap-2 cursor-pointer text-[11px]">
            <input
              type="checkbox"
              checked={settings.scorePeregrinePenalty ?? false}
              onChange={(e) => onUpdate({ scorePeregrinePenalty: e.target.checked })}
            />
            Subtraír −5 pontos adicionais quando Peregrino (tabela de William Lilly)
          </label>
        </div>

        {/* Display toggles */}
        <div className="twk-panel rounded-lg p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.showTermsRing}
              onChange={(e) => onUpdate({ showTermsRing: e.target.checked })}
            />
            Exibir anel de Termos na roda do mapa
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.showLotsOnWheel}
              onChange={(e) => onUpdate({ showLotsOnWheel: e.target.checked })}
            />
            Exibir Fortuna (⊗) e Espírito (⊕) na roda
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.showFixedStarsInConjunction}
              onChange={(e) => onUpdate({ showFixedStarsInConjunction: e.target.checked })}
            />
            Marcar Estrelas Fixas em conjunção na roda
          </label>
        </div>

        <div className="flex justify-end pt-2 border-t border-[var(--twk-border)]">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[var(--twk-gold)] text-[#0b0e14] font-semibold cursor-pointer"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
};
