import { apiRequest } from '../../shared/api/httpClient';

export interface LiveVehicle {
  vehiculoId: string;
  tipo: 'BUS' | 'METRO';
  linea: string;
  corredorId: string;
  lat: number;
  lng: number;
  velocidadActualKmh: number;
  velocidadUltimoMinKmh: number;
  proximaParadaId: string;
  distanciaMetros: number;
  etaSegundos: number;
  etaMinutos: number;
  horaLlegadaExacta: string;
  retrasoSegundos: number;
  retrasoMinutos: number;
  retrasado: boolean;
  ocupacionPorcentaje: number;
  registradoEn: string;
  calculoBasadoEn: string;
}

export interface ParadaTelemetrySummary {
  id: string;
  nombre: string;
  zona: string;
  lat: number;
  lng: number;
  vehiculosEnCamino: number;
}

export interface StopArrivalsResponse {
  parada: { id: string; nombre: string; zona: string; lat: number; lng: number };
  calculadoEn: string;
  metodo: string;
  totalProximasLlegadas: number;
  llegadas: LiveVehicle[];
}

export interface DelayAlertItem {
  id: string;
  vehiculoId: string;
  tramoId: string;
  linea: string;
  corredorId: string;
  retrasoMinutos: number;
  eventId: string;
  emitidoEn: string;
}

export interface CompactionInfo {
  hypertable: string;
  continuousAggregate: string;
  retentionWindow: string;
  totalPosicionesRaw: number;
  bucketsHorariosCompactados: number;
  politicasActivas: Array<{ procName: string; scheduleInterval: string }>;
}

export function fetchVehicles(params?: {
  tipo?: 'BUS' | 'METRO';
  soloRetrasados?: boolean;
}) {
  const qs = new URLSearchParams();
  if (params?.tipo) qs.set('tipo', params.tipo);
  if (params?.soloRetrasados) qs.set('soloRetrasados', 'true');
  const query = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<{ actualizadoEn: string; total: number; vehiculos: LiveVehicle[] }>(
    `/telemetria/vehiculos${query}`,
  );
}

export function fetchTelemetryStops() {
  return apiRequest<{ total: number; paradas: ParadaTelemetrySummary[] }>('/telemetria/paradas');
}

export function fetchArrivalsByStop(paradaId: string) {
  return apiRequest<StopArrivalsResponse>(`/telemetria/paradas/${encodeURIComponent(paradaId)}/llegadas`);
}

export function fetchDelayAlerts() {
  return apiRequest<{ total: number; alertas: DelayAlertItem[] }>('/telemetria/alertas-retraso');
}

export function fetchCompactionInfo() {
  return apiRequest<CompactionInfo>('/telemetria/compactacion');
}
