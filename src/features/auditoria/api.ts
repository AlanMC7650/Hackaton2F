import { apiRequest, buildApiUrl, getAuthToken } from '../../shared/api/httpClient';

export const tipos = ['bus.reenrutado', 'tarifa.cambiada'] as const;
type TipoEvento = (typeof tipos)[number];

export interface Filtros {
  tipo: '' | TipoEvento;
  trimestre: string;
  desde: string;
  hasta: string;
}

export interface Registro {
  secuencia: string;
  evento_id: string;
  tipo: TipoEvento;
  fecha: string;
  origen: string;
  actor: string;
  evento: Record<string, unknown>;
  hash_anterior: string;
  hash: string;
}

export interface Integridad {
  valida: boolean;
  comprobados: number;
  rupturaEn: string | null;
}

function query(filtros: Filtros) {
  return new URLSearchParams(Object.entries(filtros).filter(([, valor]) => valor !== '')).toString();
}

export const fetchRegistros = (filtros: Filtros) => apiRequest<Registro[]>('/auditoria/registros?' + query(filtros));
export const verificar = () => apiRequest<Integridad>('/auditoria/integridad');

export async function exportar(filtros: Filtros) {
  const token = getAuthToken();
  const response = await fetch(buildApiUrl('/auditoria/exportar?' + query(filtros)), {
    headers: token ? { Authorization: 'Bearer ' + token } : {},
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message ?? 'No se pudo descargar el CSV');
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = 'urbanflow-auditoria.csv';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
