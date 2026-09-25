import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import LandingPage from "./pages/LandingPage.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import DashboardLayout from "./components/DashboardLayout.jsx";
import DashboardOverview from "./pages/DashboardOverview.jsx";
import AIAssistantView from "./pages/AIAssistantView.jsx";
import EvidenceExplorer from "./pages/EvidenceExplorer.jsx";
import KnowledgeBase from "./pages/KnowledgeBase.jsx";
import SearchHistory from "./pages/SearchHistory.jsx";
import SavedAnswers from "./pages/SavedAnswers.jsx";
import AnalyticsDashboard from "./pages/AnalyticsDashboard.jsx";
import ResponsibleAICenter from "./pages/ResponsibleAICenter.jsx";
import SafetyTestingCenter from "./pages/SafetyTestingCenter.jsx";
import SystemStatus from "./pages/SystemStatus.jsx";
import AdminPanel from "./pages/AdminPanel.jsx";

export default function App() {
  return (
    <Routes>
      {/* Public Landing Page */}
      <Route path="/" element={<LandingPage />} />

      {/* Auth Pages */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Backwards compatibility redirect */}
      <Route path="/dashboard" element={<Navigate to="/app/assistant" replace />} />

      {/* SaaS Dashboard Application Layout */}
      <Route path="/app" element={<DashboardLayout />}>
        <Route index element={<Navigate to="/app/overview" replace />} />
        <Route path="overview" element={<DashboardOverview />} />
        <Route path="assistant" element={<AIAssistantView />} />
        <Route path="evidence" element={<EvidenceExplorer />} />
        <Route path="knowledge" element={<KnowledgeBase />} />
        <Route path="history" element={<SearchHistory />} />
        <Route path="saved" element={<SavedAnswers />} />
        <Route path="analytics" element={<AnalyticsDashboard />} />
        <Route path="responsible-ai" element={<ResponsibleAICenter />} />
        <Route path="safety-test" element={<SafetyTestingCenter />} />
        <Route path="status" element={<SystemStatus />} />
        <Route path="admin" element={<AdminPanel />} />
      </Route>

      {/* Catch-all fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
