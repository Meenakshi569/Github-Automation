import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import DashboardPage from '../pages/DashboardPage.jsx';
import ReposPage from '../pages/ReposPage.jsx';
import RulesPage from '../pages/RulesPage.jsx';
import EventsPage from '../pages/EventsPage.jsx';
import ExecutionsPage from '../pages/ExecutionsPage.jsx';
import SettingsPage from '../pages/SettingsPage.jsx';

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="repos" element={<ReposPage />} />
            <Route path="rules" element={<RulesPage />} />
            <Route path="events" element={<EventsPage />} />
            <Route path="executions" element={<ExecutionsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
