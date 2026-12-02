import React from 'react';
import { CalculatedScenario, ScenarioId } from '../../types/sigee';
import { formatEurCompact, formatNumberEs } from '../../utils/calculations';

interface ScenarioComparisonChartProps {
  scenarios: CalculatedScenario[];
  selectedScenarioId: ScenarioId;
  onSelectScenario: (id: ScenarioId) => void;
}

export const ScenarioComparisonChart: React.FC<ScenarioComparisonChartProps> = ({
  scenarios,
  selectedScenarioId,
  onSelectScenario,
}) => {
  const maxInv = Math.max(...scenarios.map((s) => s.investmentRangeEur.max), 1);
  const maxSaveMwh = Math.max(
    ...scenarios.map((s) => s.annualEnergySavingsKwhRange.max / 1000),
    1
  );

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Comparativa multicriterio de inversión y ahorro anual
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Los segmentos muestran el rango estimado (mínimo – máximo) según calidad del dato
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2 rounded-xs bg-[#0F2942]" />
            Inversión (rango €)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2 rounded-xs bg-[#15803D]" />
            Ahorro anual (MWh/año)
          </span>
        </div>
      </div>

      <div className="space-y-4">
        {scenarios.map((sc) => {
          const isSelected = sc.id === selectedScenarioId;
          const invMinPct = (sc.investmentRangeEur.min / maxInv) * 100;
          const invMaxPct = (sc.investmentRangeEur.max / maxInv) * 100;
          const saveMinPct = ((sc.annualEnergySavingsKwhRange.min / 1000) / maxSaveMwh) * 100;
          const saveMaxPct = ((sc.annualEnergySavingsKwhRange.max / 1000) / maxSaveMwh) * 100;

          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => onSelectScenario(sc.id)}
              className={`w-full text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                isSelected
                  ? 'border-[#0F2942] bg-[#F8FAFC]'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-semibold text-slate-900">{sc.name}</span>
                  <span className="text-xs text-slate-500">·</span>
                  <span
                    className={`text-xs font-medium ${
                      sc.meetsArt6Threshold ? 'text-[#15803D]' : 'text-[#B45309]'
                    }`}
                  >
                    {sc.meetsArt6Threshold ? 'Apto Art. 6' : 'No alcanza Art. 6'}
                  </span>
                </div>
                <div className="text-xs font-mono tabular-nums text-slate-600">
                  Clase est. <strong>{sc.estimatedRating}</strong> · -{sc.co2ReductionTonsYear} tCO₂eq/año
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Investment range bar */}
                <div>
                  <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                    <span>Inversión estimada</span>
                    <span className="font-mono tabular-nums text-slate-800 font-medium">
                      {formatEurCompact(sc.investmentRangeEur.min)} – {formatEurCompact(sc.investmentRangeEur.max)}
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-sm relative overflow-hidden">
                    <div
                      className="h-full bg-[#0F2942]/35 rounded-sm"
                      style={{ width: `${invMaxPct}%` }}
                    />
                    <div
                      className="h-full bg-[#0F2942] rounded-sm absolute top-0 left-0"
                      style={{ width: `${invMinPct}%` }}
                    />
                  </div>
                </div>

                {/* Energy savings range bar */}
                <div>
                  <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                    <span>Ahorro energía primaria</span>
                    <span className="font-mono tabular-nums text-[#15803D] font-medium">
                      {formatNumberEs(Math.round(sc.annualEnergySavingsKwhRange.min / 1000))} –{' '}
                      {formatNumberEs(Math.round(sc.annualEnergySavingsKwhRange.max / 1000))} MWh/año
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-sm relative overflow-hidden">
                    <div
                      className="h-full bg-[#15803D]/35 rounded-sm"
                      style={{ width: `${saveMaxPct}%` }}
                    />
                    <div
                      className="h-full bg-[#15803D] rounded-sm absolute top-0 left-0"
                      style={{ width: `${saveMinPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
