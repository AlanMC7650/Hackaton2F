import { apiRequest } from '../../shared/api/httpClient';

export interface PrediccionItem {
  id: string;
  calculadoEn: string;
  corredorId: string;
  corredorNombre: string;
  horizonteMinutos: number;
  indiceCongestionPrevisto: number;
  velocidadActualKmh: number;
  velocidadHistoricaKmh: number;
  severidad: 'BAJA' | 'MEDIA' | 'ALTA' | 'CRITICA';
  alertaPublicada: boolean;
}

export interface ReenrutamientoItem {
  id: string;
  publicadoEn: string;
  eventId: string;
  vehiculoId: string;
  linea: string;
  conductorId: string | null;
  corredorOrigenId: string;
  rutaOriginal: string[];
  rutaNueva: string[];
  motivo: string;
  detectadoEn: string;
  latenciaMs: number;
  actor: string;
}

export interface PrediccionesResponse {
  actualizadoEn: string;
  fuenteHistorico: 'MINIO_DATALAKE' | 'FALLBACK_LOCAL';
  horizonteMinutos: number;
  umbralAlerta: number;
  actuales: PrediccionItem[];
  historial: PrediccionItem[];
}

export interface ReenrutamientosResponse {
  actualizadoEn: string;
  slaObjetivoMs: number;
  estadisticasLatencia: {
    total: number;
    promedioMs: number;
    maxMs: number;
    porcentajeBajo10s: number;
  };
  total: number;
  reenrutamientos: ReenrutamientoItem[];
}

export function fetchPredicciones() {
  return apiRequest<PrediccionesResponse>('/congestion/predicciones');
}

export function fetchReenrutamientos() {
  return apiRequest<ReenrutamientosResponse>('/congestion/reenrutamientos');
}

export function triggerPredictionCycle() {
  return apiRequest<{
    calculadoEn: string;
    alertasPublicadas: number;
    reenrutamientosDisparados: number;
  }>('/congestion/predecir', { method: 'POST' });
}

export function triggerManualReroute(payload: {
  vehiculoId: string;
  linea: string;
  corredorId: string;
  motivo: string;
}) {
  return apiRequest<{
    message: string;
    cumpleSla10s: boolean;
    reenrutamiento: ReenrutamientoItem;
  }>('/congestion/reenrutar', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
