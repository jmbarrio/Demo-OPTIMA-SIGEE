import React, { useState } from 'react';
import {
  BookOpen,
  Building2,
  Compass,
  FileCheck2,
  LayoutDashboard,
  Menu,
  X,
} from 'lucide-react';

export type ActiveRoute = 'dashboard' | 'organism' | 'building' | 'art6';

interface DemoStepShortcut {
  id: string;
  label: string;
  action: () => void;
}

interface LayoutProps {
  activeRoute: ActiveRoute;
  breadcrumbTitle: string;
  activeBuildingName?: string;
  onNavigate: (route: ActiveRoute) => void;
  onOpenReportModal: () => void;
  demoSteps: DemoStepShortcut[];
  activeDemoStepId: string;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  activeRoute,
  breadcrumbTitle,
  activeBuildingName,
  onNavigate,
  onOpenReportModal,
  demoSteps,
  activeDemoStepId,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: { id: ActiveRoute; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', label: 'Cuadro de mando AGE', icon: LayoutDashboard },
    { id: 'organism', label: 'Cartera y optimizador', icon: Building2 },
    { id: 'building', label: 'Análisis de edificio', icon: FileCheck2 },
    { id: 'art6', label: 'Marco Directiva Art. 6', icon: BookOpen },
  ];

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#0F2942] text-slate-100">
      {/* Institutional Brand Emblem */}
      <div className="px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          {/* Clean geometric Spanish institutional coat-of-arms / grid emblem */}
          <svg
            width="32"
            height="32"
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="32" height="32" rx="6" fill="#1B3E61" />
            <path d="M8 22V10H14V22H8Z" fill="#EAB308" />
            <path d="M17 22V14H24V22H17Z" fill="#FFFFFF" fillOpacity="0.9" />
            <path d="M17 12V10H24V12H17Z" fill="#B91C1C" />
          </svg>
          <div>
            <div className="text-base font-bold tracking-tight text-white leading-none">
              OPTIMA-AGE
            </div>
            <div className="text-[11px] text-slate-300 mt-1">
              Planificación Energética
            </div>
          </div>
        </div>
      </div>

      {/* Main Navigation */}
      <nav aria-label="Navegación principal" className="px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer text-left ${
                isActive
                  ? 'bg-white/15 text-white font-semibold'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active Building Context */}
      {activeBuildingName && (
        <div className="mx-3 px-3 py-2.5 rounded-md bg-white/8 border border-white/10 text-xs">
          <div className="text-[10px] text-slate-400">Edificio activo</div>
          <div className="text-slate-100 font-medium mt-0.5 line-clamp-2">
            {activeBuildingName}
          </div>
        </div>
      )}

      {/* 10-Minute Executive Demo Walkthrough Tracker */}
      <div className="mt-auto border-t border-white/10 px-4 py-4 overflow-y-auto">
        <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-200 mb-2.5">
          <Compass className="w-3.5 h-3.5 text-[#EAB308]" aria-hidden="true" />
          <span>Recorrido demo (10 min)</span>
        </div>
        <div className="space-y-1">
          {demoSteps.map((step) => {
            const isCurrent = step.id === activeDemoStepId;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => {
                  step.action();
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded text-[11px] transition-colors cursor-pointer truncate ${
                  isCurrent
                    ? 'bg-[#EAB308] text-slate-950 font-semibold'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
                title={step.label}
              >
                {step.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F6F9]">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200">
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-68 h-full shadow-xl">{SidebarContent}</div>
          <button
            type="button"
            aria-label="Cerrar menú"
            className="flex-1 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean 3-Zone Top Header Bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label="Abrir navegación"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <div className="text-sm font-semibold text-slate-900 truncate">
              {breadcrumbTitle}
            </div>
          </div>

          <div className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="hover:text-[#0F2942] hover:underline cursor-pointer whitespace-nowrap"
            >
              AGE Nacional
            </button>
            <button
              type="button"
              onClick={() => onNavigate('organism')}
              className="hover:text-[#0F2942] hover:underline cursor-pointer whitespace-nowrap"
            >
              Cartera Organismo
            </button>
            <button
              type="button"
              onClick={() => onNavigate('art6')}
              className="hover:text-[#0F2942] hover:underline cursor-pointer whitespace-nowrap"
            >
              Artículo 6 UE
            </button>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onOpenReportModal}
              className="px-3.5 py-2 text-xs font-semibold bg-[#0F2942] text-white rounded-md hover:bg-[#163859] transition-colors cursor-pointer whitespace-nowrap"
            >
              Exportar informe
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
