import { buildApiUrl, getAuthToken } from './httpClient';

export function createAuthorizedEventSource(path: string): EventSource {
  const token = getAuthToken();
  const base = buildApiUrl(path);
  const separator = base.includes('?') ? '&' : '?';
  const url = token ? `${base}${separator}token=${encodeURIComponent(token)}` : base;
  return new EventSource(url);
}
