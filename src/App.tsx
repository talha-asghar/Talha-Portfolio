import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { PortfolioProvider } from './context/PortfolioContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import PortfolioPage from './pages/PortfolioPage';
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';
import ProjectDetailPage from './pages/ProjectDetailPage';
import { Edition, FoldModeProvider } from './components/fold/FoldMode';
import { ReelProvider } from './components/reel/ReelContext';
import type { ReactNode } from 'react';
import CursorFollower from './components/Cursorfollower';
import { EffectDefs } from './components/effects/VenomButton';
function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/admin" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    
    <ToastProvider>
      <PortfolioProvider>
        <AuthProvider>
          <CursorFollower />
          <EffectDefs />
          <BrowserRouter>
            <ReelProvider>
            <FoldModeProvider>
            <Routes>
              <Route path="/" element={<Edition page="front"><PortfolioPage /></Edition>} />
              <Route path="/projects/:id" element={<Edition page="story"><ProjectDetailPage /></Edition>} />
              <Route path="/admin" element={<AdminLogin />} />
              <Route path="/admin/dashboard" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </FoldModeProvider>
            </ReelProvider>
          </BrowserRouter>
        </AuthProvider>
      </PortfolioProvider>
    </ToastProvider>
  );
}
