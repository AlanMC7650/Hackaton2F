import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { getDefaultRouteForRole } from '../../app/navigation';
import { Badge, Button, Card, Input } from '../../shared/components/ui/Primitives';
import type { UserRole } from '../../shared/types/auth';
import { useAuth } from './AuthContext';

const QUICK_ACCOUNTS: Array<{ email: string; rol: UserRole; label: string }> = [
  { email: 'ciudadano@urbanflow.bo', rol: 'CIUDADANO', label: 'Ciudadano' },
  { email: 'conductor@urbanflow.bo', rol: 'CONDUCTOR', label: 'Conductor (BUS-01)' },
  { email: 'operador@urbanflow.bo', rol: 'OPERADOR', label: 'Operador Control' },
  { email: 'analista@urbanflow.bo', rol: 'ANALISTA', label: 'Analista Alcaldia' },
  { email: 'auditor@urbanflow.bo', rol: 'AUDITOR', label: 'Auditor Regulador' },
];

export function LoginPage() {
  const { login, loginDemoOffline } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('ciudadano@urbanflow.bo');
  const [password, setPassword] = useState('password123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(targetEmail: string, targetPassword: string, fallbackRole?: UserRole) {
    setLoading(true);
    setError(null);
    try {
      const authenticated = await login(targetEmail, targetPassword);
      navigate(getDefaultRouteForRole(authenticated.rol), { replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al iniciar sesion';
      if (fallbackRole) {
        setError(`${message}. Podes usar el gateway en :3000 o entrar en modo UI offline.`);
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void handleLogin(email, password);
  }

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: 20,
      }}
    >
      <div style={{ width: '100%', maxWidth: 460, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="uf-brand-mark" aria-hidden="true">
            UF
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 22 }}>UrbanFlow Technologies</h1>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--uf-text-muted)' }}>
              Plataforma Inteligente de Movilidad Urbana
            </p>
          </div>
        </div>

        <Card title="Iniciar sesion" subtitle="Autenticacion contra API Gateway (JWT + Roles)">
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Input
              label="Correo institucional"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
            <Input
              label="Contrasena"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
            {error && (
              <div
                role="alert"
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--uf-radius-sm)',
                  background: 'var(--uf-danger-soft)',
                  color: 'var(--uf-danger)',
                  fontSize: 13,
                }}
              >
                {error}
              </div>
            )}
            <Button type="submit" disabled={loading}>
              {loading ? 'Ingresando...' : 'Ingresar'}
            </Button>
          </form>
        </Card>

        <Card
          title="Acceso rapido por rol (Demo)"
          subtitle="Usuarios semilla del gateway (password123)"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {QUICK_ACCOUNTS.map((acc) => (
              <div
                key={acc.rol}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  padding: '6px 0',
                  borderBottom: '1px solid var(--uf-border)',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{acc.label}</div>
                  <div style={{ fontSize: 12, color: 'var(--uf-text-muted)' }}>{acc.email}</div>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <Badge tone="primary">{acc.rol}</Badge>
                  <Button
                    variant="secondary"
                    disabled={loading}
                    onClick={() => void handleLogin(acc.email, 'password123', acc.rol)}
                  >
                    Entrar
                  </Button>
                  <Button
                    variant="secondary"
                    title="Abrir shell sin backend activo"
                    onClick={() => {
                      const u = loginDemoOffline(acc.rol);
                      navigate(getDefaultRouteForRole(u.rol), { replace: true });
                    }}
                  >
                    UI
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </main>
  );
}
