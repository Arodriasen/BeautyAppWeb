# Chuleta: Tocador web

Todos los comandos en PowerShell, desde la carpeta del proyecto:

```powershell
cd G:\_Source\BeautyAppWeb
```

La primera vez (o si cambia `package.json`): `npm install`

## Probarla en el PC

**Lo más fácil:** doble clic en **`arrancar.bat`**. Compila, prepara la base de datos de pruebas, abre una ventana con el
servidor y el navegador en http://127.0.0.1:8790 (la app completa, con su API). Para pararlo, cierra la ventana
"Tocador web - servidor" (o `Ctrl+C` en ella).

**A mano**, lo mismo:

```powershell
npm run build              # compila la web en dist\
npm run db:migrar:local    # crea/actualiza las tablas de la base de pruebas (no hace nada si ya están)
npm run dev:api            # sirve la web + /api en http://127.0.0.1:8790  (Ctrl+C para parar)
```

Tras cambiar código hay que repetir `npm run build` y reiniciar `npm run dev:api`.

**Con recarga automática** (para tocar pantallas): deja `npm run dev:api` en una terminal y en otra:

```powershell
npm run dev                # http://localhost:5173 — se recarga al guardar; /api va al 8790
```

En local no hay Cloudflare Access: `.dev.vars` lleva `ACCESS_DESACTIVADO=1`.

### Desde el móvil, en la misma wifi

Con `npm run dev` en marcha, abre en el móvil `http://<IP-del-PC>:5173` (la IP la dice Vite al arrancar, "Network").
Ojo: por `http` el navegador no deja usar la cámara en directo; el escáner funciona con "Hacerle una foto al código".
La cámara en directo funciona ya publicada (https).

### Base de datos de pruebas

Vive en `.wrangler\state` (solo en el PC, nada que ver con la de Cloudflare). Para empezar de cero:

```powershell
Remove-Item -Recurse -Force .wrangler\state\v3\d1
npm run db:migrar:local
```

En el navegador, los datos también se guardan en IndexedDB: para vaciarlos, F12 → Application → Storage → "Clear site data".

## Antes de dar algo por bueno

```powershell
npm test                   # tests (dominio, servidor y sincronización entre dos dispositivos)
npm run typecheck          # tipos de la web, el servidor y las Functions
npm run lint
```

## Publicarla en Cloudflare (la primera vez)

Necesita tu cuenta de Cloudflare, así que estos los lanzas tú.

```powershell
npx wrangler login                     # abre el navegador para entrar en Cloudflare
npx wrangler d1 create tocador         # crea la base de datos; copia el "database_id" que imprime
```

1. Pega ese `database_id` en `wrangler.toml` (donde pone `PENDIENTE`).
2. Crea las tablas y el proyecto, y publica:

```powershell
npm run db:migrar                                                       # tablas en la D1 de Cloudflare
npx wrangler pages project create beautyappweb --production-branch main
npm run deploy                                                          # compila y publica
```

Queda en **https://beautyappweb.pages.dev** — de momento la API responde "Sin acceso" a todo hasta configurar Access
(es a propósito: sin Access configurado no deja pasar a nadie).

### Proteger con Cloudflare Access (entrar con un código por email)

`pages.dev` no es un dominio tuyo, así que no vale "Add an application" de Zero Trust: se hace desde el proyecto
(requiere haber hecho ya el primer `npm run deploy`).

**A. Activar la protección**

1. https://dash.cloudflare.com → **Workers & Pages** → **beautyappweb**.
2. **Settings → General → Enable access policy**. La primera vez pide nombre de equipo y plan: **Free** (puede pedir
   tarjeta, pero no cobra). Esto protege solo las vistas previas.
3. Pulsa **Manage** en esa política → se abre Zero Trust en **Access → Applications** → tu proyecto → **Configure**.
4. En **Public hostname**, campo **Subdomain**: borra el `*`. Cambia el **Application name** (p. ej. `Tocador`, si no da
   error) → **Save**. Ya protege `beautyappweb.pages.dev`.
5. Vuelve a **Workers & Pages → beautyappweb → Settings → General → Enable access policy** para volver a proteger las
   vistas previas. Quedan dos aplicaciones en Access.

**B. En la aplicación `Tocador`** (la que no tiene `*`)

- **Policies:** edita la que se creó y añade una regla **Emails** con tu correo y el de ella.
- **Login methods / Authentication:** marca **One-time PIN** (código por email).
- **Session Duration:** **1 month**.

**C. Los dos datos para la API**

- **Application Audience (AUD) Tag:** en la ficha de la aplicación `Tocador` (no el de las vistas previas).
- **Team domain:** Zero Trust → **Settings** (nombre del equipo) → `https://<equipo>.cloudflareaccess.com`.

(Los nombres de los menús de B y C pueden variar: Cloudflare cambia el panel a menudo.)

Y dáselos a la API (te los pide por teclado) y vuelve a publicar:

```powershell
npx wrangler pages secret put ACCESS_TEAM_DOMAIN --project-name beautyappweb   # https://<equipo>.cloudflareaccess.com
npx wrangler pages secret put ACCESS_AUD --project-name beautyappweb           # el AUD Tag
npm run deploy
```

### Instalarla en el iPhone

Safari → https://beautyappweb.pages.dev → entra con el código del email → Compartir → **Añadir a pantalla de inicio**.

## Publicar cambios (después)

```powershell
npm run deploy
```

Si se añade una migración nueva en `migrations\`: antes `npm run db:migrar`.

## Mantenimiento

```powershell
npx wrangler pages deployment tail --project-name beautyappweb   # ver en directo los errores de la API publicada
npx wrangler d1 export tocador --remote --output copia-tocador.sql  # copia de seguridad completa (fotos incluidas)
npx wrangler d1 info tocador                                       # tamaño de la base (el plan gratis da 5 GB)
npx wrangler d1 time-travel info tocador                           # D1 guarda 30 días de historia...
npx wrangler d1 time-travel restore tocador --timestamp=2026-11-20T10:00:00Z   # ...y puede volver a un momento
```

## Pendiente

- La APK aún no sincroniza: hasta adaptarla, la web y el móvil van cada uno por su lado.
