export type DataSourceType = 'XML' | 'PDF' | 'SIN_CEE';

export type EnergyRating = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export type SystemKey =
  | 'envolvente'
  | 'climatizacion'
  | 'iluminacion'
  | 'control'
  | 'renovables';

export type OptimizationLevel = 0 | 1 | 2 | 3;

export type ScenarioId =
  | 'bajo_coste'
  | 'max_rentabilidad'
  | 'rehabilitacion_profunda'
  | 'cumplimiento_art6';

export type AccreditationNature =
  | 'SUSCEPTIBLE_ACREDITACION'
  | 'ESTIMACION_PLANIFICACION'
  | 'PRELIMINAR_SIN_CEE';

export type OptimizationCriterion = 'art6_m2' | 'co2' | 'rentabilidad';

export interface RangeValue {
  min: number;
  max: number;
}

export interface BuildingSystemState {
  key: SystemKey;
  label: string;
  currentDescription: string;
  technicalMetricLabel: string;
  currentMetricValue: string;
  shareOfDemandPct: number; // % impact on total primary energy
  conditionScore: 'Deficiente' | 'Mejorable' | 'Aceptable' | 'Óptimo';
  levelDescriptions: Record<OptimizationLevel, {
    title: string;
    measure: string;
    costPerSqmRange: RangeValue;
    savingsPctOfSystem: number;
    co2FactorAdjustment: number;
  }>;
}

export interface PdfExtractedField {
  id: string;
  fieldLabel: string;
  extractedValue: string;
  numericValue?: number;
  unit?: string;
  sourcePage: number;
  sourceSection: string;
  confidencePct: number;
  isCritical: boolean;
  validated: boolean;
  correctedValue?: string;
}

export interface HypothesisInputs {
  usefulAreaSqm: number;
  constructionYear: number;
  climateZone: 'A3' | 'B4' | 'C2' | 'D2' | 'D3' | 'E1';
  buildingTypology: 'Administrativo oficinas' | 'Atención ciudadana' | 'Archivo / Mixto';
  annualElectricityKwh: number;
  annualThermalFuelKwh: number;
}

export interface XmlMetadata {
  fileName: string;
  toolVersion: string;
  registrationCode: string;
  issueDate: string;
  xmlSnippet: string;
  imported: boolean;
}

export interface RoadmapEntry {
  buildingId: string;
  scenarioId: ScenarioId;
  scenarioName: string;
  targetYear: number;
  fundingSource: 'PRTR / MRR' | 'FEDER 2021-2027' | 'Presupuestos Generales AGE' | 'Pendiente de asignación';
  selectedLevels: Record<SystemKey, OptimizationLevel>;
  investmentRangeEur: RangeValue;
  savingsKwhYearRange: RangeValue;
  savingsEurYearRange: RangeValue;
  co2ReductionTonsYear: number;
  estimatedRating: EnergyRating;
  contributesArt6: boolean;
  art6EligibleSqm: number;
  accreditationNature: AccreditationNature;
  requiresPriorCee: boolean;
  incorporatedAt: string;
}

export interface Building {
  id: string;
  code: string;
  name: string;
  organismId: string;
  ministryId: string;
  province: string;
  municipality: string;
  address: string;
  climateZone: 'A3' | 'B4' | 'C2' | 'D2' | 'D3' | 'E1';
  coordinates: { x: number; y: number }; // Position on Spain SVG map (0-1000, 0-760)
  totalAreaSqm: number;
  conditionedAreaSqm: number;
  art6Subject: boolean; // > 250 m2 heated/cooled public body building
  constructionYear: number;
  dataSourceType: DataSourceType;
  dataProvenanceLabel: string;
  confidenceIndex: number; // 0-100
  currentRating: EnergyRating;
  currentPrimaryEnergyKwhSqm: number;
  currentEmissionsKgCo2Sqm: number;
  annualEnergySpendEur: number;
  recommendedActionSummary: string;
  xmlMetadata?: XmlMetadata;
  pdfFields?: PdfExtractedField[];
  hypothesisInputs?: HypothesisInputs;
  systems: BuildingSystemState[];
  roadmapEntry?: RoadmapEntry;
}

export interface Organism {
  id: string;
  code: string;
  name: string;
  ministryId: string;
  ministryName: string;
  annualBaselineBudgetEur: number;
  buildingsCountTotal: number;
  totalPortfolioSqm: number;
  art6AnnualTargetSqm: number;
  riskLevel: 'Bajo' | 'Moderado' | 'Alto';
}

export interface Ministry {
  id: string;
  name: string;
  shortName: string;
  totalSqm: number;
  buildingsCount: number;
  programmedInvestmentEur: number;
  requiredInvestmentEur: number;
  art6Compliance2030Pct: number;
  riskLevel: 'Bajo' | 'Moderado' | 'Alto';
}

export interface CalculatedScenario {
  id: ScenarioId;
  name: string;
  subtitle: string;
  levels: Record<SystemKey, OptimizationLevel>;
  investmentRangeEur: RangeValue;
  annualEnergySavingsKwhRange: RangeValue;
  annualSavingsEurRange: RangeValue;
  primaryEnergyReductionPctRange: RangeValue;
  co2ReductionTonsYear: number;
  estimatedPaybackYearsRange: RangeValue;
  estimatedRating: EnergyRating;
  meetsArt6Threshold: boolean; // >= 30% primary energy reduction / NZEB criteria
  art6EligibleSqm: number;
  accreditationNature: AccreditationNature;
  recommendedAction: string;
  confidenceIndex: number;
}

export interface PortfolioOptimizationResult {
  budgetCapEur: number;
  criterion: OptimizationCriterion;
  horizonEndYear: number;
  selectedBuildingIds: string[];
  excludedBuildingIds: string[];
  totalCommittedInvestmentRange: RangeValue;
  totalArt6SqmCovered: number;
  totalAnnualCo2SavedTons: number;
  totalAnnualEnergySavedMwh: number;
  budgetUtilizationPct: number;
  yearlyProjection: YearlyCompliancePoint[];
}

export interface YearlyCompliancePoint {
  year: number;
  targetCumulativeSqm: number; // 3% annual cumulative Art. 6
  baselineNoPlanSqm: number;
  committedRoadmapSqm: number;
  optimizedPlanSqm: number;
  complianceGapPct: number;
}
