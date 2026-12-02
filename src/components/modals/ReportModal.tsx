import React, { useState } from 'react';
import { Check, Download, FileSpreadsheet, X } from 'lucide-react';
import { Building } from '../../types/sigee';
import {
  calculateFromLevels,
  formatEurRange,
  formatNumberEs,
  getEffectiveConfidence,
  SCENARIO_PRESETS,
} from '../../utils/calculations';

interface ReportModalProps {
  buildings: Building[];
  onClose: () => void;
}

export const ReportModal: React.FC<ReportModalProps> = ({ buildings, onClose }) => {
  const [downloaded, setDownloaded] = useState(false);

  const roadmapCount = buildings.filter((b) => Boolean(b.roadmapEntry)).length;

  const handleDownloadCsv = () => {
    const headers = [
      'Codigo',
      'Edificio',
      'Provincia',
      'Superficie_m2',
      'Origen_Dato',
      'Confianza_pct',
      'Calificacion_Actual',
      'Inversion_Min_EUR',
      'Inversion_Max_EUR',
      'Ahorro_kWh_Min',
      'Ahorro_kWh_Max',
      'Estado_Hoja_Ruta',
      'Naturaleza',
    ];

    const rows = buildings.map((b) => {
      const sc = b.roadmapEntry
        ? calculateFromLevels(b, b.roadmapEntry.selectedLevels, b.roadmapEntry.scenarioId)
        : calculateFromLevels(b, SCENARIO_PRESETS.cumplimiento_art6.levels, 'cumplimiento_art6');
      return [
        b.code,
        `"${b.name}"`,
        b.province,
        b.conditionedAreaSqm,
        b.dataSourceType,
        getEffectiveConfidence(b),
        b.currentRating,
        sc.investmentRangeEur.min,
        sc.investmentRangeEur.max,
        sc.annualEnergySavingsKwhRange.min,
        sc.annualEnergySavingsKwhRange.max,
        b.roadmapEntry ? `Planificado ${b.roadmapEntry.targetYear}` : 'Pendiente',
        sc.accreditationNature,
      ].join(';');
    });

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'SIGEE_AGE_Planificacion_Art6.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setDownloaded(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 id="report-modal-title" className="text-lg font-bold text-slate-900">
              Exportar informe ejecutivo SIGEE-AGE
            </h2>
            <p className="text-xs text-slate-500">
              Resumen de planificación de rehabilitaciones energéticas y trazabilidad Art. 6
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"
            aria-label="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm">
          <div className="grid grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs">
            <div>
              <span className="text-slate-500 block">Edificios en cartera piloto</span>
              <span className="text-lg font-bold font-mono tabular-nums text-slate-900">
                {buildings.length}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">En hoja de ruta</span>
              <span className="text-lg font-bold font-mono tabular-nums text-[#15803D]">
                {roadmapCount}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Superficie total</span>
              <span className="text-lg font-bold font-mono tabular-nums text-slate-900">
                {formatNumberEs(buildings.reduce((a, b) => a + b.conditionedAreaSqm, 0))} m²
              </span>
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg max-h-60 overflow-y-auto divide-y divide-slate-200 text-xs">
            {buildings.map((b) => {
              const sc = b.roadmapEntry
                ? calculateFromLevels(b, b.roadmapEntry.selectedLevels, b.roadmapEntry.scenarioId)
                : calculateFromLevels(
                    b,
                    SCENARIO_PRESETS.cumplimiento_art6.levels,
                    'cumplimiento_art6'
                  );
              return (
                <div key={b.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">{b.name}</div>
                    <div className="text-slate-500">
                      {b.dataSourceType} · Confianza {getEffectiveConfidence(b)}% ·{' '}
                      {b.roadmapEntry ? `Hoja de ruta ${b.roadmapEntry.targetYear}` : 'Sin asignar'}
                    </div>
                  </div>
                  <div className="font-mono tabular-nums text-right shrink-0 text-slate-800">
                    {formatEurRange(sc.investmentRangeEur)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            <span>Incluye distinción entre planificación y acreditación Art. 6</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-white cursor-pointer"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F2942] text-white rounded-md hover:bg-[#163859] cursor-pointer"
            >
              {downloaded ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Descargado CSV</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Descargar CSV ejecutivo</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
