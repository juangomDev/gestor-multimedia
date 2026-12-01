# AGENTS.md — Gestor Multimedia v3 (`boveda`)

Guía operativa y de gobierno arquitectónico para agentes de IA y desarrolladores que trabajen en `gestor-multimedia`.

## 1. Identidad y Arquitectura

`gestor-multimedia` es una SPA React 19 + TypeScript 7 + Vite 8 + React Router v7 + TanStack Query v5 alineada **1:1** con `monolith-backend` v2.

### Capas y Fronteras Modulares
- **`src/core/`** (capa pura de dominio/infraestructura — **0 imports de React, `features/`, `components/` o `context/`**):
  - `src/core/config/`: resolución normalizada de `VITE_BASE_PATH` (`/boveda/`) y `VITE_API_BASE_URL` (sin recortar nunca `/api/v1`).
  - `src/core/auth/`: `sessionStore.ts` (única fuente de verdad para `accessToken` en `sessionStorage`, `apiBaseUrl` en `localStorage`, limpieza de claves heredadas).
  - `src/core/contracts/`: validadores **Zod** en runtime (`mediaContracts.ts`, `workflowContracts.ts`, `v2Contracts.ts`) para contratos v2 (`GET /health`, `POST /*/bulk-*`, `columnsMeta`, `shares + aiManagerTarget`, `PDF ?format=text`, `dispatch`, `chat/ask`, `notifications`).
  - `src/core/policies/`: espejos 1:1 de las políticas RBAC del backend (`folderAccessPolicy.ts`, `formAccessPolicy.ts`, `userRolePolicy.ts`).
  - `src/core/http/`: helpers de parseo Zod con contexto (`zodParse.ts`).
- **`src/services/`**: clientes HTTP sobre `apiClient.ts` y `notificationsStream.ts`.
- **`src/queries/`**: hooks de TanStack Query v5 con invalidación coordinada (`queryKeys.ts`).
- **`src/features/`**: módulos de pantalla (`auth`, `shell`, `explorer`, `images`, `data-studio`, `pdfs`, `forms`, `reports`, `chat`, `notifications`, `team`, `admin`).
- **`src/components/ui/`**: primitivas editoriales accesibles (`Button.tsx`, `buttonClasses.ts`, `Dialog.tsx`, `ProblemAlert.tsx`, etc.).

## 2. Reglas Innegociables

1. **Seguridad Zero-Secret (HTTP/HTTPS):**
   - **PROHIBIDO** guardar contraseñas, `refreshToken` o secretos en `localStorage` o `sessionStorage`.
   - `accessToken` (JWT 15 min) reside **exclusivamente en `sessionStorage`** (`boveda_session_v3`).
   - En despliegue HTTP (`http://divulgacion.ine.gob.ve/boveda`), la sesión expira limpiamente al vencer el token (15 min) o ante `401 SESSION_REVOKED` / cambio de contraseña (`PATCH /api/v1/auth/password`).
2. **Subruta `/boveda` y Prefijo `/api/v1`:**
   - La app se sirve bajo `VITE_BASE_PATH=/boveda/` en desarrollo y producción.
   - `routerBase.ts` normaliza `basename="/boveda"` (sin barra final para React Router v7) y `vite.config.ts` redirige `/boveda` -> `/boveda/`.
   - **NUNCA** recortar `/api/v1` en `cleanBaseUrl` ni `setApiBaseUrl` (producción monta el backend en `/api/v1`).
3. **Límite estricto `<= 300` LOC:**
   - Ningún archivo manual de producción en `src/` puede superar las **300 líneas**. Verificado automáticamente en `tests/architecture/boundaries.test.ts`.
4. **Accesibilidad HTML5 & A11y:**
   - **PROHIBIDO** anidar `<Link><Button>` o `<a><Button>`. Usa `className={buttonClasses(...)}` de `src/components/ui/buttonClasses.ts`.
   - Mantener `npm run lint` (`oxlint` con `jsx-a11y` y `react/exhaustive-deps`) en **0 warnings / 0 errors**.
5. **Políticas RBAC 1:1:**
   - Toda verificación de permisos en UI debe delegar a `src/core/policies/` (ej. solo `CONTAINER` admite subcarpetas, solo `isSystem` es inmutable, solo dueño `MANAGER` del árbol o `ADMIN` elimina formularios/entradas).

## 3. Verificación Obligatoria Antes de Cerrar Cambios

```bash
npm run lint
npm test
npm run test:contract
npm run typecheck:tests
npm run build
```

Ver también las reglas específicas en `.agents/rules/`.
