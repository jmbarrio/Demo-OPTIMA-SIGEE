import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Code2,
  FileSearch,
  FileText,
  Layers,
  RotateCcw,
  ShieldAlert,
  Sliders,
} from 'lucide-react';
import {
  Building,
  HypothesisInputs,
  OptimizationLevel,
  PdfExtractedField,
  RoadmapEntry,
  ScenarioId,
  SystemKey,
} from '../../types/sigee';
import {
  calculateFromLevels,
  computeHypothesisBaseline,
  formatEurRange,
  formatNumberEs,
  generateAllScenarios,
  getEffectiveConfidence,
  SCENARIO_PRESETS,
} from '../../utils/calculations';
import { ScenarioComparisonChart } from '../charts/ScenarioComparisonChart';
import { EnergyRatingComparison } from '../common/EnergyRatingScale';
import { TraceabilityStrip } from '../common/TraceabilityStrip';

interface BuildingWorkspaceViewProps {
  building: Building;
  onUpdateBuilding: (updated: Building) => void;
  onIncorporateRoadmap: (buildingId: string, entry: RoadmapEntry) => void;
  onBackToOrganism: (organismId: string) => void;
}

type WizardStepId = 'caracterizacion' | 'optimizacion' | 'escenarios' | 'hoja_ruta';

