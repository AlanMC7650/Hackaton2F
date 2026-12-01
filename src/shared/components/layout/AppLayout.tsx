import { LogOut, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { NAV_ITEMS } from '../../../app/navigation';
import { useAuth } from '../../../features/auth/AuthContext';
import { Badge, Button } from '../ui/Primitives';

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = document.documentElement.dataset.theme;
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  if (!user) return null;

  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user.rol));

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('urbanflow-theme', next);
    setTheme(next);
  }

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="uf-shell">
      <a className="uf-skip-link" href="#main-content">
        Saltar al contenido principal
      </a>

      <aside className="uf-sidebar" aria-label="Navegacion principal">
        <div className="uf-brand">
          <div className="uf-brand-mark" aria-hidden="true">
            UF
          </div>
          <div>
            <div className="uf-brand-title">UrbanFlow</div>
            <div className="uf-brand-sub">Movilidad Urbana</div>
          </div>
        </div>

        <nav className="uf-nav">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) => `uf-nav-link ${isActive ? 'active' : ''}`.trim()}
              >
                <Icon size={18} aria-hidden="true" />
                <span style={{ flex: 1 }}>{item.label}</span>
                <span style={{ fontSize: 11, opacity: 0.7 }}>{item.hu}</span>
              </NavLink>
            );
          })}
        </nav>

        <div
          style={{
            padding: '12px 10px',
            borderTop: '1px solid var(--uf-border)',
            fontSize: 12,
            color: 'var(--uf-text-muted)',
          }}
        >
          <div style={{ fontWeight: 600, color: 'var(--uf-text)' }}>{user.nombre}</div>
          <div>{user.email}</div>
        </div>
      </aside>

      <div className="uf-main-column">
        <header className="uf-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Badge tone="primary">{user.rol}</Badge>
            {user.vehiculoAsignadoId && (
              <Badge tone="success">Unidad {user.vehiculoAsignadoId}</Badge>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Button
              variant="secondary"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            >
              {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
              <span>{theme === 'dark' ? 'Claro' : 'Oscuro'}</span>
            </Button>
            <Button variant="secondary" onClick={handleLogout}>
              <LogOut size={16} aria-hidden="true" />
              <span>Salir</span>
            </Button>
          </div>
        </header>

        <main id="main-content" className="uf-content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
