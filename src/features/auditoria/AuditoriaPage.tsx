import { useEffect, useState } from 'react';
import { Button, Card, Input, PageHeader } from '../../shared/components/ui/Primitives';
import { exportar, fetchRegistros, tipos, verificar, type Filtros, type Integridad, type Registro } from './api';

const inicial: Filtros = { tipo: '', trimestre: '', desde: '', hasta: '' };
const nombres = { 'bus.reenrutado': 'Desvío de bus', 'tarifa.cambiada': 'Cambio de tarifa' };

export function AuditoriaPage() {
  const [filtros, setFiltros] = useState(inicial);
  const [filtrado, setFiltrado] = useState(inicial);
  const [registros, setRegistros] = useState<Registro[] | null>(null);
  const [integridad, setIntegridad] = useState<Integridad | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');

  async function ejecutar(action: () => Promise<void>) {
    setError('');
    setOcupado(true);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo consultar auditoría');
    } finally {
      setOcupado(false);
    }
  }

  useEffect(() => { void ejecutar(async () => setRegistros(await fetchRegistros(inicial))); }, []);
  function set(key: keyof Filtros, value: string) {
    setFiltros((old) => ({ ...old, [key]: value }));
  }

  return (
    <>
      <PageHeader title="Auditoría regulatoria" description="Consulta cambios de tarifa y desvíos registrados por UrbanFlow." />
      {error && <p role="alert">{error}</p>}
      {integridad && <p role="status">{integridad.valida
        ? 'Cadena íntegra · ' + integridad.comprobados + ' registros verificados'
        : 'La cadena se rompe en el registro ' + integridad.rupturaEn}</p>}
      <Card title="Filtros">
        <form onSubmit={(e) => {
          e.preventDefault();
          void ejecutar(async () => {
            setRegistros(await fetchRegistros(filtros));
            setFiltrado(filtros);
          });
        }} style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))' }}>
          <label className="uf-field">Tipo de evento
            <select className="uf-input" value={filtros.tipo} onChange={(e) => set('tipo', e.target.value)}>
              <option value="">Todos</option>
              {tipos.map((tipo) => <option key={tipo} value={tipo}>{nombres[tipo]}</option>)}
            </select>
          </label>
          <Input label="Trimestre" placeholder="2026-Q4" pattern="[0-9]{4}-Q[1-4]" value={filtros.trimestre}
            onChange={(e) => set('trimestre', e.target.value.toUpperCase())} />
          <Input label="Desde (UTC)" type="date" value={filtros.desde} onChange={(e) => set('desde', e.target.value)} />
          <Input label="Hasta (UTC)" type="date" value={filtros.hasta} min={filtros.desde} onChange={(e) => set('hasta', e.target.value)} />
          <Button type="submit" disabled={ocupado}>Consultar</Button>
        </form>
      </Card>
      <Card title="Registros" subtitle="Se muestran hasta 50 resultados. El CSV incluye todos los resultados del filtro aplicado."
        actions={<div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Button variant="secondary" disabled={ocupado} onClick={() => void ejecutar(async () => setIntegridad(await verificar()))}>
            Verificar integridad
          </Button>
          <Button variant="secondary" disabled={ocupado || !registros} onClick={() => void ejecutar(() => exportar(filtrado))}>
            Exportar CSV
          </Button>
        </div>}>
        {registros?.length === 0 && <p>No hay registros para estos filtros.</p>}
        {registros && registros.length > 0 && (
          <div className="uf-table-wrap"><table className="uf-table">
            <thead><tr><th>Fecha</th><th>Evento</th><th>Origen</th><th>Actor</th><th>Detalle</th></tr></thead>
            <tbody>{registros.map((row) => (
              <tr key={row.secuencia}><td>{new Date(row.fecha).toLocaleString('es-BO')}</td>
                <td>{nombres[row.tipo]}</td><td>{row.origen}</td><td>{row.actor}</td>
                <td><details><summary>Ver evento {row.secuencia}</summary>
                  <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{JSON.stringify(row.evento, null, 2)}</pre>
                  <small style={{ overflowWrap: 'anywhere' }}>{row.hash}</small>
                </details></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </Card>
    </>
  );
}
