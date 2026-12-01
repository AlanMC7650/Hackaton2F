import { apiRequest } from '../../shared/api/httpClient';

export interface ServiceStatusResponse {
  service?: string;
  hu?: string;
  owner?: string;
  status?: string;
  ready?: boolean;
  flotaTotal?: number;
  [key: string]: unknown;
}

export function fetchAnaliticaStatus() {
  return apiRequest<ServiceStatusResponse>('/analitica/status');
}
