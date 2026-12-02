import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Filter,
  Search,
  ShieldCheck,
  TrendingDown,
} from 'lucide-react';
import {
  MINISTRIES,
  NATIONAL_AGE_TRAJECTORY_2026_2040,
  ORGANISMS,
  ProvincialCluster,
  SPAIN_PROVINCIAL_CLUSTERS,
} from '../../data/mockData';
import { Building, Organism } from '../../types/sigee';
import { calculateFromLevels, formatEurCompact, formatNumberEs, SCENARIO_PRESETS } from '../../utils/calculations';
import { ComplianceTrajectoryChart } from '../charts/ComplianceTrajectoryChart';
import { SpainMap } from '../charts/SpainMap';
import { TraceabilityStrip } from '../common/TraceabilityStrip';

interface AgeDashboardViewProps {
  buildings: Building[];
  onSelectOrganism: (organismId: string) => void;
  onSelectBuilding: (buildingId: string) => void;
}

export const AgeDashboardView: React.FC<AgeDashboardViewProps> = ({
  buildings,
  onSelectOrganism,
  onSelectBuilding,
}) => {
  const [riskFilter, setRiskFilter] = useState<'ALL' | 'Bajo' | 'Moderado' | 'Alto'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProvince, setSelectedProvince] = useState<string | null>(null);

  const ageAggregates = useMemo(() => {
    const totalSqm = MINISTRIES.reduce((acc, m) => acc + m.totalSqm, 0);
    const annualArt6TargetSqm = Math.round(totalSqm * 0.03);
    const totalProgrammed = MINISTRIES.reduce((acc, m) => acc + m.programmedInvestmentEur, 0);
    const totalRequired = MINISTRIES.reduce((acc, m) => acc + m.requiredInvestmentEur, 0);
    const roadmapBuildings = buildings.filter((b) => Boolean(b.roadmapEntry));
    const addedRoadmapInvMid = roadmapBuildings.reduce((acc, b) => {
      if (!b.roadmapEntry) return acc;
      return acc + (b.roadmapEntry.investmentRangeEur.min + b.roadmapEntry.investmentRangeEur.max) / 2;
    }, 0);
    const addedRoadmapSqm = roadmapBuildings.reduce(
      (acc, b) => acc + (b.roadmapEntry?.art6EligibleSqm ?? 0),
      0
    );

    const xmlCount = buildings.filter((b) => b.dataSourceType === 'XML').length;
    const pdfCount = buildings.filter((b) => b.dataSourceType === 'PDF').length;
    const sinCeeCount = buildings.filter((b) => b.dataSourceType === 'SIN_CEE').length;

    const avgConfidence = Math.round(
      buildings.reduce((acc, b) => acc + b.confidenceIndex, 0) / Math.max(1, buildings.length)
    );

    // Aggregate investment and savings range across demo portfolio
    const scenarioList = buildings.map((b) =>
      b.roadmapEntry
        ? calculateFromLevels(b, b.roadmapEntry.selectedLevels, b.roadmapEntry.scenarioId)
        : calculateFromLevels(b, SCENARIO_PRESETS.cumplimiento_art6.levels, 'cumplimiento_art6')
    );

    const invRange = scenarioList.reduce(
      (acc, s) => ({
        min: acc.min + s.investmentRangeEur.min,
        max: acc.max + s.investmentRangeEur.max,
      }),
      { min: 0, max: 0 }
    );
    const saveRange = scenarioList.reduce(
      (acc, s) => ({
        min: acc.min + s.annualEnergySavingsKwhRange.min,
        max: acc.max + s.annualEnergySavingsKwhRange.max,
      }),
      { min: 0, max: 0 }
    );

    return {
      totalSqm,
      annualArt6TargetSqm,
      totalProgrammed: totalProgrammed + addedRoadmapInvMid,
      totalRequired,
      fundingCoveragePct: Math.round(((totalProgrammed + addedRoadmapInvMid) / totalRequired) * 100),
      complianceGap2030Pct: Math.max(0, 32 - Math.round((addedRoadmapSqm / 50_000) * 4)),
      addedRoadmapSqm,
      xmlCount,
      pdfCount,
      sinCeeCount,
      avgConfidence,
      invRange,
      saveRange,
    };
  }, [buildings]);

  const filteredOrganisms = useMemo(() => {
    return ORGANISMS.filter((org) => {
      const matchesRisk = riskFilter === 'ALL' || org.riskLevel === riskFilter;
      const matchesSearch =
        searchQuery.trim() === '' ||
        org.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        org.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        org.ministryName.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesRisk && matchesSearch;
    });
  }, [riskFilter, searchQuery]);

  const handleClusterClick = (cluster: ProvincialCluster) => {
    setSelectedProvince(cluster.province);
    if (cluster.highlightBuildingId) {
      onSelectOrganism(cluster.dominantOrganismId);
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive Header Banner */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0F2942] mb-1">
            Administración General del Estado · Cuadro de Mando Nacional
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Planificación energética y cumplimiento del artículo 6
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Seguimiento consolidado del parque edificado de la AGE sujeto a la Directiva (UE) 2023/1791
            (objetivo anual del 3% de superficie renovada hacia Edificios de Consumo de Energía Casi Nulo).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onSelectOrganism('org_tgss')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0F2942] text-white text-sm font-medium rounded-lg hover:bg-[#163859] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Explorar cartera TGSS (Demo)</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 4 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Objetivo anual Art. 6 (3% AGE)</span>
            <Building2 className="w-4 h-4 text-[#0F2942]" aria-hidden="true" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {formatNumberEs(ageAggregates.annualArt6TargetSqm)}
            </span>
            <span className="text-xs font-medium text-slate-500">m²/año</span>
          </div>
          <p className="text-xs text-slate-600 mt-2">
            Sobre un parque sujeto de{' '}
            <span className="font-mono tabular-nums font-semibold">
              {formatNumberEs(ageAggregates.totalSqm)} m²
            </span>{' '}
            (1.054 edificios &gt; 250 m²).
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Inversión programada 2026–2030</span>
            <ShieldCheck className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {formatEurCompact(ageAggregates.totalProgrammed)}
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              / {formatEurCompact(ageAggregates.totalRequired)}
            </span>
          </div>
          <div className="mt-2.5">
            <div className="flex justify-between text-[11px] text-slate-500 mb-1">
              <span>Cobertura presupuestaria actual</span>
              <span className="font-mono font-semibold text-slate-800 tabular-nums">
                {ageAggregates.fundingCoveragePct}%
              </span>
            </div>
            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0F2942]"
                style={{ width: `${Math.min(100, ageAggregates.fundingCoveragePct)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Riesgo de incumplimiento 2030</span>
            <AlertTriangle className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#B45309]">
              Moderado – Alto
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-2">
            Brecha estimada sin optimización:{' '}
            <span className="font-mono tabular-nums font-semibold text-[#B91C1C]">
              -{ageAggregates.complianceGap2030Pct}%
            </span>{' '}
            sobre la meta acumulada 2030.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Calidad del dato en cartera piloto</span>
            <TrendingDown className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {ageAggregates.avgConfidence}%
            </span>
            <span className="text-xs text-slate-500">confianza media</span>
          </div>
          <p className="text-xs text-slate-600 mt-2 font-mono tabular-nums">
            {ageAggregates.xmlCount} XML · {ageAggregates.pdfCount} PDF · {ageAggregates.sinCeeCount} Sin CEE
          </p>
        </div>
      </div>

      {/* Persistent 6-element Traceability Strip (AGE consolidated sample) */}
      <TraceabilityStrip
        dataSourceType="XML"
        dataProvenanceLabel={`Cartera consolidada (${buildings.length} inmuebles piloto: XML, PDF e hipótesis)`}
        confidenceIndex={ageAggregates.avgConfidence}
        investmentRangeEur={ageAggregates.invRange}
        savingsKwhYearRange={ageAggregates.saveRange}
        savingsPctRange={{ min: 34, max: 49 }}
        recommendedAction="Priorizar edificios con XML verificado + validar PDF pendientes + licitar CEE en inmuebles sin etiqueta"
        contributesArt6={true}
        art6EligibleSqm={buildings.reduce((acc, b) => acc + b.conditionedAreaSqm, 0)}
        accreditationNature="ESTIMACION_PLANIFICACION"
        compact
      />

      {/* Charts & Map Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7">
          <ComplianceTrajectoryChart
            data={NATIONAL_AGE_TRAJECTORY_2026_2040}
            title="Proyección nacional de cumplimiento Art. 6 (2026–2040)"
            subtitle="Superficie acumulada renovada bajo estándar NZEB (m²) frente al objetivo lineal del 3% anual"
          />
        </div>
        <div className="xl:col-span-5">
          <SpainMap
            clusters={SPAIN_PROVINCIAL_CLUSTERS}
            onSelectCluster={handleClusterClick}
            selectedProvince={selectedProvince}
          />
        </div>
      </div>

      {/* Organisms & Ministries Filterable Table (Step 2 entry) */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Organismos y carteras patrimoniales de la AGE
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Seleccione un organismo para auditar sus edificios, analizar sistemas y optimizar el presupuesto
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search input */}
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar organismo o ministerio..."
                className="pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2942] w-64"
              />
            </div>

            {/* Segmented risk filter */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md" role="group" aria-label="Filtrar por nivel de riesgo">
              <Filter className="w-3.5 h-3.5 text-slate-500 ml-1.5 mr-1" aria-hidden="true" />
              {(['ALL', 'Bajo', 'Moderado', 'Alto'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setRiskFilter(level)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    riskFilter === level
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {level === 'ALL' ? 'Todos' : `Riesgo ${level}`}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Organismo</th>
                <th className="py-3 px-4">Ministerio de adscripción</th>
                <th className="py-3 px-4 text-right">Edificios</th>
                <th className="py-3 px-4 text-right">Superficie sujeta</th>
                <th className="py-3 px-4 text-right">Meta anual Art. 6</th>
                <th className="py-3 px-4 text-right">Presupuesto base</th>
                <th className="py-3 px-4">Riesgo</th>
                <th className="py-3 px-4 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredOrganisms.map((org: Organism) => {
                const orgDemoBuildings = buildings.filter((b) => b.organismId === org.id);
                const riskClass =
                  org.riskLevel === 'Bajo'
                    ? 'text-[#15803D]'
                    : org.riskLevel === 'Moderado'
                    ? 'text-[#B45309]'
                    : 'text-[#B91C1C]';

                return (
                  <tr
                    key={org.id}
                    className="hover:bg-slate-50 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">{org.code} · {org.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {orgDemoBuildings.length} inmuebles detallados en módulo piloto
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 text-xs">{org.ministryName}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800">
                      {org.buildingsCountTotal}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800">
                      {formatNumberEs(org.totalPortfolioSqm)} m²
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-[#0F2942]">
                      {formatNumberEs(org.art6AnnualTargetSqm)} m²/año
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800">
                      {formatEurCompact(org.annualBaselineBudgetEur)}/año
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`text-xs font-semibold ${riskClass}`}>
                        {org.riskLevel}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectOrganism(org.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F2942] border border-[#0F2942]/30 rounded hover:bg-[#0F2942] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>Abrir cartera</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Direct access bar to the 3 showcase data-quality cases */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-600">
            Acceso directo a los tres casos de calidad de información en TGSS:
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectBuilding('b_tgss_madrid_lopez')}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded hover:border-[#0F2942] text-slate-800 cursor-pointer whitespace-nowrap"
            >
              Caso 1 · XML certificado (Madrid)
            </button>
            <button
              type="button"
              onClick={() => onSelectBuilding('b_tgss_sevilla_pdf')}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded hover:border-[#0F2942] text-slate-800 cursor-pointer whitespace-nowrap"
            >
              Caso 2 · Solo PDF con IA (Sevilla)
            </button>
            <button
              type="button"
              onClick={() => onSelectBuilding('b_tgss_valladolid_sincee')}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded hover:border-[#0F2942] text-slate-800 cursor-pointer whitespace-nowrap"
            >
              Caso 3 · Sin CEE / Hipótesis (Valladolid)
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
