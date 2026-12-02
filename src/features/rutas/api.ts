import { apiRequest } from '../../shared/api/httpClient';

export type ModoTransporte = 'BUS' | 'METRO' | 'SCOOTER' | 'CAMINATA';
export type CriterioRuta = 'MAS_RAPIDA' | 'MAS_BARATA' | 'MENOS_CO2';

export interface ParadaNode {
  id: string;
  nombre: string;
  zona: string;
  lat: number;
  lng: number;
}

export interface TramoRuta {
  desdeId: string;
  desdeNombre: string;
  hastaId: string;
  hastaNombre: string;
  modo: ModoTransporte;
  linea: string;
  corredorId: string;
  tiempoMin: number;
  tiempoBaseMin: number;
  esperaTelemetriaMin: number;
  tiempoRealTelemetria: boolean;
  costo: number;
  co2Gramos: number;
  distanciaKm: number;
}

export interface OpcionRuta {
  criterio: CriterioRuta;
  etiqueta: string;
  tramos: TramoRuta[];
  modosUsados: ModoTransporte[];
  tiempoTotalMin: number;
  costoTotal: number;
  co2TotalGramos: number;
  co2AutoReferenciaGramos: number;
  co2EvitadoVsAutoGramos: number;
  porcentajeCo2Evitado: number;
  distanciaTotalKm: number;
  usaTelemetriaEnVivo: boolean;
}

export interface PlanificacionResponse {
  origen: ParadaNode;
  destino: ParadaNode;
  telemetriaEnVivoDisponible: boolean;
  calculadoEn: string;
  opciones: OpcionRuta[];
}

export function fetchParadas() {
  return apiRequest<{ total: number; paradas: ParadaNode[] }>('/rutas/paradas');
}

export function planificarRuta(origen: string, destino: string) {
  return apiRequest<PlanificacionResponse>('/rutas/planificar', {
    method: 'POST',
    body: JSON.stringify({ origen, destino }),
  });
}
