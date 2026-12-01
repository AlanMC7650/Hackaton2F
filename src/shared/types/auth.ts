export type UserRole =
  | 'CIUDADANO'
  | 'CONDUCTOR'
  | 'OPERADOR'
  | 'ANALISTA'
  | 'AUDITOR';

export interface AuthUser {
  id: string;
  email: string;
  nombre: string;
  rol: UserRole;
  vehiculoAsignadoId?: string;
}

export interface ApiErrorEnvelope {
  code: string;
  message: string;
  details?: unknown;
}
