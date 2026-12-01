import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  MapPin,
  Navigation,
  Radio,
  Send,
  ShieldCheck,
  Square,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  StatCard,
} from '../../shared/components/ui/Primitives';
import {
  connectNotificacionesSse,
  fetchNotificaciones,
  fetchViajeActivo,
  fetchZonasAnonimizadas,
  finalizarViaje,
  iniciarViaje,
  marcarNotificacionLeida,
  registrarUbicacionViaje,
  simularEventoKafka,
  type NotificacionItem,
  type ViajeActivoItem,
  type ZonaAnonimizadaItem,
} from './api';

const CORREDORES = ['COR-01', 'COR-02', 'COR-03', 'COR-04', 'COR-05'];
const LINEAS = ['B-01', 'B-02', 'B-03', 'B-04', 'B-05', 'M-01', 'M-02'];
const ZONAS: Record<string, { lat: number; lng: number }> = {
  Norte: { lat: -16.481, lng: -68.136 },
  Centro: { lat: -16.4957, lng: -68.1336 },
  Este: { lat: -16.5045, lng: -68.122 },
  Oeste: { lat: -16.511, lng: -68.128 },
  Sur: { lat: -16.531, lng: -68.101 },
};

function severidadTone(sev: NotificacionItem['severidad']) {
  if (sev === 'CRITICA') return 'danger' as const;
  if (sev === 'ALTA') return 'warning' as const;
  if (sev === 'MEDIA') return 'primary' as const;
  return 'neutral' as const;
}

