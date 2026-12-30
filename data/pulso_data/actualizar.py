"""Órdenes de actualización.

    python -m pulso_data.actualizar historico   XM (desde 2000)      -> archivo Parquet
    python -m pulso_data.actualizar cargar      archivo Parquet      -> API de Pulso
    python -m pulso_data.actualizar diario      XM (lo reciente)     -> API de Pulso

`cargar` y `diario` también envían el resumen que muestra la web. Leen PULSO_API_URL y PULSO_INGEST_TOKEN del entorno.
Si existe PULSO_CRUDO, `diario` guarda en esa carpeta lo que XM respondió (ver crudo.py).
"""

from __future__ import annotations

import argparse
import os
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import httpx
import pandas as pd

from . import calidad, crudo, xm
from .resumen import resumir

HISTORICO = Path(__file__).resolve().parents[1] / "historico" / "grid_daily.parquet"
COLOMBIA = timezone(timedelta(hours=-5))  # Colombia no usa horario de verano
FILAS_POR_LOTE = 500
# Lo que se revisa y se guarda por horas.
DIAS_RECIENTES = 35
# XM corrige valores ya publicados: entre el 22 y el 30 de diciembre de 2026 cambió 33 precios,
# algunos del 1 de octubre. Por eso cada día se vuelven a pedir cuatro meses.
DIAS_CORRECCION = 120


def hoy() -> date:
    return datetime.now(COLOMBIA).date()


def a_filas(df: pd.DataFrame) -> list[dict[str, Any]]:
    """JSON no admite NaN: los huecos viajan como null."""
    return [
        {"date": fecha, **{c: None if pd.isna(v) else float(v) for c, v in fila.items()}}
        for fecha, fila in df.to_dict("index").items()
    ]


def enviar(diarios: list[dict[str, Any]], horarios: list[dict[str, Any]], resumen: dict[str, Any]) -> None:
    try:
        url, token = os.environ["PULSO_API_URL"], os.environ["PULSO_INGEST_TOKEN"]
    except KeyError as falta:
        sys.exit(f"Falta la variable de entorno {falta}")
    lotes = [
        ("grid", {clave: filas[i : i + FILAS_POR_LOTE]})
        for clave, filas in (("daily", diarios), ("hourly", horarios))
        for i in range(0, len(filas), FILAS_POR_LOTE)
    ]
    # El resumen va al final: si algo falla antes, la web conserva el anterior.
    lotes.append(("resumen", resumen))
    cabeceras = {"Authorization": f"Bearer {token}"}
    with httpx.Client(timeout=60, headers=cabeceras) as cliente:
        for ruta, lote in lotes:
            try:
                r = cliente.post(f"{url.rstrip('/')}/api/internal/{ruta}", json=lote)
            except httpx.TransportError as error:
                sys.exit(f"No se pudo conectar con {url}: {error}")
            if r.is_error:
                sys.exit(f"La API respondió {r.status_code}: {r.text[:500]}")
    print(f"Enviadas {len(diarios)} filas diarias y {len(horarios)} horarias, y el resumen del {resumen['fecha']}")


def desde_cuando(historico: pd.DataFrame) -> date:
    """Los últimos cuatro meses o, si es más largo, todo lo que falta desde el archivo histórico.

    Así el resumen no tiene huecos y, si la tarea diaria se detiene unos meses, se repone sola.
    """
    return min(date.fromisoformat(historico.index[-1]), hoy()) - timedelta(days=DIAS_CORRECCION)


def anotar_crudo(respuestas: xm.Crudo, inicio: date) -> None:
    """Guarda en PULSO_CRUDO, si está definida, lo que XM respondió hoy."""
    if not (carpeta := os.environ.get("PULSO_CRUDO")):
        return
    try:
        # Solo lo usa el pronóstico: si falla, la web no debe quedarse sin datos.
        xm.descargar_costo_programado(inicio, hoy(), crudo=respuestas)
    except httpx.HTTPError as error:
        print(f"Aviso: no se pudo leer el costo programado ({error})")
    lineas = crudo.anotar(Path(carpeta), respuestas, datetime.now(COLOMBIA))
    print(f"Bitácora de XM: {lineas} líneas nuevas")


def main() -> None:
    p = argparse.ArgumentParser(description="Actualiza los datos de Pulso")
    p.add_argument("orden", choices=["historico", "cargar", "diario"])
    orden = p.parse_args().orden

    if orden == "historico":
        df = xm.descargar_diarios(xm.INICIO_HISTORICO, hoy())
        HISTORICO.parent.mkdir(exist_ok=True)
        df.to_parquet(HISTORICO)
        print(f"{len(df)} días, de {df.index[0]} a {df.index[-1]} -> {HISTORICO}")
    elif orden == "cargar":
        historico = pd.read_parquet(HISTORICO)
        enviar(a_filas(historico), [], resumir(historico))
    else:
        historico = pd.read_parquet(HISTORICO)
        respuestas: xm.Crudo = []
        df = xm.descargar_diarios(desde_cuando(historico), hoy(), crudo=respuestas)
        inicio = hoy() - timedelta(days=DIAS_RECIENTES)
        horario = xm.descargar_precio_horario(inicio, hoy(), crudo=respuestas)
        # Antes del control de calidad: un dato imposible también hay que guardarlo para investigarlo.
        anotar_crudo(respuestas, inicio)
        # Mira solo lo reciente: con meses de datos, unos niveles viejos ocultarían el fallo.
        problemas = calidad.revisar(df[df.index >= str(inicio)], horario, hoy())
        calidad.informar(problemas)
        if any(p.grave for p in problemas):
            sys.exit("Hay datos que no pueden ser ciertos: no se envía nada y la web conserva los anteriores")
        # Lo recién descargado manda; el archivo solo rellena lo anterior.
        enviar(a_filas(df), horario, resumir(df.combine_first(historico)))
        if problemas:
            sys.exit("Los datos se enviaron, pero conviene revisar los avisos")


if __name__ == "__main__":
    main()
