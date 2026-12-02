import { Activity, RefreshCw, Route, Send } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  StatCard,
} from '../../shared/components/ui/Primitives';
import {
  fetchPredicciones,
  fetchReenrutamientos,
  triggerManualReroute,
  triggerPredictionCycle,
  type PrediccionesResponse,
  type ReenrutamientosResponse,
} from './api';

const SEVERITY_TONE: Record<
  'BAJA' | 'MEDIA' | 'ALTA' | 'CRITICA',
  'success' | 'warning' | 'danger'
> = {
  BAJA: 'success',
  MEDIA: 'warning',
  ALTA: 'danger',
  CRITICA: 'danger',
};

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

export function CongestionPage() {
  const [predData, setPredData] = useState<PrediccionesResponse | null>(null);
  const [rerouteData, setRerouteData] = useState<ReenrutamientosResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [runningPred, setRunningPred] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [vehiculoId, setVehiculoId] = useState('BUS-01');
  const [linea, setLinea] = useState('B-01');
  const [corredorId, setCorredorId] = useState('COR-01');
  const [motivo, setMotivo] = useState('Congestion prevista a 30 min en corredor principal');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [preds, reroutes] = await Promise.all([
        fetchPredicciones(),
        fetchReenrutamientos(),
      ]);
      setPredData(preds);
      setRerouteData(reroutes);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo consultar ms-congestion via gateway',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
    const id = window.setInterval(() => {
      void loadAll();
    }, 5000);
    return () => window.clearInterval(id);
  }, [loadAll]);

  async function handleRunPrediction() {
    setRunningPred(true);
    setFeedback(null);
    try {
      const res = await triggerPredictionCycle();
      setFeedback(
        `Ciclo ejecutado: ${res.alertasPublicadas} alertas congestion.prevista y ${res.reenrutamientosDisparados} re-enrutamientos automaticos.`,
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error ejecutando prediccion');
    } finally {
      setRunningPred(false);
    }
  }

  async function handleManualReroute(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await triggerManualReroute({ vehiculoId, linea, corredorId, motivo });
      setFeedback(
        `${res.message} · Latencia medida: ${res.reenrutamiento.latenciaMs} ms (${res.cumpleSla10s ? 'Cumple SLA < 10 s' : 'Excede SLA'})`,
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error ejecutando re-enrutamiento');
    }
  }

  const alertasActivas =
    predData?.actuales.filter((p) => p.alertaPublicada).length ?? 0;

  return (
    <>
      <PageHeader
        title="Prediccion de Congestion y Desvios"
        description="Modelo predictivo a 30 minutos (historicos MinIO S3 + velocidad real) y re-enrutamiento automatico de buses en menos de 10 segundos."
        badge="HU-09 · I5 · MVP 3"
        actions={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button
              variant="primary"
              onClick={() => void handleRunPrediction()}
              disabled={runningPred}
            >
              <Activity size={15} aria-hidden="true" />
              <span>{runningPred ? 'Calculando...' : 'Predecir 30 min ahora'}</span>
            </Button>
            <Button
              variant="secondary"
              onClick={() => void loadAll()}
              disabled={loading}
            >
              <RefreshCw size={15} aria-hidden="true" />
              <span>Actualizar</span>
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
          <strong>Error:</strong> {error}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="uf-card"
          style={{
            borderColor: 'var(--uf-success)',
            background: 'var(--uf-success-soft)',
            color: 'var(--uf-success)',
          }}
        >
          {feedback}
        </div>
      )}

      <div className="uf-grid uf-grid-4">
        <StatCard
          label="Data Lake Historico"
          value={predData?.fuenteHistorico === 'MINIO_DATALAKE' ? 'MinIO S3' : 'Baseline'}
          hint="curated/corredores/historico_corredores.csv"
        />
        <StatCard
          label="Corredores en Alerta"
          value={`${alertasActivas} / ${predData?.actuales.length ?? 5}`}
          hint="Umbral >= 70% a 30 min"
        />
        <StatCard
          label="Re-enrutamientos"
          value={rerouteData?.estadisticasLatencia.total ?? 0}
          hint="Publicados en bus.reenrutado"
        />
        <StatCard
          label="Latencia SLA (< 10 s)"
          value={`${rerouteData?.estadisticasLatencia.promedioMs ?? 0} ms`}
          hint={`${rerouteData?.estadisticasLatencia.porcentajeBajo10s ?? 100}% bajo 10 000 ms (max ${rerouteData?.estadisticasLatencia.maxMs ?? 0} ms)`}
        />
      </div>

      <Card
        title="Prediccion por corredor (horizonte 30 minutos)"
        subtitle="Combina 55% deficit de velocidad en tiempo real y 45% promedio historico del Data Lake"
      >
        <div className="uf-table-wrap">
          <table className="uf-table">
            <thead>
              <tr>
                <th>Corredor</th>
                <th>Vel. actual</th>
                <th>Vel. historica</th>
                <th>Indice previsto (30 min)</th>
                <th>Severidad</th>
                <th>Evento Kafka</th>
                <th>Calculado</th>
              </tr>
            </thead>
            <tbody>
              {(predData?.actuales ?? []).map((p) => {
                const pct = Math.round(p.indiceCongestionPrevisto * 100);
                return (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.corredorId}</strong> · {p.corredorNombre}
                    </td>
                    <td className="uf-tabular">{p.velocidadActualKmh} km/h</td>
                    <td className="uf-tabular">{p.velocidadHistoricaKmh} km/h</td>
                    <td style={{ minWidth: 160 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div
                          style={{
                            flex: 1,
                            height: 8,
                            borderRadius: 999,
                            background: 'var(--uf-surface-subtle)',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${pct}%`,
                              height: '100%',
                              background:
                                pct >= 72
                                  ? 'var(--uf-danger)'
                                  : pct >= 55
                                    ? 'var(--uf-warning)'
                                    : 'var(--uf-success)',
                            }}
                          />
                        </div>
                        <span className="uf-tabular" style={{ fontWeight: 700, fontSize: 13 }}>
                          {pct}%
                        </span>
                      </div>
                    </td>
                    <td>
                      <Badge tone={SEVERITY_TONE[p.severidad]}>{p.severidad}</Badge>
                    </td>
                    <td>
                      {p.alertaPublicada ? (
                        <Badge tone="danger">congestion.prevista</Badge>
                      ) : (
                        <Badge tone="neutral">Bajo umbral</Badge>
                      )}
                    </td>
                    <td className="uf-tabular">{formatClock(p.calculadoEn)}</td>
                  </tr>
                );
              })}
              {(predData?.actuales.length ?? 0) === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--uf-text-muted)' }}>
                    Sin predicciones todavia. Hace clic en &quot;Predecir 30 min ahora&quot;.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="uf-grid uf-grid-2">
        <Card
          title="Despacho de re-enrutamiento (Demo / Operador)"
          subtitle="Publica bus.reenrutado hacia Notificaciones (ciudadano + conductor), Auditoria y Analitica"
        >
          <form
            onSubmit={handleManualReroute}
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
              <Input
                label="Vehiculo"
                value={vehiculoId}
                onChange={(e) => setVehiculoId(e.target.value)}
                required
              />
              <Input
                label="Linea"
                value={linea}
                onChange={(e) => setLinea(e.target.value)}
                required
              />
              <div className="uf-field">
                <label className="uf-label" htmlFor="con-corredor">
                  Corredor
                </label>
                <select
                  id="con-corredor"
                  className="uf-input"
                  value={corredorId}
                  onChange={(e) => setCorredorId(e.target.value)}
                >
                  <option value="COR-01">COR-01</option>
                  <option value="COR-02">COR-02</option>
                  <option value="COR-03">COR-03</option>
                  <option value="COR-04">COR-04</option>
                  <option value="COR-05">COR-05</option>
                </select>
              </div>
            </div>
            <Input
              label="Motivo del desvio"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              required
            />
            <div>
              <Button type="submit">
                <Send size={15} aria-hidden="true" />
                <span>Ejecutar re-enrutamiento</span>
              </Button>
            </div>
          </form>
        </Card>

        <Card
          title="Re-enrutamientos recientes (SLA < 10 s)"
          subtitle="Latencia medida desde deteccion de anomalia hasta publicacion en Kafka"
        >
          <div className="uf-table-wrap">
            <table className="uf-table">
              <thead>
                <tr>
                  <th>Bus / Linea</th>
                  <th>Desvio (Ruta nueva)</th>
                  <th>Motivo</th>
                  <th>Latencia</th>
                </tr>
              </thead>
              <tbody>
                {(rerouteData?.reenrutamientos ?? []).slice(0, 8).map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.vehiculoId}</strong>{' '}
                      <Badge tone="primary">{r.linea}</Badge>
                    </td>
                    <td style={{ fontSize: 12 }}>
                      <Route size={12} aria-hidden="true" /> {r.rutaNueva.join(' -> ')}
                    </td>
                    <td style={{ fontSize: 12 }}>{r.motivo}</td>
                    <td>
                      <Badge tone={r.latenciaMs < 10000 ? 'success' : 'danger'}>
                        {r.latenciaMs} ms
                      </Badge>
                    </td>
                  </tr>
                ))}
                {(rerouteData?.reenrutamientos.length ?? 0) === 0 && (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', color: 'var(--uf-text-muted)' }}>
                      Sin re-enrutamientos registrados aun.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
