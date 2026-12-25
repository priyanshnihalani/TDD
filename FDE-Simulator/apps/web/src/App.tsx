import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AppShell } from './components/layout/AppShell';
import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { MissionsPage } from './pages/MissionsPage';
import { MissionDetailPage } from './pages/MissionDetailPage';
import { PersonasPage } from './pages/PersonasPage';
import { ClientMeetingPage } from './pages/ClientMeetingPage';
import { ScenariosPage } from './pages/ScenariosPage';
import { ScenarioPracticePage } from './pages/ScenarioPracticePage';
import { WorkspacePage } from './pages/WorkspacePage';
import { PresentationLabPage } from './pages/PresentationLabPage';
import { EvaluationPage } from './pages/EvaluationPage';
import { MissionGeneratorPage } from './pages/MissionGeneratorPage';

export const App: React.FC = () => {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/home" element={<LandingPage />} />
          <Route path="/missions/:id/meeting" element={<ClientMeetingPage />} />
          <Route path="/missions/:id/build" element={<WorkspacePage />} />
          <Route path="/missions/:id/present" element={<PresentationLabPage />} />
          <Route path="/missions/:id/evaluate" element={<EvaluationPage />} />
          <Route path="/scenarios/:id" element={<ScenarioPracticePage />} />
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/missions" element={<MissionsPage />} />
            <Route path="/missions/generate" element={<MissionGeneratorPage />} />
            <Route path="/missions/:id" element={<MissionDetailPage />} />
            <Route path="/scenarios" element={<ScenariosPage />} />
            <Route path="/personas" element={<PersonasPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </MotionConfig>
  );
};

export default App;
