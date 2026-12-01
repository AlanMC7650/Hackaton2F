import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  StatCard,
} from '../../shared/components/ui/Primitives';
import {
  fetchSimuladoresStatus,
  type ServiceStatusResponse,
} from './api';

export function SimuladoresPage() {
  const [status, setStatus] = useState<ServiceStatusResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function checkService() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchSimuladoresStatus();
      setStatus(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sin conexion con el microservicio');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void checkService();
  }, []);

  return (
    <>
      <PageHeader
        title="Panel de Simuladores para Demo"
        description="Control de flota GPS (20 buses + 5 metro), inyeccion de retrasos/emergencias y acuses NTCIP."
        badge="HU-02 · I1 · Base"
        actions={
          <Button variant="secondary" onClick={() => void checkService()} disabled={loading}>
            {loading ? 'Verificando...' : 'Probar conexion'}
          </Button>
        }
      />

      <div className="uf-grid uf-grid-4">
        <StatCard
          label="Endpoint Gateway"
          value="/simuladores/status"
          hint="Enrutado via API Gateway :3000"
        />
        <StatCard
          label="Estado del Servicio"
          value={status ? 'Conectado' : error ? 'Sin conexion' : 'Pendiente'}
          hint={error ?? 'Listo para integrar pantalla'}
        />
      </div>

      <Card
        title="Checklist de implementacion"
        subtitle="Reemplaza este bloque con la vista funcional de tu HU"
        actions={<Badge tone={status ? 'success' : 'warning'}>{status ? 'API OK' : 'Esperando API'}</Badge>}
      >
        <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <li>Forzar retraso (&gt; 5 min) en cualquier bus para disparar semaforos y re-enrutamiento</li>
          <li>Disparar emergencia en un corredor (AMBULANCIA / BOMBEROS / POLICIA)</li>
          <li>Ver ultimos acuses NTCIP y validacion de 256 bytes</li>
        </ul>
      </Card>
    </>
  );
}
