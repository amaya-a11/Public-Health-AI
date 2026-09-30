import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import LandingPage from "./pages/LandingPage.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import DashboardLayout from "./components/DashboardLayout.jsx";
import DashboardOverview from "./pages/DashboardOverview.jsx";
import AIAssistantView from "./pages/AIAssistantView.jsx";
import UserAssistant from "./pages/UserAssistant.jsx";
import UserHome from "./pages/UserHome.jsx";
import UserPlans from "./pages/UserPlans.jsx";
import UserProfile from "./pages/UserProfile.jsx";
import EvidenceExplorer from "./pages/EvidenceExplorer.jsx";
import KnowledgeBase from "./pages/KnowledgeBase.jsx";
import SearchHistory from "./pages/SearchHistory.jsx";
import SavedAnswers from "./pages/SavedAnswers.jsx";
import AnalyticsDashboard from "./pages/AnalyticsDashboard.jsx";
import ResponsibleAICenter from "./pages/ResponsibleAICenter.jsx";
import PlansDeployment from "./pages/PlansDeployment.jsx";
import SafetyTestingCenter from "./pages/SafetyTestingCenter.jsx";
import SystemStatus from "./pages/SystemStatus.jsx";
import AdminPanel from "./pages/AdminPanel.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import UserLayout from "./components/UserLayout.jsx";
import { getCurrentUser, homePathFor, showsAdminUI } from "./services/api.js";

const AdminOnly = ({ children }) => <ProtectedRoute adminOnly>{children}</ProtectedRoute>;
// Reads the logged-in user when it renders (not when App first rendered)
const HomeRedirect = () => <Navigate to={homePathFor(getCurrentUser())} replace />;
// Admins get the console (sidebar with every system page); normal users, and admins using
// "View as user", get the clean top-nav layout
const RoleLayout = () => (showsAdminUI() ? <DashboardLayout /> : <UserLayout />);
// Users get the search-style assistant; admins keep the technical view (agent flow, NLP, test presets)
const AssistantPage = () => (showsAdminUI() ? <AIAssistantView /> : <UserAssistant />);
// Users see the plans they can buy; admins see measured costs, margins and deployment options
const PlansPage = () => (showsAdminUI() ? <PlansDeployment /> : <UserPlans />);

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
      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <RoleLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<HomeRedirect />} />

        {/* Every logged-in user */}
        <Route path="home" element={<UserHome />} />
        <Route path="profile" element={<UserProfile />} />
        <Route path="assistant" element={<AssistantPage />} />
        <Route path="history" element={<SearchHistory />} />
        <Route path="saved" element={<SavedAnswers />} />
        <Route path="plans" element={<PlansPage />} />

        {/* Admins only (the API enforces the same rule on every call) */}
        <Route path="overview" element={<AdminOnly><DashboardOverview /></AdminOnly>} />
        <Route path="evidence" element={<AdminOnly><EvidenceExplorer /></AdminOnly>} />
        <Route path="knowledge" element={<AdminOnly><KnowledgeBase /></AdminOnly>} />
        <Route path="analytics" element={<AdminOnly><AnalyticsDashboard /></AdminOnly>} />
        <Route path="responsible-ai" element={<AdminOnly><ResponsibleAICenter /></AdminOnly>} />
        <Route path="safety-test" element={<AdminOnly><SafetyTestingCenter /></AdminOnly>} />
        <Route path="status" element={<AdminOnly><SystemStatus /></AdminOnly>} />
        <Route path="admin" element={<AdminOnly><AdminPanel /></AdminOnly>} />

        <Route path="*" element={<HomeRedirect />} />
      </Route>

      {/* Catch-all fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
