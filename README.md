# Tocador web

Inventario de maquillaje y cosmética como app web (PWA) para el móvil: alta por código de barras, caducidad tras abrir,
tonos, lista de deseos y un neceser compartido entre varias personas. Es la versión web de
[Tocador](https://github.com/Arodriasen/BeautyApp) (Android).

React + Vite + TypeScript, en Cloudflare: Pages y Pages Functions para la app y la API, D1 como base de datos y
Cloudflare Access para entrar con el correo. Todo en planes gratuitos, sin tarjeta.

## Usarla con tu propia cuenta

Este repositorio solo tiene el código: no trae ningún dato, clave ni acceso a las cuentas del autor. Los nombres e
identificadores que hay en `wrangler.toml` y `package.json` son los del autor: con ellos no se puede entrar a nada, solo
te darán error hasta que pongas los tuyos.

1. **Tu cuenta de Cloudflare.** Instala Node.js y entra con `npx wrangler login`.
2. **Tu base de datos.** `npx wrangler d1 create tocador` y copia el `database_id` que imprime en `wrangler.toml`, en
   lugar del que hay.
3. **Tu proyecto.** El nombre `beautyappweb` ya está cogido: elige otro y cámbialo en `wrangler.toml` (`name`) y en
   `package.json` (script `deploy`).
4. **Publicar:**
   ```bash
   npm install
   npm run db:migrar                                        # crea las tablas en tu D1
   npx wrangler pages project create <tu-proyecto> --production-branch main
   npm run deploy
   ```
   Hasta el paso 5 la API responde «Sin acceso» a todo. Es a propósito: sin Access no deja pasar a nadie.
5. **Quién puede entrar (Cloudflare Access).** En el panel de Cloudflare, en tu proyecto de Pages, activa la política de
   acceso (*Settings → General → Enable access policy*). En Zero Trust, pon una regla **Emails** con los correos que
   pueden entrar e inicio de sesión con código por email (*One-time PIN*). Luego dale a la API los datos de esa
   aplicación de Access y vuelve a publicar:
   ```bash
   npx wrangler pages secret put ACCESS_TEAM_DOMAIN --project-name <tu-proyecto>   # https://<equipo>.cloudflareaccess.com
   npx wrangler pages secret put ACCESS_AUD --project-name <tu-proyecto>           # el AUD Tag de la aplicación
   npm run deploy
   ```

[CHULETA.md](CHULETA.md) tiene los mismos pasos con más detalle (está escrita para el proyecto del autor: cambia los
nombres por los tuyos).

**En local** no hace falta Access: crea un archivo `.dev.vars` con `ACCESS_DESACTIVADO=1`, y luego `npm run build`,
`npm run db:migrar:local` y `npm run dev:api` (http://localhost:8790). Tests: `npm test`.

## Licencia

[PolyForm Noncommercial 1.0.0](LICENSE.md): puedes usar, estudiar, modificar y compartir este código para fines **no
comerciales** (uso personal, estudio, aficiones, o en organizaciones sin ánimo de lucro, educativas o públicas),
manteniendo el aviso de copyright. **No se permite usarlo para ganar dinero** (venderlo, cobrar por él o usarlo en un
producto o servicio comercial). Para un uso comercial, pide permiso al autor.
