import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bus,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
  Siren,
  TrafficCone,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  StatCard,
} from '../../shared/components/ui/Primitives';
import {
  dispatchManualPriority,
  fetchComandosSemaforo,
  fetchSemaforos,
  normalizarSemaforo,
  type ComandoSemaforoItem,
  type EstadoComando,
  type ModoPrioridadSemaforo,
  type PrioridadComando,
  type SemaforoItem,
  type SemaforosResponse,
} from './api';

const CORREDORES = ['COR-01', 'COR-02', 'COR-03', 'COR-04', 'COR-05'];

function faseColor(fase: SemaforoItem['faseActual']): string {
  if (fase === 'VERDE') return '#16a34a';
  if (fase === 'AMARILLO') return '#eab308';
  return '#dc2626';
}

function prioridadTone(modo: ModoPrioridadSemaforo) {
  if (modo === 'EMERGENCIA') return 'danger' as const;
  if (modo === 'BUS_RETRASADO') return 'warning' as const;
  return 'neutral' as const;
}

function comandoEstadoTone(estado: EstadoComando) {
  if (estado === 'ACEPTADO') return 'success' as const;
  if (estado === 'ENVIADO') return 'primary' as const;
  if (estado === 'RECHAZADO') return 'warning' as const;
  return 'danger' as const;
}

function formatTime(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('es-BO', { hour12: false });
}

