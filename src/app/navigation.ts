import {
  Activity,
  BarChart3,
  Bell,
  Bike,
  CreditCard,
  Map,
  Radio,
  ShieldCheck,
  TrafficCone,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { UserRole } from '../shared/types/auth';

export interface NavItem {
  path: string;
  label: string;
  hu: string;
  roles: UserRole[];
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  {
    path: '/rutas',
    label: 'Planificador Multimodal',
    hu: 'HU-04',
    roles: ['CIUDADANO', 'OPERADOR'],
    icon: Map,
  },
  {
    path: '/telemetria',
    label: 'Rastreo en Tiempo Real',
    hu: 'HU-03',
    roles: ['CIUDADANO', 'CONDUCTOR', 'OPERADOR', 'ANALISTA'],
    icon: Radio,
  },
  {
    path: '/pagos',
    label: 'Monedero y Pagos',
    hu: 'HU-05',
    roles: ['CIUDADANO', 'OPERADOR'],
    icon: CreditCard,
  },
  {
    path: '/movilidad',
    label: 'Scooters y Bicicletas',
    hu: 'HU-08',
    roles: ['CIUDADANO', 'OPERADOR'],
    icon: Bike,
  },
  {
    path: '/notificaciones',
    label: 'Alertas y Viaje Activo',
    hu: 'HU-10',
    roles: ['CIUDADANO', 'CONDUCTOR'],
    icon: Bell,
  },
  {
    path: '/semaforos',
    label: 'Centro Semaforico NTCIP',
    hu: 'HU-07',
    roles: ['OPERADOR'],
    icon: TrafficCone,
  },
  {
    path: '/congestion',
    label: 'Congestion y Desvios',
    hu: 'HU-09',
    roles: ['OPERADOR', 'ANALISTA'],
    icon: Activity,
  },
  {
    path: '/analitica',
    label: 'Panel KPIs Alcaldia',
    hu: 'HU-11',
    roles: ['ANALISTA', 'OPERADOR'],
    icon: BarChart3,
  },
  {
    path: '/auditoria',
    label: 'Auditoria Regulatoria',
    hu: 'HU-06',
    roles: ['AUDITOR'],
    icon: ShieldCheck,
  },
  {
    path: '/simuladores',
    label: 'Simuladores Demo',
    hu: 'HU-02',
    roles: ['OPERADOR'],
    icon: Zap,
  },
];

export function getDefaultRouteForRole(role: UserRole): string {
  const first = NAV_ITEMS.find((item) => item.roles.includes(role));
  return first ? first.path : '/telemetria';
}
