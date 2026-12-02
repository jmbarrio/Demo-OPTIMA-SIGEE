import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Play,
  Search,
  SlidersHorizontal,
  AlertCircle,
} from 'lucide-react';
import { ORGANISMS } from '../../data/mockData';
import {
  Building,
  DataSourceType,
  OptimizationCriterion,
  PortfolioOptimizationResult,
} from '../../types/sigee';
import {
  calculateFromLevels,
  formatEurCompact,
  formatEurRange,
  formatNumberEs,
  getAccreditationNature,
  getEffectiveConfidence,
  optimizeOrganismPortfolio,
  SCENARIO_PRESETS,
} from '../../utils/calculations';
import { ComplianceTrajectoryChart } from '../charts/ComplianceTrajectoryChart';
import { EnergyRatingBadge } from '../common/EnergyRatingScale';
import { TraceabilityStrip } from '../common/TraceabilityStrip';

interface OrganismPortfolioViewProps {
  organismId: string;
  buildings: Building[];
  onChangeOrganism: (organismId: string) => void;
  onSelectBuilding: (buildingId: string) => void;
  onApplyOptimizationToRoadmap: (selectedBuildingIds: string[]) => void;
  onBackToDashboard: () => void;
}

export const OrganismPortfolioView: React.FC<OrganismPortfolioViewProps> = ({
  organismId,
  buildings,
  onChangeOrganism,
  onSelectBuilding,
  onApplyOptimizationToRoadmap,
  onBackToDashboard,
}) => {
  const organism = ORGANISMS.find((o) => o.id === organismId) ?? ORGANISMS[0];

  const [sourceFilter, setSourceFilter] = useState<'ALL' | DataSourceType>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Portfolio Budget Optimizer State (Steps 9 & 10)
  const [budgetCapM, setBudgetCapM] = useState<number>(8.5);
  const [criterion, setCriterion] = useState<OptimizationCriterion>('art6_m2');
  const [hasExecutedOptimizer, setHasExecutedOptimizer] = useState<boolean>(false);
  const [appliedBanner, setAppliedBanner] = useState<boolean>(false);

  const organismBuildings = useMemo(
    () => buildings.filter((b) => b.organismId === organism.id),
    [buildings, organism.id]
  );

  const filteredBuildings = useMemo(() => {
    return organismBuildings.filter((b) => {
      const matchesSource = sourceFilter === 'ALL' || b.dataSourceType === sourceFilter;
      const matchesSearch =
        searchQuery.trim() === '' ||
        b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.province.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.code.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesSource && matchesSearch;
    });
  }, [organismBuildings, sourceFilter, searchQuery]);

  const optimizationResult: PortfolioOptimizationResult = useMemo(() => {
    return optimizeOrganismPortfolio(
      organismBuildings,
      budgetCapM * 1_000_000,
      criterion,
      2040
    );
  }, [organismBuildings, budgetCapM, criterion]);

  const portfolioAggregates = useMemo(() => {
    const totalSqm = organismBuildings.reduce((acc, b) => acc + b.conditionedAreaSqm, 0);
    const roadmapCount = organismBuildings.filter((b) => Boolean(b.roadmapEntry)).length;
    const roadmapSqm = organismBuildings.reduce(
      (acc, b) => acc + (b.roadmapEntry?.art6EligibleSqm ?? 0),
      0
    );
    const avgConf = Math.round(
      organismBuildings.reduce((acc, b) => acc + getEffectiveConfidence(b), 0) /
        Math.max(1, organismBuildings.length)
    );

    const scenarios = organismBuildings.map((b) =>
      b.roadmapEntry
        ? calculateFromLevels(b, b.roadmapEntry.selectedLevels, b.roadmapEntry.scenarioId)
        : calculateFromLevels(b, SCENARIO_PRESETS.cumplimiento_art6.levels, 'cumplimiento_art6')
    );

    const invRange = scenarios.reduce(
      (acc, s) => ({
        min: acc.min + s.investmentRangeEur.min,
        max: acc.max + s.investmentRangeEur.max,
      }),
      { min: 0, max: 0 }
    );
    const saveRange = scenarios.reduce(
      (acc, s) => ({
        min: acc.min + s.annualEnergySavingsKwhRange.min,
        max: acc.max + s.annualEnergySavingsKwhRange.max,
      }),
      { min: 0, max: 0 }
    );

    return { totalSqm, roadmapCount, roadmapSqm, avgConf, invRange, saveRange };
  }, [organismBuildings]);

  const handleRunOptimization = () => {
    setHasExecutedOptimizer(true);
    setAppliedBanner(false);
  };

  const handleApplyOptimizedPlan = () => {
    onApplyOptimizationToRoadmap(optimizationResult.selectedBuildingIds);
    setAppliedBanner(true);
  };

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Organism Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBackToDashboard}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0F2942] mb-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Volver al Cuadro de Mando Nacional AGE</span>
          </button>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {organism.code} · {organism.name}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {organism.ministryName} · Cartera piloto de {organismBuildings.length} inmuebles (
            {formatNumberEs(portfolioAggregates.totalSqm)} m² acondicionados)
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="org-selector" className="text-xs font-medium text-slate-600">
            Organismo:
          </label>
          <select
            id="org-selector"
            value={organism.id}
            onChange={(e) => {
              onChangeOrganism(e.target.value);
              setHasExecutedOptimizer(false);
              setAppliedBanner(false);
            }}
            className="text-sm border border-slate-300 bg-white rounded-md px-3 py-1.5 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
          >
            {ORGANISMS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.code} — {o.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Persistent 6-element Traceability Strip at Organism Level */}
      <TraceabilityStrip
        dataSourceType={
          organismBuildings.every((b) => b.dataSourceType === 'XML')
            ? 'XML'
            : organismBuildings.some((b) => b.dataSourceType === 'SIN_CEE')
            ? 'PDF'
            : 'XML'
        }
        dataProvenanceLabel={`Cartera ${organism.code}: mezcla de XML, PDF e hipótesis patrimoniales`}
        confidenceIndex={portfolioAggregates.avgConf}
        investmentRangeEur={portfolioAggregates.invRange}
        savingsKwhYearRange={portfolioAggregates.saveRange}
        recommendedAction="Ejecutar optimización presupuestaria 2027–2040 priorizando XML verificados"
        contributesArt6={portfolioAggregates.roadmapSqm > 0}
        art6EligibleSqm={
          portfolioAggregates.roadmapSqm > 0
            ? portfolioAggregates.roadmapSqm
            : optimizationResult.totalArt6SqmCovered
        }
        accreditationNature="ESTIMACION_PLANIFICACION"
        compact
      />

      {/* Building Portfolio Table (Step 2) */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Cartera de edificios del organismo
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {portfolioAggregates.roadmapCount} de {organismBuildings.length} edificios incorporados a la hoja de ruta · Haga clic en un inmueble para caracterizarlo
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrar por edificio o provincia..."
                className="pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2942] w-56"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {(
                [
                  { id: 'ALL', label: 'Todos' },
                  { id: 'XML', label: 'XML' },
                  { id: 'PDF', label: 'PDF' },
                  { id: 'SIN_CEE', label: 'Sin CEE' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSourceFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    sourceFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Edificio y ubicación</th>
                <th className="py-3 px-3">Origen / Calidad</th>
                <th className="py-3 px-3 text-right">Confianza</th>
                <th className="py-3 px-3 text-center">Calif.</th>
                <th className="py-3 px-3 text-right">Sup. útil</th>
                <th className="py-3 px-3 text-right">Inversión est.</th>
                <th className="py-3 px-3 text-right">Ahorro est.</th>
                <th className="py-3 px-3">Estado / Art. 6</th>
                <th className="py-3 px-4 text-right">Análisis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredBuildings.map((b) => {
                const effConf = getEffectiveConfidence(b);
                const scenario = b.roadmapEntry
                  ? calculateFromLevels(b, b.roadmapEntry.selectedLevels, b.roadmapEntry.scenarioId)
                  : calculateFromLevels(
                      b,
                      SCENARIO_PRESETS.cumplimiento_art6.levels,
                      'cumplimiento_art6'
                    );
                const isSelectedInOpt =
                  hasExecutedOptimizer && optimizationResult.selectedBuildingIds.includes(b.id);
                const accNature = getAccreditationNature(b, scenario.meetsArt6Threshold);

                return (
                  <tr
                    key={b.id}
                    className={`transition-colors ${
                      isSelectedInOpt ? 'bg-[#F0FDF4]/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 text-sm">{b.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {b.code} · {b.province} · Zona {b.climateZone}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <div className="font-medium text-slate-800">
                        {b.dataSourceType === 'XML'
                          ? 'XML Certificado'
                          : b.dataSourceType === 'PDF'
                          ? 'PDF (IA)'
                          : 'Sin CEE'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {accNature === 'SUSCEPTIBLE_ACREDITACION'
                          ? 'Apto acreditación'
                          : accNature === 'PRELIMINAR_SIN_CEE'
                          ? 'Requiere CEE previo'
                          : 'Planificación'}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                      <span
                        className={
                          effConf >= 85
                            ? 'text-[#15803D]'
                            : effConf >= 65
                            ? 'text-[#B45309]'
                            : 'text-[#B91C1C]'
                        }
                      >
                        {effConf}%
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <EnergyRatingBadge rating={b.currentRating} size="sm" />
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800">
                      {formatNumberEs(b.conditionedAreaSqm)} m²
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 text-xs">
                      {formatEurRange(scenario.investmentRangeEur)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#15803D] text-xs">
                      {scenario.primaryEnergyReductionPctRange.min.toFixed(0)}–
                      {scenario.primaryEnergyReductionPctRange.max.toFixed(0)}%
                    </td>
                    <td className="py-3 px-3 text-xs">
                      {b.roadmapEntry ? (
                        <div className="text-[#15803D] font-semibold">
                          En hoja de ruta ({b.roadmapEntry.targetYear})
                        </div>
                      ) : isSelectedInOpt ? (
                        <div className="text-[#0F2942] font-semibold">
                          Priorizado por optimizador
                        </div>
                      ) : (
                        <div className="text-slate-500">Pendiente de planificar</div>
                      )}
                      <div className="text-[11px] text-slate-500">
                        {scenario.meetsArt6Threshold
                          ? `+${formatNumberEs(b.conditionedAreaSqm)} m² Art. 6`
                          : 'No computa Art. 6'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectBuilding(b.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-[#0F2942] text-white rounded hover:bg-[#163859] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>
                          {b.dataSourceType === 'XML'
                            ? 'Analizar XML'
                            : b.dataSourceType === 'PDF'
                            ? 'Validar PDF'
                            : 'Hipótesis'}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Portfolio Budget Optimizer (Steps 9 & 10) */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F2942] mb-1">
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              <span>Optimizador presupuestario y proyección 2027–2040</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              Priorización de cartera con restricción presupuestaria
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ajuste el techo presupuestario disponible y el criterio de priorización para seleccionar automáticamente los inmuebles con mayor retorno normativo y energético.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRunOptimization}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0F2942] text-white text-sm font-semibold rounded-lg hover:bg-[#163859] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Ejecutar optimización</span>
          </button>
        </div>

        {/* Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="flex justify-between items-center mb-2">
              <label htmlFor="budget-slider" className="text-xs font-semibold text-slate-700">
                Techo presupuestario disponible
              </label>
              <span className="text-base font-bold font-mono tabular-nums text-[#0F2942]">
                {budgetCapM.toFixed(1)} M€
              </span>
            </div>
            <input
              id="budget-slider"
              type="range"
              min={2}
              max={18}
              step={0.5}
              value={budgetCapM}
              onChange={(e) => {
                setBudgetCapM(Number(e.target.value));
                setHasExecutedOptimizer(true);
                setAppliedBanner(false);
              }}
              className="w-full accent-[#0F2942] cursor-pointer"
            />
            <div className="flex justify-between text-[11px] font-mono text-slate-500 mt-1">
              <span>2,0 M€</span>
              <span>10,0 M€</span>
              <span>18,0 M€</span>
            </div>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              Criterio principal de priorización
            </span>
            <div className="grid grid-cols-1 gap-1.5">
              {(
                [
                  { id: 'art6_m2', label: 'Máxima superficie Art. 6 por € invertido' },
                  { id: 'co2', label: 'Máxima reducción de emisiones (tCO₂eq/€)' },
                  { id: 'rentabilidad', label: 'Mejor rentabilidad / menor retorno (Payback)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setCriterion(opt.id);
                    setHasExecutedOptimizer(true);
                    setAppliedBanner(false);
                  }}
                  className={`text-left px-3 py-1.5 text-xs rounded border transition-colors cursor-pointer ${
                    criterion === opt.id
                      ? 'bg-[#0F2942] text-white border-[#0F2942] font-medium'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex flex-col justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-700 mb-2">
                Resultado de la selección
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-500 block">Edificios priorizados</span>
                  <span className="text-lg font-bold font-mono tabular-nums text-slate-900">
                    {optimizationResult.selectedBuildingIds.length} / {organismBuildings.length}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Superficie Art. 6</span>
                  <span className="text-lg font-bold font-mono tabular-nums text-[#15803D]">
                    {formatNumberEs(optimizationResult.totalArt6SqmCovered)} m²
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Inversión comprometida</span>
                  <span className="font-semibold font-mono tabular-nums text-slate-900">
                    {formatEurRange(optimizationResult.totalCommittedInvestmentRange)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Descarbonización</span>
                  <span className="font-semibold font-mono tabular-nums text-[#15803D]">
                    -{optimizationResult.totalAnnualCo2SavedTons} tCO₂/año
                  </span>
                </div>
              </div>
            </div>

            {hasExecutedOptimizer && (
              <div className="mt-3 pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleApplyOptimizedPlan}
                  className="w-full py-1.5 px-3 text-xs font-semibold bg-[#15803D] text-white rounded hover:bg-[#166534] transition-colors cursor-pointer"
                >
                  Incorporar selección a la hoja de ruta ({optimizationResult.selectedBuildingIds.length})
                </button>
              </div>
            )}
          </div>
        </div>

        {appliedBanner && (
          <div className="flex items-center gap-2 p-3 bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg text-xs text-[#15803D] font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Selección incorporada a la hoja de ruta de {organism.code}. La proyección de cumplimiento 2027–2040 y el Cuadro de Mando Nacional han sido actualizados.
            </span>
          </div>
        )}

        {/* Selected vs Excluded Priority List + Trajectory Chart */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-5 border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
              Orden de prioridad resultante (Techo: {budgetCapM.toFixed(1)} M€ · Uso {optimizationResult.budgetUtilizationPct}%)
            </div>
            <div className="divide-y divide-slate-200 max-h-[320px] overflow-y-auto">
              {organismBuildings.map((b) => {
                const isIncluded = optimizationResult.selectedBuildingIds.includes(b.id);
                const sc = b.roadmapEntry
                  ? calculateFromLevels(b, b.roadmapEntry.selectedLevels, b.roadmapEntry.scenarioId)
                  : calculateFromLevels(
                      b,
                      SCENARIO_PRESETS.cumplimiento_art6.levels,
                      'cumplimiento_art6'
                    );
                return (
                  <div
                    key={b.id}
                    className={`px-4 py-2.5 flex items-center justify-between gap-3 text-xs ${
                      isIncluded ? 'bg-white' : 'bg-slate-50/70 opacity-75'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">{b.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {formatNumberEs(b.conditionedAreaSqm)} m² · {b.dataSourceType} ·{' '}
                        {formatEurCompact((sc.investmentRangeEur.min + sc.investmentRangeEur.max) / 2)}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      {isIncluded ? (
                        <span className="inline-flex items-center gap-1 text-[#15803D] font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Seleccionado</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Diferido</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="xl:col-span-7">
            <ComplianceTrajectoryChart
              data={optimizationResult.yearlyProjection}
              title={`Proyección de cumplimiento ${organism.code} (2026–2040)`}
              subtitle="Comparativa entre la meta normativa del 3% anual, la hoja de ruta comprometida y el plan optimizado"
              height={265}
            />
          </div>
        </div>
      </section>
    </div>
  );
};
