# Gestor Multimedia (`boveda`) — v3

Plataforma web institucional de gestión de **Imágenes**, **Datasets Tabulares (Data Studio)**, **Documentos PDF**, **Formularios Dinámicos**, **Reportes Analíticos PDF**, **Data Chat RAG** y **Gobierno RBAC**, alineada **1:1** con `monolith-backend` v2.

## Stack Principal

- **React 19** + **TypeScript 7** + **Vite 8**
- **React Router v7** (subruta `/boveda` en desarrollo y producción)
- **TanStack Query v5** + **Zod v4** (validación de contratos v2 en runtime)
- **Radix UI** + CSS Modules ("Archivo Editorial")
- **Vitest 5** + **Testing Library** + **Oxlint** (`jsx-a11y`, `react/exhaustive-deps`)

## Inicio Rápido

1. Copiar variables de entorno:
   ```bash
   cp .env.example .env
   ```
   Valores por defecto en `.env.example`:
   - `VITE_API_BASE_URL=http://localhost:8080`
   - `VITE_BASE_PATH=/boveda/`
2. Instalar dependencias y levantar en desarrollo:
   ```bash
   npm install
   npm run dev
   ```
   Abrir `http://localhost:5173/boveda/` (las peticiones a `/boveda` sin barra final redirigen automáticamente a `/boveda/`).

## Scripts de Calidad y Verificación

| Comando | Descripción |
| :--- | :--- |
| `npm run dev` | Servidor Vite 8 en `/boveda/` (puerto `5173`) |
| `npm run build` | Type-check (`tsc -b`) + bundle de producción con base `/boveda/` |
| `npm run preview` | Vista previa local del build en `/boveda/` |
| `npm run lint` | Linter `oxlint` con reglas React, TypeScript y `jsx-a11y` |
| `npm test` | Suite unitaria, de integración UI y fronteras arquitectónicas |
| `npm run test:contract` | Pruebas de contrato en vivo contra `monolith-backend` v2 (`DB_DRIVER=memory`) |
| `npm run typecheck:tests` | Verificación estricta de TypeScript sobre `src/` y `tests/` |

## Seguridad de Sesión

- Política **Zero-Secret**: nunca se almacenan contraseñas ni `refreshToken` en `localStorage` ni `sessionStorage`.
- El `accessToken` JWT (15 min) reside exclusivamente en `sessionStorage` (`boveda_session_v3`).
- Ante `401 SESSION_REVOKED` o cambio de contraseña (`PATCH /api/v1/auth/password`), la sesión se cierra de forma inmediata.

## Despliegue en Producción (Apache2 / Nginx / Docker)

- Guía completa para Apache2 bajo HTTP (`http://divulgacion.ine.gob.ve/boveda` + proxy `/api/v1`): ver [docs/deployment-apache2.md](docs/deployment-apache2.md).
- Contenedor multi-stage listo para subruta `/boveda/`: ver [Dockerfile](Dockerfile) y [nginx.conf](nginx.conf).