export const BuildingWorkspaceView: React.FC<BuildingWorkspaceViewProps> = ({
  building,
  onUpdateBuilding,
  onIncorporateRoadmap,
  onBackToOrganism,
}) => {
  const [activeStep, setActiveStep] = useState<WizardStepId>('caracterizacion');
  const [showXmlRaw, setShowXmlRaw] = useState(false);
  const [xmlImportFeedback, setXmlImportFeedback] = useState<string | null>(null);

  // Selected optimization levels for the 5 systems
  const [selectedLevels, setSelectedLevels] = useState<Record<SystemKey, OptimizationLevel>>(
    building.roadmapEntry?.selectedLevels ?? SCENARIO_PRESETS.cumplimiento_art6.levels
  );
  const [selectedScenarioId, setSelectedScenarioId] = useState<ScenarioId>(
    building.roadmapEntry?.scenarioId ?? 'cumplimiento_art6'
  );

  // PDF inspection state
  const [selectedPdfPage, setSelectedPdfPage] = useState<number>(1);
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [editingFieldValue, setEditingFieldValue] = useState<string>('');

  // Roadmap form state
  const [targetYear, setTargetYear] = useState<number>(building.roadmapEntry?.targetYear ?? 2028);
  const [fundingSource, setFundingSource] = useState<RoadmapEntry['fundingSource']>(
    building.roadmapEntry?.fundingSource ??
      (building.dataSourceType === 'SIN_CEE' ? 'Pendiente de asignación' : 'PRTR / MRR')
  );
  const [roadmapSaved, setRoadmapSaved] = useState<boolean>(false);

  // Sync local states when switching buildings
  useEffect(() => {
    setSelectedLevels(
      building.roadmapEntry?.selectedLevels ?? SCENARIO_PRESETS.cumplimiento_art6.levels
    );
    setSelectedScenarioId(building.roadmapEntry?.scenarioId ?? 'cumplimiento_art6');
    setTargetYear(building.roadmapEntry?.targetYear ?? 2028);
    setFundingSource(
      building.roadmapEntry?.fundingSource ??
        (building.dataSourceType === 'SIN_CEE' ? 'Pendiente de asignación' : 'PRTR / MRR')
    );
    setActiveStep('caracterizacion');
    setShowXmlRaw(false);
    setXmlImportFeedback(null);
    setRoadmapSaved(false);
    setEditingFieldId(null);
  }, [building.id]);

  // Recalculate live engineering metrics for current custom levels
  const currentCalculation = useMemo(
    () =>
      calculateFromLevels(
        building,
        selectedLevels,
        selectedScenarioId,
        SCENARIO_PRESETS[selectedScenarioId].name,
        SCENARIO_PRESETS[selectedScenarioId].subtitle
      ),
    [building, selectedLevels, selectedScenarioId]
  );

  // All 4 standard scenarios for comparison (Step 7)
  const allScenarios = useMemo(() => generateAllScenarios(building), [building]);

  const unvalidatedCriticalPdfFields = useMemo(
    () => building.pdfFields?.filter((f) => f.isCritical && !f.validated) ?? [],
    [building.pdfFields]
  );

  const isPdfBlocked =
    building.dataSourceType === 'PDF' && unvalidatedCriticalPdfFields.length > 0;

  const handleSimulateXmlReimport = () => {
    setXmlImportFeedback(
      `Archivo ${building.xmlMetadata?.fileName} importado y validado frente a esquema XSD oficial. 5 sistemas energéticos segmentados.`
    );
  };

  const handleLevelChange = (sysKey: SystemKey, level: OptimizationLevel) => {
    setSelectedLevels((prev) => ({ ...prev, [sysKey]: level }));
    setRoadmapSaved(false);
  };

  const handleApplyScenarioPreset = (id: ScenarioId) => {
    setSelectedScenarioId(id);
    setSelectedLevels({ ...SCENARIO_PRESETS[id].levels });
    setRoadmapSaved(false);
  };

  const handleValidatePdfField = (fieldId: string, correctedVal?: string) => {
    if (!building.pdfFields) return;
    const updatedFields: PdfExtractedField[] = building.pdfFields.map((f) => {
      if (f.id !== fieldId) return f;
      return {
        ...f,
        validated: true,
        correctedValue: correctedVal ?? f.correctedValue,
        extractedValue: correctedVal ?? f.extractedValue,
        confidencePct: correctedVal ? 100 : Math.max(f.confidencePct, 95),
      };
    });

    const newConf = Math.round(
      updatedFields.reduce((acc, f) => acc + (f.validated ? Math.max(f.confidencePct, 92) : f.confidencePct), 0) /
        updatedFields.length
    );

    onUpdateBuilding({
      ...building,
      pdfFields: updatedFields,
      confidenceIndex: Math.min(89, newConf),
    });
    setEditingFieldId(null);
  };

  const handleHypothesisChange = (patch: Partial<HypothesisInputs>) => {
    if (!building.hypothesisInputs) return;
    const nextInputs: HypothesisInputs = { ...building.hypothesisInputs, ...patch };
    const baseline = computeHypothesisBaseline(nextInputs);

    onUpdateBuilding({
      ...building,
      conditionedAreaSqm: nextInputs.usefulAreaSqm,
      climateZone: nextInputs.climateZone,
      constructionYear: nextInputs.constructionYear,
      currentPrimaryEnergyKwhSqm: baseline.primaryEnergyKwhSqm,
      currentEmissionsKgCo2Sqm: baseline.emissionsKgCo2Sqm,
      annualEnergySpendEur: baseline.annualSpendEur,
      currentRating: baseline.estimatedCurrentRating,
      hypothesisInputs: nextInputs,
    });
    setRoadmapSaved(false);
  };

  const handleSaveRoadmap = () => {
    const entry: RoadmapEntry = {
      buildingId: building.id,
      scenarioId: selectedScenarioId,
      scenarioName: currentCalculation.name,
      targetYear,
      fundingSource,
      selectedLevels,
      investmentRangeEur: currentCalculation.investmentRangeEur,
      savingsKwhYearRange: currentCalculation.annualEnergySavingsKwhRange,
      savingsEurYearRange: currentCalculation.annualSavingsEurRange,
      co2ReductionTonsYear: currentCalculation.co2ReductionTonsYear,
      estimatedRating: currentCalculation.estimatedRating,
      contributesArt6: currentCalculation.meetsArt6Threshold,
      art6EligibleSqm: currentCalculation.art6EligibleSqm,
      accreditationNature: currentCalculation.accreditationNature,
      requiresPriorCee: building.dataSourceType === 'SIN_CEE',
      incorporatedAt: new Date().toLocaleDateString('es-ES'),
    };
    onIncorporateRoadmap(building.id, entry);
    setRoadmapSaved(true);
  };

  const wizardTabs: { id: WizardStepId; label: string; stepNum: string }[] = [
    {
      id: 'caracterizacion',
      stepNum: '01',
      label:
        building.dataSourceType === 'XML'
          ? 'Importación XML y sistemas'
          : building.dataSourceType === 'PDF'
          ? 'Extracción IA (PDF) y sistemas'
          : 'Hipótesis base (Sin CEE)',
    },
    { id: 'optimizacion', stepNum: '02', label: 'Grados de optimización' },
    { id: 'escenarios', stepNum: '03', label: 'Comparativa de escenarios' },
    { id: 'hoja_ruta', stepNum: '04', label: 'Hoja de ruta del edificio' },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Building Summary */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => onBackToOrganism(building.organismId)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0F2942] mb-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Volver a la cartera del organismo</span>
          </button>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {building.name}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {building.code} · {building.address} ({building.municipality}, {building.province}) · Año{' '}
            {building.constructionYear} · Zona climática {building.climateZone} ·{' '}
            <span className="font-mono tabular-nums font-medium text-slate-700">
              {formatNumberEs(building.conditionedAreaSqm)} m² útiles
            </span>
          </p>
        </div>

        <div className="flex items-center gap-5 bg-white border border-slate-200 rounded-lg px-4 py-2.5 shrink-0">
          <EnergyRatingComparison
            current={building.currentRating}
            estimated={currentCalculation.estimatedRating}
            isPreliminary={building.dataSourceType === 'SIN_CEE'}
          />
          <div className="h-9 w-px bg-slate-200" />
          <div className="text-xs">
            <div className="text-slate-500">Consumo base actual</div>
            <div className="font-mono font-semibold text-slate-900 tabular-nums">
              {building.currentPrimaryEnergyKwhSqm} kWh/m²·año
            </div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums">
              Gasto: {formatNumberEs(building.annualEnergySpendEur)} €/año
            </div>
          </div>
        </div>
      </div>

      {/* Persistent 6-Element Mandatory Traceability Strip */}
      <TraceabilityStrip
        dataSourceType={building.dataSourceType}
        dataProvenanceLabel={building.dataProvenanceLabel}
        confidenceIndex={getEffectiveConfidence(building)}
        investmentRangeEur={currentCalculation.investmentRangeEur}
        savingsKwhYearRange={currentCalculation.annualEnergySavingsKwhRange}
        savingsPctRange={currentCalculation.primaryEnergyReductionPctRange}
        recommendedAction={currentCalculation.recommendedAction}
        contributesArt6={currentCalculation.meetsArt6Threshold}
        art6EligibleSqm={currentCalculation.art6EligibleSqm}
        accreditationNature={currentCalculation.accreditationNature}
      />

      {/* Step-by-Step Wizard Navigation */}
      <nav
        aria-label="Pasos de planificación del edificio"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2 bg-slate-100 p-1.5 rounded-lg border border-slate-200"
      >
        {wizardTabs.map((tab) => {
          const isActive = activeStep === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveStep(tab.id)}
              className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer text-left ${
                isActive
                  ? 'bg-[#0F2942] text-white'
                  : 'text-slate-700 hover:bg-white hover:text-slate-900'
              }`}
            >
              <span
                className={`font-mono text-[11px] ${
                  isActive ? 'text-slate-300' : 'text-slate-400'
                }`}
              >
                {tab.stepNum}.
              </span>
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ==================== STEP 1: CHARACTERIZATION BY DATA SOURCE ==================== */}
      {activeStep === 'caracterizacion' && (
        <div className="space-y-5">
          {/* CASE 1: XML */}
          {building.dataSourceType === 'XML' && building.xmlMetadata && (
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <div className="text-xs font-semibold text-[#15803D] mb-0.5">
                    Caso 1 · Certificación energética estructurada (XML oficial)
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Importación XML y segmentación automática en 5 sistemas
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Archivo: <span className="font-mono">{building.xmlMetadata.fileName}</span> ·{' '}
                    {building.xmlMetadata.toolVersion} · Reg.{' '}
                    <span className="font-mono">{building.xmlMetadata.registrationCode}</span> (
                    {building.xmlMetadata.issueDate})
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowXmlRaw((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded hover:bg-slate-50 text-slate-700 cursor-pointer whitespace-nowrap"
                  >
                    <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{showXmlRaw ? 'Ocultar XML' : 'Inspeccionar XML'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSimulateXmlReimport}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0F2942] text-white rounded hover:bg-[#163859] cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reprocesar XML</span>
                  </button>
                </div>
              </div>

              {xmlImportFeedback && (
                <div className="p-3 bg-[#F0FDF4] border border-[#BBF7D0] rounded text-xs text-[#15803D] font-medium flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{xmlImportFeedback}</span>
                </div>
              )}

              {showXmlRaw && (
                <pre className="p-4 bg-slate-900 text-slate-100 rounded-lg text-xs font-mono overflow-x-auto leading-relaxed">
                  {building.xmlMetadata.xmlSnippet}
                </pre>
              )}
            </section>
          )}

          {/* CASE 2: PDF ONLY (AI EXTRACTION + VALIDATION) */}
          {building.dataSourceType === 'PDF' && building.pdfFields && (
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <div className="text-xs font-semibold text-[#B45309] mb-0.5">
                    Caso 2 · Certificado disponible únicamente en PDF (sin XML)
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Extracción documental asistida por IA y validación de campos críticos
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Cada parámetro extraído muestra la página exacta del PDF original y su nivel de confianza. Valide o corrija los campos críticos antes de continuar.
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-xs text-slate-500">Campos críticos pendientes</div>
                  <div
                    className={`text-lg font-bold font-mono tabular-nums ${
                      unvalidatedCriticalPdfFields.length === 0
                        ? 'text-[#15803D]'
                        : 'text-[#B91C1C]'
                    }`}
                  >
                    {unvalidatedCriticalPdfFields.length} pendientes
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Simulated PDF Page Viewer */}
                <div className="lg:col-span-5 border border-slate-200 rounded-lg bg-slate-50 p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                        <FileText className="w-4 h-4 text-[#0F2942]" aria-hidden="true" />
                        Visor del documento PDF
                      </span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((pg) => (
                          <button
                            key={pg}
                            type="button"
                            onClick={() => setSelectedPdfPage(pg)}
                            className={`w-7 h-7 text-xs font-mono rounded cursor-pointer transition-colors ${
                              selectedPdfPage === pg
                                ? 'bg-[#0F2942] text-white font-semibold'
                                : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {pg}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Simulated institutional PDF sheet */}
                    <div className="bg-white border border-slate-300 rounded p-4 shadow-xs text-xs space-y-3 min-h-[260px]">
                      <div className="flex justify-between items-center border-b border-slate-200 pb-2 text-[11px] text-slate-500">
                        <span>CERTIFICADO DE EFICIENCIA ENERGÉTICA</span>
                        <span className="font-mono">Pág. {selectedPdfPage} / 5</span>
                      </div>
                      <div className="font-semibold text-slate-800">{building.name}</div>
                      <div className="space-y-2 pt-1">
                        {building.pdfFields
                          .filter((f) => f.sourcePage === selectedPdfPage)
                          .map((field) => (
                            <div
                              key={field.id}
                              className={`p-2.5 rounded border ${
                                field.validated
                                  ? 'bg-[#F0FDF4] border-[#BBF7D0]'
                                  : 'bg-[#FFFBEB] border-[#FDE68A]'
                              }`}
                            >
                              <div className="text-[11px] text-slate-500">{field.sourceSection}</div>
                              <div className="font-medium text-slate-900 mt-0.5">
                                {field.fieldLabel}:{' '}
                                <span className="font-mono font-semibold">
                                  {field.extractedValue}
                                </span>
                              </div>
                            </div>
                          ))}
                        {building.pdfFields.filter((f) => f.sourcePage === selectedPdfPage)
                          .length === 0 && (
                          <p className="text-slate-500 italic py-6 text-center">
                            Página {selectedPdfPage}: metodología de cálculo y firmas técnicas sin parámetros críticos pendientes. Seleccione las páginas 1, 2, 3, 4 o 5 para inspeccionar los campos extraídos.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-500 mt-3">
                    Los campos con confianza inferior al 75% requieren confirmación expresa del gestor técnico.
                  </p>
                </div>

                {/* Extracted Structured Fields Table */}
                <div className="lg:col-span-7 border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                        <th className="py-2.5 px-3">Dato extraído</th>
                        <th className="py-2.5 px-3">Origen</th>
                        <th className="py-2.5 px-3 text-right">Confianza</th>
                        <th className="py-2.5 px-3">Estado</th>
                        <th className="py-2.5 px-3 text-right">Validación</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {building.pdfFields.map((field) => {
                        const isEditing = editingFieldId === field.id;
                        return (
                          <tr
                            key={field.id}
                            className="hover:bg-slate-50 cursor-pointer"
                            onClick={() => setSelectedPdfPage(field.sourcePage)}
                          >
                            <td className="py-3 px-3">
                              <div className="font-semibold text-slate-900">
                                {field.fieldLabel}
                                {field.isCritical && (
                                  <span className="ml-1.5 text-[10px] font-semibold text-[#B91C1C]">
                                    (Crítico)
                                  </span>
                                )}
                              </div>
                              {isEditing ? (
                                <div
                                  className="flex items-center gap-1.5 mt-1.5"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <input
                                    type="text"
                                    value={editingFieldValue}
                                    onChange={(e) => setEditingFieldValue(e.target.value)}
                                    className="px-2 py-1 border border-slate-300 rounded text-xs font-mono w-44"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleValidatePdfField(field.id, editingFieldValue)}
                                    className="px-2 py-1 bg-[#15803D] text-white rounded text-[11px] font-semibold cursor-pointer"
                                  >
                                    Guardar
                                  </button>
                                </div>
                              ) : (
                                <div className="font-mono text-slate-700 mt-0.5">
                                  {field.extractedValue}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 text-slate-600">
                              <span className="font-mono font-medium">Pág. {field.sourcePage}</span>
                              <div className="text-[11px] text-slate-400 truncate max-w-[140px]">
                                {field.sourceSection}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                              <span
                                className={
                                  field.confidencePct >= 85
                                    ? 'text-[#15803D]'
                                    : field.confidencePct >= 70
                                    ? 'text-[#B45309]'
                                    : 'text-[#B91C1C]'
                                }
                              >
                                {field.confidencePct}%
                              </span>
                            </td>
                            <td className="py-3 px-3">
                              {field.validated ? (
                                <span className="inline-flex items-center gap-1 text-[#15803D] font-semibold">
                                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  Validado
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[#B45309] font-semibold">
                                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                                  Revisar
                                </span>
                              )}
                            </td>
                            <td
                              className="py-3 px-3 text-right whitespace-nowrap"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {!field.validated ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleValidatePdfField(field.id)}
                                    className="px-2.5 py-1 bg-[#0F2942] text-white rounded text-[11px] font-semibold hover:bg-[#163859] cursor-pointer"
                                  >
                                    Validar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingFieldId(field.id);
                                      setEditingFieldValue(field.extractedValue);
                                    }}
                                    className="px-2 py-1 border border-slate-300 rounded text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                                  >
                                    Corregir
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingFieldId(field.id);
                                    setEditingFieldValue(field.extractedValue);
                                  }}
                                  className="text-[11px] text-slate-500 hover:text-slate-800 underline cursor-pointer"
                                >
                                  Editar
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {/* CASE 3: SIN CEE (HYPOTHESIS GENERATOR) */}
          {building.dataSourceType === 'SIN_CEE' && building.hypothesisInputs && (
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
              {/* Mandatory Institutional Advisory Banner */}
              <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-lg flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-xs leading-relaxed text-slate-800">
                  <div className="font-bold text-[#B91C1C] text-sm">
                    Edificio sin Certificado de Eficiencia Energética (CEE) registrado
                  </div>
                  <p className="mt-1">
                    SIGEE-AGE ha generado una <strong>hipótesis energética base</strong> a partir de la superficie inventariada y los consumos facturados. Todos los indicadores económicos y energéticos se muestran como <strong>rangos amplios de planificación</strong> y <strong>no son susceptibles de acreditación normativa Art. 6</strong>.
                  </p>
                  <p className="mt-1.5 font-semibold text-[#991B1B]">
                    Recomendación obligatoria: Obtener el Certificado de Eficiencia Energética (CEE) oficial antes de aprobar la inversión o licitar el proyecto.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Superficie útil (m²)
                  </label>
                  <input
                    type="number"
                    min={300}
                    max={50000}
                    step={50}
                    value={building.hypothesisInputs.usefulAreaSqm}
                    onChange={(e) =>
                      handleHypothesisChange({ usefulAreaSqm: Number(e.target.value) || 300 })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:ring-2 focus:ring-[#0F2942]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Año de construcción
                  </label>
                  <input
                    type="number"
                    min={1920}
                    max={2024}
                    value={building.hypothesisInputs.constructionYear}
                    onChange={(e) =>
                      handleHypothesisChange({ constructionYear: Number(e.target.value) || 1980 })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:ring-2 focus:ring-[#0F2942]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Zona climática CTE
                  </label>
                  <select
                    value={building.hypothesisInputs.climateZone}
                    onChange={(e) =>
                      handleHypothesisChange({
                        climateZone: e.target.value as HypothesisInputs['climateZone'],
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {['A3', 'B4', 'C2', 'D2', 'D3', 'E1'].map((z) => (
                      <option key={z} value={z}>
                        Zona {z}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Consumo eléctrico (kWh/año)
                  </label>
                  <input
                    type="number"
                    min={10000}
                    step={5000}
                    value={building.hypothesisInputs.annualElectricityKwh}
                    onChange={(e) =>
                      handleHypothesisChange({
                        annualElectricityKwh: Number(e.target.value) || 10000,
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:ring-2 focus:ring-[#0F2942]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Combustible térmico (kWh/año)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    value={building.hypothesisInputs.annualThermalFuelKwh}
                    onChange={(e) =>
                      handleHypothesisChange({
                        annualThermalFuelKwh: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:ring-2 focus:ring-[#0F2942]"
                  />
                </div>
              </div>
            </section>
          )}

          {/* 5 Segmented Building Systems Overview (Step 4) */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Segmentación en los 5 sistemas energéticos del edificio
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Diagnóstico actual de envolvente, climatización, iluminación, control y generación renovable
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveStep('optimizacion')}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F2942] text-white text-xs font-semibold rounded-md hover:bg-[#163859] cursor-pointer whitespace-nowrap"
              >
                <span>Configurar grados de optimización</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              {building.systems.map((sys) => {
                const condColor =
                  sys.conditionScore === 'Deficiente'
                    ? 'text-[#B91C1C]'
                    : sys.conditionScore === 'Mejorable'
                    ? 'text-[#B45309]'
                    : 'text-[#15803D]';
                return (
                  <div key={sys.key} className="p-4 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-xs font-bold text-slate-900">{sys.label}</span>
                        <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                          {sys.shareOfDemandPct}% peso
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {sys.currentDescription}
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-100 text-xs">
                      <div className="text-[11px] text-slate-500">{sys.technicalMetricLabel}</div>
                      <div className="font-mono font-semibold text-slate-900 mt-0.5">
                        {sys.currentMetricValue}
                      </div>
                      <div className={`text-[11px] font-semibold mt-1 ${condColor}`}>
                        Estado: {sys.conditionScore}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ==================== STEP 2: NORMALIZED OPTIMIZATION LEVELS (STEPS 5 & 6) ==================== */}
      {activeStep === 'optimizacion' && (
        <div className="space-y-5">
          {isPdfBlocked && (
            <div className="p-4 bg-[#FFFBEB] border border-[#FDE68A] rounded-lg flex items-center justify-between gap-4 text-xs text-slate-800">
              <div className="flex items-center gap-2.5">
                <FileSearch className="w-4 h-4 text-[#B45309] shrink-0" aria-hidden="true" />
                <span>
                  Hay <strong>{unvalidatedCriticalPdfFields.length} campos críticos del PDF</strong> pendientes de validación. Puede simular niveles, pero valide el certificado en el Paso 01 para consolidar la confianza.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveStep('caracterizacion')}
                className="px-3 py-1.5 bg-white border border-slate-300 rounded font-semibold hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                Ir a validar PDF
              </button>
            </div>
          )}

          {/* Live Calculated Output Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <div className="text-xs text-slate-500">Inversión estimada (rango)</div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatEurRange(currentCalculation.investmentRangeEur)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Retorno est.: {currentCalculation.estimatedPaybackYearsRange.min} –{' '}
                {currentCalculation.estimatedPaybackYearsRange.max} años
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <div className="text-xs text-slate-500">Ahorro energético anual</div>
              <div className="text-xl font-bold font-mono tabular-nums text-[#15803D] mt-1">
                {currentCalculation.primaryEnergyReductionPctRange.min.toFixed(0)} –{' '}
                {currentCalculation.primaryEnergyReductionPctRange.max.toFixed(0)}%
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                {formatEurRange(currentCalculation.annualSavingsEurRange)}/año en factura
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <div className="text-xs text-slate-500">Reducción de emisiones</div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                -{currentCalculation.co2ReductionTonsYear} tCO₂eq/año
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Calificación resultante est.: <strong>{currentCalculation.estimatedRating}</strong>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <div className="text-xs text-slate-500">Elegibilidad Artículo 6</div>
              <div
                className={`text-lg font-bold mt-1 ${
                  currentCalculation.meetsArt6Threshold ? 'text-[#15803D]' : 'text-[#B45309]'
                }`}
              >
                {currentCalculation.meetsArt6Threshold
                  ? 'Cumple umbral >= 30%'
                  : 'Insuficiente (< 30%)'}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {currentCalculation.accreditationNature === 'SUSCEPTIBLE_ACREDITACION'
                  ? 'Susceptible de acreditación normativa'
                  : 'Estimación de planificación'}
              </div>
            </div>
          </div>

          {/* 5 System Level Selectors */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#0F2942]" aria-hidden="true" />
                  <span>Selección de grados normalizados de optimización por sistema</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Seleccione entre Nivel 0 (sin actuación) y Nivel 3 (máxima eficiencia / Cero Emisiones)
                </p>
              </div>

              <button
                type="button"
                onClick={() => setActiveStep('escenarios')}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F2942] text-white text-xs font-semibold rounded-md hover:bg-[#163859] cursor-pointer whitespace-nowrap"
              >
                <span>Comparar 4 escenarios</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="divide-y divide-slate-200">
              {building.systems.map((sys) => {
                const activeLevel = selectedLevels[sys.key];
                return (
                  <div key={sys.key} className="p-5">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-3">
                      <div>
                        <span className="text-sm font-bold text-slate-900">{sys.label}</span>
                        <span className="text-xs text-slate-500 ml-2">
                          · Actual: {sys.currentMetricValue} ({sys.conditionScore})
                        </span>
                      </div>
                      <span className="text-xs font-mono text-slate-500 tabular-nums">
                        Peso en demanda: {sys.shareOfDemandPct}%
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {([0, 1, 2, 3] as OptimizationLevel[]).map((lvl) => {
                        const spec = sys.levelDescriptions[lvl];
                        const isSelected = activeLevel === lvl;
                        return (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => handleLevelChange(sys.key, lvl)}
                            className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between ${
                              isSelected
                                ? 'border-[#0F2942] bg-[#F1F5F9]'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <span
                                  className={`text-[11px] font-mono font-semibold ${
                                    isSelected ? 'text-[#0F2942]' : 'text-slate-500'
                                  }`}
                                >
                                  Nivel {lvl}
                                </span>
                                {isSelected && (
                                  <Check className="w-3.5 h-3.5 text-[#0F2942]" aria-hidden="true" />
                                )}
                              </div>
                              <div className="text-xs font-semibold text-slate-900 leading-snug">
                                {spec.title}
                              </div>
                              <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                                {spec.measure}
                              </p>
                            </div>
                            <div className="mt-3 pt-2 border-t border-slate-200/80 flex justify-between text-[11px] font-mono tabular-nums">
                              <span className="text-slate-600">
                                {lvl === 0
                                  ? '0 €/m²'
                                  : `${spec.costPerSqmRange.min}–${spec.costPerSqmRange.max} €/m²`}
                              </span>
                              <span className="text-[#15803D] font-semibold">
                                -{spec.savingsPctOfSystem}% sist.
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ==================== STEP 3: 4 SCENARIOS COMPARISON (STEP 7) ==================== */}
      {activeStep === 'escenarios' && (
        <div className="space-y-5">
          <ScenarioComparisonChart
            scenarios={allScenarios}
            selectedScenarioId={selectedScenarioId}
            onSelectScenario={handleApplyScenarioPreset}
          />

          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Matriz comparativa de escenarios de rehabilitación
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Seleccione el escenario que mejor equilibra restricción presupuestaria, ahorro y cumplimiento normativo
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveStep('hoja_ruta')}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F2942] text-white text-xs font-semibold rounded-md hover:bg-[#163859] cursor-pointer whitespace-nowrap"
              >
                <span>Incorporar a hoja de ruta</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <th className="py-3 px-4">Escenario</th>
                    <th className="py-3 px-3 text-right">Rango inversión</th>
                    <th className="py-3 px-3 text-right">Ahorro energía</th>
                    <th className="py-3 px-3 text-right">Reducción CO₂</th>
                    <th className="py-3 px-3 text-right">Retorno est.</th>
                    <th className="py-3 px-3 text-center">Calif. est.</th>
                    <th className="py-3 px-3">Cumplimiento Art. 6</th>
                    <th className="py-3 px-4 text-right">Selección</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {allScenarios.map((sc) => {
                    const isSelected = sc.id === selectedScenarioId;
                    return (
                      <tr
                        key={sc.id}
                        className={isSelected ? 'bg-[#F8FAFC]' : 'hover:bg-slate-50'}
                      >
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900">{sc.name}</div>
                          <div className="text-[11px] text-slate-500 max-w-xs">{sc.subtitle}</div>
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-900">
                          {formatEurRange(sc.investmentRangeEur)}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#15803D] font-semibold">
                          {sc.primaryEnergyReductionPctRange.min.toFixed(0)}–
                          {sc.primaryEnergyReductionPctRange.max.toFixed(0)}%
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-800">
                          -{sc.co2ReductionTonsYear} t/año
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700">
                          {sc.estimatedPaybackYearsRange.min}–{sc.estimatedPaybackYearsRange.max} a
                        </td>
                        <td className="py-3.5 px-3 text-center font-mono font-bold text-slate-900">
                          {sc.estimatedRating}
                        </td>
                        <td className="py-3.5 px-3 text-xs">
                          <div
                            className={`font-semibold ${
                              sc.meetsArt6Threshold ? 'text-[#15803D]' : 'text-[#B45309]'
                            }`}
                          >
                            {sc.meetsArt6Threshold
                              ? `Apto (+${formatNumberEs(sc.art6EligibleSqm)} m²)`
                              : 'No computable'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {sc.accreditationNature === 'SUSCEPTIBLE_ACREDITACION'
                              ? 'Acreditable post-obra'
                              : 'Planificación'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleApplyScenarioPreset(sc.id)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
                              isSelected
                                ? 'bg-[#0F2942] text-white'
                                : 'border border-slate-300 text-slate-700 hover:border-[#0F2942]'
                            }`}
                          >
                            {isSelected ? 'Seleccionado' : 'Seleccionar'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ==================== STEP 4: ROADMAP INCORPORATION (STEP 8) ==================== */}
      {activeStep === 'hoja_ruta' && (
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0F2942] mb-1">
                <Layers className="w-4 h-4" aria-hidden="true" />
                <span>Consolidación en SIGEE-AGE</span>
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                Incorporar escenario a la hoja de ruta del edificio
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Escenario activo: <strong>{currentCalculation.name}</strong> ·{' '}
                {formatEurRange(currentCalculation.investmentRangeEur)} · Ahorro{' '}
                {currentCalculation.primaryEnergyReductionPctRange.min.toFixed(0)}–
                {currentCalculation.primaryEnergyReductionPctRange.max.toFixed(0)}%
              </p>
            </div>

            {building.roadmapEntry && (
              <div className="text-xs text-[#15803D] font-semibold bg-[#F0FDF4] border border-[#BBF7D0] px-3 py-2 rounded">
                Actualmente en hoja de ruta ({building.roadmapEntry.targetYear} ·{' '}
                {building.roadmapEntry.scenarioName})
              </div>
            )}
          </div>

          {building.dataSourceType === 'SIN_CEE' && (
            <div className="p-4 bg-[#FFFBEB] border border-[#FDE68A] rounded-lg text-xs text-slate-800">
              <strong>Condición previa obligatoria:</strong> Al tratarse de un edificio sin CEE registrado, esta incorporación queda marcada en fase de <em>Actuación previa (obtención de CEE oficial)</em> antes de autorizar el expediente de inversión.
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <label htmlFor="roadmap-year" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Año objetivo de ejecución
              </label>
              <select
                id="roadmap-year"
                value={targetYear}
                onChange={(e) => {
                  setTargetYear(Number(e.target.value));
                  setRoadmapSaved(false);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white font-mono"
              >
                {[2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035].map((yr) => (
                  <option key={yr} value={yr}>
                    Ejercicio {yr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="roadmap-funding" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Fuente de financiación prevista
              </label>
              <select
                id="roadmap-funding"
                value={fundingSource}
                onChange={(e) => {
                  setFundingSource(e.target.value as RoadmapEntry['fundingSource']);
                  setRoadmapSaved(false);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="PRTR / MRR">PRTR / MRR (PIREP AGE)</option>
                <option value="FEDER 2021-2027">FEDER 2021-2027</option>
                <option value="Presupuestos Generales AGE">Presupuestos Generales AGE</option>
                <option value="Pendiente de asignación">Pendiente de asignación (tras CEE)</option>
              </select>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md text-xs flex flex-col justify-center">
              <div className="text-slate-500">Naturaleza del compromiso</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {currentCalculation.accreditationNature === 'SUSCEPTIBLE_ACREDITACION'
                  ? 'Susceptible de acreditación Art. 6 (con CEE post-obra)'
                  : 'Estimación de planificación presupuestaria'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={handleSaveRoadmap}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#15803D] text-white text-sm font-semibold rounded-lg hover:bg-[#166534] transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>Incorporar a la hoja de ruta del edificio</span>
            </button>

            <button
              type="button"
              onClick={() => onBackToOrganism(building.organismId)}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#0F2942] text-[#0F2942] text-sm font-semibold rounded-lg hover:bg-[#0F2942] hover:text-white transition-colors cursor-pointer"
            >
              <span>Volver a cartera y optimizar presupuesto</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {roadmapSaved && (
            <div className="p-3.5 bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg text-xs text-[#15803D] font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Escenario incorporado correctamente a la hoja de ruta de {building.name} para el ejercicio {targetYear}. Puede continuar en la cartera del organismo para ejecutar la optimización presupuestaria 2027–2040.
              </span>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
