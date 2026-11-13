## Tocador web (carpeta y slug: BeautyAppWeb)

Versión PWA del Tocador (la APK está en `G:\_Source\BeautyApp`). Mismos datos que la APK a través de
Cloudflare D1. Código y textos de la UI en español. Estilo "Tocador" siempre claro (baya `#9E2B5B`
sobre porcelana `#FCF6F7`; títulos Bodoni Moda cursiva, textos Jost).

Stack: React + Vite + TS, Cloudflare Pages + Pages Functions + D1 (todo gratis, sin tarjeta: nada de R2).

Arquitectura DDD:
- `src/domain/`, `src/application/` — **copiados de la APK** (TypeScript puro). Si se cambia una regla
  de negocio, cambiarla en los dos repos. Tests con vitest (`globals`, `vi.fn` en vez de `jest.fn`).
- `server/` — lógica de la API, sin dependencias de Workers, probada con `server/d1-de-prueba.ts` (sql.js
  con las migraciones aplicadas y `batch` transaccional como D1).
  - `tablas.ts`: formato de las filas = columnas del SQLite v8 de la APK (snake_case, fechas `AAAA-MM-DD`,
    JSON en texto) + `actualizado` (ms del dispositivo) + `borrado`.
  - `sincronizacion.ts`: `POST /api/sync {desde, cambios}` → aplica (gana el `actualizado` mayor) y
    devuelve lo cambiado con `version > desde`, todo en un `batch` (transacción). Cada petición con
    escrituras incrementa `contador` y sus filas comparten esa versión. Paginado: si `quedan`, volver a
    llamar con `hasta`. Máx. 500 cambios por petición.
  - `fotos.ts`: `GET/PUT/DELETE /api/fotos/:nombre` (BLOB en D1, ≤ 1 MB, el nombre nunca cambia de contenido).
  - `acceso.ts`: comprueba el JWT de Cloudflare Access (`Cf-Access-Jwt-Assertion`) con
    `ACCESS_TEAM_DOMAIN` y `ACCESS_AUD`; sin ellos niega todo. En local, `.dev.vars` lleva `ACCESS_DESACTIVADO=1`.
- `functions/api/` — rutas finas sobre `server/`. `_middleware.ts` aplica el control de acceso.
- `migrations/` — D1 (`npm run db:migrar:local` / `npm run db:migrar`). Sin claves foráneas a propósito.

Cómo arrancarla y publicarla: ver `CHULETA.md`.

Antes de dar algo por terminado: `npm test`, `npm run typecheck`, `npm run lint`.
