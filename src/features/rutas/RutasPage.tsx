import { ArrowLeftRight, Clock, Coins, Leaf, Radio, Route } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { RouteMap } from '../../shared/components/map/RouteMap';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  StatCard,
} from '../../shared/components/ui/Primitives';
import {
  fetchParadas,
  planificarRuta,
  type CriterioRuta,
  type ModoTransporte,
  type ParadaNode,
  type PlanificacionResponse,
} from './api';

const MODE_BADGE_TONE: Record<
  ModoTransporte,
  'primary' | 'success' | 'warning' | 'neutral'
> = {
  METRO: 'primary',
  BUS: 'warning',
  SCOOTER: 'success',
  CAMINATA: 'neutral',
};

const CRITERIO_META: Record<
  CriterioRuta,
  { tone: 'primary' | 'warning' | 'success'; subtitle: string }
> = {
  MAS_RAPIDA: {
    tone: 'primary',
    subtitle: 'Prioriza menor tiempo total de viaje',
  },
  MAS_BARATA: {
    tone: 'warning',
    subtitle: 'Minimiza el gasto combinado de pasajes',
  },
  MENOS_CO2: {
    tone: 'success',
    subtitle: 'Maximiza el ahorro de huella de carbono',
  },
};

const QUICK_ROUTES = [
  { label: 'Terminal Norte -> San Miguel', origen: 'P01', destino: 'P21' },
  { label: 'Estacion Central -> Calacoto', origen: 'P03', destino: 'P20' },
  { label: 'Zona Franca -> Cota Cota', origen: 'P25', destino: 'P24' },
];

