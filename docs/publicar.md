# Publicar Pulso

Necesitas una cuenta gratuita de [Cloudflare](https://dash.cloudflare.com/sign-up) y otra de [GitHub](https://github.com/signup). Los comandos se ejecutan desde `app/`.

## 1. Cloudflare

```powershell
pnpm exec wrangler login              # abre el navegador para autorizar
pnpm exec wrangler d1 create pulso    # muestra un database_id
```

Copia ese `database_id` en `wrangler.jsonc`, en lugar del que ya aparece (es el de la instancia original). No es secreto.

```powershell
pnpm db:remote                                  # crea las tablas
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # genera la clave
pnpm exec wrangler secret put INGEST_TOKEN      # pega la clave
pnpm run deploy                                 # muestra la URL pública
```

Usa una clave distinta de la local y guárdala en tu gestor de contraseñas: Cloudflare no la vuelve a mostrar.

## 2. Primera carga de datos

Desde `data/`, con `PULSO_API_URL` (la URL pública) y `PULSO_INGEST_TOKEN` (la clave) en el entorno, igual que en el README:

```powershell
.venv\Scripts\python -m pulso_data.actualizar cargar
.venv\Scripts\python -m pulso_data.actualizar diario
```

## 3. Actualización diaria

En el repositorio de GitHub, **Settings → Secrets and variables → Actions**:

- pestaña *Variables*: `PULSO_API_URL`
- pestaña *Secrets*: `PULSO_INGEST_TOKEN`

Después, en **Actions → Actualizar datos de XM → Run workflow**, comprueba que funciona. A partir de ahí corre sola una vez al día. Está programada para las 7:17 a. m. de Colombia, pero GitHub puede retrasarla: entre el 24 y el 27 de diciembre de 2026 arrancó entre las 12:43 y la 1:50 p. m. En repositorios públicos, GitHub desactiva las tareas programadas tras 60 días sin actividad; se reactivan desde esa misma pantalla.

## 4. Publicar una versión nueva

```powershell
pnpm db:remote      # solo hace algo si hay cambios en las tablas
pnpm run deploy
```

Si la versión cambia lo que muestra la web, ejecuta después **Actions → Actualizar datos de XM → Run workflow**. Hasta que termine, la web puede avisar de que no hay datos.
