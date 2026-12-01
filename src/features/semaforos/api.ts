import { apiRequest } from '../../shared/api/httpClient';

export type FaseSemaforo = 'VERDE' | 'AMARILLO' | 'ROJO';
export type ModoPrioridadSemaforo = 'NORMAL' | 'BUS_RETRASADO' | 'EMERGENCIA';
export type PrioridadComando = 'EMERGENCIA' | 'BUS_RETRASADO';
export type EstadoComando = 'ENVIADO' | 'ACEPTADO' | 'RECHAZADO' | 'FALLIDO';

export interface SemaforoItem {
  id: string;
  nombre: string;
  corredorId: string;
  paradaId: string | null;
  lat: number;
  lng: number;
  faseActual: FaseSemaforo;
  modoPrioridad: ModoPrioridadSemaforo;
  prioridadHasta: string | null;
  ultimoComandoId: string | null;
  actualizadoEn: string;
}

export interface ComandoSemaforoItem {
  id: string;
  codigoCorto: string;
  semaforoId: string;
  corredorId: string;
  prioridad: PrioridadComando;
  accion: 'EXTENDER_VERDE' | 'CAMBIO_INMEDIATO_VERDE';
  duracionSegundos: number;
  origenTipo: string;
  payloadCompacto: string;
  bytes: number;
  estado: EstadoComando;
  motivoAcuse: string | null;
  bytesRecibidos: number | null;
  enviadoEn: string;
  acuseRecibidoEn: string | null;
  semaforo?: SemaforoItem;
}

export interface SemaforosResponse {
  resumen: {
    total: number;
    normal: number;
    busRetrasado: number;
    emergencia: number;
    comandosPorEstado: Record<EstadoComando, number>;
    ntcipMaxBytes: number;
    ackTimeoutMs: number;
  };
  semaforos: SemaforoItem[];
}

export interface ComandosResponse {
  total: number;
  ntcipMaxBytes: number;
  ackTimeoutMs: number;
  comandos: ComandoSemaforoItem[];
}

export function fetchSemaforos(params?: {
  corredorId?: string;
  modoPrioridad?: ModoPrioridadSemaforo;
}) {
  const qs = new URLSearchParams();
  if (params?.corredorId) qs.set('corredorId', params.corredorId);
  if (params?.modoPrioridad) qs.set('modoPrioridad', params.modoPrioridad);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<SemaforosResponse>(`/semaforos/semaforos${suffix}`);
}

export function fetchComandosSemaforo(params?: {
  corredorId?: string;
  prioridad?: PrioridadComando;
  estado?: EstadoComando;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.corredorId) qs.set('corredorId', params.corredorId);
  if (params?.prioridad) qs.set('prioridad', params.prioridad);
  if (params?.estado) qs.set('estado', params.estado);
  if (params?.limit) qs.set('limit', String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<ComandosResponse>(`/semaforos/comandos${suffix}`);
}

export function dispatchManualPriority(body: {
  semaforoId?: string;
  corredorId?: string;
  prioridad: PrioridadComando;
  duracionSegundos?: number;
}) {
  return apiRequest<{
    message: string;
    enviados: ComandoSemaforoItem[];
    omitidosPorPrioridad: Array<{ semaforoId: string; motivo: string }>;
  }>('/semaforos/comandos/manual', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function normalizarSemaforo(semaforoId: string) {
  return apiRequest<{ message: string; semaforo: SemaforoItem }>(
    `/semaforos/semaforos/${encodeURIComponent(semaforoId)}/normalizar`,
    { method: 'POST' },
  );
}
