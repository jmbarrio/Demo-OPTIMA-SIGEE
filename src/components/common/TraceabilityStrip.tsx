import React from 'react';
import { ShieldCheck, AlertTriangle, FileWarning, Info } from 'lucide-react';
import { AccreditationNature, DataSourceType, RangeValue } from '../../types/sigee';
import { formatEurRange, formatNumberEs } from '../../utils/calculations';

interface TraceabilityStripProps {
  dataSourceType: DataSourceType;
  dataProvenanceLabel: string;
  confidenceIndex: number;
  investmentRangeEur: RangeValue;
  savingsKwhYearRange: RangeValue;
  savingsPctRange?: RangeValue;
  recommendedAction: string;
  contributesArt6: boolean;
  art6EligibleSqm: number;
  accreditationNature: AccreditationNature;
  compact?: boolean;
}

export const TraceabilityStrip: React.FC<TraceabilityStripProps> = ({
  dataSourceType,
  dataProvenanceLabel,
  confidenceIndex,
  investmentRangeEur,
  savingsKwhYearRange,
  savingsPctRange,
  recommendedAction,
  contributesArt6,
  art6EligibleSqm,
  accreditationNature,
  compact = false,
}) => {
  const sourceLabel =
    dataSourceType === 'XML'
      ? 'XML Certificado'
      : dataSourceType === 'PDF'
      ? 'PDF (Extracción IA)'
      : 'Sin CEE (Hipótesis)';

  const confidenceColor =
    confidenceIndex >= 85
      ? 'text-[#15803D]'
      : confidenceIndex >= 65
      ? 'text-[#B45309]'
      : 'text-[#B91C1C]';

  const accreditationConfig =
    accreditationNature === 'SUSCEPTIBLE_ACREDITACION'
      ? {
          label: 'Susceptible de acreditación normativa Art. 6',
          detail: 'Base XML verificada + reducción >= 30% y salto a clase C/B/A (sujeto a CEE final post-obra)',
          icon: ShieldCheck,
          toneClass: 'text-[#15803D] bg-[#F0FDF4] border-[#BBF7D0]',
        }
      : accreditationNature === 'ESTIMACION_PLANIFICACION'
      ? {
          label: 'Estimación de planificación (no acreditable directamente)',
          detail:
            dataSourceType === 'PDF'
              ? 'Requiere validación completa de campos y registro XML post-rehabilitación para cómputo oficial Art. 6'
              : 'La configuración actual no alcanza los umbrales de acreditación o carece de verificación XML completa',
          icon: Info,
          toneClass: 'text-[#1E3A5F] bg-[#EFF6FF] border-[#BFDBFE]',
        }
      : {
          label: 'Estimación preliminar sin CEE (prohibida aprobación de gasto)',
          detail: 'Imprescindible contratar y registrar CEE oficial antes de aprobar crédito presupuestario o computar Art. 6',
          icon: FileWarning,
          toneClass: 'text-[#B91C1C] bg-[#FEF2F2] border-[#FECACA]',
        };

  const AccIcon = accreditationConfig.icon;

  return (
    <section
      aria-label="Ficha de trazabilidad técnica y validez normativa"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      {/* Top accreditation vs planning distinction bar */}
      <div
        className={`px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-3 ${accreditationConfig.toneClass}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <AccIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
          <div className="text-xs leading-snug">
            <span className="font-semibold">{accreditationConfig.label}</span>
            <span className="hidden sm:inline text-slate-600 ml-2">· {accreditationConfig.detail}</span>
          </div>
        </div>
        <div className="text-xs font-medium tabular-nums whitespace-nowrap shrink-0">
          Rigor del modelo: {sourceLabel}
        </div>
      </div>

      {/* 6 Mandatory Data Dimensions Grid */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 ${
          compact ? 'text-xs' : 'text-sm'
        }`}
      >
        {/* 1. Calidad y procedencia del dato */}
        <div className="p-3.5 min-w-0">
          <div className="text-[11px] font-medium text-slate-500 mb-1">
            Calidad y procedencia del dato
          </div>
          <div className="font-semibold text-slate-900 truncate" title={sourceLabel}>
            {sourceLabel}
          </div>
          <div className="text-xs text-slate-500 mt-0.5 line-clamp-2" title={dataProvenanceLabel}>
            {dataProvenanceLabel}
          </div>
        </div>

        {/* 2. Índice de confianza */}
        <div className="p-3.5">
          <div className="text-[11px] font-medium text-slate-500 mb-1">Índice de confianza</div>
          <div className={`text-lg font-bold font-mono tabular-nums ${confidenceColor}`}>
            {confidenceIndex}%
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full mt-1.5 overflow-hidden">
            <div
              className={`h-full transition-all ${
                confidenceIndex >= 85
                  ? 'bg-[#15803D]'
                  : confidenceIndex >= 65
                  ? 'bg-[#D97706]'
                  : 'bg-[#B91C1C]'
              }`}
              style={{ width: `${confidenceIndex}%` }}
            />
          </div>
        </div>

        {/* 3. Rango de inversión */}
        <div className="p-3.5">
          <div className="text-[11px] font-medium text-slate-500 mb-1">Rango de inversión</div>
          <div className="font-semibold font-mono tabular-nums text-slate-900">
            {formatEurRange(investmentRangeEur)}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">CAPEX estimado (IVA incl.)</div>
        </div>

        {/* 4. Rango de ahorro */}
        <div className="p-3.5">
          <div className="text-[11px] font-medium text-slate-500 mb-1">Rango de ahorro energético</div>
          <div className="font-semibold font-mono tabular-nums text-[#0F2942]">
            {formatNumberEs(Math.round(savingsKwhYearRange.min / 1000))} –{' '}
            {formatNumberEs(Math.round(savingsKwhYearRange.max / 1000))} MWh/año
          </div>
          {savingsPctRange && (
            <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
              {savingsPctRange.min.toFixed(0)}% – {savingsPctRange.max.toFixed(0)}% energía primaria
            </div>
          )}
        </div>

        {/* 5. Actuación recomendada */}
        <div className="p-3.5 min-w-0">
          <div className="text-[11px] font-medium text-slate-500 mb-1">Actuación recomendada</div>
          <div className="text-xs font-medium text-slate-800 line-clamp-3" title={recommendedAction}>
            {recommendedAction}
          </div>
        </div>

        {/* 6. Contribución al artículo 6 */}
        <div className="p-3.5">
          <div className="text-[11px] font-medium text-slate-500 mb-1">
            Contribución al artículo 6
          </div>
          {contributesArt6 ? (
            <>
              <div className="flex items-center gap-1.5 font-semibold text-[#15803D] font-mono tabular-nums">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>+{formatNumberEs(art6EligibleSqm)} m²</span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Cumple umbral Dir. (UE) 2023/1791
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5 font-semibold text-[#B45309]">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>0 m² computables</span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {dataSourceType === 'SIN_CEE'
                  ? 'Sin CEE válido registrado'
                  : 'No alcanza umbral NZEB / >=30%'}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
