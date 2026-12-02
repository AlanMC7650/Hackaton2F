import { apiRequest } from '../../shared/api/httpClient';

export type TipoVehiculoCompartido = 'SCOOTER' | 'BICICLETA';
export type EstadoVehiculoCompartido = 'DISPONIBLE' | 'RESERVADO' | 'EN_USO' | 'DANADO';

export interface VehiculoCompartido {
  id: string;
  codigo: string;
  tipo: TipoVehiculoCompartido;
  proveedor: string;
  estado: EstadoVehiculoCompartido;
  bateriaPorcentaje: number;
  zona: string;
  lat: number;
  lng: number;
  tarifaDesbloqueo: number;
  tarifaPorMinuto: number;
  reservadoPor: string | null;
  reservaExpiraEn: string | null;
  reporteDanio: string | null;
}

export interface ServiceStatusResponse {
  service: string;
  hu: string;
  owner: string;
  mvp: string;
  status?: string;
  ready?: boolean;
  resumenFlota?: {
    total: number;
    disponibles: number;
    reservados: number;
    enUso: number;
    danados: number;
  };
}

export interface AccionVehiculoResponse {
  mensaje: string;
  codigoDesbloqueo?: string;
  proveedorRespuesta?: string;
  kafkaPublicado?: boolean;
  vehiculo: VehiculoCompartido;
}

export async function fetchMovilidadStatus(): Promise<ServiceStatusResponse> {
  return apiRequest<ServiceStatusResponse>('/movilidad/status');
}

export async function fetchVehiculos(params?: {
  tipo?: string;
  estado?: string;
}): Promise<{ total: number; items: VehiculoCompartido[] }> {
  const query = new URLSearchParams();
  if (params?.tipo) query.set('tipo', params.tipo);
  if (params?.estado) query.set('estado', params.estado);
  const qs = query.toString();
  return apiRequest<{ total: number; items: VehiculoCompartido[] }>(
    `/movilidad/vehiculos${qs ? `?${qs}` : ''}`,
  );
}

export async function reservarVehiculo(
  id: string,
  minutosReserva = 10,
): Promise<AccionVehiculoResponse> {
  return apiRequest<AccionVehiculoResponse>(`/movilidad/vehiculos/${id}/reservar`, {
    method: 'POST',
    body: JSON.stringify({ minutosReserva }),
  });
}

export async function desbloquearVehiculo(id: string): Promise<AccionVehiculoResponse> {
  return apiRequest<AccionVehiculoResponse>(`/movilidad/vehiculos/${id}/desbloquear`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function finalizarViajeVehiculo(
  id: string,
  zonaDestino?: string,
): Promise<AccionVehiculoResponse> {
  return apiRequest<AccionVehiculoResponse>(`/movilidad/vehiculos/${id}/finalizar`, {
    method: 'POST',
    body: JSON.stringify({ zonaDestino }),
  });
}

export async function reportarDanioVehiculo(
  id: string,
  categoria: 'FRENOS' | 'BATERIA' | 'RUEDA' | 'MANILLAR' | 'OTRO',
  descripcion: string,
): Promise<AccionVehiculoResponse> {
  return apiRequest<AccionVehiculoResponse>(`/movilidad/vehiculos/${id}/danios`, {
    method: 'POST',
    body: JSON.stringify({ categoria, descripcion }),
  });
}

export async function repararVehiculo(id: string): Promise<AccionVehiculoResponse> {
  return apiRequest<AccionVehiculoResponse>(`/movilidad/vehiculos/${id}/reparar`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}
