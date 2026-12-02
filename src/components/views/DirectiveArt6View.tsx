import React from 'react';
import { BookOpen, CheckCircle2, FileWarning, Info, ShieldCheck } from 'lucide-react';
import { Building } from '../../types/sigee';
import { formatNumberEs, getEffectiveConfidence } from '../../utils/calculations';

interface DirectiveArt6ViewProps {
  buildings: Building[];
  onSelectBuilding: (buildingId: string) => void;
}

export const DirectiveArt6View: React.FC<DirectiveArt6ViewProps> = ({
  buildings,
  onSelectBuilding,
}) => {
  const xmlReady = buildings.filter((b) => b.dataSourceType === 'XML');
  const pdfPending = buildings.filter((b) => b.dataSourceType === 'PDF');
  const noCee = buildings.filter((b) => b.dataSourceType === 'SIN_CEE');

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#0F2942] mb-1">
          Marco regulatorio europeo y estatal · Transposición EED
        </p>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Directiva (UE) 2023/1791 · Artículo 6 y rigor de acreditación
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-3xl">
          SIGEE-AGE separa estrictamente las cifras destinadas a planificación presupuestaria plurianual de los expedientes técnicos susceptibles de acreditación oficial ante la Comisión Europea y MITECO.
        </p>
      </div>

      {/* Planning vs Normative Accreditation Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#15803D] mb-2">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            <span>Susceptible de acreditación normativa</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Inmuebles con archivo <strong>XML oficial (CE3X / HULC)</strong> registrado, reducción estimada de energía primaria no renovable &ge; 30% y salto a edificio de consumo de energía casi nulo (NZEB).
          </p>
          <div className="mt-4 pt-3 border-t border-slate-100 text-xs font-mono tabular-nums text-slate-800">
            {xmlReady.length} edificios piloto ({formatNumberEs(xmlReady.reduce((a, b) => a + b.conditionedAreaSqm, 0))} m²)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1E3A5F] mb-2">
            <Info className="w-5 h-5" aria-hidden="true" />
            <span>Estimación de planificación (PDF validado)</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Datos extraídos mediante IA de certificados en PDF con <strong>trazabilidad de página</strong> y validación técnica. Apto para programar presupuestos, sujeto a emisión de XML final tras obra.
          </p>
          <div className="mt-4 pt-3 border-t border-slate-100 text-xs font-mono tabular-nums text-slate-800">
            {pdfPending.length} edificios piloto ({formatNumberEs(pdfPending.reduce((a, b) => a + b.conditionedAreaSqm, 0))} m²)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#B91C1C] mb-2">
            <FileWarning className="w-5 h-5" aria-hidden="true" />
            <span>Estimación preliminar sin CEE</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Hipótesis generada por superficie y consumos históricos facturados. Los importes se muestran como <strong>rangos amplios</strong> y requieren contratar el CEE antes de aprobar el gasto.
          </p>
          <div className="mt-4 pt-3 border-t border-slate-100 text-xs font-mono tabular-nums text-slate-800">
            {noCee.length} edificios piloto ({formatNumberEs(noCee.reduce((a, b) => a + b.conditionedAreaSqm, 0))} m²)
          </div>
        </div>
      </div>

      {/* Criteria Matrix */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#0F2942]" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">
            Inventario piloto clasificado por madurez normativa
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Inmueble</th>
                <th className="py-3 px-3">Origen</th>
                <th className="py-3 px-3 text-right">Confianza</th>
                <th className="py-3 px-3 text-right">Superficie Art. 6</th>
                <th className="py-3 px-3">Naturaleza del resultado</th>
                <th className="py-3 px-4 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {buildings.map((b) => {
                const conf = getEffectiveConfidence(b);
                return (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{b.name}</div>
                      <div className="text-xs text-slate-500">{b.province}</div>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs">{b.dataSourceType}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                      {conf}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {formatNumberEs(b.conditionedAreaSqm)} m²
                    </td>
                    <td className="py-3 px-3 text-xs">
                      {b.dataSourceType === 'XML' ? (
                        <span className="inline-flex items-center gap-1 text-[#15803D] font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Susceptible de acreditación (con CEE post-obra)
                        </span>
                      ) : b.dataSourceType === 'PDF' ? (
                        <span className="text-[#1E3A5F] font-medium">
                          Planificación (requiere XML tras rehabilitación)
                        </span>
                      ) : (
                        <span className="text-[#B91C1C] font-medium">
                          Preliminar · Obtener CEE previo a inversión
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectBuilding(b.id)}
                        className="text-xs font-semibold text-[#0F2942] hover:underline cursor-pointer"
                      >
                        Abrir ficha →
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
  );
};
