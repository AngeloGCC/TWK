import React from 'react';
import { ASPECT_DEFS, CLASSICAL_PLANETS, PLANETS } from '../engine/constants';
import { formatOrb } from '../engine/math';
import type { AspectData, CalculatedChart, ClassicalPlanetId } from '../engine/types';
import type { WheelSelection } from './ChartWheel';

interface AspectGridProps {
  chart: CalculatedChart;
  selection: WheelSelection | null;
  onSelect: (sel: WheelSelection | null) => void;
}

/**
 * Classic Astrodienst / astro.com triangular aspect grid.
 * Compact, zero-clutter visual overview of all classical planet-to-planet aspects and orbs.
 */
export const AspectGrid: React.FC<AspectGridProps> = ({ chart, selection, onSelect }) => {
  const bodies: ClassicalPlanetId[] = CLASSICAL_PLANETS;

  const findAspect = (a: ClassicalPlanetId, b: ClassicalPlanetId): AspectData | undefined => {
    return chart.aspects.find(
      (x) => (x.pointA === a && x.pointB === b) || (x.pointA === b && x.pointB === a)
    );
  };

  return (
    <div className="twk-panel rounded-lg p-2.5 overflow-x-auto">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[10px] uppercase tracking-wider text-[var(--twk-text-muted)] font-semibold">
          Grade de Aspectos (Astrodienst)
        </span>
        <span className="text-[10px] text-[var(--twk-text-muted)]">
          Clique para destacar
        </span>
      </div>

      <table className="border-collapse mx-auto font-mono-deg text-[10px]">
        <tbody>
          {bodies.map((rowId, rIdx) => {
            const rowMeta = PLANETS[rowId];
            return (
              <tr key={rowId}>
                {Array.from({ length: rIdx }).map((_, cIdx) => {
                  const colId = bodies[cIdx];
                  const asp = findAspect(rowId, colId);
                  const isSel = asp && selection?.kind === 'aspect' && selection.id === asp.id;
                  const def = asp ? ASPECT_DEFS[asp.type] : null;
                  return (
                    <td
                      key={colId}
                      onClick={() => asp && onSelect({ kind: 'aspect', id: asp.id })}
                      title={
                        asp && def
                          ? `${asp.labelA} ${def.namePt} ${asp.labelB} (${formatOrb(asp.orb)})${asp.applying === true ? ' · Aplic.' : asp.applying === false ? ' · Separ.' : ''}${asp.reception ? ` · ${asp.reception}` : ''}`
                          : `${rowMeta.namePt} × ${PLANETS[colId].namePt}: sem aspecto`
                      }
                      className={`w-8 h-8 border border-[var(--twk-border-subtle)] text-center align-middle select-none transition-colors ${
                        asp
                          ? `cursor-pointer hover:bg-[var(--twk-surface-3)] ${isSel ? 'bg-[var(--twk-gold-soft)] ring-1 ring-[var(--twk-gold)]' : 'bg-[var(--twk-surface)]'}`
                          : 'bg-[var(--twk-bg)]/40'
                      }`}
                    >
                      {asp && def && (
                        <div className="leading-none">
                          <div
                            className="text-[12px] font-bold"
                            style={{ color: def.color }}
                          >
                            {def.glyph}
                          </div>
                          <div className="text-[8.5px] text-[var(--twk-text-muted)] mt-0.5">
                            {Math.round(asp.orb)}°{asp.applying === true ? 'A' : asp.applying === false ? 'S' : ''}
                          </div>
                        </div>
                      )}
                    </td>
                  );
                })}
                {/* Diagonal body header */}
                <td
                  onClick={() => onSelect({ kind: 'planet', id: rowId })}
                  title={rowMeta.namePt}
                  className="w-8 h-8 border border-[var(--twk-border)] bg-[var(--twk-surface-2)] text-center align-middle cursor-pointer hover:border-[var(--twk-gold)]"
                >
                  <span
                    className="text-[14px] font-bold"
                    style={{ color: rowMeta.color }}
                  >
                    {rowMeta.glyph}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
