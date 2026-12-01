import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  StatCard,
} from '../../shared/components/ui/Primitives';
import {
  fetchNotificacionesStatus,
  type ServiceStatusResponse,
} from './api';

export function NotificacionesPage() {
  const [status, setStatus] = useState<ServiceStatusResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function checkService() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchNotificacionesStatus();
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
        title="Alertas en Vivo y Viaje Activo"
        description="Notificaciones SSE para ciudadanos en viaje activo (con privacidad diferencial al cerrar) y conductores re-enrutados."
        badge="HU-10 · I4 · MVP 3"
        actions={
          <Button variant="secondary" onClick={() => void checkService()} disabled={loading}>
            {loading ? 'Verificando...' : 'Probar conexion'}
          </Button>
        }
      />

      <div className="uf-grid uf-grid-4">
        <StatCard
          label="Endpoint Gateway"
          value="/notificaciones/status"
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
          <li>Inicio/fin de viaje activo para CIUDADANO (borra ubicaciones exactas y agrega ruido Laplace al finalizar)</li>
          <li>Stream SSE en tiempo real sin recargar la pagina</li>
          <li>Vista de alertas de desvio en vivo para rol CONDUCTOR (RF-VI)</li>
        </ul>
      </Card>
    </>
  );
}
