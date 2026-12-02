import {
  AccreditationNature,
  Building,
  CalculatedScenario,
  EnergyRating,
  HypothesisInputs,
  OptimizationCriterion,
  OptimizationLevel,
  PortfolioOptimizationResult,
  RangeValue,
  ScenarioId,
  SystemKey,
  YearlyCompliancePoint,
} from '../types/sigee';

const SYSTEM_KEYS: SystemKey[] = [
  'envolvente',
  'climatizacion',
  'iluminacion',
  'control',
  'renovables',
];

const RATING_ORDER: EnergyRating[] = ['G', 'F', 'E', 'D', 'C', 'B', 'A'];

export const SCENARIO_PRESETS: Record<
  ScenarioId,
  {
    name: string;
    subtitle: string;
    levels: Record<SystemKey, OptimizationLevel>;
  }
> = {
  bajo_coste: {
    name: 'Bajo coste',
    subtitle: 'Medidas rápidas de iluminación, regulación y ajuste de consignas',
    levels: {
      envolvente: 0,
      climatizacion: 1,
      iluminacion: 2,
      control: 2,
      renovables: 0,
    },
  },
  max_rentabilidad: {
    name: 'Máxima rentabilidad',
    subtitle: 'Óptimo económico VAN/payback combinando sistemas activos y autoconsumo',
    levels: {
      envolvente: 1,
      climatizacion: 2,
      iluminacion: 3,
      control: 2,
      renovables: 2,
    },
  },
  cumplimiento_art6: {
    name: 'Cumplimiento Artículo 6',
    subtitle: 'Paquete equilibrado para superar el umbral >=30% energía primaria y alcanzar NZEB',
    levels: {
      envolvente: 2,
      climatizacion: 2,
      iluminacion: 3,
      control: 3,
      renovables: 2,
    },
  },
  rehabilitacion_profunda: {
    name: 'Rehabilitación profunda',
    subtitle: 'Descarbonización integral (Cero Emisiones / ZEB) de envolvente e instalaciones',
    levels: {
      envolvente: 3,
      climatizacion: 3,
      iluminacion: 3,
      control: 3,
      renovables: 3,
    },
  },
};

export function getEffectiveConfidence(building: Building): number {
  if (building.dataSourceType === 'XML') {
    return building.xmlMetadata?.imported ? building.confidenceIndex : Math.max(75, building.confidenceIndex - 10);
  }
  if (building.dataSourceType === 'PDF' && building.pdfFields) {
    const critical = building.pdfFields.filter((f) => f.isCritical);
    const validatedCount = critical.filter((f) => f.validated).length;
    const base = building.confidenceIndex;
    if (critical.length === 0) return base;
    const ratio = validatedCount / critical.length;
    return Math.round(base - 14 * (1 - ratio));
  }
  return building.confidenceIndex;
}

export function getRangeSpreadFactor(building: Building): number {
  const confidence = getEffectiveConfidence(building);
  if (building.dataSourceType === 'XML' && confidence >= 90) return 0.08;
  if (building.dataSourceType === 'PDF') {
    const unvalidatedCritical = building.pdfFields?.some((f) => f.isCritical && !f.validated);
    return unvalidatedCritical ? 0.22 : 0.14;
  }
  return 0.28; // Sin CEE -> amplio rango de planificación
}

export function getAccreditationNature(
  building: Building,
  meetsArt6: boolean
): AccreditationNature {
  if (building.dataSourceType === 'SIN_CEE') {
    return 'PRELIMINAR_SIN_CEE';
  }
  if (building.dataSourceType === 'PDF') {
    const allCriticalValidated =
      building.pdfFields?.every((f) => !f.isCritical || f.validated) ?? false;
    if (!allCriticalValidated || !meetsArt6) {
      return 'ESTIMACION_PLANIFICACION';
    }
    return 'ESTIMACION_PLANIFICACION'; // PDF always requires final registered CEE XML post-obra, or at least pre-audit
  }
  // XML source
  if (building.xmlMetadata?.imported && meetsArt6) {
    return 'SUSCEPTIBLE_ACREDITACION';
  }
  return 'ESTIMACION_PLANIFICACION';
}

export function estimateRatingAfterSavings(
  current: EnergyRating,
  reductionPctMid: number
): EnergyRating {
  const idx = RATING_ORDER.indexOf(current);
  let steps = 0;
  if (reductionPctMid >= 65) steps = 4;
  else if (reductionPctMid >= 45) steps = 3;
  else if (reductionPctMid >= 30) steps = 2;
  else if (reductionPctMid >= 15) steps = 1;
  const nextIdx = Math.min(RATING_ORDER.length - 1, idx + steps);
  return RATING_ORDER[nextIdx];
}