export function SemaforosPage() {
  const [data, setData] = useState<SemaforosResponse | null>(null);
  const [comandos, setComandos] = useState<ComandoSemaforoItem[]>([]);
  const [corredorFilter, setCorredorFilter] = useState('');
  const [modoFilter, setModoFilter] = useState<'' | ModoPrioridadSemaforo>('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; text: string } | null>(
    null,
  );

  // Formulario de despacho manual
  const [manualCorredor, setManualCorredor] = useState('COR-01');
  const [manualPrioridad, setManualPrioridad] = useState<PrioridadComando>('EMERGENCIA');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [semRes, cmdRes] = await Promise.all([
        fetchSemaforos({
          corredorId: corredorFilter || undefined,
          modoPrioridad: modoFilter || undefined,
        }),
        fetchComandosSemaforo({
          corredorId: corredorFilter || undefined,
          limit: 30,
        }),
      ]);
      setData(semRes);
      setComandos(cmdRes.comandos);
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'No se pudo consultar ms-semaforos',
      });
    } finally {
      setLoading(false);
    }
  }, [corredorFilter, modoFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => {
      void loadAll();
    }, 3000);
    return () => clearInterval(id);
  }, [autoRefresh, loadAll]);

  async function handleQuickPriority(
    semaforoId: string,
    prioridad: PrioridadComando,
  ) {
    setBusyId(semaforoId);
    setFeedback(null);
    try {
      const res = await dispatchManualPriority({ semaforoId, prioridad });
      setFeedback({ tone: 'success', text: res.message });
      await loadAll();
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Error enviando comando NTCIP',
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleCorridorDispatch() {
    setBusyId('corridor');
    setFeedback(null);
    try {
      const res = await dispatchManualPriority({
        corredorId: manualCorredor,
        prioridad: manualPrioridad,
      });
      const skippedNote =
        res.omitidosPorPrioridad.length > 0
          ? ` (${res.omitidosPorPrioridad.length} omitido(s) por emergencia activa)`
          : '';
      setFeedback({ tone: 'success', text: `${res.message}${skippedNote}` });
      await loadAll();
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Error despachando corredor',
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleNormalizar(semaforoId: string) {
    setBusyId(semaforoId);
    setFeedback(null);
    try {
      const res = await normalizarSemaforo(semaforoId);
      setFeedback({ tone: 'success', text: res.message });
      await loadAll();
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Error normalizando semaforo',
      });
    } finally {
      setBusyId(null);
    }
  }

  const resumen = data?.resumen;
  const totalComandos = resumen
    ? Object.values(resumen.comandosPorEstado).reduce((acc, n) => acc + n, 0)
    : 0;
  const aceptados = resumen?.comandosPorEstado.ACEPTADO ?? 0;
  const fallidos = resumen?.comandosPorEstado.FALLIDO ?? 0;

  return (
    <>
      <PageHeader
        title="Centro de Control Semafórico"
        description="Prioridad automática para emergencias (> bus retrasado), protocolo NTCIP ≤ 256 bytes y verificación de acuses con timeout de 3 segundos."
        badge="HU-07 · I4 · MVP 2"
        actions={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 13,
                color: 'var(--uf-text-muted)',
              }}
            >
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
              />
              Auto-actualizar (3s)
            </label>
            <Button variant="secondary" onClick={() => void loadAll()} disabled={loading}>
              <RefreshCw size={15} />
              {loading ? 'Actualizando...' : 'Refrescar'}
            </Button>
          </div>
        }
      />

      {feedback && (
        <div
          role="status"
          className="uf-card"
          style={{
            padding: '12px 16px',
            borderColor:
              feedback.tone === 'success' ? 'var(--uf-success)' : 'var(--uf-danger)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          {feedback.tone === 'success' ? (
            <CheckCircle2 size={18} color="var(--uf-success)" />
          ) : (
            <AlertTriangle size={18} color="var(--uf-danger)" />
          )}
          <span style={{ fontSize: 14 }}>{feedback.text}</span>
        </div>
      )}

      <div className="uf-grid uf-grid-4">
        <StatCard
          label="Semáforos Monitoreados"
          value={resumen?.total ?? 0}
          hint={`${resumen?.normal ?? 0} en operación normal`}
        />
        <StatCard
          label="En Emergencia (Prioridad 1)"
          value={resumen?.emergencia ?? 0}
          hint="Preempt inmediato sobre buses"
        />
        <StatCard
          label="En Prioridad Bus"
          value={resumen?.busRetrasado ?? 0}
          hint="Extensión de verde por retraso > 5m"
        />
        <StatCard
          label="Acuses NTCIP (≤ 256 B)"
          value={`${aceptados}/${totalComandos}`}
          hint={`${fallidos} fallido(s) por timeout > 3s`}
        />
      </div>

      <Card
        title="Despacho de Prioridad por Corredor (Operador)"
        subtitle="Publica comandos compactos NTCIP en Kafka (semaforo.comando) respetando la jerarquía EMERGENCIA > BUS_RETRASADO"
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            alignItems: 'flex-end',
          }}
        >
          <div className="uf-field" style={{ minWidth: 180 }}>
            <label className="uf-label" htmlFor="sem-corredor">
              Corredor
            </label>
            <select
              id="sem-corredor"
              className="uf-input"
              value={manualCorredor}
              onChange={(e) => setManualCorredor(e.target.value)}
            >
              {CORREDORES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="uf-field" style={{ minWidth: 220 }}>
            <label className="uf-label" htmlFor="sem-prioridad">
              Tipo de Prioridad
            </label>
            <select
              id="sem-prioridad"
              className="uf-input"
              value={manualPrioridad}
              onChange={(e) => setManualPrioridad(e.target.value as PrioridadComando)}
            >
              <option value="EMERGENCIA">EMERGENCIA (Cambio inmediato verde · 45s)</option>
              <option value="BUS_RETRASADO">BUS_RETRASADO (Extender verde · 25s)</option>
            </select>
          </div>

          <Button
            variant={manualPrioridad === 'EMERGENCIA' ? 'danger' : 'primary'}
            onClick={() => void handleCorridorDispatch()}
            disabled={busyId === 'corridor'}
          >
            {manualPrioridad === 'EMERGENCIA' ? <Siren size={16} /> : <Bus size={16} />}
            {busyId === 'corridor' ? 'Enviando...' : 'Despachar al Corredor'}
          </Button>
        </div>
      </Card>

      <Card
        title="Estado en Tiempo Real de Semáforos"
        subtitle="Intersecciones conectadas a la red NTCIP 4G"
        actions={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select
              aria-label="Filtrar por corredor"
              className="uf-input"
              style={{ minHeight: 36 }}
              value={corredorFilter}
              onChange={(e) => setCorredorFilter(e.target.value)}
            >
              <option value="">Todos los corredores</option>
              {CORREDORES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrar por modo"
              className="uf-input"
              style={{ minHeight: 36 }}
              value={modoFilter}
              onChange={(e) =>
                setModoFilter(e.target.value as '' | ModoPrioridadSemaforo)
              }
            >
              <option value="">Todos los modos</option>
              <option value="EMERGENCIA">Emergencia</option>
              <option value="BUS_RETRASADO">Bus retrasado</option>
              <option value="NORMAL">Normal</option>
            </select>
          </div>
        }
      >
        <div className="uf-table-wrap">
          <table className="uf-table">
            <thead>
              <tr>
                <th>Semáforo</th>
                <th>Corredor / Parada</th>
                <th>Fase</th>
                <th>Modo Prioridad</th>
                <th>Vigente hasta</th>
                <th>Acciones rápidas</th>
              </tr>
            </thead>
            <tbody>
              {(data?.semaforos ?? []).map((sem) => (
                <tr key={sem.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{sem.id}</div>
                    <div style={{ fontSize: 12, color: 'var(--uf-text-muted)' }}>
                      {sem.nombre}
                    </div>
                  </td>
                  <td>
                    <Badge tone="neutral">{sem.corredorId}</Badge>{' '}
                    {sem.paradaId && <Badge tone="primary">{sem.paradaId}</Badge>}
                  </td>
                  <td>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <span
                        style={{
                          width: 11,
                          height: 11,
                          borderRadius: '50%',
                          background: faseColor(sem.faseActual),
                          display: 'inline-block',
                        }}
                      />
                      <strong>{sem.faseActual}</strong>
                    </span>
                  </td>
                  <td>
                    <Badge tone={prioridadTone(sem.modoPrioridad)}>{sem.modoPrioridad}</Badge>
                  </td>
                  <td className="uf-tabular">{formatTime(sem.prioridadHasta)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <Button
                        variant="secondary"
                        style={{ minHeight: 32, padding: '0 10px', fontSize: 12 }}
                        disabled={busyId === sem.id}
                        onClick={() => void handleQuickPriority(sem.id, 'BUS_RETRASADO')}
                      >
                        <Bus size={13} />
                        Bus
                      </Button>
                      <Button
                        variant="danger"
                        style={{ minHeight: 32, padding: '0 10px', fontSize: 12 }}
                        disabled={busyId === sem.id}
                        onClick={() => void handleQuickPriority(sem.id, 'EMERGENCIA')}
                      >
                        <Siren size={13} />
                        Emergencia
                      </Button>
                      {sem.modoPrioridad !== 'NORMAL' && (
                        <Button
                          variant="secondary"
                          style={{ minHeight: 32, padding: '0 10px', fontSize: 12 }}
                          disabled={busyId === sem.id}
                          onClick={() => void handleNormalizar(sem.id)}
                        >
                          <RotateCcw size={13} />
                          Normalizar
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && (data?.semaforos.length ?? 0) === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--uf-text-muted)' }}>
                    No se encontraron semáforos con los filtros seleccionados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card
        title="Comandos NTCIP Recientes y Acuses del Simulador"
        subtitle="Cada payload compacto se valida ≤ 256 bytes UTF-8; si no hay acuse en 3s se marca como FALLIDO"
        actions={<Badge tone="primary">{comandos.length} registros</Badge>}
      >
        <div className="uf-table-wrap">
          <table className="uf-table">
            <thead>
              <tr>
                <th>Hora</th>
                <th>Semáforo</th>
                <th>Prioridad / Origen</th>
                <th>Payload Compacto NTCIP</th>
                <th>Tamaño</th>
                <th>Estado Acuse</th>
              </tr>
            </thead>
            <tbody>
              {comandos.map((cmd) => (
                <tr key={cmd.id}>
                  <td className="uf-tabular">{formatTime(cmd.enviadoEn)}</td>
                  <td>
                    <strong>{cmd.semaforoId}</strong>
                    <div style={{ fontSize: 12, color: 'var(--uf-text-muted)' }}>
                      {cmd.corredorId}
                    </div>
                  </td>
                  <td>
                    <Badge tone={cmd.prioridad === 'EMERGENCIA' ? 'danger' : 'warning'}>
                      {cmd.prioridad}
                    </Badge>
                    <div style={{ fontSize: 12, color: 'var(--uf-text-muted)', marginTop: 4 }}>
                      {cmd.origenTipo} · {cmd.duracionSegundos}s
                    </div>
                  </td>
                  <td>
                    <code
                      style={{
                        fontSize: 12,
                        background: 'var(--uf-surface-subtle)',
                        padding: '3px 6px',
                        borderRadius: 4,
                        display: 'inline-block',
                        maxWidth: 320,
                        overflowX: 'auto',
                      }}
                    >
                      {cmd.payloadCompacto}
                    </code>
                  </td>
                  <td className="uf-tabular">
                    <Badge tone={cmd.bytes <= 256 ? 'success' : 'danger'}>
                      {cmd.bytes} / 256 B
                    </Badge>
                  </td>
                  <td>
                    <Badge tone={comandoEstadoTone(cmd.estado)}>{cmd.estado}</Badge>
                    {cmd.motivoAcuse && (
                      <div style={{ fontSize: 12, color: 'var(--uf-text-muted)', marginTop: 4 }}>
                        {cmd.motivoAcuse}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {comandos.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--uf-text-muted)' }}>
                    <TrafficCone size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                    Aún no se han despachado comandos semafóricos. Dispara una emergencia o un
                    retraso para verlos aquí.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
