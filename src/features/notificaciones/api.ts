import { apiRequest } from '../../shared/api/httpClient';
import { createAuthorizedEventSource } from '../../shared/api/sseClient';

export interface ViajeActivoItem {
  id: string;
  ciudadanoId: string;
  rolUsuario: string;
  linea: string;
  corredorId: string;
  vehiculoId: string | null;
  zonaOrigen: string;
  zonaActual: string;
  estado: 'ACTIVO' | 'FINALIZADO';
  ubicacionesEliminadasCount: number;
  iniciadoEn: string;
  finalizadoEn: string | null;
}

export interface NotificacionItem {
  id: string;
  viajeId: string | null;
  destinatarioId: string;
  tipo: 'BUS_REENRUTADO' | 'CONGESTION_PREVISTA' | 'SISTEMA';
  severidad: 'INFO' | 'MEDIA' | 'ALTA' | 'CRITICA';
  corredorId: string;
  linea: string | null;
  titulo: string;
  mensaje: string;
  alternativaSugerida: string | null;
  leida: boolean;
  creadoEn: string;
}

export interface ZonaAnonimizadaItem {
  id: string;
  zona: string;
  ventanaHora: string;
  conteoPrivado: number;
  epsilon: number;
  actualizadoEn: string;
}

export function connectNotificacionesSse(): EventSource {
  return createAuthorizedEventSource('/notificaciones/stream');
}

export function fetchViajeActivo() {
  return apiRequest<{
    viaje: ViajeActivoItem | null;
    ubicacionesTemporalesCount: number;
  }>('/notificaciones/viajes/activo');
}

export function iniciarViaje(body: {
  linea: string;
  corredorId: string;
  zonaOrigen: string;
  vehiculoId?: string;
  lat?: number;
  lng?: number;
}) {
  return apiRequest<{
    message: string;
    viaje: ViajeActivoItem;
    ubicacionesTemporalesCount: number;
  }>('/notificaciones/viajes/iniciar', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function registrarUbicacionViaje(
  viajeId: string,
  body: { lat: number; lng: number; zona: string },
) {
  return apiRequest<{
    message: string;
    ubicacionId: string;
    zona: string;
    totalUbicacionesViaje: number;
  }>(`/notificaciones/viajes/${encodeURIComponent(viajeId)}/ubicacion`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function finalizarViaje(viajeId: string) {
  return apiRequest<{
    message: string;
    viaje: ViajeActivoItem;
    ubicacionesExactasEliminadas: number;
    zonasAgregadas: Array<{
      zona: string;
      ventanaHora: string;
      conteoPrivado: number;
      epsilon: number;
    }>;
  }>(`/notificaciones/viajes/${encodeURIComponent(viajeId)}/finalizar`, {
    method: 'POST',
  });
}

export function fetchNotificaciones(limit = 40) {
  return apiRequest<{
    total: number;
    noLeidas: number;
    notificaciones: NotificacionItem[];
  }>(`/notificaciones/notificaciones?limit=${limit}`);
}

export function marcarNotificacionLeida(id: string) {
  return apiRequest<{ notificacion: NotificacionItem }>(
    `/notificaciones/notificaciones/${encodeURIComponent(id)}/leer`,
    { method: 'PATCH' },
  );
}

export function fetchZonasAnonimizadas() {
  return apiRequest<{
    epsilon: number;
    notaPrivacidad: string;
    zonas: ZonaAnonimizadaItem[];
  }>('/notificaciones/privacidad/zonas');
}

export function simularEventoKafka(body: {
  tipo: 'BUS_REENRUTADO' | 'CONGESTION_PREVISTA';
  corredorId: string;
  linea: string;
  vehiculoId?: string;
  severidad?: 'MEDIA' | 'ALTA' | 'CRITICA';
  motivo?: string;
}) {
  return apiRequest<{ message: string; topic: string }>('/notificaciones/eventos/simular', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}