export function calculateFromLevels(
  building: Building,
  levels: Record<SystemKey, OptimizationLevel>,
  scenarioId: ScenarioId = 'cumplimiento_art6',
  customName?: string,
  customSubtitle?: string
): CalculatedScenario {
  const area = building.conditionedAreaSqm;
  const spread = getRangeSpreadFactor(building);

  // Baseline primary energy consumption in kWh/year
  const baselinePrimaryKwhYear = building.currentPrimaryEnergyKwhSqm * area;
  const baselineCo2TonsYear = (building.currentEmissionsKgCo2Sqm * area) / 1000;

  let invMin = 0;
  let invMax = 0;
  let weightedSavingsPct = 0;
  let co2WeightedReduction = 0;
  const activeMeasures: string[] = [];

  for (const key of SYSTEM_KEYS) {
    const level = levels[key];
    const sys = building.systems.find((s) => s.key === key);
    if (!sys || level === 0) continue;

    const spec = sys.levelDescriptions[level];
    const sysInvMin = spec.costPerSqmRange.min * area;
    const sysInvMax = spec.costPerSqmRange.max * area;

    // Apply uncertainty widening for lower quality data
    invMin += sysInvMin * (1 - spread * 0.45);
    invMax += sysInvMax * (1 + spread * 0.65);

    const contributionPct = (sys.shareOfDemandPct / 100) * spec.savingsPctOfSystem;
    weightedSavingsPct += contributionPct;
    co2WeightedReduction += contributionPct * spec.co2FactorAdjustment;
    activeMeasures.push(spec.title);
  }

  // Cap combined savings realistically (diminishing returns above 72%)
  const effectiveSavingsPctMid = Math.min(78, weightedSavingsPct * 0.94);
  const savingsPctMin = Math.max(0, effectiveSavingsPctMid * (1 - spread));
  const savingsPctMax = Math.min(84, effectiveSavingsPctMid * (1 + spread * 0.85));

  const kwhMin = (baselinePrimaryKwhYear * savingsPctMin) / 100;
  const kwhMax = (baselinePrimaryKwhYear * savingsPctMax) / 100;

  const eurPricePerKwh = building.annualEnergySpendEur / Math.max(1, baselinePrimaryKwhYear);
  const eurMin = kwhMin * eurPricePerKwh;
  const eurMax = kwhMax * eurPricePerKwh;

  const co2ReductionTonsYear = Number(
    ((baselineCo2TonsYear * Math.min(85, co2WeightedReduction)) / 100).toFixed(1)
  );

  const avgInv = (invMin + invMax) / 2;
  const avgEurSave = (eurMin + eurMax) / 2;
  const paybackMid = avgEurSave > 0 ? avgInv / avgEurSave : 0;

  const paybackRange: RangeValue =
    avgEurSave > 0
      ? {
          min: Number(Math.max(1.5, paybackMid * (1 - spread * 0.7)).toFixed(1)),
          max: Number((paybackMid * (1 + spread * 0.9)).toFixed(1)),
        }
      : { min: 0, max: 0 };

  const estimatedRating = estimateRatingAfterSavings(
    building.currentRating,
    effectiveSavingsPctMid
  );

  const meetsArt6Threshold =
    building.art6Subject &&
    savingsPctMin >= 28 &&
    ['A', 'B', 'C'].includes(estimatedRating) &&
    effectiveSavingsPctMid >= 30;

  const accreditationNature = getAccreditationNature(building, meetsArt6Threshold);

  const recommendedAction =
    building.dataSourceType === 'SIN_CEE'
      ? 'Obtener CEE oficial previo a licitación; ' +
        (activeMeasures.slice(0, 2).join(' + ') || 'Auditoría energética inicial')
      : activeMeasures.length > 0
      ? activeMeasures.slice(0, 3).join(' + ')
      : 'Sin actuaciones seleccionadas';

  return {
    id: scenarioId,
    name: customName ?? SCENARIO_PRESETS[scenarioId].name,
    subtitle: customSubtitle ?? SCENARIO_PRESETS[scenarioId].subtitle,
    levels: { ...levels },
    investmentRangeEur: {
      min: Math.round(invMin / 1000) * 1000,
      max: Math.round(invMax / 1000) * 1000,
    },
    annualEnergySavingsKwhRange: {
      min: Math.round(kwhMin),
      max: Math.round(kwhMax),
    },
    annualSavingsEurRange: {
      min: Math.round(eurMin / 100) * 100,
      max: Math.round(eurMax / 100) * 100,
    },
    primaryEnergyReductionPctRange: {
      min: Number(savingsPctMin.toFixed(1)),
      max: Number(savingsPctMax.toFixed(1)),
    },
    co2ReductionTonsYear,
    estimatedPaybackYearsRange: paybackRange,
    estimatedRating,
    meetsArt6Threshold,
    art6EligibleSqm: meetsArt6Threshold ? building.conditionedAreaSqm : 0,
    accreditationNature,
    recommendedAction,
    confidenceIndex: getEffectiveConfidence(building),
  };
}

