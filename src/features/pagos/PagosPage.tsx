import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  StatCard,
} from '../../shared/components/ui/Primitives';
import {
  fetchPagosStatus,
  type ServiceStatusResponse,
} from './api';

export function PagosPage() {
  const [status, setStatus] = useState<ServiceStatusResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function checkService() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPagosStatus();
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
        title="Monedero, Pagos y Tarifas"
        description="Pago unificado NFC, App y QR con transbordo en 60 min y gestion de tarifas versionadas."
        badge="HU-05 · I3 · MVP 1"
        actions={
          <Button variant="secondary" onClick={() => void checkService()} disabled={loading}>
            {loading ? 'Verificando...' : 'Probar conexion'}
          </Button>
        }
      />

      <div className="uf-grid uf-grid-4">
        <StatCard
          label="Endpoint Gateway"
          value="/pagos/status"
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
          <li>Saldo del monedero, recarga e historial de movimientos</li>
          <li>Simulador de cobro por NFC / App / QR combinando modos con descuento de transbordo</li>
          <li>Panel de administracion de tarifas versionadas (solo OPERADOR)</li>
        </ul>
      </Card>
    </>
  );
}
