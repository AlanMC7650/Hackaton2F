import { apiRequest } from '../../shared/api/httpClient';

export interface CorridorKpi {
  corredorId: string;
  corredorNombre: string;
  zona: string;
  flujoVehicular: number;
  vehiculosUnicos: number;
  velocidadPromedioKmh: number;
  ocupacionPromedio: number;
  puntualidadPorcentaje: number;
  co2EvitadoGramos: number;
  congestionPromedio: number;
}

export interface SeriesPoint {
  bucket: string;
  flujoVehicular: number;
  puntualidadPorcentaje: number;
  ocupacionPromedio: number;
  co2EvitadoGramos: number;
  velocidadPromedioKmh: number;
}

export interface AnaliticaKpisResponse {
  actualizadoEn: string;
  granularity: 'minuto' | 'hora';
  vistaContinua: string;
  kpis: {
    flujoTotalEventos: number;
    indicePuntualidadPorcentaje: number;
    emisionesEvitadasGramos: number;
    emisionesEvitadasKg: number;
    ocupacionPromedioPorcentaje: number;
    metaReduccionCo2Porcentaje: number;
    avanceMetaReduccionPorcentaje: number;
  };
  eventosConsumidos: {
    total: number;
    viajesPagados: number;
    ingresosTotales: number;
    busesReenrutados: number;
    alertasCongestion: number;
    movilidadCompartida: number;
  };
  flujoPorCorredor: CorridorKpi[];
  serieTemporal: SeriesPoint[];
}

export function fetchAnaliticaKpis(granularity: 'minuto' | 'hora') {
  return apiRequest<AnaliticaKpisResponse>(
    `/analitica/kpis?granularity=${granularity}`,
  );
}
