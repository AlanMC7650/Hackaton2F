import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  PageHeader,
  StatCard,
} from '../../shared/components/ui/Primitives';
import {
  desbloquearVehiculo,
  fetchMovilidadStatus,
  fetchVehiculos,
  finalizarViajeVehiculo,
  repararVehiculo,
  reportarDanioVehiculo,
  reservarVehiculo,
  type EstadoVehiculoCompartido,
  type ServiceStatusResponse,
  type VehiculoCompartido,
} from './api';

const ESTADO_TONE: Record<
  EstadoVehiculoCompartido,
  'success' | 'warning' | 'primary' | 'danger'
> = {
  DISPONIBLE: 'success',
  RESERVADO: 'warning',
  EN_USO: 'primary',
  DANADO: 'danger',
};

export function MovilidadPage() {
  const [status, setStatus] = useState<ServiceStatusResponse | null>(null);
  const [vehiculos, setVehiculos] = useState<VehiculoCompartido[]>([]);
  const [filtroTipo, setFiltroTipo] = useState<string>('');
  const [filtroEstado, setFiltroEstado] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    mensaje: string;
    detalle?: string;
    kafka?: boolean;
  } | null>(null);

  const [vehiculoDanio, setVehiculoDanio] = useState<VehiculoCompartido | null>(null);
  const [categoriaDanio, setCategoriaDanio] = useState<
    'FRENOS' | 'BATERIA' | 'RUEDA' | 'MANILLAR' | 'OTRO'
  >('FRENOS');
  const [descripcionDanio, setDescripcionDanio] = useState('');

  async function cargarDatos() {
    setLoading(true);
    setError(null);
    try {
      const [statusData, flotaData] = await Promise.all([
        fetchMovilidadStatus(),
        fetchVehiculos({
          tipo: filtroTipo || undefined,
          estado: filtroEstado || undefined,
        }),
      ]);
      setStatus(statusData);
      setVehiculos(flotaData.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sin conexion con ms-movilidad');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void cargarDatos();
  }, [filtroTipo, filtroEstado]);

  async function handleReservar(v: VehiculoCompartido) {
    setProcesandoId(v.id);
    setError(null);
    try {
      const res = await reservarVehiculo(v.id, 10);
      setBanner({
        mensaje: res.mensaje,
        detalle: `Expira a las ${
          res.vehiculo.reservaExpiraEn
            ? new Date(res.vehiculo.reservaExpiraEn).toLocaleTimeString()
            : '10 min'
        }`,
        kafka: res.kafkaPublicado,
      });
      await cargarDatos();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al reservar vehiculo');
    } finally {
      setProcesandoId(null);
    }
  }

  async function handleDesbloquear(v: VehiculoCompartido) {
    setProcesandoId(v.id);
    setError(null);
    try {
      const res = await desbloquearVehiculo(v.id);
      setBanner({
        mensaje: res.mensaje,
        detalle: `Codigo PIN: ${res.codigoDesbloqueo ?? 'OK'} · ${res.proveedorRespuesta ?? ''}`,
        kafka: res.kafkaPublicado,
      });
      await cargarDatos();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al desbloquear vehiculo');
    } finally {
      setProcesandoId(null);
    }
  }

  async function handleFinalizar(v: VehiculoCompartido) {
    setProcesandoId(v.id);
    setError(null);
    try {
      const res = await finalizarViajeVehiculo(v.id);
      setBanner({
        mensaje: res.mensaje,
        detalle: `Bateria actual: ${res.vehiculo.bateriaPorcentaje}%`,
        kafka: res.kafkaPublicado,
      });
      await cargarDatos();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al finalizar viaje');
    } finally {
      setProcesandoId(null);
    }
  }

  async function handleEnviarDanio() {
    if (!vehiculoDanio || descripcionDanio.trim().length < 5) return;
    setProcesandoId(vehiculoDanio.id);
    setError(null);
    try {
      const res = await reportarDanioVehiculo(
        vehiculoDanio.id,
        categoriaDanio,
        descripcionDanio.trim(),
      );
      setBanner({
        mensaje: res.mensaje,
        detalle: `Motivo registrado: ${res.vehiculo.reporteDanio ?? descripcionDanio}`,
        kafka: res.kafkaPublicado,
      });
      setVehiculoDanio(null);
      setDescripcionDanio('');
      await cargarDatos();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al reportar danio');
    } finally {
      setProcesandoId(null);
    }
  }

  async function handleReparar(v: VehiculoCompartido) {
    setProcesandoId(v.id);
    setError(null);
    try {
      const res = await repararVehiculo(v.id);
      setBanner({
        mensaje: res.mensaje,
        detalle: 'Bateria recargada al 100% y estado DISPONIBLE',
      });
      await cargarDatos();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al rehabilitar vehiculo');
    } finally {
      setProcesandoId(null);
    }
  }

  const disponibles = vehiculos.filter((v) => v.estado === 'DISPONIBLE').length;
  const reservados = vehiculos.filter((v) => v.estado === 'RESERVADO').length;
  const enUso = vehiculos.filter((v) => v.estado === 'EN_USO').length;
  const danados = vehiculos.filter((v) => v.estado === 'DANADO').length;

  return (
    <>
      <PageHeader
        title="Scooters y Bicicletas Compartidas"
        description="Disponibilidad en tiempo real, reserva exclusiva por 10 min, desbloqueo remoto y reporte de danios."
        badge="HU-08 · I4 · MVP 2"
        actions={
          <Button variant="secondary" onClick={() => void cargarDatos()} disabled={loading}>
            {loading ? 'Actualizando...' : 'Actualizar flota'}
          </Button>
        }
      />

      <div className="uf-grid uf-grid-4">
        <StatCard
          label="Disponibles"
          value={disponibles}
          hint="Listos para reserva o desbloqueo"
        />
        <StatCard
          label="Reservados (10 min)"
          value={reservados}
          hint="Bloqueo exclusivo activo"
        />
        <StatCard
          label="En Viaje (Desbloqueados)"
          value={enUso}
          hint="Telemetria IoT activa"
        />
        <StatCard
          label="Fuera de Servicio (Danio)"
          value={danados}
          hint={status ? 'ms-movilidad conectado' : 'Verificando API'}
        />
      </div>

      {banner && (
        <Card
          title={banner.mensaje}
          subtitle={banner.detalle}
          actions={
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              {banner.kafka !== undefined && (
                <Badge tone={banner.kafka ? 'success' : 'warning'}>
                  {banner.kafka ? 'Evento Kafka Emitido' : 'Modo Local'}
                </Badge>
              )}
              <Button variant="secondary" onClick={() => setBanner(null)}>
                Ocultar
              </Button>
            </div>
          }
        >
          <span style={{ fontSize: 13, color: 'var(--uf-text-muted)' }}>
            Topic: <code>vehiculo.compartido.evento</code> · Persistencia: PostgreSQL (<code>urbanflow_movilidad</code>)
          </span>
        </Card>
      )}

      {error && (
        <Card
          title="Aviso de conexion"
          subtitle={error}
          actions={<Badge tone="danger">Error</Badge>}
        >
          <span style={{ fontSize: 13 }}>
            Verifica que <code>ms-movilidad</code> este corriendo en el puerto 3006 y enrutado por el API Gateway.
          </span>
        </Card>
      )}

      <Card
        title="Flota Multimodal de Micromovilidad"
        subtitle="Selecciona un vehiculo para reservarlo por 10 minutos, desbloquearlo remotamente o reportar una falla mecanica"
        actions={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select
              className="uf-input"
              style={{ width: 'auto', minWidth: 140 }}
              value={filtroTipo}
              onChange={(e) => setFiltroTipo(e.target.value)}
            >
              <option value="">Todos los tipos</option>
              <option value="SCOOTER">Scooters</option>
              <option value="BICICLETA">Bicicletas</option>
            </select>
            <select
              className="uf-input"
              style={{ width: 'auto', minWidth: 150 }}
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
            >
              <option value="">Todos los estados</option>
              <option value="DISPONIBLE">Disponible</option>
              <option value="RESERVADO">Reservado</option>
              <option value="EN_USO">En uso</option>
              <option value="DANADO">Danado</option>
            </select>
          </div>
        }
      >
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--uf-border)', textAlign: 'left' }}>
                <th style={{ padding: '10px 8px' }}>Codigo / Tipo</th>
                <th style={{ padding: '10px 8px' }}>Proveedor</th>
                <th style={{ padding: '10px 8px' }}>Ubicacion / Zona</th>
                <th style={{ padding: '10px 8px' }}>Bateria</th>
                <th style={{ padding: '10px 8px' }}>Tarifa (Bs.)</th>
                <th style={{ padding: '10px 8px' }}>Estado</th>
                <th style={{ padding: '10px 8px', textAlign: 'right' }}>Acciones en Tiempo Real</th>
              </tr>
            </thead>
            <tbody>
              {vehiculos.map((v) => {
                const ocupado = procesandoId === v.id;
                return (
                  <tr
                    key={v.id}
                    style={{ borderBottom: '1px solid var(--uf-border)' }}
                  >
                    <td style={{ padding: '12px 8px' }}>
                      <strong>{v.codigo}</strong>
                      <div style={{ fontSize: 12, color: 'var(--uf-text-muted)' }}>
                        {v.tipo}
                      </div>
                    </td>
                    <td style={{ padding: '12px 8px' }}>{v.proveedor}</td>
                    <td style={{ padding: '12px 8px' }}>
                      <div>{v.zona}</div>
                      <div style={{ fontSize: 11, color: 'var(--uf-text-muted)' }}>
                        {v.lat.toFixed(4)}, {v.lng.toFixed(4)}
                      </div>
                    </td>
                    <td style={{ padding: '12px 8px' }}>
                      <Badge
                        tone={
                          v.bateriaPorcentaje >= 60
                            ? 'success'
                            : v.bateriaPorcentaje >= 25
                            ? 'warning'
                            : 'danger'
                        }
                      >
                        {v.bateriaPorcentaje}%
                      </Badge>
                    </td>
                    <td style={{ padding: '12px 8px' }}>
                      <div>Desbloqueo: {Number(v.tarifaDesbloqueo).toFixed(2)}</div>
                      <div style={{ fontSize: 11, color: 'var(--uf-text-muted)' }}>
                        + {Number(v.tarifaPorMinuto).toFixed(2)} / min
                      </div>
                    </td>
                    <td style={{ padding: '12px 8px' }}>
                      <Badge tone={ESTADO_TONE[v.estado]}>{v.estado}</Badge>
                      {v.estado === 'RESERVADO' && v.reservaExpiraEn && (
                        <div style={{ fontSize: 11, color: 'var(--uf-text-muted)', marginTop: 4 }}>
                          Expira: {new Date(v.reservaExpiraEn).toLocaleTimeString()}
                        </div>
                      )}
                      {v.estado === 'DANADO' && v.reporteDanio && (
                        <div style={{ fontSize: 11, color: 'var(--uf-danger)', marginTop: 4, maxWidth: 200 }}>
                          {v.reporteDanio}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        {v.estado === 'DISPONIBLE' && (
                          <>
                            <Button
                              variant="secondary"
                              disabled={ocupado}
                              onClick={() => void handleReservar(v)}
                            >
                              Reservar 10m
                            </Button>
                            <Button
                              variant="primary"
                              disabled={ocupado}
                              onClick={() => void handleDesbloquear(v)}
                            >
                              Desbloquear
                            </Button>
                            <Button
                              variant="danger"
                              disabled={ocupado}
                              onClick={() => {
                                setVehiculoDanio(v);
                                setDescripcionDanio('');
                              }}
                            >
                              Reportar danio
                            </Button>
                          </>
                        )}

                        {v.estado === 'RESERVADO' && (
                          <>
                            <Button
                              variant="primary"
                              disabled={ocupado}
                              onClick={() => void handleDesbloquear(v)}
                            >
                              Desbloquear ahora
                            </Button>
                            <Button
                              variant="danger"
                              disabled={ocupado}
                              onClick={() => {
                                setVehiculoDanio(v);
                                setDescripcionDanio('');
                              }}
                            >
                              Reportar danio
                            </Button>
                          </>
                        )}

                        {v.estado === 'EN_USO' && (
                          <Button
                            variant="secondary"
                            disabled={ocupado}
                            onClick={() => void handleFinalizar(v)}
                          >
                            Finalizar viaje
                          </Button>
                        )}

                        {v.estado === 'DANADO' && (
                          <Button
                            variant="secondary"
                            disabled={ocupado}
                            onClick={() => void handleReparar(v)}
                          >
                            Marcar reparado
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {vehiculos.length === 0 && !loading && (
                <tr>
                  <td colSpan={7} style={{ padding: 20, textAlign: 'center', color: 'var(--uf-text-muted)' }}>
                    No hay vehiculos que coincidan con el filtro seleccionado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={Boolean(vehiculoDanio)}
        title={`Reportar danio · ${vehiculoDanio?.codigo ?? ''}`}
        onClose={() => setVehiculoDanio(null)}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="uf-field">
            <label className="uf-label" htmlFor="categoria-danio">
              Componente afectado
            </label>
            <select
              id="categoria-danio"
              className="uf-input"
              value={categoriaDanio}
              onChange={(e) =>
                setCategoriaDanio(
                  e.target.value as 'FRENOS' | 'BATERIA' | 'RUEDA' | 'MANILLAR' | 'OTRO',
                )
              }
            >
              <option value="FRENOS">Sistema de frenos</option>
              <option value="BATERIA">Bateria / Carga electrica</option>
              <option value="RUEDA">Neumatico / Rueda pinchada</option>
              <option value="MANILLAR">Manillar / Direccion</option>
              <option value="OTRO">Otro desperfecto</option>
            </select>
          </div>

          <Input
            label="Descripcion del problema"
            placeholder="Ej: Freno delantero no responde al presionar"
            value={descripcionDanio}
            onChange={(e) => setDescripcionDanio(e.target.value)}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
            <Button variant="secondary" onClick={() => setVehiculoDanio(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              disabled={descripcionDanio.trim().length < 5 || procesandoId !== null}
              onClick={() => void handleEnviarDanio()}
            >
              Confirmar y retirar de servicio
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
