import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  StatCard,
} from '../../shared/components/ui/Primitives';
import {
  fetchAuditoriaStatus,
  type ServiceStatusResponse,
} from './api';

export function AuditoriaPage() {
  const [status, setStatus] = useState<ServiceStatusResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function checkService() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAuditoriaStatus();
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
        title="Auditoria Regulatoria Trimestral"
        description="Trazabilidad append-only de re-enrutamientos y cambios de tarifa con verificacion de cadena SHA-256."
        badge="HU-06 · I3 · MVP 4"
        actions={
          <Button variant="secondary" onClick={() => void checkService()} disabled={loading}>
            {loading ? 'Verificando...' : 'Probar conexion'}
          </Button>
        }
      />

      <div className="uf-grid uf-grid-4">
        <StatCard
          label="Endpoint Gateway"
          value="/auditoria/status"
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
          <li>Filtros por trimestre, tipo de evento (bus.reenrutado / tarifa.cambiada) y rango de fechas</li>
          <li>Boton de verificacion de integridad de la cadena de hashes</li>
          <li>Exportacion a CSV para el ente regulador</li>
        </ul>
      </Card>
    </>
  );
}