export function RutasPage() {
  const [paradas, setParadas] = useState<ParadaNode[]>([]);
  const [origen, setOrigen] = useState('P01');
  const [destino, setDestino] = useState('P21');
  const [resultado, setResultado] = useState<PlanificacionResponse | null>(null);
  const [selectedCriterio, setSelectedCriterio] = useState<CriterioRuta>('MAS_RAPIDA');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runPlan = useCallback(async (fromId: string, toId: string) => {
    if (fromId === toId) {
      setError('Selecciona una parada de origen y destino diferentes.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await planificarRuta(fromId, toId);
      setResultado(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo calcular la ruta multimodal en ms-rutas',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    async function init() {
      try {
        const res = await fetchParadas();
        setParadas(res.paradas);
        if (res.paradas.length >= 2) {
          await runPlan('P01', 'P21');
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Error cargando paradas desde Neo4j (ms-rutas)',
        );
      }
    }
    void init();
  }, [runPlan]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void runPlan(origen, destino);
  }

  function handleSwap() {
    setOrigen(destino);
    setDestino(origen);
  }

  return (
    <>
      <PageHeader
        title="Planificador Multimodal"
        description="Compara opciones combinando bus, metro, scooter y caminata sobre grafo Neo4j con llegadas reales de telemetria."
        badge="HU-04 · I2 · MVP 1"
        actions={
          resultado && (
            <Badge tone={resultado.telemetriaEnVivoDisponible ? 'success' : 'warning'}>
              <Radio size={13} aria-hidden="true" />
              {resultado.telemetriaEnVivoDisponible
                ? 'Tiempos de bus ajustados con ms-telemetria en vivo'
                : 'Usando tiempos base del grafo Neo4j'}
            </Badge>
          )
        }
      />

      <Card
        title="Configurar viaje"
        subtitle={`${paradas.length} paradas conectadas en 4 modos (BUS, METRO, SCOOTER, CAMINATA)`}
      >
        <form
          onSubmit={handleSubmit}
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr auto 1fr auto',
            gap: 12,
            alignItems: 'end',
          }}
        >
          <div className="uf-field">
            <label className="uf-label" htmlFor="ruta-origen">
              Parada de origen
            </label>
            <select
              id="ruta-origen"
              className="uf-input"
              value={origen}
              onChange={(e) => setOrigen(e.target.value)}
            >
              {paradas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} — {p.nombre} ({p.zona})
                </option>
              ))}
            </select>
          </div>

          <Button
            variant="secondary"
            onClick={handleSwap}
            aria-label="Intercambiar origen y destino"
          >
            <ArrowLeftRight size={16} aria-hidden="true" />
          </Button>

          <div className="uf-field">
            <label className="uf-label" htmlFor="ruta-destino">
              Parada de destino
            </label>
            <select
              id="ruta-destino"
              className="uf-input"
              value={destino}
              onChange={(e) => setDestino(e.target.value)}
            >
              {paradas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} — {p.nombre} ({p.zona})
                </option>
              ))}
            </select>
          </div>

          <Button type="submit" disabled={loading}>
            <Route size={16} aria-hidden="true" />
            <span>{loading ? 'Calculando...' : 'Planificar ruta'}</span>
          </Button>
        </form>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
          <span style={{ fontSize: 12, color: 'var(--uf-text-muted)', alignSelf: 'center' }}>
            Pruebas rapidas:
          </span>
          {QUICK_ROUTES.map((qr) => (
            <Button
              key={qr.label}
              variant="secondary"
              onClick={() => {
                setOrigen(qr.origen);
                setDestino(qr.destino);
                void runPlan(qr.origen, qr.destino);
              }}
            >
              {qr.label}
            </Button>
          ))}
        </div>
      </Card>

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
          <strong>Error al planificar:</strong> {error}
        </div>
      )}

      {resultado && (
        <>
          <div className="uf-grid uf-grid-4">
            <StatCard
              label="Origen"
              value={resultado.origen.id}
              hint={`${resultado.origen.nombre} (${resultado.origen.zona})`}
            />
            <StatCard
              label="Destino"
              value={resultado.destino.id}
              hint={`${resultado.destino.nombre} (${resultado.destino.zona})`}
            />
            <StatCard
              label="Opciones comparadas"
              value={resultado.opciones.length}
              hint="Rapida · Barata · Menos CO2"
            />
            <StatCard
              label="Mejor ahorro CO2"
              value={`${Math.max(...resultado.opciones.map((o) => o.co2EvitadoVsAutoGramos))} g`}
              hint="Evitados frente a vehiculo particular"
            />
          </div>

          <Card
            title="Mapa de la ruta multimodal seleccionada"
            subtitle="Selecciona una de las 3 opciones para visualizar sus tramos sobre el mapa real"
            actions={
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {resultado.opciones.map((op) => (
                  <Button
                    key={op.criterio}
                    variant={selectedCriterio === op.criterio ? 'primary' : 'secondary'}
                    onClick={() => setSelectedCriterio(op.criterio)}
                  >
                    {op.etiqueta}
                  </Button>
                ))}
              </div>
            }
          >
            <RouteMap
              paradas={paradas}
              opcion={
                resultado.opciones.find((o) => o.criterio === selectedCriterio) ??
                resultado.opciones[0] ??
                null
              }
            />
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10, fontSize: 12 }}>
              <Badge tone="primary">Metro (linea azul)</Badge>
              <Badge tone="warning">Bus (linea ambar)</Badge>
              <Badge tone="success">Scooter (linea verde)</Badge>
              <Badge tone="neutral">Caminata (punteada)</Badge>
            </div>
          </Card>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: 16,
            }}
          >
            {resultado.opciones.map((op) => {
              const meta = CRITERIO_META[op.criterio];
              return (
                <Card
                  key={op.criterio}
                  title={op.etiqueta}
                  subtitle={meta.subtitle}
                  actions={<Badge tone={meta.tone}>{op.criterio.replace('_', ' ')}</Badge>}
                >
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: 10,
                      padding: 12,
                      borderRadius: 'var(--uf-radius-sm)',
                      background: 'var(--uf-surface-subtle)',
                      marginBottom: 14,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--uf-text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={12} aria-hidden="true" /> Tiempo
                      </div>
                      <div className="uf-tabular" style={{ fontWeight: 700, fontSize: 18 }}>
                        {op.tiempoTotalMin} min
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--uf-text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Coins size={12} aria-hidden="true" /> Costo
                      </div>
                      <div className="uf-tabular" style={{ fontWeight: 700, fontSize: 18 }}>
                        Bs {op.costoTotal.toFixed(2)}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--uf-text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Leaf size={12} aria-hidden="true" /> Huella
                      </div>
                      <div className="uf-tabular" style={{ fontWeight: 700, fontSize: 18 }}>
                        {op.co2TotalGramos} g
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 'var(--uf-radius-sm)',
                      background: 'var(--uf-success-soft)',
                      color: 'var(--uf-success)',
                      fontSize: 13,
                      fontWeight: 600,
                      marginBottom: 14,
                    }}
                  >
                    <span>CO2 evitado vs. auto ({op.co2AutoReferenciaGramos} g)</span>
                    <span className="uf-tabular">
                      -{op.co2EvitadoVsAutoGramos} g ({op.porcentajeCo2Evitado}%)
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                    {op.modosUsados.map((m) => (
                      <Badge key={m} tone={MODE_BADGE_TONE[m]}>
                        {m}
                      </Badge>
                    ))}
                    {op.usaTelemetriaEnVivo && (
                      <Badge tone="success">ETA real en vivo</Badge>
                    )}
                  </div>

                  <ol
                    style={{
                      margin: 0,
                      padding: 0,
                      listStyle: 'none',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    {op.tramos.map((t, index) => (
                      <li
                        key={`${t.desdeId}-${t.hastaId}-${t.linea}-${index}`}
                        style={{
                          padding: 10,
                          borderRadius: 'var(--uf-radius-sm)',
                          border: '1px solid var(--uf-border)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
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
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Badge tone={MODE_BADGE_TONE[t.modo]}>{t.modo}</Badge>
                            <strong style={{ fontSize: 13 }}>{t.linea}</strong>
                          </div>
                          <span className="uf-tabular" style={{ fontSize: 12, fontWeight: 600 }}>
                            {t.tiempoMin} min · Bs {t.costo.toFixed(2)} · {t.co2Gramos} g CO2
                          </span>
                        </div>
                        <div style={{ fontSize: 13 }}>
                          {t.desdeNombre} ({t.desdeId}) &rarr; {t.hastaNombre} ({t.hastaId})
                        </div>
                        {t.tiempoRealTelemetria && (
                          <div style={{ fontSize: 11, color: 'var(--uf-success)' }}>
                            Ajustado con telemetria en vivo (base {t.tiempoBaseMin} min · espera real {t.esperaTelemetriaMin} min)
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
