import { Pause, Play, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { TelemetryMap } from '../../shared/components/map/TelemetryMap';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  StatCard,
} from '../../shared/components/ui/Primitives';
import {
  fetchArrivalsByStop,
  fetchCompactionInfo,
  fetchDelayAlerts,
  fetchTelemetryStops,
  fetchVehicles,
  type CompactionInfo,
  type DelayAlertItem,
  type LiveVehicle,
  type ParadaTelemetrySummary,
  type StopArrivalsResponse,
} from './api';

type FleetFilter = 'TODOS' | 'BUS' | 'METRO' | 'RETRASADOS';

function formatClock(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('es-BO', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function TelemetriaPage() {
  const [vehicles, setVehicles] = useState<LiveVehicle[]>([]);
  const [stops, setStops] = useState<ParadaTelemetrySummary[]>([]);
  const [selectedStopId, setSelectedStopId] = useState('P05');
  const [arrivals, setArrivals] = useState<StopArrivalsResponse | null>(null);
  const [alerts, setAlerts] = useState<DelayAlertItem[]>([]);
  const [compaction, setCompaction] = useState<CompactionInfo | null>(null);
  const [filter, setFilter] = useState<FleetFilter>('TODOS');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [vehRes, stopsRes, arrivalsRes, alertsRes, compRes] = await Promise.all([
        fetchVehicles(),
        fetchTelemetryStops(),
        fetchArrivalsByStop(selectedStopId),
        fetchDelayAlerts(),
        fetchCompactionInfo(),
      ]);
      setVehicles(vehRes.vehiculos);
      setStops(stopsRes.paradas);
      setArrivals(arrivalsRes);
      setAlerts(alertsRes.alertas);
      setCompaction(compRes);
      setLastSync(vehRes.actualizadoEn);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo consultar ms-telemetria via gateway',
      );
    }
  }, [selectedStopId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      void loadAll();
    }, 2000);
    return () => window.clearInterval(id);
  }, [autoRefresh, loadAll]);

  const filteredVehicles = useMemo(() => {
    if (filter === 'BUS') return vehicles.filter((v) => v.tipo === 'BUS');
    if (filter === 'METRO') return vehicles.filter((v) => v.tipo === 'METRO');
    if (filter === 'RETRASADOS') return vehicles.filter((v) => v.retrasado);
    return vehicles;
  }, [vehicles, filter]);

  const stats = useMemo(() => {
    const buses = vehicles.filter((v) => v.tipo === 'BUS').length;
    const metros = vehicles.filter((v) => v.tipo === 'METRO').length;
    const delayed = vehicles.filter((v) => v.retrasado).length;
    const avgSpeed =
      vehicles.length > 0
        ? (
            vehicles.reduce((sum, v) => sum + v.velocidadUltimoMinKmh, 0) /
            vehicles.length
          ).toFixed(1)
        : '0.0';
    return { buses, metros, delayed, avgSpeed };
  }, [vehicles]);

  return (
    <>
      <PageHeader
        title="Rastreo en Tiempo Real"
        description="Telemetria GPS en TimescaleDB, llegadas exactas por velocidad real del ultimo minuto y alertas bus.retrasado."
        badge="HU-03 · I2 · MVP 1"
        actions={
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <Badge tone={autoRefresh ? 'success' : 'neutral'}>
              {autoRefresh ? 'En vivo · cada 2 s' : 'Actualizacion pausada'}
            </Badge>
            <Button
              variant="secondary"
              onClick={() => setAutoRefresh((prev) => !prev)}
            >
              {autoRefresh ? (
                <>
                  <Pause size={15} aria-hidden="true" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play size={15} aria-hidden="true" />
                  <span>Reanudar</span>
                </>
              )}
            </Button>
            <Button variant="primary" onClick={() => void loadAll()}>
              <RefreshCw size={15} aria-hidden="true" />
              <span>Refrescar</span>
            </Button>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="uf-card"
          style={{
            borderColor: 'var(--uf-danger)',
            background: 'var(--uf-danger-soft)',
            color: 'var(--uf-danger)',
          }}
        >
          <strong>Error de telemetria:</strong> {error}
        </div>
      )}

      <div className="uf-grid uf-grid-4">
        <StatCard
          label="Flota Activa"
          value={vehicles.length}
          hint={`${stats.buses} buses · ${stats.metros} trenes metro`}
        />
        <StatCard
          label="Velocidad Real (1 min)"
          value={`${stats.avgSpeed} km/h`}
          hint={lastSync ? `Ultima sync ${formatClock(lastSync)}` : 'Esperando stream GPS'}
        />
        <StatCard
          label="Retraso > 5 min"
          value={stats.delayed}
          hint="Detectado por ms-telemetria"
        />
        <StatCard
          label="Eventos bus.retrasado"
          value={alerts.length}
          hint="Publicados 1 sola vez por tramo"
        />
      </div>

      <div className="uf-grid uf-grid-2">
        <Card
          title="Mapa en vivo de corredores (La Paz)"
          subtitle="Hace clic en una parada para ver llegadas exactas o en cualquier bus/metro para ver su telemetria"
          actions={
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <Badge tone="success">Bus puntual</Badge>
              <Badge tone="danger">Bus retrasado</Badge>
              <Badge tone="primary">Metro</Badge>
            </div>
          }
        >
          <TelemetryMap
            stops={stops}
            vehicles={vehicles}
            selectedStopId={selectedStopId}
            onSelectStop={setSelectedStopId}
          />
        </Card>

        <Card
          title={`Proximas llegadas · ${arrivals?.parada.nombre ?? selectedStopId}`}
          subtitle="Calculo exacto con posicion GPS y velocidad real del ultimo minuto (no horario)"
          actions={
            <select
              aria-label="Seleccionar parada"
              className="uf-input"
              value={selectedStopId}
              onChange={(e) => setSelectedStopId(e.target.value)}
              style={{ minWidth: 200 }}
            >
              {(stops.length > 0
                ? stops
                : [{ id: 'P05', nombre: 'Plaza Mayor', zona: 'Centro', vehiculosEnCamino: 0 }]
              ).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id} — {s.nombre} ({s.vehiculosEnCamino})
                </option>
              ))}
            </select>
          }
        >
          {arrivals && arrivals.llegadas.length > 0 ? (
            <div className="uf-table-wrap">
              <table className="uf-table">
                <thead>
                  <tr>
                    <th>Unidad</th>
                    <th>Linea</th>
                    <th>Distancia</th>
                    <th>Vel. 1 min</th>
                    <th>Llegada exacta</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {arrivals.llegadas.map((l) => (
                    <tr key={l.vehiculoId}>
                      <td style={{ fontWeight: 600 }}>{l.vehiculoId}</td>
                      <td>
                        <Badge tone={l.tipo === 'METRO' ? 'primary' : 'neutral'}>
                          {l.linea}
                        </Badge>
                      </td>
                      <td className="uf-tabular">{l.distanciaMetros} m</td>
                      <td className="uf-tabular">{l.velocidadUltimoMinKmh} km/h</td>
                      <td className="uf-tabular">
                        <strong>{l.etaMinutos} min</strong>{' '}
                        <span style={{ color: 'var(--uf-text-muted)', fontSize: 12 }}>
                          ({formatClock(l.horaLlegadaExacta)})
                        </span>
                      </td>
                      <td>
                        {l.retrasado ? (
                          <Badge tone="danger">+{l.retrasoMinutos} min</Badge>
                        ) : (
                          <Badge tone="success">Puntual</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p style={{ margin: 0, color: 'var(--uf-text-muted)' }}>
              No hay vehiculos aproximandose a la parada {selectedStopId} en este instante.
            </p>
          )}
        </Card>
      </div>

      <Card
        title="Flota en tiempo real"
        subtitle="Posiciones persistidas en hypertable TimescaleDB (posiciones_vehiculo)"
        actions={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(['TODOS', 'BUS', 'METRO', 'RETRASADOS'] as FleetFilter[]).map((item) => (
              <Button
                key={item}
                variant={filter === item ? 'primary' : 'secondary'}
                onClick={() => setFilter(item)}
              >
                {item === 'RETRASADOS' ? 'Retrasados (> 5 min)' : item}
              </Button>
            ))}
          </div>
        }
      >
        <div className="uf-table-wrap">
          <table className="uf-table">
            <thead>
              <tr>
                <th>Vehiculo</th>
                <th>Tipo</th>
                <th>Linea / Corredor</th>
                <th>Proxima parada</th>
                <th>Vel. 1 min</th>
                <th>ETA</th>
                <th>Ocupacion</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {filteredVehicles.map((v) => (
                <tr key={v.vehiculoId}>
                  <td style={{ fontWeight: 600 }}>{v.vehiculoId}</td>
                  <td>
                    <Badge tone={v.tipo === 'METRO' ? 'primary' : 'neutral'}>{v.tipo}</Badge>
                  </td>
                  <td>
                    {v.linea} <span style={{ color: 'var(--uf-text-muted)' }}>({v.corredorId})</span>
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => setSelectedStopId(v.proximaParadaId)}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        color: 'var(--uf-primary)',
                        fontWeight: 600,
                        cursor: 'pointer',
                        textDecoration: 'underline',
                      }}
                    >
                      {v.proximaParadaId}
                    </button>{' '}
                    <span className="uf-tabular" style={{ fontSize: 12, color: 'var(--uf-text-muted)' }}>
                      ({v.distanciaMetros} m)
                    </span>
                  </td>
                  <td className="uf-tabular">{v.velocidadUltimoMinKmh} km/h</td>
                  <td className="uf-tabular">{v.etaMinutos} min</td>
                  <td className="uf-tabular">{v.ocupacionPorcentaje}%</td>
                  <td>
                    {v.retrasado ? (
                      <Badge tone="danger">Retraso {v.retrasoMinutos} min</Badge>
                    ) : (
                      <Badge tone="success">En horario</Badge>
                    )}
                  </td>
                </tr>
              ))}
              {filteredVehicles.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ color: 'var(--uf-text-muted)', textAlign: 'center' }}>
                    Sin posiciones para el filtro seleccionado. Verifica que el simulador GPS este activo.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="uf-grid uf-grid-2">
        <Card
          title="Eventos bus.retrasado emitidos (CA-03)"
          subtitle="Deduplicados por (vehiculo_id, tramo_id) para emitir 1 sola vez por tramo"
        >
          {alerts.length > 0 ? (
            <div className="uf-table-wrap">
              <table className="uf-table">
                <thead>
                  <tr>
                    <th>Vehiculo</th>
                    <th>Tramo</th>
                    <th>Retraso</th>
                    <th>Emitido</th>
                  </tr>
                </thead>
                <tbody>
                  {alerts.slice(0, 8).map((a) => (
                    <tr key={a.id}>
                      <td style={{ fontWeight: 600 }}>{a.vehiculoId}</td>
                      <td>{a.tramoId}</td>
                      <td>
                        <Badge tone="danger">{a.retrasoMinutos} min</Badge>
                      </td>
                      <td className="uf-tabular">{formatClock(a.emitidoEn)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p style={{ margin: 0, color: 'var(--uf-text-muted)' }}>
              Aun no se detectaron buses con retraso mayor a 5 minutos. Podes forzar uno desde el Simulador Demo.
            </p>
          )}
        </Card>

        <Card
          title="Compactacion TimescaleDB &gt; 7 dias (CA-05)"
          subtitle="Hypertable con agregacion continua horaria y politica de retencion"
        >
          {compaction ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
              <div>
                <strong>Hypertable:</strong> <code>{compaction.hypertable}</code> (
                <span className="uf-tabular">{compaction.totalPosicionesRaw}</span> registros raw)
              </div>
              <div>
                <strong>Vista continua:</strong> <code>{compaction.continuousAggregate}</code> (
                <span className="uf-tabular">{compaction.bucketsHorariosCompactados}</span> buckets horarios)
              </div>
              <div>
                <strong>Ventana de retencion raw:</strong>{' '}
                <Badge tone="primary">{compaction.retentionWindow}</Badge>
              </div>
              <div>
                <strong>Politicas TimescaleDB activas:</strong>{' '}
                {compaction.politicasActivas.length > 0 ? (
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                    {compaction.politicasActivas.map((p, idx) => (
                      <li key={`${p.procName}-${idx}`}>
                        <code>{p.procName}</code> — cada {p.scheduleInterval}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span style={{ color: 'var(--uf-text-muted)' }}>Pendiente de migracion</span>
                )}
              </div>
            </div>
          ) : (
            <p style={{ margin: 0, color: 'var(--uf-text-muted)' }}>
              Consultando metadata de TimescaleDB...
            </p>
          )}
        </Card>
      </div>
    </>
  );
}
