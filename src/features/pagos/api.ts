import { apiRequest } from '../../shared/api/httpClient';

export const modos = ['BUS', 'METRO', 'SCOOTER'] as const;
export type Modo = (typeof modos)[number];
export type ModoTarifa = Modo | 'TRANSBORDO';
export const medios = ['APP', 'NFC', 'QR'] as const;
export type Medio = (typeof medios)[number];

export interface Movimiento {
  id: string;
  tipo: 'RECARGA' | 'VIAJE';
  centavos: number;
  saldo: number;
  creado_en: string;
}

export interface Monedero {
  saldo: number;
  medios: Medio[];
  movimientos: Movimiento[];
}

export interface Tarifa {
  id: string;
  modo: ModoTarifa;
  centavos: number;
  version: number;
  vigente_desde: string;
  cambiado_por: string;
  motivo: string | null;
}

export interface Tramo {
  modo: Modo;
  minutos: number;
}

type Resultado = { id: string; centavos: number; saldo: number };

export const fetchMonedero = () => apiRequest<Monedero>('/pagos/monedero');
export const fetchTarifas = () => apiRequest<Tarifa[]>('/pagos/tarifas');
export const fetchHistorial = () => apiRequest<Tarifa[]>('/pagos/tarifas/historial');

function post<T>(path: string, body: unknown) {
  return apiRequest<T>(path, { method: 'POST', body: JSON.stringify(body) });
}

export const recargar = (id: string, centavos: number) => post<Resultado>('/pagos/recargas', { id, centavos });
export const cobrar = (id: string, medio: Medio, tramos: Tramo[]) =>
  post<Resultado & { descuento: number }>('/pagos/viajes', { id, medio, tramos });
export const cambiarTarifa = (modo: ModoTarifa, centavos: number, motivo: string) =>
  post<Tarifa>('/pagos/tarifas', { modo, centavos, motivo: motivo || undefined });
