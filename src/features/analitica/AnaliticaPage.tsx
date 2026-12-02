import { Leaf, Pause, Play, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  StatCard,
} from '../../shared/components/ui/Primitives';
import { fetchAnaliticaKpis, type AnaliticaKpisResponse } from './api';

function formatBucket(iso: string, granularity: 'minuto' | 'hora'): string {
  try {
    const d = new Date(iso);
    return granularity === 'hora'
      ? d.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

export function AnaliticaPage() {
  const [granularity, setGranularity] = useState<'minuto' | 'hora'>('minuto');
  const [data, setData] = useState<AnaliticaKpisResponse | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadKpis = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAnaliticaKpis(granularity);
      setData(res);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo consultar ms-analitica via gateway',
      );
    } finally {
      setLoading(false);
    }
  }, [granularity]);

  useEffect(() => {
    void loadKpis();
  }, [loadKpis]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      void loadKpis();
    }, 5000);
    return () => window.clearInterval(id);
  }, [autoRefresh, loadKpis]);

  const series = data?.serieTemporal ?? [];
  const maxFlow = Math.max(1, ...series.map((p) => p.flujoVehicular));
  const goalPct = data
    ? Math.min(
        100,
        Math.round(
          (data.kpis.avanceMetaReduccionPorcentaje /
            data.kpis.metaReduccionCo2Porcentaje) *
            100,
        ),
      )
    : 0;

  return (
    <>
      <PageHeader
        title="Panel de KPIs de la Alcaldia"
        description="Analitica en tiempo real sobre agregaciones continuas de TimescaleDB hacia la meta de reducir 30% las emisiones de CO2."
        badge="HU-11 · I5 · MVP 3"
        actions={
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <Badge tone={autoRefresh ? 'success' : 'neutral'}>
              {autoRefresh ? 'En vivo · cada 5 s' : 'Pausado'}
            </Badge>
            <Button
              variant={granularity === 'minuto' ? 'primary' : 'secondary'}
              onClick={() => setGranularity('minuto')}
            >
              Por minuto
            </Button>
            <Button
              variant={granularity === 'hora' ? 'primary' : 'secondary'}
              onClick={() => setGranularity('hora')}
            >
              Por hora
            </Button>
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
            <Button
              variant="secondary"
              onClick={() => void loadKpis()}
              disabled={loading}
            >
              <RefreshCw size={15} aria-hidden="true" />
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
          <strong>Error de analitica:</strong> {error}
        </div>
      )}

      <div className="uf-grid uf-grid-4">
        <StatCard
          label="Flujo Vehicular"
          value={data?.kpis.flujoTotalEventos ?? 0}
          hint="Muestras registradas en 5 corredores"
        />
        <StatCard
          label="Indice de Puntualidad"
          value={`${data?.kpis.indicePuntualidadPorcentaje ?? 100}%`}
          hint="Unidades dentro del margen <= 5 min"
        />
        <StatCard
          label="Emisiones Evitadas"
          value={`${data?.kpis.emisionesEvitadasKg ?? 0} kg CO2`}
          hint={`${Math.round(data?.kpis.emisionesEvitadasGramos ?? 0)} g acumulados`}
        />
        <StatCard
          label="Ocupacion Promedio"
          value={`${data?.kpis.ocupacionPromedioPorcentaje ?? 0}%`}
          hint="Flota de transporte masivo"
        />
      </div>

      <Card
        title="Meta estrategica municipal: -30% emisiones CO2"
        subtitle={`Agregacion continua activa: ${data?.vistaContinua ?? 'kpi_movilidad_minuto'}`}
        actions={
          <Badge tone="success">
            <Leaf size={13} aria-hidden="true" />
            {data?.kpis.avanceMetaReduccionPorcentaje ?? 0}% / 30% meta
          </Badge>
        }
      >
        <div
          style={{
            height: 14,
            borderRadius: 999,
            background: 'var(--uf-surface-subtle)',
            overflow: 'hidden',
            marginBottom: 12,
          }}
        >
          <div
            style={{
              width: `${goalPct}%`,
              height: '100%',
              background: 'var(--uf-success)',
              transition: 'width 300ms ease',
            }}
          />
        </div>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13 }}>
          <span>
            <strong>Eventos procesados:</strong>{' '}
            <span className="uf-tabular">{data?.eventosConsumidos.total ?? 0}</span>
          </span>
          <span>
            <strong>Viajes pagados:</strong>{' '}
            <span className="uf-tabular">{data?.eventosConsumidos.viajesPagados ?? 0}</span>{' '}
            (Bs {(data?.eventosConsumidos.ingresosTotales ?? 0).toFixed(2)})
          </span>
          <span>
            <strong>Re-enrutamientos:</strong>{' '}
            <span className="uf-tabular">{data?.eventosConsumidos.busesReenrutados ?? 0}</span>
          </span>
          <span>
            <strong>Alertas congestion:</strong>{' '}
            <span className="uf-tabular">{data?.eventosConsumidos.alertasCongestion ?? 0}</span>
          </span>
          <span>
            <strong>Movilidad compartida:</strong>{' '}
            <span className="uf-tabular">{data?.eventosConsumidos.movilidadCompartida ?? 0}</span>
          </span>
        </div>
      </Card>

      <div className="uf-grid uf-grid-2">
        <Card
          title="Flujo por corredor (ultima hora)"
          subtitle="Desglose en vivo de velocidad, puntualidad, ocupacion y CO2 evitado"
        >
          <div className="uf-table-wrap">
            <table className="uf-table">
              <thead>
                <tr>
                  <th>Corredor</th>
                  <th>Flujo</th>
                  <th>Vel. prom</th>
                  <th>Puntualidad</th>
                  <th>Ocupacion</th>
                  <th>CO2 evitado</th>
                </tr>
              </thead>
              <tbody>
                {(data?.flujoPorCorredor ?? []).map((c) => (
                  <tr key={c.corredorId}>
                    <td>
                      <strong>{c.corredorId}</strong> · {c.corredorNombre}
                    </td>
                    <td className="uf-tabular">
                      {c.flujoVehicular}{' '}
                      <span style={{ fontSize: 11, color: 'var(--uf-text-muted)' }}>
                        ({c.vehiculosUnicos} unid.)
                      </span>
                    </td>
                    <td className="uf-tabular">{c.velocidadPromedioKmh} km/h</td>
                    <td>
                      <Badge
                        tone={
                          c.puntualidadPorcentaje >= 85
                            ? 'success'
                            : c.puntualidadPorcentaje >= 70
                              ? 'warning'
                              : 'danger'
                        }
                      >
                        {c.puntualidadPorcentaje}%
                      </Badge>
                    </td>
                    <td className="uf-tabular">{c.ocupacionPromedio}%</td>
                    <td className="uf-tabular">{Math.round(c.co2EvitadoGramos)} g</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card
          title={`Serie temporal (${granularity === 'minuto' ? 'por minuto' : 'por hora'})`}
          subtitle={`Consultada directo desde ${data?.vistaContinua ?? 'kpi_movilidad_minuto'}`}
        >
          {series.length > 0 ? (
            <svg
              viewBox="0 0 560 220"
              role="img"
              aria-label="Grafico de barras de flujo vehicular por intervalo de tiempo"
              style={{ width: '100%', height: 220 }}
            >
              {series.map((pt, idx) => {
                const barWidth = Math.max(12, Math.floor(480 / Math.max(series.length, 1)) - 6);
                const x = 40 + idx * (barWidth + 6);
                const height = Math.max(8, Math.round((pt.flujoVehicular / maxFlow) * 150));
                const y = 180 - height;
                return (
                  <g key={pt.bucket}>
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={height}
                      rx={3}
                      fill="var(--uf-primary)"
                    >
                      <title>
                        {`${formatBucket(pt.bucket, granularity)} · Flujo: ${pt.flujoVehicular} · Puntualidad: ${pt.puntualidadPorcentaje}% · Ocupacion: ${pt.ocupacionPromedio}%`}
                      </title>
                    </rect>
                    <text
                      x={x + barWidth / 2}
                      y={198}
                      textAnchor="middle"
                      fontSize={9}
                      fill="var(--uf-text-muted)"
                    >
                      {formatBucket(pt.bucket, granularity)}
                    </text>
                  </g>
                );
              })}
              <line x1={32} y1={180} x2={540} y2={180} stroke="var(--uf-border-strong)" />
            </svg>
          ) : (
            <p style={{ margin: 0, color: 'var(--uf-text-muted)' }}>
              Esperando primeros buckets en TimescaleDB. Deja correr los simuladores durante 1 minuto para poblar la serie continua.
            </p>
          )}
        </Card>
      </div>
    </>
  );
}
