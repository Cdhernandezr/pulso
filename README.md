# Pulso: del río al enchufe

Pulso muestra los dos extremos del sistema eléctrico colombiano: **el río** (embalses, caudal de los ríos y precio de la energía, con datos públicos de XM) y **el enchufe** (tensión, frecuencia y apagones medidos con un ESP32).

**Estado:** fase 2 de 6. La web muestra el nivel de los embalses, el agua de los ríos y el precio en bolsa desde 2003. Aún no hay nodos ESP32 ni pronósticos.

## Probarlo en tu computador

Necesitas Node 22.19 o superior, pnpm y Python 3.11 o superior.

```powershell
# 1. Web y API
cd app
pnpm install
Copy-Item .dev.vars.example .dev.vars   # y cambia el valor de INGEST_TOKEN
pnpm db:local
pnpm dev                                # http://localhost:5173

# 2. Datos, en otra terminal
cd data
python -m venv .venv
.venv\Scripts\pip install -e ".[dev]"
$env:PULSO_API_URL = "http://localhost:5173"
$env:PULSO_INGEST_TOKEN = "el mismo valor de .dev.vars"
.venv\Scripts\python -m pulso_data.actualizar cargar   # histórico desde 2000
.venv\Scripts\python -m pulso_data.actualizar diario   # lo que falta hasta hoy
```

## Pruebas

```powershell
cd app;  pnpm test; pnpm test:e2e   # test:e2e usa el Edge que trae Windows
cd data; .venv\Scripts\python -m pytest
```

## Dependencias seguras

`app/pnpm-workspace.yaml` protege frente a paquetes de npm comprometidos: rechaza versiones con menos de 7 días, guarda versiones exactas y solo permite ejecutar código al instalar a los paquetes de una lista. Para que se cumpla, instala siempre con `pnpm`, no con `npm`.

pnpm 10 aplica la antigüedad al **elegir** versiones, pero no revisa las que ya vienen en `pnpm-lock.yaml`. Si alguien propone cambios en ese archivo, revísalos antes de aceptarlos.

## Carpetas

| Carpeta | Contenido |
|---|---|
| `app/src` | Web en React |
| `app/worker` | API en Cloudflare Workers |
| `app/shared` | Tipos que comparten la web y la API |
| `app/migrations` | Esquema de la base de datos D1 |
| `data` | Descarga, limpieza y resumen diario de los datos de XM |
| `docs` | Explicación de cada fase, [por qué este stack](docs/decisiones-tecnicas.md), [qué mueve el precio](docs/que-mueve-el-precio.md) y [cómo publicar](docs/publicar.md) |

Los datos son de [XM](https://www.xm.com.co), operador del sistema. Pulso es un proyecto independiente.
