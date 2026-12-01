import { createContext, useContext, useState, type ReactNode } from 'react';
import { apiRequest, setAuthToken } from '../../shared/api/httpClient';
import type { AuthUser, UserRole } from '../../shared/types/auth';

const USER_STORAGE_KEY = 'urbanflow-user';

interface AuthContextValue {
  user: AuthUser | null;
  login: (email: string, password: string) => Promise<AuthUser>;
  loginDemoOffline: (role: UserRole) => AuthUser;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const OFFLINE_DEMO_USERS: Record<UserRole, AuthUser> = {
  CIUDADANO: { id: 'usr-ciudadano-01', email: 'ciudadano@urbanflow.bo', nombre: 'Camila Rojas', rol: 'CIUDADANO' },
  CONDUCTOR: { id: 'usr-conductor-01', email: 'conductor@urbanflow.bo', nombre: 'Carlos Mamani', rol: 'CONDUCTOR', vehiculoAsignadoId: 'BUS-01' },
  OPERADOR: { id: 'usr-operador-01', email: 'operador@urbanflow.bo', nombre: 'Valeria Quispe', rol: 'OPERADOR' },
  ANALISTA: { id: 'usr-analista-01', email: 'analista@urbanflow.bo', nombre: 'Diego Flores', rol: 'ANALISTA' },
  AUDITOR: { id: 'usr-auditor-01', email: 'auditor@urbanflow.bo', nombre: 'Elena Vargas', rol: 'AUDITOR' },
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  });

  async function login(email: string, password: string): Promise<AuthUser> {
    const res = await apiRequest<{ token: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
    setUser(res.user);
    return res.user;
  }

  function loginDemoOffline(role: UserRole): AuthUser {
    const demo = OFFLINE_DEMO_USERS[role];
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(demo));
    setUser(demo);
    return demo;
  }

  function logout(): void {
    setAuthToken(null);
    localStorage.removeItem(USER_STORAGE_KEY);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, login, loginDemoOffline, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
