import React from 'react';
import { HOUSE_SYSTEMS, PLANETS, SIGNS } from '../engine/constants';
import type { CalculatedChart } from '../engine/types';
import type { WheelSelection } from './ChartWheel';

interface SquareChartProps {
  chart: CalculatedChart;
  selection: WheelSelection | null;
  onSelect: (sel: WheelSelection | null) => void;
  theme: 'dark' | 'light';
}

/**
 * Classic Medieval / Renaissance Square Chart (Bonatti / William Lilly format).
 * House 1 sits at the left middle triangle; houses advance counter-clockwise around the square.
 */
export const SquareChart: React.FC<SquareChartProps> = ({ chart, selection, onSelect, theme }) => {
  const stroke = theme === 'dark' ? '#2d3a55' : '#a89c84';
  const gold = theme === 'dark' ? '#d4a853' : '#875c10';
  const bg = theme === 'dark' ? '#0e131d' : '#ede7da';
  const centerBg = theme === 'dark' ? '#131926' : '#e2dac8';
  const textCol = theme === 'dark' ? '#e6ecf7' : '#27221b';
  const muted = theme === 'dark' ? '#8592ad' : '#574f42';

  // Coordinates of the 12 triangular houses in a 600x600 square
  // Inner square: (150,150) to (450,450)
  const housePolygons: Array<{ house: number; points: string; labelX: number; labelY: number; cuspX: number; cuspY: number }> = [
    { house: 10, points: '150,150 300,0 450,150', labelX: 300, labelY: 88, cuspX: 300, cuspY: 22 },
    { house: 11, points: '0,0 300,0 150,150', labelX: 145, labelY: 54, cuspX: 150, cuspY: 18 },
    { house: 12, points: '0,0 150,150 0,300', labelX: 52, labelY: 152, cuspX: 26, cuspY: 86 },
    { house: 1, points: '150,150 0,300 150,450', labelX: 88, labelY: 300, cuspX: 26, cuspY: 300 },
    { house: 2, points: '0,300 150,450 0,600', labelX: 52, labelY: 452, cuspX: 26, cuspY: 515 },
    { house: 3, points: '0,600 150,450 300,600', labelX: 148, labelY: 544, cuspX: 150, cuspY: 584 },
    { house: 4, points: '150,450 300,600 450,450', labelX: 300, labelY: 514, cuspX: 300, cuspY: 580 },
    { house: 5, points: '300,600 450,450 600,600', labelX: 452, labelY: 544, cuspX: 450, cuspY: 584 },
    { house: 6, points: '450,450 600,300 600,600', labelX: 546, labelY: 452, cuspX: 572, cuspY: 515 },
    { house: 7, points: '450,150 600,300 450,450', labelX: 512, labelY: 300, cuspX: 572, cuspY: 300 },
    { house: 8, points: '600,0 450,150 600,300', labelX: 546, labelY: 152, cuspX: 572, cuspY: 86 },
    { house: 9, points: '300,0 600,0 450,150', labelX: 455, labelY: 54, cuspX: 450, cuspY: 18 },
  ];

  const houseSysName =
    HOUSE_SYSTEMS.find((h) => h.id === chart.settings.houseSystem)?.namePt ?? chart.settings.houseSystem;

  return (
    <div className="flex items-center justify-center w-full h-full p-1 select-none">
      <svg viewBox="0 0 600 600" className="w-full h-full max-w-[760px] max-h-[760px]">
        <rect x={0} y={0} width={600} height={600} fill={bg} stroke={gold} strokeWidth={2} />

        {housePolygons.map((hp) => {
          const cusp = chart.cusps[hp.house - 1];
          const sign = SIGNS[cusp.position.signIndex];
          const hPlanets = chart.planets.filter((p) => p.house === hp.house);
          const hParts = chart.parts.filter(
            (pt) => pt.house === hp.house && (pt.definition.id === 'fortune' || pt.definition.id === 'spirit')
          );
          const hStars = chart.fixedStarConjunctions.filter(
            (c) =>
              c.targetId === `cusp-${hp.house}` ||
              hPlanets.some((p) => p.id === c.targetId)
          );
          const uniqueStars = Array.from(new Map(hStars.map((s) => [s.star.id, s])).values());
          const hOuterMoving =
            (chart.settings.outerPlanetMode ?? 'moving_stars') === 'moving_stars'
              ? chart.outerPlanetPositions.filter((op) => op.active && op.house === hp.house)
              : [];

          const isSelected = selection?.kind === 'cusp' && selection.id === `cusp-${hp.house}`;

          return (
            <g
              key={hp.house}
              className="cursor-pointer"
              onClick={() => onSelect({ kind: 'cusp', id: `cusp-${hp.house}` })}
            >
              <polygon
                points={hp.points}
                fill={isSelected ? 'rgba(212,168,83,0.12)' : bg}
                stroke={stroke}
                strokeWidth={1.2}
              />
              {/* House number & cusp sign */}
              <text
                x={hp.cuspX}
                y={hp.cuspY}
                textAnchor="middle"
                fontSize={11.5}
                fill={gold}
                fontWeight={700}
                className="font-mono-deg"
              >
                {hp.house} · {cusp.position.deg}°{String(cusp.position.min).padStart(2, '0')} {sign.glyph}
              </text>

              {/* Unified stacked entries inside the house — prevents planets, parts & stars from ever overlapping */}
              {(() => {
                type CellRow = { key: string; text: string; color: string; size: number; weight: number; planetId?: string };
                const rows: CellRow[] = [];
                for (const p of hPlanets) {
                  rows.push({
                    key: `p-${p.id}`,
                    text: `${p.glyph} ${p.position.deg}°${String(p.position.min).padStart(2, '0')}${SIGNS[p.position.signIndex].glyph}${p.accidental?.retrograde ? '℞' : ''}`,
                    color: PLANETS[p.id].color,
                    size: hPlanets.length >= 4 ? 12 : 13.5,
                    weight: 700,
                    planetId: p.id,
                  });
                }
                for (const pt of hParts) {
                  rows.push({
                    key: `pt-${pt.definition.id}`,
                    text: `${pt.definition.id === 'fortune' ? '⊗' : '⊕'} ${pt.position.deg}°${SIGNS[pt.position.signIndex].glyph}`,
                    color: gold,
                    size: 11,
                    weight: 600,
                  });
                }
                for (const st of uniqueStars.slice(0, 2)) {
                  rows.push({
                    key: `st-${st.star.id}`,
                    text: `★ ${st.star.nome}`,
                    color: '#f5cc6c',
                    size: 9.5,
                    weight: 600,
                  });
                }
                for (const op of hOuterMoving) {
                  rows.push({
                    key: `op-${op.id}`,
                    text: `${op.glyph} ${op.position.deg}° (Est. Mov.)`,
                    color: PLANETS[op.id].color,
                    size: 9,
                    weight: 600,
                  });
                }
                const lineGap = rows.length >= 6 ? 11.5 : rows.length >= 4 ? 13.5 : 16;
                return rows.map((row, idx) => {
                  const yOff = (idx - (rows.length - 1) / 2) * lineGap;
                  return (
                    <text
                      key={row.key}
                      x={hp.labelX}
                      y={hp.labelY + yOff}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={row.size}
                      fill={row.color}
                      fontWeight={row.weight}
                      className={`font-mono-deg ${row.planetId ? 'cursor-pointer' : ''}`}
                      onClick={
                        row.planetId
                          ? (e) => {
                              e.stopPropagation();
                              onSelect({ kind: 'planet', id: row.planetId! });
                            }
                          : undefined
                      }
                    >
                      {row.text}
                    </text>
                  );
                });
              })()}
            </g>
          );
        })}

        {/* Central Renaissance Metadata Square */}
        <rect x={150} y={150} width={300} height={300} fill={centerBg} stroke={gold} strokeWidth={1.6} />
        <text x={300} y={200} textAnchor="middle" fontSize={11} letterSpacing={3} fill={gold} fontWeight={700}>
          THREE WISE KINGS
        </text>
        <text x={300} y={232} textAnchor="middle" fontSize={15} fill={textCol} fontWeight={700}>
          {chart.input.name.slice(0, 28)}
        </text>
        <text x={300} y={258} textAnchor="middle" fontSize={11.5} fill={muted} className="font-mono-deg">
          {String(chart.input.day).padStart(2, '0')}/{String(chart.input.month).padStart(2, '0')}/{chart.input.year}{' '}
          {String(chart.input.hour).padStart(2, '0')}:{String(chart.input.minute).padStart(2, '0')} (UTC{chart.input.utcOffsetHours >= 0 ? '+' : ''}{chart.input.utcOffsetHours})
        </text>
        <text x={300} y={278} textAnchor="middle" fontSize={11} fill={muted}>
          {chart.input.locationName.slice(0, 34)}
        </text>
        <line x1={195} y1={298} x2={405} y2={298} stroke={stroke} strokeWidth={0.8} />
        <text x={300} y={322} textAnchor="middle" fontSize={11} fill={textCol}>
          Seita: {chart.sect === 'diurnal' ? '☀ Diurno' : '☾ Noturno'} · Casas: {houseSysName}
        </text>
        <text x={300} y={344} textAnchor="middle" fontSize={11} fill={textCol}>
          Dia de {PLANETS[chart.planetaryHours.dayRuler].namePt} · Hora de {PLANETS[chart.planetaryHours.hourRuler].namePt}
        </text>
        <text x={300} y={366} textAnchor="middle" fontSize={10.5} fill={muted}>
          Sizígia: {chart.syzygy.position.formatted} ({chart.syzygy.label})
        </text>
        <text x={300} y={388} textAnchor="middle" fontSize={10.5} fill={gold}>
          ★ {chart.fixedStarConjunctions.length} conjunções com Estrelas Fixas
        </text>
        <text x={300} y={422} textAnchor="middle" fontSize={9.5} fill={muted} className="font-mono-deg">
          JD {chart.jdUt.toFixed(4)} · {chart.settings.zodiac === 'tropical' ? 'Tropical' : 'Sideral'}
        </text>
      </svg>
    </div>
  );
};
