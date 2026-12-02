import React, { useState } from 'react';
import { YearlyCompliancePoint } from '../../types/sigee';
import { formatNumberEs } from '../../utils/calculations';

interface ComplianceTrajectoryChartProps {
  data: YearlyCompliancePoint[];
  title: string;
  subtitle: string;
  height?: number;
}

export const ComplianceTrajectoryChart: React.FC<ComplianceTrajectoryChartProps> = ({
  data,
  title,
  subtitle,
  height = 280,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) return null;

  const width = 760;
  const padLeft = 64;
  const padRight = 24;
  const padTop = 22;
  const padBottom = 38;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const maxVal = Math.max(
    ...data.flatMap((d) => [
      d.targetCumulativeSqm,
      d.optimizedPlanSqm,
      d.committedRoadmapSqm,
      d.baselineNoPlanSqm,
    ]),
    100
  );
  const yMax = maxVal * 1.1;

  const xPos = (idx: number) =>
    padLeft + (idx / Math.max(1, data.length - 1)) * innerW;
  const yPos = (val: number) => padTop + innerH - (val / yMax) * innerH;

  const buildPath = (accessor: (d: YearlyCompliancePoint) => number) =>
    data
      .map((d, i) => `${i === 0 ? 'M' : 'L'} ${xPos(i).toFixed(1)} ${yPos(accessor(d)).toFixed(1)}`)
      .join(' ');

  const areaPath =
    buildPath((d) => d.optimizedPlanSqm) +
    ` L ${xPos(data.length - 1).toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${xPos(0).toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(yMax * r));

  const activePoint = hoveredIdx !== null ? data[hoveredIdx] : data[data.length - 1];

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>

        {/* Clean legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#0F2942] border-t-2 border-dashed border-[#0F2942]" />
            Objetivo Art. 6 (3%/año)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#15803D]" />
            Plan optimizado
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#2563EB]" />
            Hoja de ruta actual
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-slate-400" />
            Tendencia sin plan
          </span>
        </div>
      </div>

      {/* Live readout strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3 px-3 py-2 bg-slate-50 border border-slate-200 rounded text-xs">
        <div>
          <span className="text-slate-500">Año proyectado:</span>{' '}
          <span className="font-mono font-semibold text-slate-900 tabular-nums">{activePoint.year}</span>
        </div>
        <div>
          <span className="text-slate-500">Meta acumulada Art. 6:</span>{' '}
          <span className="font-mono font-semibold text-[#0F2942] tabular-nums">
            {formatNumberEs(activePoint.targetCumulativeSqm)} m²
          </span>
        </div>
        <div>
          <span className="text-slate-500">Plan optimizado:</span>{' '}
          <span className="font-mono font-semibold text-[#15803D] tabular-nums">
            {formatNumberEs(activePoint.optimizedPlanSqm)} m²
          </span>
        </div>
        <div>
          <span className="text-slate-500">Brecha residual:</span>{' '}
          <span
            className={`font-mono font-semibold tabular-nums ${
              activePoint.complianceGapPct === 0
                ? 'text-[#15803D]'
                : activePoint.complianceGapPct <= 10
                ? 'text-[#B45309]'
                : 'text-[#B91C1C]'
            }`}
          >
            {activePoint.complianceGapPct.toFixed(1)}%
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[560px]"
          role="img"
          aria-label={title}
        >
          {/* Horizontal grid lines */}
          {yTicks.map((val, i) => {
            const y = yPos(val);
            return (
              <g key={i}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] font-mono"
                >
                  {val >= 1_000_000
                    ? `${(val / 1_000_000).toFixed(1)}M`
                    : val >= 1_000
                    ? `${Math.round(val / 1_000)}k`
                    : val}
                </text>
              </g>
            );
          })}

          {/* Vertical milestone markers for 2027, 2030, 2035, 2040 */}
          {data.map((d, idx) => {
            if (![2027, 2030, 2035, 2040].includes(d.year)) return null;
            const x = xPos(idx);
            return (
              <line
                key={d.year}
                x1={x}
                y1={padTop}
                x2={x}
                y2={padTop + innerH}
                stroke="#CBD5E1"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
            );
          })}

          {/* Shaded area under optimized plan */}
          <path d={areaPath} fill="#15803D" fillOpacity={0.07} />

          {/* Baseline no plan */}
          <path
            d={buildPath((d) => d.baselineNoPlanSqm)}
            fill="none"
            stroke="#94A3B8"
            strokeWidth={2}
          />

          {/* Committed roadmap */}
          <path
            d={buildPath((d) => d.committedRoadmapSqm)}
            fill="none"
            stroke="#2563EB"
            strokeWidth={2.2}
          />

          {/* Optimized plan */}
          <path
            d={buildPath((d) => d.optimizedPlanSqm)}
            fill="none"
            stroke="#15803D"
            strokeWidth={2.6}
          />

          {/* Target Art. 6 */}
          <path
            d={buildPath((d) => d.targetCumulativeSqm)}
            fill="none"
            stroke="#0F2942"
            strokeWidth={2.2}
            strokeDasharray="6 4"
          />

          {/* Interactive hover columns & X-axis labels */}
          {data.map((d, idx) => {
            const x = xPos(idx);
            const colW = innerW / Math.max(1, data.length);
            const isHovered = hoveredIdx === idx;
            return (
              <g key={d.year}>
                {isHovered && (
                  <>
                    <line
                      x1={x}
                      y1={padTop}
                      x2={x}
                      y2={padTop + innerH}
                      stroke="#0F2942"
                      strokeWidth={1}
                      strokeOpacity={0.35}
                    />
                    <circle
                      cx={x}
                      cy={yPos(d.targetCumulativeSqm)}
                      r={4}
                      fill="#0F2942"
                      stroke="#fff"
                      strokeWidth={1.5}
                    />
                    <circle
                      cx={x}
                      cy={yPos(d.optimizedPlanSqm)}
                      r={4.5}
                      fill="#15803D"
                      stroke="#fff"
                      strokeWidth={1.5}
                    />
                    <circle
                      cx={x}
                      cy={yPos(d.committedRoadmapSqm)}
                      r={4}
                      fill="#2563EB"
                      stroke="#fff"
                      strokeWidth={1.5}
                    />
                  </>
                )}

                {(idx % 2 === 0 || d.year === 2027 || d.year === 2040) && (
                  <text
                    x={x}
                    y={height - 10}
                    textAnchor="middle"
                    className={`text-[10px] font-mono ${
                      isHovered ? 'fill-slate-900 font-semibold' : 'fill-slate-500'
                    }`}
                  >
                    {d.year}
                  </text>
                )}

                <rect
                  x={x - colW / 2}
                  y={padTop}
                  width={colW}
                  height={innerH}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