export function generateAllScenarios(building: Building): CalculatedScenario[] {
  const order: ScenarioId[] = [
    'bajo_coste',
    'max_rentabilidad',
    'cumplimiento_art6',
    'rehabilitacion_profunda',
  ];
  return order.map((id) =>
    calculateFromLevels(building, SCENARIO_PRESETS[id].levels, id)
  );
}

export function computeHypothesisBaseline(inputs: HypothesisInputs): {
  primaryEnergyKwhSqm: number;
  emissionsKgCo2Sqm: number;
  annualSpendEur: number;
  estimatedCurrentRating: EnergyRating;
} {
  const totalKwh = inputs.annualElectricityKwh + inputs.annualThermalFuelKwh;
  // Convert final energy to approximate primary non-renewable energy using Spanish CTE factors
  const primaryKwh = inputs.annualElectricityKwh * 1.954 + inputs.annualThermalFuelKwh * 1.19;
  const primaryPerSqm = Math.round(primaryKwh / Math.max(100, inputs.usefulAreaSqm));
  const co2Kg = inputs.annualElectricityKwh * 0.331 + inputs.annualThermalFuelKwh * 0.252;
  const co2PerSqm = Math.round(co2Kg / Math.max(100, inputs.usefulAreaSqm));
  const annualSpendEur = Math.round(
    inputs.annualElectricityKwh * 0.175 + inputs.annualThermalFuelKwh * 0.085
  );

  let rating: EnergyRating = 'E';
  if (primaryPerSqm > 290) rating = 'G';
  else if (primaryPerSqm > 235) rating = 'F';
  else if (primaryPerSqm > 180) rating = 'E';
  else if (primaryPerSqm > 130) rating = 'D';
  else if (primaryPerSqm > 85) rating = 'C';
  else rating = 'B';

  void totalKwh;
  return {
    primaryEnergyKwhSqm: primaryPerSqm,
    emissionsKgCo2Sqm: co2PerSqm,
    annualSpendEur,
    estimatedCurrentRating: rating,
  };
}

