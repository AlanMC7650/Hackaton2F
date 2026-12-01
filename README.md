# UrbanFlow Frontend (`Hackaton2F`)

SPA en **React + Vite + TypeScript** con design system empresarial minimalista (evolucionado de ARCA), soporte de tema claro/oscuro y menu dinamico por rol.

## Inicio rapido

```bash
cp .env.example .env
npm install
npm run dev
```

Abre `http://localhost:5173`. La SPA consume todos los microservicios exclusivamente a traves del API Gateway (`VITE_API_URL=http://localhost:3000/api`).

## Organizacion por Feature (cero conflictos entre integrantes)

| Carpeta | Ruta | HU | Resp. | Roles |
|---|---|---|---|---|
| `src/features/auth` | `/login` | HU-01 | I1 | Todos |
| `src/features/simuladores` | `/simuladores` | HU-02 | I1 | `OPERADOR` |
| `src/features/telemetria` | `/telemetria` | HU-03 | I2 | `CIUDADANO`, `CONDUCTOR`, `OPERADOR`, `ANALISTA` |
| `src/features/rutas` | `/rutas` | HU-04 | I2 | `CIUDADANO`, `OPERADOR` |
| `src/features/pagos` | `/pagos` | HU-05 | I3 | `CIUDADANO`, `OPERADOR` |
| `src/features/auditoria` | `/auditoria` | HU-06 | I3 | `AUDITOR` |
| `src/features/semaforos` | `/semaforos` | HU-07 | I4 | `OPERADOR` |
| `src/features/movilidad` | `/movilidad` | HU-08 | I4 | `CIUDADANO`, `OPERADOR` |
| `src/features/congestion` | `/congestion` | HU-09 | I5 | `OPERADOR`, `ANALISTA` |
| `src/features/notificaciones` | `/notificaciones` | HU-10 | I4 | `CIUDADANO`, `CONDUCTOR` |
| `src/features/analitica` | `/analitica` | HU-11 | I5 | `ANALISTA`, `OPERADOR` |
