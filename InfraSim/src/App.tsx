import { Sidebar } from '@/components/common/Sidebar';
import { TopNav } from '@/components/common/TopNav';
import { ComponentPalette } from '@/components/canvas/ComponentPalette';
import { ArchitectureCanvas } from '@/components/canvas/ArchitectureCanvas';
import { NodeConfigPanel } from '@/components/panels/NodeConfigPanel';
import { SimulationControlBar } from '@/components/simulation/SimulationControlBar';
import { DashboardOverview } from '@/components/dashboard/DashboardOverview';
import { SimulationsView } from '@/components/dashboard/SimulationsView';
import { ScenariosView } from '@/components/dashboard/ScenariosView';
import { CostExplorerView } from '@/components/dashboard/CostExplorerView';
import { SavedArchitecturesView } from '@/components/dashboard/SavedArchitecturesView';
import { DocumentationView, SettingsView } from '@/components/dashboard/DocsAndSettingsViews';
import { DecisionLabView } from '@/components/decision-lab/DecisionLabView';
import { TechnologyLibraryView } from '@/components/decision-lab/TechnologyLibraryView';
import { PatternLibraryView } from '@/components/decision-lab/PatternLibraryView';
import { DecisionReportsView } from '@/components/decision-lab/DecisionReportsView';
import { LearningPathView } from '@/components/learning/LearningPathView';
import { AlgorithmsLabView } from '@/components/learning/AlgorithmsLabView';
import { useArchitectureStore } from '@/stores/architectureStore';
import { useSimulationStore } from '@/stores/simulationStore';

export function App() {
  const activeSection = useArchitectureStore((s) => s.activeSection);
  const isCanvasFullscreen = useArchitectureStore((s) => s.isCanvasFullscreen);
  const isPaletteOpen = useArchitectureStore((s) => s.isPaletteOpen);
  const selectedNodeId = useArchitectureStore((s) => s.selectedNodeId);
  const executeSimulation = useSimulationStore((s) => s.executeSimulation);

  const handleRunSimulation = () => {
    executeSimulation();
  };

  const renderContent = () => {
    switch (activeSection) {
      case 'dashboard':
        return <DashboardOverview />;
      case 'learning_path':
        return <LearningPathView />;
      case 'builder':
        return (
          <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
            <div className="flex flex-1 overflow-hidden">
              {!isCanvasFullscreen && isPaletteOpen && <ComponentPalette />}
              <ArchitectureCanvas />
              {selectedNodeId && <NodeConfigPanel />}
            </div>
            {!isCanvasFullscreen && <SimulationControlBar />}
          </div>
        );
      case 'simulations':
        return <SimulationsView />;
      case 'decision_lab':
        return <DecisionLabView />;
      case 'algorithms':
        return <AlgorithmsLabView />;
      case 'tech_library':
        return <TechnologyLibraryView />;
      case 'pattern_library':
        return <PatternLibraryView />;
      case 'reports':
        return <DecisionReportsView />;
      case 'scenarios':
        return <ScenariosView />;
      case 'cost':
        return <CostExplorerView />;
      case 'saved':
        return <SavedArchitecturesView />;
      case 'docs':
        return <DocumentationView />;
      case 'settings':
        return <SettingsView />;
    }
  };

  const hideChrome = activeSection === 'builder' && isCanvasFullscreen;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 text-slate-900">
      {!hideChrome && <Sidebar />}
      <div className="flex flex-1 flex-col min-w-0">
        {!hideChrome && <TopNav onRunSimulation={handleRunSimulation} />}
        <main className="flex flex-1 overflow-hidden">{renderContent()}</main>
      </div>
    </div>
  );
}

export default App;
