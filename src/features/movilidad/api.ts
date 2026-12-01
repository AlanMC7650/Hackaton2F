import { apiRequest } from '../../shared/api/httpClient';

export type TipoVehiculo = 'SCOOTER' | 'BICICLETA';
export type EstadoVehiculo = 'DISPONIBLE' | 'RESERVADO' | 'EN_USO' | 'DANADO';
export type EstadoReserva = 'ACTIVA' | 'DESBLOQUEADA' | 'EXPIRADA' | 'FINALIZADA' | 'CANCELADA';
export type TipoDanio = 'FRENOS' | 'BATERIA' | 'RUEDA' | 'CANDADO_IOT' | 'ESTRUCTURA' | 'OTRO';
export type SeveridadDanio = 'BAJA' | 'MEDIA' | 'ALTA';

export interface VehiculoCompartidoItem {
  id: string;
  tipo: TipoVehiculo;
  proveedor: string;
  zona: string;
  lat: number;
  lng: number;
  bateriaPorcentaje: number;
  tarifaMinuto: number;
  estado: EstadoVehiculo;
}

export interface ReservaItem {
  id: string;
  vehiculoId: string;
  ciudadanoId: string;
  estado: EstadoReserva;
  expiraEn: string;
  desbloqueadoEn: string | null;
  finalizadoEn: string | null;
  codigoProveedor: string | null;
  ultimoErrorDesbloqueo: string | null;
  creadoEn: string;
  vehiculo?: VehiculoCompartidoItem;
}

export interface ReporteDanioItem {
  id: string;
  vehiculoId: string;
  ciudadanoId: string;
  tipoDanio: TipoDanio;
  severidad: SeveridadDanio;
  descripcion: string;
  creadoEn: string;
  vehiculo?: VehiculoCompartidoItem;
}

export interface VehiculosListResponse {
  resumen: {
    total: number;
    disponibles: number;
    reservados: number;
    enUso: number;
    danados: number;
    scooters: number;
    bicicletas: number;
  };
  vehiculos: VehiculoCompartidoItem[];
}

export function fetchVehiculos(params?: {
  tipo?: TipoVehiculo;
  zona?: string;
  soloDisponibles?: boolean;
}) {
  const qs = new URLSearchParams();
  if (params?.tipo) qs.set('tipo', params.tipo);
  if (params?.zona) qs.set('zona', params.zona);
  if (params?.soloDisponibles) qs.set('soloDisponibles', 'true');
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<VehiculosListResponse>(`/movilidad/vehiculos${suffix}`);
}

export function fetchReservas() {
  return apiRequest<{ total: number; reservas: ReservaItem[] }>('/movilidad/reservas');
}

export function fetchReportesDanio() {
  return apiRequest<{ total: number; reportes: ReporteDanioItem[] }>('/movilidad/reportes-danio');
}

export function crearReserva(vehiculoId: string) {
  return apiRequest<{ message: string; reserva: ReservaItem }>('/movilidad/reservas', {
    method: 'POST',
    body: JSON.stringify({ vehiculoId }),
  });
}

export function desbloquearReserva(reservaId: string, forzarFalla = false) {
  return apiRequest<{
    message: string;
    codigoProveedor: string | null;
    reserva: ReservaItem;
  }>(`/movilidad/reservas/${encodeURIComponent(reservaId)}/desbloquear`, {
    method: 'POST',
    body: JSON.stringify({ forzarFalla }),
  });
}

export function finalizarReserva(reservaId: string) {
  return apiRequest<{ message: string; reserva: ReservaItem }>(
    `/movilidad/reservas/${encodeURIComponent(reservaId)}/finalizar`,
    { method: 'POST' },
  );
}

export function cancelarReserva(reservaId: string) {
  return apiRequest<{ message: string; reserva: ReservaItem }>(
    `/movilidad/reservas/${encodeURIComponent(reservaId)}/cancelar`,
    { method: 'POST' },
  );
}

export function reportarDanioVehiculo(
  vehiculoId: string,
  body: { tipoDanio: TipoDanio; severidad: SeveridadDanio; descripcion: string },
) {
  return apiRequest<{
    message: string;
    reporte: ReporteDanioItem;
    vehiculo: VehiculoCompartidoItem;
  }>(`/movilidad/vehiculos/${encodeURIComponent(vehiculoId)}/reportes-danio`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function repararVehiculo(vehiculoId: string) {
  return apiRequest<{ message: string; vehiculo: VehiculoCompartidoItem }>(
    `/movilidad/vehiculos/${encodeURIComponent(vehiculoId)}/reparar`,
    { method: 'POST' },
  );
}
