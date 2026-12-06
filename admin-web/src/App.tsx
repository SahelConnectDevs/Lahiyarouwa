import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';

import { AuthProvider, useAuth } from './auth/AuthContext';
import { Layout } from './components/Layout';
import { Loading } from './components/ui';
import { ContentPage } from './content/ContentPage';
import { AccountPage, ForcedPasswordChange } from './pages/AccountPage';
import { AgentAlertsPage } from './pages/agent/AgentAlertsPage';
import { AgentHomePage } from './pages/agent/AgentHomePage';
import { BeneficiariesPage } from './pages/agent/BeneficiariesPage';
import { BeneficiaryPage } from './pages/agent/BeneficiaryPage';
import { RegisterBeneficiaryPage } from './pages/agent/RegisterBeneficiaryPage';
import { ToFollowUpPage } from './pages/agent/ToFollowUpPage';
import { AgentsPage } from './pages/AgentsPage';
import { AlertsPage } from './pages/AlertsPage';
import { DashboardPage } from './pages/DashboardPage';
import { IndicatorsPage } from './pages/IndicatorsPage';
import { AssistantPage } from './pages/AssistantPage';
import { LoginPage } from './pages/LoginPage';
import { MessagesPage } from './pages/MessagesPage';
import { JournalPage, SystemPage } from './pages/SupervisionPages';
import { TabGuidesPage } from './pages/TabGuidesPage';
import { ZonesPage } from './pages/ZonesPage';
import { ForgotPasswordPage, ResetPasswordPage } from './pages/PasswordResetPages';
import { UserDetailPage } from './pages/UserDetailPage';
import { UsersPage } from './pages/UsersPage';
import { VoiceMessagesPage } from './pages/VoiceMessagesPage';

function Root() {
  const { status, user } = useAuth();
  const location = useLocation();
  // Lien reçu par e-mail : accessible connecté ou non.
  if (location.pathname === '/reinitialiser-mot-de-passe') return <ResetPasswordPage />;
  if (location.pathname === '/definir-mot-de-passe') return <ResetPasswordPage invitation />;
  if (status === 'unknown') {
    return (
      <div className="splash">
        <Loading label="Vérification de la session…" />
      </div>
    );
  }
  if (status === 'unauthenticated') {
    return (
      <Routes>
        <Route path="mot-de-passe-oublie" element={<ForgotPasswordPage />} />
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  }
  if (user?.mustChangePassword) return <ForcedPasswordChange />;
  if (user?.role === 'relais') {
    // Espace agent : uniquement ses bénéficiaires, ses alertes et ses suivis.
    return (
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<AgentHomePage />} />
          <Route path="a-relancer" element={<ToFollowUpPage />} />
          <Route path="beneficiaires" element={<BeneficiariesPage />} />
          <Route path="beneficiaires/nouvelle" element={<RegisterBeneficiaryPage />} />
          <Route path="beneficiaires/:id" element={<BeneficiaryPage />} />
          <Route path="alertes" element={<AgentAlertsPage />} />
          <Route path="vocaux" element={<VoiceMessagesPage scope="relais" />} />
          <Route path="mon-compte" element={<AccountPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    );
  }
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<DashboardPage />} />
        <Route path="alertes" element={<AlertsPage />} />
        <Route path="vocaux" element={<VoiceMessagesPage scope="admin" />} />
        <Route path="indicateurs" element={<IndicatorsPage />} />
        <Route path="zones" element={<ZonesPage />} />
        <Route path="messages" element={<MessagesPage />} />
        <Route path="assistant" element={<AssistantPage />} />
        <Route path="explications" element={<TabGuidesPage />} />
        <Route path="journal" element={<JournalPage />} />
        <Route path="systeme" element={<SystemPage />} />
        <Route path="utilisateurs" element={<UsersPage />} />
        <Route path="utilisateurs/:id" element={<UserDetailPage />} />
        <Route path="agents" element={<AgentsPage />} />
        <Route path="contenus/:type" element={<ContentPage />} />
        <Route path="mon-compte" element={<AccountPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Root />
      </BrowserRouter>
    </AuthProvider>
  );
}
