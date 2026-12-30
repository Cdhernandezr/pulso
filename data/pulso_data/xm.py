"""Cliente de la API pública de XM, el operador del sistema eléctrico colombiano.

La API no pide registro, pero tiene dos reglas que dan forma a este módulo:

* cada consulta cubre como máximo 31 días, así que un periodo largo se parte en ventanas;
* cada métrica se pide por separado, así que luego hay que unirlas por fecha.
"""

from __future__ import annotations

import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from typing import Any

import httpx
import pandas as pd

URL = "https://servapibi.xm.com.co"
MAX_DIAS = 31
INICIO_HISTORICO = date(2000, 1, 1)

# Nombre de la métrica en XM -> nombre de nuestra columna.
METRICAS_DIARIAS = {
    "PorcVoluUtilDiar": "reservoir_pct",  # fracción 0-1
    "VoluUtilDiarEner": "reservoir_kwh",
    "PorcApor": "inflow_pct",  # fracción de la media histórica; puede superar 1
    "AporEner": "inflow_kwh",
    "PPPrecBolsNaci": "price_cop_kwh",
    "PrecEscaAct": "scarcity_price_cop_kwh",
    "DemaSIN": "demand_kwh",
}

# XM publica el día en curso a medio llenar: vimos 70.670 kWh, cuando el día de menor
# demanda desde 2000 fue de 86,8 millones.
DEMANDA_MINIMA_KWH = 50_000_000


def ventanas(inicio: date, fin: date, dias: int = MAX_DIAS) -> list[tuple[date, date]]:
    """Parte [inicio, fin] en tramos consecutivos de `dias` días como máximo."""
    if inicio > fin:
        raise ValueError(f"inicio ({inicio}) es posterior a fin ({fin})")
    tramos = []
    while inicio <= fin:
        corte = min(inicio + timedelta(days=dias - 1), fin)
        tramos.append((inicio, corte))
        inicio = corte + timedelta(days=1)
    return tramos


def _consultar(
    cliente: httpx.Client, periodo: str, metrica: str, inicio: date, fin: date, intentos: int = 4
) -> list[dict[str, Any]]:
    cuerpo = {
        "MetricId": metrica,
        "StartDate": inicio.isoformat(),
        "EndDate": fin.isoformat(),
        "Entity": "Sistema",
    }
    for intento in range(1, intentos + 1):
        try:
            r = cliente.post(f"{URL}/{periodo}", json=cuerpo)
            r.raise_for_status()
            return r.json()["Items"]
        except (httpx.TransportError, httpx.HTTPStatusError) as error:
            # Un 4xx es culpa nuestra: repetir la misma petición no lo arregla.
            es_4xx = isinstance(error, httpx.HTTPStatusError) and error.response.status_code < 500
            if es_4xx or intento == intentos:
                raise
            time.sleep(2**intento)
    raise AssertionError("inalcanzable")


def leer_diarios(items: list[dict[str, Any]]) -> dict[str, float]:
    """Convierte la respuesta diaria de XM en {fecha: valor}."""
    return {
        item["Date"][:10]: float(entidad["Value"])
        for item in items
        for entidad in item["DailyEntities"]
        if entidad["Value"] not in (None, "")
    }


def leer_horarios(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Convierte Hour01..Hour24 en filas. Hour01 es de 00:00 a 01:00, es decir, hora 0."""
    return [
        {"date": item["Date"][:10], "hour": h, "price_cop_kwh": float(valor)}
        for item in items
        for entidad in item["HourlyEntities"]
        for h in range(24)
        if (valor := entidad["Values"].get(f"Hour{h + 1:02d}")) not in (None, "")
    ]


def limpiar(df: pd.DataFrame) -> pd.DataFrame:
    """Anula valores imposibles. Un hueco es honesto; un número falso no.

    El tope de 1,2 descarta enero de 2000, cuando XM reporta embalses al 149 %.
    """
    df = df.copy()
    df.loc[df["demand_kwh"] < DEMANDA_MINIMA_KWH, "demand_kwh"] = None
    df.loc[~df["reservoir_pct"].between(0, 1.2), "reservoir_pct"] = None
    for columna in df.columns:
        df.loc[df[columna] < 0, columna] = None
    return df.dropna(how="all")


# Para guardar lo que XM respondió sin tocarlo: (nombre de la métrica, respuesta).
Crudo = list[tuple[str, list[dict[str, Any]]]]


def descargar_diarios(inicio: date, fin: date, hilos: int = 8, crudo: Crudo | None = None) -> pd.DataFrame:
    """Una fila por día y una columna por métrica, con huecos donde XM aún no publica.

    Si se pasa `crudo`, agrega ahí cada respuesta tal como llegó.
    """
    tareas = [(m, a, b) for m in METRICAS_DIARIAS for a, b in ventanas(inicio, fin)]
    series: dict[str, dict[str, float]] = {c: {} for c in METRICAS_DIARIAS.values()}
    with httpx.Client(timeout=60) as cliente, ThreadPoolExecutor(hilos) as grupo:
        respuestas = grupo.map(lambda t: _consultar(cliente, "daily", *t), tareas)
        for (metrica, _, _), items in zip(tareas, respuestas):
            series[METRICAS_DIARIAS[metrica]].update(leer_diarios(items))
            if crudo is not None:
                crudo.append((metrica, items))
    df = pd.DataFrame(series, dtype="float64").sort_index()
    df.index.name = "date"
    return limpiar(df)


def descargar_costo_programado(inicio: date, fin: date, hilos: int = 6, crudo: Crudo | None = None) -> pd.Series:
    """Costo medio diario del despacho que XM programa con las ofertas de las empresas.

    Las ofertas de cada planta salen con un mes de retraso; este resumen sale el mismo día.
    """
    with httpx.Client(timeout=60) as cliente, ThreadPoolExecutor(hilos) as grupo:
        respuestas = list(grupo.map(lambda v: _consultar(cliente, "hourly", "CostMargDesp", *v), ventanas(inicio, fin)))
    if crudo is not None:
        crudo.extend(("CostMargDesp", items) for items in respuestas)
    filas = pd.DataFrame([f for r in respuestas for f in leer_horarios(r)], columns=["date", "hour", "price_cop_kwh"])
    diario = filas.groupby("date")["price_cop_kwh"].mean().rename("programado")
    return diario[diario > 0]


def descargar_precio_horario(inicio: date, fin: date, crudo: Crudo | None = None) -> list[dict[str, Any]]:
    with httpx.Client(timeout=60) as cliente:
        respuestas = [_consultar(cliente, "hourly", "PrecBolsNaci", a, b) for a, b in ventanas(inicio, fin)]
    if crudo is not None:
        crudo.extend(("PrecBolsNaci", items) for items in respuestas)
    return [fila for items in respuestas for fila in leer_horarios(items)]
