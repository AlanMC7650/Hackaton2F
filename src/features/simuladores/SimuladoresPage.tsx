import { useCallback, useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  StatCard,
} from '../../shared/components/ui/Primitives';
import {
  cambiarHoraPico,
  CORREDORES,
  dispararEmergencia,
  fetchSemaforosSim,
  fetchSimuladoresStatus,
  forzarRetraso,
  resetRetrasos,
  type EstadoSemaforo,
  type SimuladoresStatus,
  type TipoEmergencia,
} from './api';

const REFRESCO_MS = 2000;

const selectStyle = {
  padding: '8px 10px',
  borderRadius: 8,
  border: '1px solid var(--uf-border, #d0d5dd)',
  background: 'var(--uf-surface, #fff)',
  color: 'inherit',
  font: 'inherit',
  minWidth: 0,
} as const;

function minutos(seg: number) {
  return `${(seg / 60).toFixed(1)} min`;
}

export function SimuladoresPage() {
  const [status, setStatus] = useState<SimuladoresStatus | null>(null);
  const [semaforos, setSemaforos] = useState<EstadoSemaforo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const [vehiculoId, setVehiculoId] = useState('BUS-01');
  const [retrasoMin, setRetrasoMin] = useState(8);
  const [tipoEmergencia, setTipoEmergencia] = useState<TipoEmergencia>('AMBULANCIA');
  const [corredorEmergencia, setCorredorEmergencia] = useState('COR-01');
  const [corredorPico, setCorredorPico] = useState('COR-03');

  const refrescar = useCallback(async () => {
    try {
      const [s, sem] = await Promise.all([fetchSimuladoresStatus(), fetchSemaforosSim()]);
      setStatus(s);
      setSemaforos(sem);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sin conexion con el simulador');
    }
  }, []);

  useEffect(() => {
    void refrescar();
    const id = setInterval(() => void refrescar(), REFRESCO_MS);
    return () => clearInterval(id);
  }, [refrescar]);

  async function ejecutar(accion: () => Promise<{ message: string }>) {
    setEnviando(true);
    setMensaje(null);
    try {
      const r = await accion();
      setMensaje(r.message);
      void refrescar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'La accion fallo');
    } finally {
      setEnviando(false);
    }
  }

  const buses = status?.flota.filter((v) => v.tipo === 'BUS') ?? [];
  const retrasados = status?.flota.filter((v) => v.retrasoSegundos > 300) ?? [];
  const horaPico = status?.gps.corredoresHoraPico ?? [];
  const enPrioridad = semaforos.filter((s) => s.modo !== 'NORMAL').length;

  return (
    <>
      <PageHeader
        title="Control remoto de la demo"
        description="Flota GPS (20 buses + 5 metro cada 2 s), retrasos, emergencias, hora pico y semaforos NTCIP."
        badge="HU-02 · I1"
        actions={
          <Button
            variant="secondary"
            disabled={enviando}
            onClick={() => void ejecutar(resetRetrasos)}
          >
            Restablecer horario
          </Button>
        }
      />

      {error && (
        <div role="alert">
          <Badge tone="danger">{error}</Badge>
        </div>
      )}
      {mensaje && (
        <div role="status">
          <Badge tone="success">{mensaje}</Badge>
        </div>
      )}

      <div className="uf-grid uf-grid-4">
        <StatCard
          label="GPS"
          value={status?.gps.activo ? 'Publicando' : 'Detenido'}
          hint={status ? `${status.gps.ticks} ticks · x${status.gps.factorTiempo} tiempo` : 'Sin datos'}
        />
        <StatCard label="Vehiculos" value={status?.flotaTotal ?? '—'} hint="vehiculo.posicion" />
        <StatCard
          label="Con mas de 5 min de retraso"
          value={retrasados.length}
          hint={retrasados.map((v) => v.vehiculoId).join(', ') || 'Ninguno'}
        />
        <StatCard
          label="Semaforos en prioridad"
          value={`${enPrioridad} / ${semaforos.length || 15}`}
          hint={horaPico.length ? `Hora pico: ${horaPico.join(', ')}` : 'Sin hora pico'}
        />
      </div>

      <div className="uf-grid uf-grid-2">
        <Card title="Forzar retraso" subtitle="El bus se frena hasta acumular ese retraso: dispara bus.retrasado">
          <form
            style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'end' }}
            onSubmit={(e) => {
              e.preventDefault();
              void ejecutar(() => forzarRetraso(vehiculoId, retrasoMin));
            }}
          >
            <label className="uf-field">
              <span className="uf-label">Vehiculo</span>
              <select style={selectStyle} value={vehiculoId} onChange={(e) => setVehiculoId(e.target.value)}>
                {(buses.length ? buses : [{ vehiculoId: 'BUS-01', linea: '', corredorId: '' }]).map((b) => (
                  <option key={b.vehiculoId} value={b.vehiculoId}>
                    {b.vehiculoId} {b.linea && `· ${b.linea} · ${b.corredorId}`}
                  </option>
                ))}
              </select>
            </label>
            <label className="uf-field">
              <span className="uf-label">Minutos</span>
              <input
                className="uf-input"
                type="number"
                min={1}
                max={60}
                value={retrasoMin}
                onChange={(e) => setRetrasoMin(Number(e.target.value))}
                style={{ width: 90 }}
              />
            </label>
            <Button type="submit" disabled={enviando}>
              Forzar retraso
            </Button>
          </form>
        </Card>

        <Card title="Emergencia" subtitle="Publica emergencia.detectada cerca del corredor">
          <form
            style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'end' }}
            onSubmit={(e) => {
              e.preventDefault();
              void ejecutar(() => dispararEmergencia(tipoEmergencia, corredorEmergencia));
            }}
          >
            <label className="uf-field">
              <span className="uf-label">Tipo</span>
              <select
                style={selectStyle}
                value={tipoEmergencia}
                onChange={(e) => setTipoEmergencia(e.target.value as TipoEmergencia)}
              >
                <option value="AMBULANCIA">Ambulancia</option>
                <option value="BOMBEROS">Bomberos</option>
                <option value="POLICIA">Policia</option>
              </select>
            </label>
            <label className="uf-field">
              <span className="uf-label">Corredor</span>
              <select style={selectStyle} value={corredorEmergencia} onChange={(e) => setCorredorEmergencia(e.target.value)}>
                {CORREDORES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id} · {c.nombre}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit" variant="danger" disabled={enviando}>
              Disparar emergencia
            </Button>
          </form>
        </Card>

        <Card title="Hora pico" subtitle="Baja la velocidad de un corredor para provocar congestion">
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'end' }}>
            <label className="uf-field">
              <span className="uf-label">Corredor</span>
              <select style={selectStyle} value={corredorPico} onChange={(e) => setCorredorPico(e.target.value)}>
                {CORREDORES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id} · {c.nombre} {horaPico.includes(c.id) ? '(activa)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <Button disabled={enviando} onClick={() => void ejecutar(() => cambiarHoraPico(corredorPico, true))}>
              Activar
            </Button>
            <Button
              variant="secondary"
              disabled={enviando}
              onClick={() => void ejecutar(() => cambiarHoraPico(corredorPico, false))}
            >
              Desactivar
            </Button>
          </div>
        </Card>

        <Card title="Semaforos NTCIP" subtitle="Estado en el simulador del controlador legacy">
          <div className="uf-table-wrap" style={{ maxHeight: 260, overflow: 'auto' }}>
            <table className="uf-table">
              <thead>
                <tr>
                  <th>Id</th>
                  <th>Corredor</th>
                  <th>Modo</th>
                  <th>Fase</th>
                </tr>
              </thead>
              <tbody>
                {semaforos.map((s) => (
                  <tr key={s.semaforoId}>
                    <td title={s.interseccion}>{s.semaforoId}</td>
                    <td>{s.corredorId}</td>
                    <td>
                      <Badge
                        tone={
                          s.modo === 'PRIORIDAD_EMERGENCIA'
                            ? 'danger'
                            : s.modo === 'PRIORIDAD_BUS'
                              ? 'primary'
                              : 'neutral'
                        }
                      >
                        {s.modo}
                      </Badge>
                    </td>
                    <td>{s.fase}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card title="Comandos NTCIP recibidos" subtitle="Acuses enviados por semaforo.acuse; mas de 256 bytes se rechaza y el 5 % no responde">
        <div className="uf-table-wrap">
          <table className="uf-table">
            <thead>
              <tr>
                <th>Hora</th>
                <th>Comando</th>
                <th>Semaforo</th>
                <th>Bytes</th>
                <th>Resultado</th>
                <th>Latencia</th>
              </tr>
            </thead>
            <tbody>
              {(status?.registroNtcip ?? []).length === 0 && (
                <tr>
                  <td colSpan={6} style={{ color: 'var(--uf-text-muted)' }}>
                    Todavia no llegaron comandos de ms-semaforos
                  </td>
                </tr>
              )}
              {(status?.registroNtcip ?? []).map((r) => (
                <tr key={`${r.comandoId}-${r.recibidoEn}`}>
                  <td className="uf-tabular">{new Date(r.recibidoEn).toLocaleTimeString()}</td>
                  <td>{r.comandoId}</td>
                  <td>{r.semaforoId}</td>
                  <td className="uf-tabular">{r.bytes}</td>
                  <td>
                    <Badge
                      tone={r.resultado === 'ACEPTADO' ? 'success' : r.resultado === 'RECHAZADO' ? 'danger' : 'warning'}
                    >
                      {r.resultado}
                    </Badge>{' '}
                    {r.motivo && r.motivo !== 'OK' ? r.motivo : ''}
                  </td>
                  <td className="uf-tabular">{r.latenciaMs !== null ? `${r.latenciaMs} ms` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Flota en vivo" subtitle={`Se actualiza cada ${REFRESCO_MS / 1000} s`}>
        <div className="uf-table-wrap" style={{ maxHeight: 420, overflow: 'auto' }}>
          <table className="uf-table">
            <thead>
              <tr>
                <th>Vehiculo</th>
                <th>Linea</th>
                <th>Corredor</th>
                <th>Velocidad</th>
                <th>Retraso</th>
                <th>Ocupacion</th>
                <th>Posicion</th>
              </tr>
            </thead>
            <tbody>
              {(status?.flota ?? []).map((v) => (
                <tr key={v.vehiculoId}>
                  <td>{v.vehiculoId}</td>
                  <td>{v.linea}</td>
                  <td>
                    {v.corredorId} {horaPico.includes(v.corredorId) && <Badge tone="warning">pico</Badge>}
                  </td>
                  <td className="uf-tabular">{v.velocidadKmh} km/h</td>
                  <td className="uf-tabular">
                    {v.retrasoSegundos > 300 ? (
                      <Badge tone="danger">{minutos(v.retrasoSegundos)}</Badge>
                    ) : (
                      minutos(v.retrasoSegundos)
                    )}
                    {v.retrasoObjetivoSegundos !== null && ' ↗'}
                  </td>
                  <td className="uf-tabular">{v.ocupacionPorcentaje} %</td>
                  <td className="uf-tabular">
                    {v.lat.toFixed(4)}, {v.lng.toFixed(4)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
