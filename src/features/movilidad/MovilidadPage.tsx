import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Bike,
  CheckCircle2,
  Clock,
  LockOpen,
  MapPin,
  RefreshCw,
  Wrench,
  Zap,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import {
  Badge,
  Button,
  Card,
  Modal,
  PageHeader,
  StatCard,
} from '../../shared/components/ui/Primitives';
import {
  cancelarReserva,
  crearReserva,
  desbloquearReserva,
  fetchReportesDanio,
  fetchReservas,
  fetchVehiculos,
  finalizarReserva,
  repararVehiculo,
  reportarDanioVehiculo,
  type EstadoVehiculo,
  type ReporteDanioItem,
  type ReservaItem,
  type SeveridadDanio,
  type TipoDanio,
  type TipoVehiculo,
  type VehiculoCompartidoItem,
  type VehiculosListResponse,
} from './api';

const ZONAS = ['Centro', 'Sopocachi', 'Miraflores', 'Obrajes', 'Calacoto', 'Norte'];

function estadoTone(estado: EstadoVehiculo) {
  if (estado === 'DISPONIBLE') return 'success' as const;
  if (estado === 'RESERVADO') return 'warning' as const;
  if (estado === 'EN_USO') return 'primary' as const;
  return 'danger' as const;
}

function formatCountdown(expiraEn: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((new Date(expiraEn).getTime() - nowMs) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function batteryColor(pct: number): string {
  if (pct >= 60) return '#16a34a';
  if (pct >= 30) return '#d97706';
  return '#dc2626';
}

export function MovilidadPage() {
  const { user } = useAuth();
  const isOperador = user?.rol === 'OPERADOR';

  const [vehiculosRes, setVehiculosRes] = useState<VehiculosListResponse | null>(null);
  const [reservas, setReservas] = useState<ReservaItem[]>([]);
  const [reportes, setReportes] = useState<ReporteDanioItem[]>([]);

  const [tipoFilter, setTipoFilter] = useState<'' | TipoVehiculo>('');
  const [zonaFilter, setZonaFilter] = useState('');
  const [soloDisponibles, setSoloDisponibles] = useState(false);

  const [forzarFallaUnlock, setForzarFallaUnlock] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'warning' | 'danger';
    text: string;
  } | null>(null);

  // Modal de reporte de danio
  const [damageTarget, setDamageTarget] = useState<VehiculoCompartidoItem | null>(null);
  const [tipoDanio, setTipoDanio] = useState<TipoDanio>('FRENOS');
  const [severidadDanio, setSeveridadDanio] = useState<SeveridadDanio>('ALTA');
  const [descripcionDanio, setDescripcionDanio] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [vRes, rRes, dRes] = await Promise.all([
        fetchVehiculos({
          tipo: tipoFilter || undefined,
          zona: zonaFilter || undefined,
          soloDisponibles,
        }),
        fetchReservas(),
        fetchReportesDanio(),
      ]);
      setVehiculosRes(vRes);
      setReservas(rRes.reservas);
      setReportes(dRes.reportes);
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'No se pudo conectar con ms-movilidad',
      });
    } finally {
      setLoading(false);
    }
  }, [tipoFilter, zonaFilter, soloDisponibles]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Contador en vivo para expiracion de 10 minutos
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  async function handleReservar(vehiculoId: string) {
    setBusyKey(`reserve-${vehiculoId}`);
    setFeedback(null);
    try {
      const res = await crearReserva(vehiculoId);
      setFeedback({ tone: 'success', text: res.message });
      await loadAll();
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'No se pudo reservar el vehiculo',
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDesbloquear(reservaId: string) {
    setBusyKey(`unlock-${reservaId}`);
    setFeedback(null);
    try {
      const res = await desbloquearReserva(reservaId, forzarFallaUnlock);
      setFeedback({
        tone: 'success',
        text: `${res.message} (Código: ${res.codigoProveedor ?? 'OK'})`,
      });
      await loadAll();
    } catch (err) {
      setFeedback({
        tone: 'warning',
        text:
          err instanceof Error
            ? `${err.message} — Tu reserva sigue ACTIVA para reintentar.`
            : 'Fallo al desbloquear; la reserva permanece activa.',
      });
      await loadAll();
    } finally {
      setBusyKey(null);
    }
  }

  async function handleFinalizar(reservaId: string) {
    setBusyKey(`finish-${reservaId}`);
    setFeedback(null);
    try {
      const res = await finalizarReserva(reservaId);
      setFeedback({ tone: 'success', text: res.message });
      await loadAll();
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Error finalizando viaje',
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleCancelar(reservaId: string) {
    setBusyKey(`cancel-${reservaId}`);
    setFeedback(null);
    try {
      const res = await cancelarReserva(reservaId);
      setFeedback({ tone: 'success', text: res.message });
      await loadAll();
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Error cancelando reserva',
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleSubmitDamage(e: React.FormEvent) {
    e.preventDefault();
    if (!damageTarget) return;
    setBusyKey(`damage-${damageTarget.id}`);
    setFeedback(null);
    try {
      const res = await reportarDanioVehiculo(damageTarget.id, {
        tipoDanio,
        severidad: severidadDanio,
        descripcion: descripcionDanio,
      });
      setFeedback({ tone: 'success', text: res.message });
      setDamageTarget(null);
      setDescripcionDanio('');
      await loadAll();
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Error reportando danio',
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleReparar(vehiculoId: string) {
    setBusyKey(`repair-${vehiculoId}`);
    setFeedback(null);
    try {
      const res = await repararVehiculo(vehiculoId);
      setFeedback({ tone: 'success', text: res.message });
      await loadAll();
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Error reparando vehiculo',
      });
    } finally {
      setBusyKey(null);
    }
  }

  const activeReservas = reservas.filter(
    (r) => r.estado === 'ACTIVA' || r.estado === 'DESBLOQUEADA',
  );
  const resumen = vehiculosRes?.resumen;

  return (
    <>
      <PageHeader
        title="Movilidad Compartida (Scooters & Bicicletas)"
        description="Reserva segura con bloqueo de fila (10 min), desbloqueo remoto con respaldo ante fallos y reportes de daño."
        badge="HU-08 · I4 · MVP 2"
        actions={
          <Button variant="secondary" onClick={() => void loadAll()} disabled={loading}>
            <RefreshCw size={15} />
            {loading ? 'Actualizando...' : 'Actualizar flota'}
          </Button>
        }
      />

      {feedback && (
        <div
          role="status"
          className="uf-card"
          style={{
            padding: '12px 16px',
            borderColor:
              feedback.tone === 'success'
                ? 'var(--uf-success)'
                : feedback.tone === 'warning'
                  ? 'var(--uf-warning)'
                  : 'var(--uf-danger)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          {feedback.tone === 'success' ? (
            <CheckCircle2 size={18} color="var(--uf-success)" />
          ) : (
            <AlertTriangle
              size={18}
              color={feedback.tone === 'warning' ? 'var(--uf-warning)' : 'var(--uf-danger)'}
            />
          )}
          <span style={{ fontSize: 14 }}>{feedback.text}</span>
        </div>
      )}

      <div className="uf-grid uf-grid-4">
        <StatCard
          label="Disponibles ahora"
          value={resumen?.disponibles ?? 0}
          hint={`de ${resumen?.total ?? 0} vehículos en red`}
        />
        <StatCard
          label="Scooters / Bicicletas"
          value={`${resumen?.scooters ?? 0} / ${resumen?.bicicletas ?? 0}`}
          hint="Proveedores Lime, Tier, Voi, BiciPaz"
        />
        <StatCard
          label="Reservados / En Uso"
          value={`${resumen?.reservados ?? 0} / ${resumen?.enUso ?? 0}`}
          hint="Vigencia de reserva: 10 min"
        />
        <StatCard
          label="Retirados por Daño"
          value={resumen?.danados ?? 0}
          hint={`${reportes.length} reporte(s) registrados`}
        />
      </div>

      {activeReservas.length > 0 && (
        <Card
          title="Reservas y Viajes Activos"
          subtitle="Si el candado IoT del proveedor falla al desbloquear, tu reserva se mantiene ACTIVA para reintentar"
          actions={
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
                checked={forzarFallaUnlock}
                onChange={(e) => setForzarFallaUnlock(e.target.checked)}
              />
              Simular falla IoT al desbloquear
            </label>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {activeReservas.map((res) => (
              <div
                key={res.id}
                style={{
                  border: '1px solid var(--uf-border)',
                  borderRadius: 'var(--uf-radius-sm)',
                  padding: 14,
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  background: 'var(--uf-surface-subtle)',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong>{res.vehiculoId}</strong>
                    <Badge tone={res.estado === 'DESBLOQUEADA' ? 'primary' : 'warning'}>
                      {res.estado}
                    </Badge>
                    {res.vehiculo && (
                      <span style={{ fontSize: 13, color: 'var(--uf-text-muted)' }}>
                        {res.vehiculo.tipo} · {res.vehiculo.proveedor} · {res.vehiculo.zona}
                      </span>
                    )}
                  </div>
                  {res.estado === 'ACTIVA' && (
                    <div
                      className="uf-tabular"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        marginTop: 6,
                        fontSize: 13,
                      }}
                    >
                      <Clock size={14} />
                      Expira en: <strong>{formatCountdown(res.expiraEn, nowMs)}</strong>
                    </div>
                  )}
                  {res.codigoProveedor && (
                    <div style={{ fontSize: 12, color: 'var(--uf-success)', marginTop: 4 }}>
                      Desbloqueado · Código proveedor: <code>{res.codigoProveedor}</code>
                    </div>
                  )}
                  {res.ultimoErrorDesbloqueo && res.estado === 'ACTIVA' && (
                    <div style={{ fontSize: 12, color: 'var(--uf-warning)', marginTop: 4 }}>
                      Último intento: {res.ultimoErrorDesbloqueo}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {res.estado === 'ACTIVA' && (
                    <>
                      <Button
                        variant="primary"
                        disabled={busyKey === `unlock-${res.id}`}
                        onClick={() => void handleDesbloquear(res.id)}
                      >
                        <LockOpen size={15} />
                        {busyKey === `unlock-${res.id}`
                          ? 'Desbloqueando...'
                          : 'Desbloquear remotamente'}
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={busyKey === `cancel-${res.id}`}
                        onClick={() => void handleCancelar(res.id)}
                      >
                        Cancelar reserva
                      </Button>
                    </>
                  )}
                  {res.estado === 'DESBLOQUEADA' && (
                    <Button
                      variant="primary"
                      disabled={busyKey === `finish-${res.id}`}
                      onClick={() => void handleFinalizar(res.id)}
                    >
                      {busyKey === `finish-${res.id}` ? 'Finalizando...' : 'Finalizar viaje'}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card
        title="Vehículos Compartidos Cercanos"
        subtitle="Ubicación, nivel de batería, proveedor y disponibilidad en tiempo real"
        actions={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              aria-label="Filtrar por tipo"
              className="uf-input"
              style={{ minHeight: 36 }}
              value={tipoFilter}
              onChange={(e) => setTipoFilter(e.target.value as '' | TipoVehiculo)}
            >
              <option value="">Todos los tipos</option>
              <option value="SCOOTER">Scooters</option>
              <option value="BICICLETA">Bicicletas</option>
            </select>
            <select
              aria-label="Filtrar por zona"
              className="uf-input"
              style={{ minHeight: 36 }}
              value={zonaFilter}
              onChange={(e) => setZonaFilter(e.target.value)}
            >
              <option value="">Todas las zonas</option>
              {ZONAS.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
              <input
                type="checkbox"
                checked={soloDisponibles}
                onChange={(e) => setSoloDisponibles(e.target.checked)}
              />
              Solo disponibles
            </label>
          </div>
        }
      >
        <div className="uf-grid uf-grid-2">
          {(vehiculosRes?.vehiculos ?? []).map((v) => (
            <div
              key={v.id}
              style={{
                border: '1px solid var(--uf-border)',
                borderRadius: 'var(--uf-radius-md)',
                padding: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {v.tipo === 'SCOOTER' ? <Zap size={18} /> : <Bike size={18} />}
                  <strong>{v.id}</strong>
                  <Badge tone="neutral">{v.proveedor}</Badge>
                </div>
                <Badge tone={estadoTone(v.estado)}>{v.estado}</Badge>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 14,
                  fontSize: 13,
                  color: 'var(--uf-text-muted)',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <MapPin size={14} />
                  {v.zona} ({v.lat.toFixed(4)}, {v.lng.toFixed(4)})
                </span>
                <span className="uf-tabular">Bs {v.tarifaMinuto.toFixed(2)} / min</span>
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    marginBottom: 4,
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <BatteryCharging size={14} />
                    Batería
                  </span>
                  <strong className="uf-tabular">{v.bateriaPorcentaje}%</strong>
                </div>
                <div
                  style={{
                    height: 7,
                    borderRadius: 999,
                    background: 'var(--uf-surface-subtle)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${v.bateriaPorcentaje}%`,
                      height: '100%',
                      background: batteryColor(v.bateriaPorcentaje),
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                <Button
                  variant="primary"
                  style={{ minHeight: 36, fontSize: 13 }}
                  disabled={v.estado !== 'DISPONIBLE' || busyKey === `reserve-${v.id}`}
                  onClick={() => void handleReservar(v.id)}
                >
                  {busyKey === `reserve-${v.id}` ? 'Reservando...' : 'Reservar (10 min)'}
                </Button>

                {v.estado !== 'DANADO' && (
                  <Button
                    variant="secondary"
                    style={{ minHeight: 36, fontSize: 13 }}
                    onClick={() => {
                      setDamageTarget(v);
                      setTipoDanio('FRENOS');
                      setSeveridadDanio('ALTA');
                      setDescripcionDanio('');
                    }}
                  >
                    <AlertTriangle size={14} />
                    Reportar daño
                  </Button>
                )}

                {isOperador && v.estado === 'DANADO' && (
                  <Button
                    variant="secondary"
                    style={{ minHeight: 36, fontSize: 13 }}
                    disabled={busyKey === `repair-${v.id}`}
                    onClick={() => void handleReparar(v.id)}
                  >
                    <Wrench size={14} />
                    Marcar reparado
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card
        title="Reportes de Daño Recientes"
        subtitle="Todo reporte retira automáticamente el vehículo de disponibilidad y publica vehiculo.compartido.evento"
      >
        <div className="uf-table-wrap">
          <table className="uf-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Vehículo</th>
                <th>Tipo / Severidad</th>
                <th>Descripción</th>
              </tr>
            </thead>
            <tbody>
              {reportes.map((rep) => (
                <tr key={rep.id}>
                  <td className="uf-tabular">
                    {new Date(rep.creadoEn).toLocaleString('es-BO', { hour12: false })}
                  </td>
                  <td>
                    <strong>{rep.vehiculoId}</strong>
                    {rep.vehiculo && (
                      <div style={{ fontSize: 12, color: 'var(--uf-text-muted)' }}>
                        {rep.vehiculo.proveedor} · {rep.vehiculo.zona}
                      </div>
                    )}
                  </td>
                  <td>
                    <Badge tone={rep.severidad === 'ALTA' ? 'danger' : 'warning'}>
                      {rep.tipoDanio} · {rep.severidad}
                    </Badge>
                  </td>
                  <td>{rep.descripcion}</td>
                </tr>
              ))}
              {reportes.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', color: 'var(--uf-text-muted)' }}>
                    Sin reportes de daño registrados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={Boolean(damageTarget)}
        title={`Reportar daño — ${damageTarget?.id ?? ''}`}
        onClose={() => setDamageTarget(null)}
      >
        <form
          onSubmit={(e) => void handleSubmitDamage(e)}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <p style={{ margin: 0, fontSize: 13, color: 'var(--uf-text-muted)' }}>
            Al enviar este reporte, el vehículo será retirado inmediatamente de la lista de
            disponibilidad.
          </p>

          <div className="uf-field">
            <label className="uf-label" htmlFor="danio-tipo">
              Tipo de daño
            </label>
            <select
              id="danio-tipo"
              className="uf-input"
              value={tipoDanio}
              onChange={(e) => setTipoDanio(e.target.value as TipoDanio)}
            >
              <option value="FRENOS">Frenos</option>
              <option value="BATERIA">Batería</option>
              <option value="RUEDA">Rueda / Neumático</option>
              <option value="CANDADO_IOT">Candado IoT</option>
              <option value="ESTRUCTURA">Estructura / Manubrio</option>
              <option value="OTRO">Otro</option>
            </select>
          </div>

          <div className="uf-field">
            <label className="uf-label" htmlFor="danio-sev">
              Severidad
            </label>
            <select
              id="danio-sev"
              className="uf-input"
              value={severidadDanio}
              onChange={(e) => setSeveridadDanio(e.target.value as SeveridadDanio)}
            >
              <option value="ALTA">Alta (no operable)</option>
              <option value="MEDIA">Media</option>
              <option value="BAJA">Baja</option>
            </select>
          </div>

          <div className="uf-field">
            <label className="uf-label" htmlFor="danio-desc">
              Descripción del problema
            </label>
            <textarea
              id="danio-desc"
              className="uf-input"
              rows={3}
              required
              minLength={5}
              placeholder="Ej. Freno trasero suelto, no detiene el scooter correctamente."
              value={descripcionDanio}
              onChange={(e) => setDescripcionDanio(e.target.value)}
              style={{ padding: 10, minHeight: 84, resize: 'vertical' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setDamageTarget(null)}>
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="danger"
              disabled={busyKey === `damage-${damageTarget?.id}`}
            >
              Confirmar reporte y retirar vehículo
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
