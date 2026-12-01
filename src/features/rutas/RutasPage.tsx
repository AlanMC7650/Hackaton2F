import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  StatCard,
} from '../../shared/components/ui/Primitives';
import {
  fetchRutasStatus,
  type ServiceStatusResponse,
} from './api';

export function RutasPage() {
  const [status, setStatus] = useState<ServiceStatusResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function checkService() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchRutasStatus();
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
        title="Planificador Multimodal"
        description="Comparador de rutas combinando bus, metro, scooter y caminata (Neo4j)."
        badge="HU-04 · I2 · MVP 1"
        actions={
          <Button variant="secondary" onClick={() => void checkService()} disabled={loading}>
            {loading ? 'Verificando...' : 'Probar conexion'}
          </Button>
        }
      />

      <div className="uf-grid uf-grid-4">
        <StatCard
          label="Endpoint Gateway"
          value="/rutas/status"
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
          <li>Selector de parada origen y destino (25+ paradas semilla)</li>
          <li>Comparacion de 3 opciones: mas rapida, mas barata y menos CO2</li>
          <li>Desglose de tramos, tiempo total, costo total y CO2 evitado frente al auto</li>
        </ul>
      </Card>
    </>
  );
}
