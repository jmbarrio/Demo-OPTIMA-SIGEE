import React, { useState } from 'react';
import { ProvincialCluster } from '../../data/mockData';
import { formatNumberEs } from '../../utils/calculations';

interface SpainMapProps {
  clusters: ProvincialCluster[];
  onSelectCluster: (cluster: ProvincialCluster) => void;
  selectedProvince?: string | null;
}

export const SpainMap: React.FC<SpainMapProps> = ({
  clusters,
  onSelectCluster,
  selectedProvince,
}) => {
  const [hovered, setHovered] = useState<ProvincialCluster | null>(null);
  const active = hovered ?? clusters.find((c) => c.province === selectedProvince) ?? clusters[0];

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Distribución territorial y riesgo de cumplimiento
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Parque edificado de la AGE sujeto al Art. 6 · Seleccione una provincia para abrir su cartera
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-600 shrink-0">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#15803D]" />
            ≥70%
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" />
            55–69%
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#B91C1C]" />
            &lt;55%
          </span>
        </div>
      </div>

      <div className="relative flex-1 flex items-center justify-center my-1">
        <svg
          viewBox="0 0 980 730"
          className="w-full max-h-[300px] h-auto"
          role="img"
          aria-label="Mapa territorial de edificios AGE en España"
        >
          {/* Stylized institutional Iberian Peninsula + Balearic + Canary Islands vector silhouette */}
          <g fill="#EEF2F6" stroke="#CBD5E1" strokeWidth={2.5} strokeLinejoin="round">
            {/* Peninsula */}
            <path d="M 162,86 L 245,62 L 370,74 L 505,86 L 610,122 L 735,148 L 818,162 L 802,218 L 748,266 L 682,316 L 664,394 L 642,468 L 584,536 L 512,578 L 430,614 L 352,638 L 288,612 L 248,554 L 220,492 L 222,402 L 204,316 L 178,242 L 154,164 Z" />
            {/* Portugal exclusion nuance (subtle dashed border) */}
            <path
              d="M 225,172 L 244,242 L 252,326 L 248,418 L 255,508 L 246,568"
              fill="none"
              stroke="#CBD5E1"
              strokeWidth={1.8}
              strokeDasharray="4 4"
            />
            {/* Illes Balears */}
            <path d="M 832,395 L 876,386 L 892,410 L 856,424 Z" />
            <path d="M 792,422 L 814,418 L 812,438 L 790,436 Z" />
            <path d="M 906,374 L 924,372 L 928,386 L 910,388 Z" />
          </g>

          {/* Canarias inset box */}
          <g>
            <rect
              x={38}
              y={590}
              width={205}
              height={118}
              rx={6}
              fill="#F8FAFC"
              stroke="#CBD5E1"
              strokeWidth={1.5}
            />
            <text x={50} y={610} className="fill-slate-500 text-[13px] font-medium">
              Canarias
            </text>
            <g fill="#E2E8F0" stroke="#94A3B8" strokeWidth={1.5}>
              <path d="M 76,656 L 96,652 L 98,668 L 80,672 Z" />
              <path d="M 110,652 L 138,644 L 142,664 L 116,672 Z" />
              <path d="M 152,660 L 172,658 L 170,678 L 150,676 Z" />
              <path d="M 186,654 L 210,646 L 214,672 L 188,676 Z" />
            </g>
          </g>

          {/* Provincial markers */}
          {clusters.map((cluster) => {
            const radius = Math.max(10, Math.min(24, Math.sqrt(cluster.totalSqm / 3600)));
            const fillColor =
              cluster.compliance2030Pct >= 70
                ? '#15803D'
                : cluster.compliance2030Pct >= 55
                ? '#D97706'
                : '#B91C1C';
            const isSelected = active?.province === cluster.province;

            return (
              <g
                key={cluster.province}
                className="cursor-pointer transition-transform"
                onMouseEnter={() => setHovered(cluster)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => onSelectCluster(cluster)}
              >
                {isSelected && (
                  <circle
                    cx={cluster.x}
                    cy={cluster.y}
                    r={radius + 6}
                    fill="none"
                    stroke="#0F2942"
                    strokeWidth={2}
                  />
                )}
                <circle
                  cx={cluster.x}
                  cy={cluster.y}
                  r={radius}
                  fill={fillColor}
                  fillOpacity={0.85}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
                <text
                  x={cluster.x}
                  y={cluster.y + radius + 14}
                  textAnchor="middle"
                  className={`text-[12px] ${
                    isSelected ? 'fill-slate-900 font-semibold' : 'fill-slate-600'
                  }`}
                >
                  {cluster.province}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected province footer readout */}
      {active && (
        <div className="mt-2 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-semibold text-slate-900">{active.province}</span>
            <span className="text-slate-500 ml-2">
              · {active.buildingsCount} edificios · {formatNumberEs(active.totalSqm)} m²
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono tabular-nums text-slate-700">
              Cobertura 2030:{' '}
              <strong
                className={
                  active.compliance2030Pct >= 70
                    ? 'text-[#15803D]'
                    : active.compliance2030Pct >= 55
                    ? 'text-[#B45309]'
                    : 'text-[#B91C1C]'
                }
              >
                {active.compliance2030Pct}%
              </strong>
            </span>
            <button
              type="button"
              onClick={() => onSelectCluster(active)}
              className="text-[#0F2942] font-semibold hover:underline cursor-pointer whitespace-nowrap"
            >
              Inspeccionar cartera →
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
