import { Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';

import Login from './pages/Login';
import Register from './pages/Register';
import Onboarding from './pages/Onboarding';
import Dashboard from './pages/Dashboard';
import Workbench from './pages/Workbench';
import LearnAI from './pages/LearnAI';
import LessonView from './pages/LessonView';
import LabsHub from './pages/LabsHub';
import ContainerLab from './pages/labs/ContainerLab';
import AIFundamentalsLab from './pages/labs/AIFundamentalsLab';
import AIEngineeringLab from './pages/labs/AIEngineeringLab';
import RedTeamLab from './pages/labs/RedTeamLab';
import MLOpsLab from './pages/labs/MLOpsLab';
import SoftwareLab from './pages/labs/SoftwareLab';
import Models from './pages/Models';
import ModelWorkspace from './pages/ModelWorkspace';
import Agents from './pages/Agents';
import AgentDetail from './pages/AgentDetail';
import Projects from './pages/Projects';
import ProjectDetail from './pages/ProjectDetail';
import ProgressPage from './pages/Progress';
import Resources from './pages/Resources';
import Settings from './pages/Settings';
import Scenarios from './pages/Scenarios';
import ScenarioRunner from './pages/ScenarioRunner';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/onboarding" element={<Onboarding />} />

      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/work" element={<Workbench />} />
        <Route path="/learn" element={<LearnAI />} />
        <Route path="/learn/:lessonKey" element={<LessonView />} />
        <Route path="/labs" element={<LabsHub />} />
        <Route path="/labs/container-lab" element={<ContainerLab />} />
        <Route path="/labs/ai-fundamentals-lab" element={<AIFundamentalsLab />} />
        <Route path="/labs/ai-engineering-lab" element={<AIEngineeringLab />} />
        <Route path="/labs/red-team-lab" element={<RedTeamLab />} />
        <Route path="/labs/mlops-lab" element={<MLOpsLab />} />
        <Route path="/labs/software-lab" element={<SoftwareLab />} />
        <Route path="/models" element={<Models />} />
        <Route path="/models/workspace" element={<ModelWorkspace />} />
        <Route path="/agents" element={<Agents />} />
        <Route path="/agents/:id" element={<AgentDetail />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/projects/:id" element={<ProjectDetail />} />
        <Route path="/progress" element={<ProgressPage />} />
        <Route path="/resources" element={<Resources />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/scenarios" element={<Scenarios />} />
        <Route path="/scenarios/:id/run" element={<ScenarioRunner />} />
      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
