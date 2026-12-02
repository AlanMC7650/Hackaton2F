import { apiRequest } from '../../shared/api/httpClient';

export const CORREDORES = [
  { id: 'COR-01', nombre: 'Av. Central Norte' },
  { id: 'COR-02', nombre: 'Anillo Periferico Este' },
  { id: 'COR-03', nombre: 'Eje Metropolitano Sur' },
  { id: 'COR-04', nombre: 'Boulevard Universitario' },
  { id: 'COR-05', nombre: 'Corredor Financiero Oeste' },
] as const;

export type TipoEmergencia = 'AMBULANCIA' | 'BOMBEROS' | 'POLICIA';

export interface VehiculoSim {
  vehiculoId: string;
  tipo: 'BUS' | 'METRO';
  linea: string;
  corredorId: string;
  lat: number;
  lng: number;
  velocidadKmh: number;
  retrasoSegundos: number;
  retrasoObjetivoSegundos: number | null;
  ocupacionPorcentaje: number;
}

export interface RegistroNtcip {
  comandoId: string;
  semaforoId: string;
  bytes: number;
  resultado: 'ACEPTADO' | 'RECHAZADO' | 'SIN_ACUSE';
  motivo?: string;
  latenciaMs: number | null;
  recibidoEn: string;
}

export interface SimuladoresStatus {
  service: string;
  gps: {
    activo: boolean;
    ticks: number;
    ultimoTickEn: string | null;
    publicacionesFallidas: number;
    factorTiempo: number;
    corredoresHoraPico: string[];
  };
  flotaTotal: number;
  flota: VehiculoSim[];
  registroNtcip: RegistroNtcip[];
}

export interface EstadoSemaforo {
  semaforoId: string;
  interseccion: string;
  corredorId: string;
  modo: 'NORMAL' | 'PRIORIDAD_BUS' | 'PRIORIDAD_EMERGENCIA';
  fase: 'VERDE' | 'AMARILLO' | 'ROJO';
  prioridadHasta: string | null;
  comandosRecibidos: number;
  comandosRechazados: number;
}

export function fetchSimuladoresStatus() {
  return apiRequest<SimuladoresStatus>('/simuladores/status');
}

export function fetchSemaforosSim() {
  return apiRequest<EstadoSemaforo[]>('/simuladores/semaforos');
}

export function forzarRetraso(vehiculoId: string, retrasoMinutos: number) {
  return apiRequest<{ message: string }>('/simuladores/retraso', {
    method: 'POST',
    body: JSON.stringify({ vehiculoId, retrasoMinutos }),
  });
}

export function resetRetrasos() {
  return apiRequest<{ message: string }>('/simuladores/retraso/reset', { method: 'POST' });
}

export function dispararEmergencia(tipoEmergencia: TipoEmergencia, corredorId: string) {
  return apiRequest<{ message: string; event: { emergenciaId: string } }>(
    '/simuladores/emergencia',
    { method: 'POST', body: JSON.stringify({ tipoEmergencia, corredorId }) },
  );
}

export function cambiarHoraPico(corredorId: string, activo: boolean) {
  return apiRequest<{ message: string; corredoresHoraPico: string[] }>('/simuladores/hora-pico', {
    method: 'POST',
    body: JSON.stringify({ corredorId, activo }),
  });
}