export function optimizeOrganismPortfolio(
  buildings: Building[],
  budgetCapEur: number,
  criterion: OptimizationCriterion,
  horizonEndYear: number = 2040,
  totalPortfolioSqmOverride?: number
): PortfolioOptimizationResult {
  // Evaluate each building using its roadmap scenario if already incorporated, otherwise 'cumplimiento_art6'
  const candidates = buildings
    .filter((b) => b.art6Subject)
    .map((b) => {
      const scenario = b.roadmapEntry
        ? calculateFromLevels(b, b.roadmapEntry.selectedLevels, b.roadmapEntry.scenarioId)
        : calculateFromLevels(b, SCENARIO_PRESETS.cumplimiento_art6.levels, 'cumplimiento_art6');

      const midInv = (scenario.investmentRangeEur.min + scenario.investmentRangeEur.max) / 2;
      const midSaveKwh =
        (scenario.annualEnergySavingsKwhRange.min + scenario.annualEnergySavingsKwhRange.max) / 2;
      const midPayback =
        (scenario.estimatedPaybackYearsRange.min + scenario.estimatedPaybackYearsRange.max) / 2;

      let score = 0;
      if (criterion === 'art6_m2') {
        // m2 eligible for Art 6 per million EUR, with slight bonus for XML high confidence
        const dataBonus = b.dataSourceType === 'XML' ? 1.15 : b.dataSourceType === 'PDF' ? 1.0 : 0.72;
        score = ((b.conditionedAreaSqm / Math.max(1, midInv)) * 1_000_000) * dataBonus;
      } else if (criterion === 'co2') {
        score = (scenario.co2ReductionTonsYear / Math.max(1, midInv)) * 1_000_000;
      } else {
        // rentabilidad: inverse payback weighted by annual EUR savings
        score = midPayback > 0 ? 100 / midPayback : 0;
      }

      return {
        building: b,
        scenario,
        midInv,
        midSaveKwh,
        score,
        alreadyInRoadmap: Boolean(b.roadmapEntry),
      };
    });

  // Sort: prioritized already-committed roadmap buildings first if within budget, then by score
  candidates.sort((a, b) => {
    if (a.alreadyInRoadmap !== b.alreadyInRoadmap) {
      return a.alreadyInRoadmap ? -1 : 1;
    }
    return b.score - a.score;
  });

  let remainingBudget = budgetCapEur;
  const selectedBuildingIds: string[] = [];
  const excludedBuildingIds: string[] = [];
  let invMinSum = 0;
  let invMaxSum = 0;
  let art6SqmSum = 0;
  let co2Sum = 0;
  let mwhSum = 0;

  for (const item of candidates) {
    if (item.midInv <= remainingBudget) {
      selectedBuildingIds.push(item.building.id);
      remainingBudget -= item.midInv;
      invMinSum += item.scenario.investmentRangeEur.min;
      invMaxSum += item.scenario.investmentRangeEur.max;
      art6SqmSum += item.building.conditionedAreaSqm;
      co2Sum += item.scenario.co2ReductionTonsYear;
      mwhSum += item.midSaveKwh / 1000;
    } else {
      excludedBuildingIds.push(item.building.id);
    }
  }

  const totalSqm =
    totalPortfolioSqmOverride ??
    buildings.reduce((acc, b) => acc + (b.art6Subject ? b.conditionedAreaSqm : 0), 0);

  // Build 2026 -> 2040 trajectory (Art. 6 mandates 3% per year starting 2026/2027)
  const years = Array.from({ length: horizonEndYear - 2026 + 1 }, (_, i) => 2026 + i);
  const annualTargetSqm = totalSqm * 0.03;

  const committedSqmTotal = buildings
    .filter((b) => Boolean(b.roadmapEntry) && b.roadmapEntry?.contributesArt6)
    .reduce((acc, b) => acc + b.conditionedAreaSqm, 0);

  const yearlyProjection: YearlyCompliancePoint[] = years.map((year, idx) => {
    const elapsedYears = idx + 1;
    const targetCumulativeSqm = Math.round(Math.min(totalSqm, annualTargetSqm * elapsedYears));
    const baselineNoPlanSqm = Math.round(Math.min(totalSqm, totalSqm * 0.009 * elapsedYears));

    // Distribute committed roadmap + newly optimized portfolio smoothly between 2027 and 2040
    const progressCurve = Math.min(1, Math.pow(elapsedYears / (years.length - 1), 0.88));
    const committedRoadmapSqm = Math.round(committedSqmTotal * progressCurve + baselineNoPlanSqm * 0.45);
    const optimizedPlanSqm = Math.round(
      Math.max(committedRoadmapSqm, art6SqmSum * progressCurve + totalSqm * 0.005 * elapsedYears)
    );

    const complianceGapPct =
      targetCumulativeSqm > 0
        ? Number(
            Math.max(
              0,
              ((targetCumulativeSqm - optimizedPlanSqm) / targetCumulativeSqm) * 100
            ).toFixed(1)
          )
        : 0;

    return {
      year,
      targetCumulativeSqm,
      baselineNoPlanSqm,
      committedRoadmapSqm,
      optimizedPlanSqm,
      complianceGapPct,
    };
  });

  const midTotalInv = (invMinSum + invMaxSum) / 2;
  const budgetUtilizationPct =
    budgetCapEur > 0 ? Number(Math.min(100, (midTotalInv / budgetCapEur) * 100).toFixed(1)) : 0;

  return {
    budgetCapEur,
    criterion,
    horizonEndYear,
    selectedBuildingIds,
    excludedBuildingIds,
    totalCommittedInvestmentRange: {
      min: Math.round(invMinSum),
      max: Math.round(invMaxSum),
    },
    totalArt6SqmCovered: art6SqmSum,
    totalAnnualCo2SavedTons: Number(co2Sum.toFixed(1)),
    totalAnnualEnergySavedMwh: Number(mwhSum.toFixed(0)),
    budgetUtilizationPct,
    yearlyProjection,
  };
}

export function formatEurCompact(amount: number): string {
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toLocaleString('es-ES', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} M€`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000).toLocaleString('es-ES')} k€`;
  }
  return `${Math.round(amount).toLocaleString('es-ES')} €`;
}

export function formatEurRange(range: RangeValue): string {
  if (range.min === 0 && range.max === 0) return '0 €';
  if (range.max >= 1_000_000) {
    const minM = (range.min / 1_000_000).toLocaleString('es-ES', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    const maxM = (range.max / 1_000_000).toLocaleString('es-ES', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `${minM} – ${maxM} M€`;
  }
  const minK = Math.round(range.min / 1_000).toLocaleString('es-ES');
  const maxK = Math.round(range.max / 1_000).toLocaleString('es-ES');
  return `${minK} – ${maxK} k€`;
}

export function formatNumberEs(val: number, decimals = 0): string {
  return val.toLocaleString('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
