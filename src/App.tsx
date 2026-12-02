import { useMemo, useState } from 'react';
import { ActiveRoute, Layout } from './components/Layout';
import { ReportModal } from './components/modals/ReportModal';
import { AgeDashboardView } from './components/views/AgeDashboardView';
import { BuildingWorkspaceView } from './components/views/BuildingWorkspaceView';
import { DirectiveArt6View } from './components/views/DirectiveArt6View';
import { OrganismPortfolioView } from './components/views/OrganismPortfolioView';
import { INITIAL_BUILDINGS, ORGANISMS } from './data/mockData';
import { Building, RoadmapEntry } from './types/sigee';
import { calculateFromLevels, SCENARIO_PRESETS } from './utils/calculations';

export default function App() {
  const [buildings, setBuildings] = useState<Building[]>(INITIAL_BUILDINGS);
  const [activeRoute, setActiveRoute] = useState<ActiveRoute>('dashboard');
  const [activeOrganismId, setActiveOrganismId] = useState<string>('org_tgss');
  const [activeBuildingId, setActiveBuildingId] = useState<string>('b_tgss_madrid_lopez');
  const [showReportModal, setShowReportModal] = useState<boolean>(false);
  const [activeDemoStepId, setActiveDemoStepId] = useState<string>('step_age');

  const activeBuilding = useMemo(
    () => buildings.find((b) => b.id === activeBuildingId) ?? buildings[0],
    [buildings, activeBuildingId]
  );

  const activeOrganism = useMemo(
    () => ORGANISMS.find((o) => o.id === activeOrganismId) ?? ORGANISMS[0],
    [activeOrganismId]
  );

  const handleSelectOrganism = (organismId: string) => {
    setActiveOrganismId(organismId);
    const firstInOrg = buildings.find((b) => b.organismId === organismId);
    if (firstInOrg) {
      setActiveBuildingId(firstInOrg.id);
    }
    setActiveRoute('organism');
    setActiveDemoStepId('step_org');
  };

  const handleSelectBuilding = (buildingId: string) => {
    const target = buildings.find((b) => b.id === buildingId);
    if (target) {
      setActiveOrganismId(target.organismId);
      setActiveBuildingId(target.id);
      setActiveRoute('building');
      if (target.dataSourceType === 'XML') setActiveDemoStepId('step_xml');
      else if (target.dataSourceType === 'PDF') setActiveDemoStepId('step_pdf');
      else setActiveDemoStepId('step_sincee');
    }
  };

  const handleUpdateBuilding = (updated: Building) => {
    setBuildings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  };

  const handleIncorporateRoadmap = (buildingId: string, entry: RoadmapEntry) => {
    setBuildings((prev) =>
      prev.map((b) => (b.id === buildingId ? { ...b, roadmapEntry: entry } : b))
    );
  };

  const handleApplyOptimizationToRoadmap = (selectedBuildingIds: string[]) => {
    setBuildings((prev) =>
      prev.map((b) => {
        if (!selectedBuildingIds.includes(b.id) || b.roadmapEntry) return b;
        const sc = calculateFromLevels(
          b,
          SCENARIO_PRESETS.cumplimiento_art6.levels,
          'cumplimiento_art6'
        );
        const entry: RoadmapEntry = {
          buildingId: b.id,
          scenarioId: 'cumplimiento_art6',
          scenarioName: sc.name,
          targetYear: 2029,
          fundingSource: b.dataSourceType === 'SIN_CEE' ? 'Pendiente de asignación' : 'PRTR / MRR',
          selectedLevels: SCENARIO_PRESETS.cumplimiento_art6.levels,
          investmentRangeEur: sc.investmentRangeEur,
          savingsKwhYearRange: sc.annualEnergySavingsKwhRange,
          savingsEurYearRange: sc.annualSavingsEurRange,
          co2ReductionTonsYear: sc.co2ReductionTonsYear,
          estimatedRating: sc.estimatedRating,
          contributesArt6: sc.meetsArt6Threshold,
          art6EligibleSqm: sc.art6EligibleSqm,
          accreditationNature: sc.accreditationNature,
          requiresPriorCee: b.dataSourceType === 'SIN_CEE',
          incorporatedAt: new Date().toLocaleDateString('es-ES'),
        };
        return { ...b, roadmapEntry: entry };
      })
    );
  };

  const breadcrumbTitle = useMemo(() => {
    if (activeRoute === 'dashboard') return 'SIGEE-AGE / Cuadro de Mando Nacional';
    if (activeRoute === 'organism') return `SIGEE-AGE / Carteras / ${activeOrganism.code}`;
    if (activeRoute === 'building') {
      return `SIGEE-AGE / ${activeOrganism.code} / ${activeBuilding.code}`;
    }
    return 'SIGEE-AGE / Directiva (UE) 2023/1791 · Art. 6';
  }, [activeRoute, activeOrganism.code, activeBuilding.code]);

  const demoSteps = [
    {
      id: 'step_age',
      label: '1. Cuadro de mando AGE',
      action: () => {
        setActiveRoute('dashboard');
        setActiveDemoStepId('step_age');
      },
    },
    {
      id: 'step_org',
      label: '2. Cartera TGSS',
      action: () => {
        handleSelectOrganism('org_tgss');
        setActiveDemoStepId('step_org');
      },
    },
    {
      id: 'step_xml',
      label: '3–8. Edificio XML (Madrid)',
      action: () => {
        handleSelectBuilding('b_tgss_madrid_lopez');
        setActiveDemoStepId('step_xml');
      },
    },
    {
      id: 'step_opt',
      label: '9–10. Optimizador 2027–2040',
      action: () => {
        setActiveOrganismId('org_tgss');
        setActiveRoute('organism');
        setActiveDemoStepId('step_opt');
      },
    },
    {
      id: 'step_pdf',
      label: 'Caso 2 · Solo PDF IA (Sevilla)',
      action: () => {
        handleSelectBuilding('b_tgss_sevilla_pdf');
        setActiveDemoStepId('step_pdf');
      },
    },
    {
      id: 'step_sincee',
      label: 'Caso 3 · Sin CEE (Valladolid)',
      action: () => {
        handleSelectBuilding('b_tgss_valladolid_sincee');
        setActiveDemoStepId('step_sincee');
      },
    },
    {
      id: 'step_art6',
      label: 'Normativa y acreditación Art. 6',
      action: () => {
        setActiveRoute('art6');
        setActiveDemoStepId('step_art6');
      },
    },
  ];

  return (
    <Layout
      activeRoute={activeRoute}
      breadcrumbTitle={breadcrumbTitle}
      activeBuildingName={activeRoute === 'building' ? activeBuilding.name : undefined}
      onNavigate={(route) => {
        setActiveRoute(route);
        if (route === 'dashboard') setActiveDemoStepId('step_age');
        else if (route === 'organism') setActiveDemoStepId('step_org');
        else if (route === 'art6') setActiveDemoStepId('step_art6');
      }}
      onOpenReportModal={() => setShowReportModal(true)}
      demoSteps={demoSteps}
      activeDemoStepId={activeDemoStepId}
    >
      {activeRoute === 'dashboard' && (
        <AgeDashboardView
          buildings={buildings}
          onSelectOrganism={handleSelectOrganism}
          onSelectBuilding={handleSelectBuilding}
        />
      )}

      {activeRoute === 'organism' && (
        <OrganismPortfolioView
          organismId={activeOrganismId}
          buildings={buildings}
          onChangeOrganism={handleSelectOrganism}
          onSelectBuilding={handleSelectBuilding}
          onApplyOptimizationToRoadmap={handleApplyOptimizationToRoadmap}
          onBackToDashboard={() => {
            setActiveRoute('dashboard');
            setActiveDemoStepId('step_age');
          }}
        />
      )}

      {activeRoute === 'building' && (
        <BuildingWorkspaceView
          building={activeBuilding}
          onUpdateBuilding={handleUpdateBuilding}
          onIncorporateRoadmap={handleIncorporateRoadmap}
          onBackToOrganism={(orgId) => {
            setActiveOrganismId(orgId);
            setActiveRoute('organism');
            setActiveDemoStepId('step_opt');
          }}
        />
      )}

      {activeRoute === 'art6' && (
        <DirectiveArt6View
          buildings={buildings}
          onSelectBuilding={handleSelectBuilding}
        />
      )}

      {showReportModal && (
        <ReportModal buildings={buildings} onClose={() => setShowReportModal(false)} />
      )}
    </Layout>
  );
}
