import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Card, Input, PageHeader, StatCard } from '../../shared/components/ui/Primitives';
import { useAuth } from '../auth/AuthContext';
import {
  cambiarTarifa, cobrar, fetchHistorial, fetchMonedero, fetchTarifas, medios, modos, recargar,
  type Medio, type Modo, type ModoTarifa, type Monedero, type Tarifa, type Tramo,
} from './api';

const formatMoney = new Intl.NumberFormat('es-BO', { style: 'currency', currency: 'BOB' });
const money = (centavos: number) => formatMoney.format(centavos / 100);
const modoLabel = { BUS: 'Bus', METRO: 'Metro', SCOOTER: 'Scooter', TRANSBORDO: 'Descuento por transbordo' };
const grid = { display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))' };

function importe(value: string, minimum: number) {
  const result = Math.round(Number(value) * 100);
  if (!value.trim() || !Number.isFinite(result) || result < minimum || result > 1_000_000) {
    throw new Error('Introduce un importe válido');
  }
  return result;
}

export function PagosPage() {
  const { user } = useAuth();
  const operador = user?.rol === 'OPERADOR';
  const [monedero, setMonedero] = useState<Monedero | null>(null);
  const [tarifas, setTarifas] = useState<Tarifa[]>([]);
  const [historial, setHistorial] = useState<Tarifa[]>([]);
  const [saldoRecarga, setSaldoRecarga] = useState('20');
  const [medio, setMedio] = useState<Medio>('APP');
  const [tramos, setTramos] = useState<Tramo[]>([{ modo: 'BUS', minutos: 0 }]);
  const [modoTarifa, setModoTarifa] = useState<ModoTarifa>('BUS');
  const [valor, setValor] = useState('');
  const [motivo, setMotivo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const pending = useRef<{ key: string; id: string } | null>(null);

  const cargar = useCallback(async () => {
    if (operador) {
      const [vigentes, versiones] = await Promise.all([fetchTarifas(), fetchHistorial()]);
      setTarifas(vigentes);
      setHistorial(versiones);
      return;
    }
    const [vigentes, wallet] = await Promise.all([fetchTarifas(), fetchMonedero()]);
    setTarifas(vigentes);
    setMonedero(wallet);
  }, [operador]);

  useEffect(() => {
    void cargar().catch((err: Error) => setError(err.message));
  }, [cargar]);

  function operationId(key: string) {
    if (pending.current?.key !== key) {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      bytes[6] = (bytes[6] & 15) | 64;
      bytes[8] = (bytes[8] & 63) | 128;
      const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
      const id = [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
      pending.current = { key, id };
    }
    return pending.current.id;
  }

  async function ejecutar(task: () => Promise<string>) {
    setOcupado(true);
    setError('');
    setMensaje('');
    try {
      setMensaje(await task());
      pending.current = null;
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar la operación');
    } finally {
      setOcupado(false);
    }
  }

  function modificarTramo(index: number, change: Partial<Tramo>) {
    setTramos((actuales) => actuales.map((tramo, i) => i === index ? { ...tramo, ...change } : tramo));
  }

  return (
    <>
      <PageHeader title={operador ? 'Administrar tarifas' : 'Monedero y viajes'}
        description={operador ? 'Consulta los precios vigentes y publica una nueva versión.' : 'Recarga tu saldo y simula un viaje con App, NFC o QR.'} />
      {error && <p role="alert">{error}</p>}
      {mensaje && <p role="status">{mensaje}</p>}
      {operador ? (
        <Card title="Publicar tarifa">
          <form style={grid} onSubmit={(e) => {
            e.preventDefault();
            void ejecutar(async () => {
              const nueva = await cambiarTarifa(modoTarifa, importe(valor, 0), motivo.trim());
              return modoLabel[nueva.modo] + ' · versión ' + nueva.version + ' publicada';
            });
          }}>
            <label className="uf-field">Modo
              <select className="uf-input" value={modoTarifa} onChange={(e) => setModoTarifa(e.target.value as ModoTarifa)}>
                {[...modos, 'TRANSBORDO' as const].map((item) => <option key={item} value={item}>{modoLabel[item]}</option>)}
              </select>
            </label>
            <Input label="Importe en Bs" type="number" min="0" max="10000" step="0.01" required value={valor} onChange={(e) => setValor(e.target.value)} />
            <Input label="Motivo" maxLength={200} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            <Button type="submit" disabled={ocupado}>Publicar nueva versión</Button>
          </form>
        </Card>
      ) : (
        <>
          <StatCard label="Saldo disponible" value={monedero ? money(monedero.saldo) : '—'} />
          <div style={grid}>
            <Card title="Recargar monedero">
              <form className="uf-field" onSubmit={(e) => {
                e.preventDefault();
                void ejecutar(async () => {
                  const centavos = importe(saldoRecarga, 1);
                  const data = await recargar(operationId('recarga:' + centavos), centavos);
                  return 'Recarga registrada. Saldo: ' + money(data.saldo);
                });
              }}>
                <Input label="Monto de recarga en Bs" type="number" min="0.01" step="0.01" max="10000" required
                  value={saldoRecarga} onChange={(e) => setSaldoRecarga(e.target.value)} />
                <Button type="submit" disabled={ocupado || !monedero}>Recargar</Button>
              </form>
            </Card>
            <Card title="Simular pago" subtitle="Ingresa el minuto de inicio de cada tramo desde que empezó el viaje.">
              <form className="uf-field" onSubmit={(e) => {
                e.preventDefault();
                void ejecutar(async () => {
                  const key = JSON.stringify({ medio, tramos });
                  const data = await cobrar(operationId(key), medio, tramos);
                  return 'Pagaste ' + money(data.centavos) + '. Descuento: ' + money(data.descuento) + '.';
                });
              }}>
                <label className="uf-field">Medio de pago
                  <select className="uf-input" value={medio} onChange={(e) => setMedio(e.target.value as Medio)}>
                    {(monedero?.medios ?? medios).map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                {tramos.map((tramo, i) => (
                  <div style={grid} key={i}>
                    <label className="uf-field">Modo del tramo {i + 1}
                      <select className="uf-input" value={tramo.modo} onChange={(e) => modificarTramo(i, { modo: e.target.value as Modo })}>
                        {modos.map((item) => <option key={item} value={item}>{modoLabel[item]}</option>)}
                      </select>
                    </label>
                    <Input label={'Minuto del tramo ' + (i + 1)} type="number" min={tramos[i - 1]?.minutos ?? 0} max="1440"
                      step="1" required disabled={i === 0} value={tramo.minutos}
                      onChange={(e) => modificarTramo(i, { minutos: Number(e.target.value) })} />
                    {i > 0 && <Button variant="secondary" onClick={() => setTramos(tramos.filter((_, j) => j !== i))}>Quitar tramo {i + 1}</Button>}
                  </div>
                ))}
                <Button variant="secondary" disabled={tramos.length >= 20}
                  onClick={() => setTramos([...tramos, { modo: 'METRO', minutos: Math.min(1440, tramos[tramos.length - 1].minutos + 30) }])}>
                  Añadir tramo
                </Button>
                <Button type="submit" disabled={ocupado || !monedero}>Pagar viaje</Button>
              </form>
            </Card>
          </div>
          <Card title="Movimientos">
            {monedero && monedero.movimientos.length === 0 ? <p>Aún no hay movimientos.</p> : (
              <div className="uf-table-wrap"><table className="uf-table">
                <thead><tr><th>Fecha</th><th>Operación</th><th>Importe</th><th>Saldo</th></tr></thead>
                <tbody>{monedero?.movimientos.map((item) => (
                  <tr key={item.id}><td>{new Date(item.creado_en).toLocaleString('es-BO')}</td>
                    <td>{item.tipo === 'VIAJE' ? 'Pago de viaje' : 'Recarga'}</td>
                    <td>{money(item.centavos)}</td><td>{money(item.saldo)}</td></tr>
                ))}</tbody>
              </table></div>
            )}
          </Card>
        </>
      )}
      <Card title={operador ? 'Historial de tarifas' : 'Tarifas vigentes'}>
        <div className="uf-table-wrap"><table className="uf-table">
          <thead><tr><th>Modo</th><th>Importe</th><th>Versión</th>{operador && <th>Vigencia desde</th>}</tr></thead>
          <tbody>{(operador ? historial : tarifas).map((item) => (
            <tr key={item.id}><td>{modoLabel[item.modo]}</td><td>{money(item.centavos)}</td><td>{item.version}</td>
              {operador && <td>{new Date(item.vigente_desde).toLocaleString('es-BO')}</td>}</tr>
          ))}</tbody>
        </table></div>
      </Card>
    </>
  );
}