export function NotificacionesPage() {
  const { user } = useAuth();

  const [sseConnected, setSseConnected] = useState(false);
  const [viajeActivo, setViajeActivo] = useState<ViajeActivoItem | null>(null);
  const [ubicacionesCount, setUbicacionesCount] = useState(0);
  const [notificaciones, setNotificaciones] = useState<NotificacionItem[]>([]);
  const [zonasAnonimizadas, setZonasAnonimizadas] = useState<ZonaAnonimizadaItem[]>([]);
  const [epsilon, setEpsilon] = useState(1.0);

  // Formulario de inicio de viaje
  const [linea, setLinea] = useState('B-01');
  const [corredorId, setCorredorId] = useState('COR-01');
  const [zonaOrigen, setZonaOrigen] = useState('Centro');
  const [zonaPing, setZonaPing] = useState('Centro');

  // Formulario de prueba Kafka (verificar filtro por corredor + SSE en vivo)
  const [simTipo, setSimTipo] = useState<'BUS_REENRUTADO' | 'CONGESTION_PREVISTA'>(
    'BUS_REENRUTADO',
  );
  const [simCorredor, setSimCorredor] = useState('COR-01');

  const [busy, setBusy] = useState<string | null>(null);
  const [privacyBanner, setPrivacyBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadInitial = useCallback(async () => {
    try {
      const [tripRes, notifRes, zonasRes] = await Promise.all([
        fetchViajeActivo(),
        fetchNotificaciones(40),
        fetchZonasAnonimizadas(),
      ]);
      setViajeActivo(tripRes.viaje);
      setUbicacionesCount(tripRes.ubicacionesTemporalesCount);
      setNotificaciones(notifRes.notificaciones);
      setZonasAnonimizadas(zonasRes.zonas);
      setEpsilon(zonasRes.epsilon);
      if (tripRes.viaje) {
        setZonaPing(tripRes.viaje.zonaActual);
        setSimCorredor(tripRes.viaje.corredorId);
      }
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo conectar con ms-notificaciones',
      );
    }
  }, []);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  // Canal SSE en vivo (HU-10 CA-03) sin recargar la pagina
  useEffect(() => {
    const es = connectNotificacionesSse();

    es.addEventListener('connected', () => {
      setSseConnected(true);
    });

    es.addEventListener('notificacion', (ev) => {
      try {
        const incoming = JSON.parse((ev as MessageEvent).data) as NotificacionItem;
        setNotificaciones((prev) => {
          if (prev.some((n) => n.id === incoming.id)) return prev;
          return [incoming, ...prev];
        });
      } catch {
        // Ignorar payload malformado
      }
    });

    es.addEventListener('viaje_actualizado', (ev) => {
      try {
        const payload = JSON.parse((ev as MessageEvent).data) as {
          viaje: ViajeActivoItem;
          ubicacionesTemporalesCount: number;
        };
        setViajeActivo(payload.viaje);
        setUbicacionesCount(payload.ubicacionesTemporalesCount);
      } catch {
        // Ignorar
      }
    });

    es.addEventListener('viaje_cerrado', () => {
      setViajeActivo(null);
      setUbicacionesCount(0);
      void fetchZonasAnonimizadas()
        .then((res) => setZonasAnonimizadas(res.zonas))
        .catch(() => {});
    });

    es.onerror = () => {
      setSseConnected(false);
    };

    return () => {
      es.close();
      setSseConnected(false);
    };
  }, []);

  async function handleIniciarViaje(e: React.FormEvent) {
    e.preventDefault();
    setBusy('start');
    setError(null);
    setPrivacyBanner(null);
    try {
      const coords = ZONAS[zonaOrigen] ?? ZONAS.Centro;
      const res = await iniciarViaje({
        linea,
        corredorId,
        zonaOrigen,
        vehiculoId: user?.vehiculoAsignadoId,
        lat: coords.lat,
        lng: coords.lng,
      });
      setViajeActivo(res.viaje);
      setUbicacionesCount(res.ubicacionesTemporalesCount);
      setZonaPing(res.viaje.zonaActual);
      setSimCorredor(res.viaje.corredorId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error iniciando viaje activo');
    } finally {
      setBusy(null);
    }
  }

  async function handleEnviarUbicacion() {
    if (!viajeActivo) return;
    setBusy('ping');
    setError(null);
    try {
      const base = ZONAS[zonaPing] ?? ZONAS.Centro;
      const lat = Number((base.lat + (Math.random() - 0.5) * 0.002).toFixed(6));
      const lng = Number((base.lng + (Math.random() - 0.5) * 0.002).toFixed(6));
      const res = await registrarUbicacionViaje(viajeActivo.id, {
        lat,
        lng,
        zona: zonaPing,
      });
      setUbicacionesCount(res.totalUbicacionesViaje);
      setViajeActivo((prev) => (prev ? { ...prev, zonaActual: res.zona } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error registrando ubicacion');
    } finally {
      setBusy(null);
    }
  }

  async function handleFinalizarViaje() {
    if (!viajeActivo) return;
    setBusy('finish');
    setError(null);
    try {
      const res = await finalizarViaje(viajeActivo.id);
      setViajeActivo(null);
      setUbicacionesCount(0);
      setPrivacyBanner(res.message);
      const zonasRes = await fetchZonasAnonimizadas();
      setZonasAnonimizadas(zonasRes.zonas);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cerrando viaje');
    } finally {
      setBusy(null);
    }
  }

  async function handleMarkRead(id: string) {
    try {
      await marcarNotificacionLeida(id);
      setNotificaciones((prev) =>
        prev.map((n) => (n.id === id ? { ...n, leida: true } : n)),
      );
    } catch {
      // Silencioso
    }
  }

  async function handleSimularEvento() {
    setBusy('sim');
    setError(null);
    try {
      await simularEventoKafka({
        tipo: simTipo,
        corredorId: simCorredor,
        linea: viajeActivo?.linea ?? linea,
        vehiculoId: user?.vehiculoAsignadoId ?? 'BUS-01',
        severidad: 'ALTA',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error publicando evento de prueba');
    } finally {
      setBusy(null);
    }
  }

  const noLeidas = notificaciones.filter((n) => !n.leida).length;

  return (
    <>
      <PageHeader
        title="Notificaciones en Vivo durante Viaje Activo"
        description="Alertas en tiempo real por SSE filtradas a tu ruta/corredor y privacidad diferencial Laplace al cerrar el viaje."
        badge="HU-10 · I4 · MVP 3"
        actions={
          <Badge tone={sseConnected ? 'success' : 'warning'}>
            <Radio size={13} />
            {sseConnected ? 'SSE en vivo conectado' : 'Reconectando SSE...'}
          </Badge>
        }
      />

      {error && (
        <div
          role="alert"
          className="uf-card"
          style={{
            padding: '12px 16px',
            borderColor: 'var(--uf-danger)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <AlertTriangle size={18} color="var(--uf-danger)" />
          <span style={{ fontSize: 14 }}>{error}</span>
        </div>
      )}

      {privacyBanner && (
        <div
          role="status"
          className="uf-card"
          style={{
            padding: '14px 16px',
            borderColor: 'var(--uf-success)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <ShieldCheck size={20} color="var(--uf-success)" />
          <span style={{ fontSize: 14 }}>{privacyBanner}</span>
        </div>
      )}

      <div className="uf-grid uf-grid-4">
        <StatCard
          label="Estado del Viaje"
          value={viajeActivo ? `${viajeActivo.linea} · ${viajeActivo.corredorId}` : 'Sin viaje'}
          hint={
            viajeActivo
              ? `Zona actual: ${viajeActivo.zonaActual}`
              : 'Tu ubicación NO se guarda sin viaje activo'
          }
        />
        <StatCard
          label="Ubicaciones Temporales"
          value={ubicacionesCount}
          hint="Se borran al terminar el viaje (CA-04)"
        />
        <StatCard
          label="Alertas Recibidas"
          value={notificaciones.length}
          hint={`${noLeidas} sin leer · Entrega SSE instantánea`}
        />
        <StatCard
          label="Privacidad Diferencial"
          value={`ε = ${epsilon}`}
          hint="Ruido Laplace Lap(0, 1/ε) por zona"
        />
      </div>

      <div className="uf-grid uf-grid-2">
        <Card
          title={viajeActivo ? 'Viaje Activo en Curso' : 'Iniciar Viaje Activo'}
          subtitle={
            viajeActivo
              ? 'Solo recibes avisos de desvíos o congestión que afecten tu línea o corredor'
              : 'Indica tu ruta para activar las notificaciones en vivo. Sin viaje activo no se guarda ubicación.'
          }
          actions={
            <Badge tone={viajeActivo ? 'success' : 'neutral'}>
              {viajeActivo ? 'ACTIVO' : 'INACTIVO'}
            </Badge>
          }
        >
          {!viajeActivo ? (
            <form
              onSubmit={(e) => void handleIniciarViaje(e)}
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="uf-field">
                  <label className="uf-label" htmlFor="viaje-linea">
                    Línea
                  </label>
                  <select
                    id="viaje-linea"
                    className="uf-input"
                    value={linea}
                    onChange={(e) => setLinea(e.target.value)}
                  >
                    {LINEAS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="uf-field">
                  <label className="uf-label" htmlFor="viaje-corredor">
                    Corredor
                  </label>
                  <select
                    id="viaje-corredor"
                    className="uf-input"
                    value={corredorId}
                    onChange={(e) => setCorredorId(e.target.value)}
                  >
                    {CORREDORES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="uf-field">
                <label className="uf-label" htmlFor="viaje-zona">
                  Zona de origen
                </label>
                <select
                  id="viaje-zona"
                  className="uf-input"
                  value={zonaOrigen}
                  onChange={(e) => setZonaOrigen(e.target.value)}
                >
                  {Object.keys(ZONAS).map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
              </div>

              <Button type="submit" variant="primary" disabled={busy === 'start'}>
                <Navigation size={15} />
                {busy === 'start' ? 'Iniciando viaje...' : 'Iniciar viaje activo'}
              </Button>
            </form>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                style={{
                  padding: 12,
                  borderRadius: 'var(--uf-radius-sm)',
                  background: 'var(--uf-surface-subtle)',
                  fontSize: 13,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div>
                  <strong>Ruta:</strong> Línea {viajeActivo.linea} · Corredor{' '}
                  {viajeActivo.corredorId}
                </div>
                <div>
                  <strong>Zona actual:</strong> {viajeActivo.zonaActual} ·{' '}
                  <strong>Puntos GPS temporales:</strong>{' '}
                  <span className="uf-tabular">{ubicacionesCount}</span>
                </div>
                <div style={{ color: 'var(--uf-text-muted)' }}>
                  Iniciado:{' '}
                  {new Date(viajeActivo.iniciadoEn).toLocaleTimeString('es-BO', {
                    hour12: false,
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <div className="uf-field" style={{ flex: 1, minWidth: 140 }}>
                  <label className="uf-label" htmlFor="ping-zona">
                    Registrar paso por zona
                  </label>
                  <select
                    id="ping-zona"
                    className="uf-input"
                    value={zonaPing}
                    onChange={(e) => setZonaPing(e.target.value)}
                  >
                    {Object.keys(ZONAS).map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                </div>
                <Button
                  variant="secondary"
                  disabled={busy === 'ping'}
                  onClick={() => void handleEnviarUbicacion()}
                >
                  <MapPin size={15} />
                  {busy === 'ping' ? 'Guardando...' : 'Enviar ubicación GPS'}
                </Button>
              </div>

              <Button
                variant="danger"
                disabled={busy === 'finish'}
                onClick={() => void handleFinalizarViaje()}
              >
                <Square size={15} />
                {busy === 'finish'
                  ? 'Eliminando ubicaciones...'
                  : 'Finalizar viaje y anonimizar ubicaciones'}
              </Button>
            </div>
          )}
        </Card>

        <Card
          title="Probar Filtro de Eventos Kafka → SSE"
          subtitle="Emite un evento real a Kafka para comprobar que solo recibes alertas de tu corredor/ruta activa"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="uf-field">
              <label className="uf-label" htmlFor="sim-tipo">
                Evento Kafka
              </label>
              <select
                id="sim-tipo"
                className="uf-input"
                value={simTipo}
                onChange={(e) =>
                  setSimTipo(e.target.value as 'BUS_REENRUTADO' | 'CONGESTION_PREVISTA')
                }
              >
                <option value="BUS_REENRUTADO">bus.reenrutado (Desvío de bus)</option>
                <option value="CONGESTION_PREVISTA">
                  congestion.prevista (Congestión a 30 min)
                </option>
              </select>
            </div>

            <div className="uf-field">
              <label className="uf-label" htmlFor="sim-corredor">
                Corredor destino del evento
              </label>
              <select
                id="sim-corredor"
                className="uf-input"
                value={simCorredor}
                onChange={(e) => setSimCorredor(e.target.value)}
              >
                {CORREDORES.map((c) => (
                  <option key={c} value={c}>
                    {c} {viajeActivo?.corredorId === c ? '(Tu corredor activo)' : '(Otro corredor)'}
                  </option>
                ))}
              </select>
            </div>

            <Button
              variant="primary"
              disabled={busy === 'sim'}
              onClick={() => void handleSimularEvento()}
            >
              <Send size={15} />
              {busy === 'sim' ? 'Publicando en Kafka...' : 'Publicar evento de prueba'}
            </Button>

            <p style={{ margin: 0, fontSize: 12, color: 'var(--uf-text-muted)' }}>
              Si publicas para un corredor distinto al de tu viaje activo, el consumidor de
              Kafka lo filtrará y <strong>no</strong> llegará a tu bandeja.
            </p>
          </div>
        </Card>
      </div>

      <Card
        title="Bandeja de Notificaciones en Vivo"
        subtitle="Actualización automática vía Server-Sent Events (SSE) sin recargar la página"
        actions={
          <Badge tone={noLeidas > 0 ? 'warning' : 'neutral'}>
            <Bell size={13} />
            {noLeidas} sin leer
          </Badge>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {notificaciones.map((n) => (
            <div
              key={n.id}
              style={{
                border: '1px solid var(--uf-border)',
                borderLeft: `4px solid ${
                  n.severidad === 'CRITICA'
                    ? 'var(--uf-danger)'
                    : n.severidad === 'ALTA'
                      ? 'var(--uf-warning)'
                      : 'var(--uf-primary)'
                }`,
                borderRadius: 'var(--uf-radius-sm)',
                padding: 14,
                opacity: n.leida ? 0.72 : 1,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ flex: 1, minWidth: 240 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Badge tone={severidadTone(n.severidad)}>{n.tipo}</Badge>
                  <Badge tone="neutral">{n.corredorId}</Badge>
                  {n.linea && <Badge tone="primary">{n.linea}</Badge>}
                  <span style={{ fontSize: 12, color: 'var(--uf-text-muted)' }}>
                    {new Date(n.creadoEn).toLocaleTimeString('es-BO', { hour12: false })}
                  </span>
                </div>
                <h3 style={{ margin: '8px 0 4px', fontSize: 15 }}>{n.titulo}</h3>
                <p style={{ margin: 0, fontSize: 14 }}>{n.mensaje}</p>
                {n.alternativaSugerida && (
                  <p
                    style={{
                      margin: '6px 0 0',
                      fontSize: 13,
                      color: 'var(--uf-primary)',
                      fontWeight: 500,
                    }}
                  >
                    Alternativa: {n.alternativaSugerida}
                  </p>
                )}
              </div>

              {!n.leida ? (
                <Button
                  variant="secondary"
                  style={{ minHeight: 34, fontSize: 12 }}
                  onClick={() => void handleMarkRead(n.id)}
                >
                  <Check size={14} />
                  Marcar leída
                </Button>
              ) : (
                <Badge tone="success">
                  <CheckCircle2 size={12} />
                  Leída
                </Badge>
              )}
            </div>
          ))}

          {notificaciones.length === 0 && (
            <p style={{ margin: 0, textAlign: 'center', color: 'var(--uf-text-muted)' }}>
              Aún no hay notificaciones. Inicia un viaje activo para recibir avisos de desvíos o
              congestión en tu corredor.
            </p>
          )}
        </div>
      </Card>

      <Card
        title="Conteos Anonimizados por Zona (Privacidad Diferencial)"
        subtitle="Evidencia de CA-04: tras cerrar cada viaje se borran las coordenadas exactas y solo queda un conteo agregado con ruido Laplace"
      >
        <div className="uf-table-wrap">
          <table className="uf-table">
            <thead>
              <tr>
                <th>Zona</th>
                <th>Ventana Horaria (UTC)</th>
                <th>Conteo Privado (con ruido Laplace)</th>
                <th>Parámetro ε</th>
              </tr>
            </thead>
            <tbody>
              {zonasAnonimizadas.map((z) => (
                <tr key={z.id}>
                  <td>
                    <strong>{z.zona}</strong>
                  </td>
                  <td className="uf-tabular">
                    {new Date(z.ventanaHora).toLocaleString('es-BO', { hour12: false })}
                  </td>
                  <td className="uf-tabular">
                    <Badge tone="primary">{z.conteoPrivado}</Badge>
                  </td>
                  <td className="uf-tabular">{z.epsilon}</td>
                </tr>
              ))}
              {zonasAnonimizadas.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', color: 'var(--uf-text-muted)' }}>
                    Finaliza un viaje activo para generar un conteo agregado anonimizado.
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
