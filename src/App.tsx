import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { getDefaultRouteForRole } from './app/navigation';
import { AnaliticaPage } from './features/analitica/AnaliticaPage';
import { AuditoriaPage } from './features/auditoria/AuditoriaPage';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import { LoginPage } from './features/auth/LoginPage';
import { CongestionPage } from './features/congestion/CongestionPage';
import { MovilidadPage } from './features/movilidad/MovilidadPage';
import { NotificacionesPage } from './features/notificaciones/NotificacionesPage';
import { PagosPage } from './features/pagos/PagosPage';
import { RutasPage } from './features/rutas/RutasPage';
import { SemaforosPage } from './features/semaforos/SemaforosPage';
import { SimuladoresPage } from './features/simuladores/SimuladoresPage';
import { TelemetriaPage } from './features/telemetria/TelemetriaPage';
import { AppLayout } from './shared/components/layout/AppLayout';
import type { UserRole } from './shared/types/auth';

function RequireRole({
  roles,
  children,
}: {
  roles?: UserRole[];
  children: ReactNode;
}) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.rol)) {
    return <Navigate to={getDefaultRouteForRole(user.rol)} replace />;
  }
  return <>{children}</>;
}

function HomeRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getDefaultRouteForRole(user.rol)} replace />;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <RequireRole>
                <AppLayout />
              </RequireRole>
            }
          >
            <Route index element={<HomeRedirect />} />
            <Route
              path="telemetria"
              element={
                <RequireRole roles={['CIUDADANO', 'CONDUCTOR', 'OPERADOR', 'ANALISTA']}>
                  <TelemetriaPage />
                </RequireRole>
              }
            />
            <Route
              path="rutas"
              element={
                <RequireRole roles={['CIUDADANO', 'OPERADOR']}>
                  <RutasPage />
                </RequireRole>
              }
            />
            <Route
              path="pagos"
              element={
                <RequireRole roles={['CIUDADANO', 'OPERADOR']}>
                  <PagosPage />
                </RequireRole>
              }
            />
            <Route
              path="movilidad"
              element={
                <RequireRole roles={['CIUDADANO', 'OPERADOR']}>
                  <MovilidadPage />
                </RequireRole>
              }
            />
            <Route
              path="notificaciones"
              element={
                <RequireRole roles={['CIUDADANO', 'CONDUCTOR']}>
                  <NotificacionesPage />
                </RequireRole>
              }
            />
            <Route
              path="semaforos"
              element={
                <RequireRole roles={['OPERADOR']}>
                  <SemaforosPage />
                </RequireRole>
              }
            />
            <Route
              path="congestion"
              element={
                <RequireRole roles={['OPERADOR', 'ANALISTA']}>
                  <CongestionPage />
                </RequireRole>
              }
            />
            <Route
              path="analitica"
              element={
                <RequireRole roles={['ANALISTA', 'OPERADOR']}>
                  <AnaliticaPage />
                </RequireRole>
              }
            />
            <Route
              path="auditoria"
              element={
                <RequireRole roles={['AUDITOR']}>
                  <AuditoriaPage />
                </RequireRole>
              }
            />
            <Route
              path="simuladores"
              element={
                <RequireRole roles={['OPERADOR']}>
                  <SimuladoresPage />
                </RequireRole>
              }
            />
          </Route>
          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
