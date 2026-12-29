"""Control de calidad de lo que llega de XM, antes de publicarlo.

Hay dos clases de problema:

* **grave**: el dato no puede ser cierto. No se envía nada y la web conserva lo de ayer.
* **aviso**: el dato es raro o falta. Se envía, porque una crisis real también es rara,
  pero la tarea termina en rojo para que GitHub mande un correo y alguien lo mire.

Los límites salen de la historia de XM desde 2003 (`grid_daily.parquet`), no de la intuición.
"""

from __future__ import annotations

import os
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date
from typing import Any

import pandas as pd

# El precio de escasez no está: nada lo usa todavía y XM dejó de darlo de marzo de 2025 a abril de 2026.
NOMBRES = {
    "reservoir_pct": "nivel de los embalses",
    "reservoir_kwh": "energía embalsada",
    "inflow_pct": "aportes de los ríos (%)",
    "inflow_kwh": "aportes de los ríos (kWh)",
    "price_cop_kwh": "precio de bolsa",
    "demand_kwh": "demanda",
}
# Días de atraso que se toleran. El 29 de diciembre de 2026 el agua iba a 1 día y el precio, a 3.
ATRASO = {c: 4 if c.startswith(("reservoir", "inflow")) else 7 for c in NOMBRES}
# Cambio máximo creíble del nivel en un día. El mayor desde 2003 fue de 0,035 (mayo de 2021).
SALTO_NIVEL = 0.05
# La energía embalsada dividida entre el nivel da la capacidad total. Nunca cambió más de 6,8 % en un día.
SALTO_CAPACIDAD = 0.10
# Cuántas veces puede multiplicarse o dividirse un valor de un día a otro.
# Desde 2003 el precio pasó de 2 en 18 días; la demanda nunca pasó de 1,25 ni los aportes de 3.
VECES = {"price_cop_kwh": 2, "demand_kwh": 1.25, "inflow_pct": 3}
# El precio diario se pondera por consumo y el horario no: en diciembre de 2026 diferían hasta 3,7 %.
DIFERENCIA_PRECIOS = 0.10
# Lo grave se busca en la última semana. Lo raro, solo en los dos últimos datos, para no repetir el aviso.
DIAS_GRAVES, DATOS_RECIENTES = 7, 2


@dataclass(frozen=True)
class Problema:
    grave: bool
    texto: str


def revisar(diario: pd.DataFrame, horario: Sequence[dict[str, Any]], hoy: date) -> list[Problema]:
    df = diario.astype(float).set_axis(pd.to_datetime(diario.index)).sort_index()
    df = df.reindex(pd.date_range(df.index[0], max(df.index[-1], pd.Timestamp(hoy)))) if len(df) else df
    return [*_faltantes(df, hoy), *_imposibles(df, hoy), *_raros(df), *_precio_horario(df, horario)]


def _faltantes(df: pd.DataFrame, hoy: date) -> list[Problema]:
    problemas = []
    for columna, nombre in NOMBRES.items():
        serie = df[columna].dropna()
        if serie.empty:
            problemas.append(Problema(columna == "reservoir_pct", f"XM no devolvió ningún dato de {nombre}"))
            continue
        ultimo = serie.index[-1]
        atraso = (pd.Timestamp(hoy) - ultimo).days
        if atraso > ATRASO[columna]:
            problemas.append(Problema(False, f"El último dato de {nombre} es del {ultimo:%Y-%m-%d}, hace {atraso} días"))
        huecos = df.loc[:ultimo, columna].isna()
        if huecos.any():
            dias = ", ".join(f"{d:%Y-%m-%d}" for d in huecos[huecos].index[:5])
            problemas.append(Problema(False, f"Faltan {huecos.sum()} días de {nombre}: {dias}"))
    return problemas


def _imposibles(df: pd.DataFrame, hoy: date) -> list[Problema]:
    desde = pd.Timestamp(hoy) - pd.Timedelta(days=DIAS_GRAVES)
    nivel = df["reservoir_pct"]
    salto = nivel.diff()[desde:]
    capacidad = df["reservoir_kwh"] / nivel
    cambio = (capacidad / capacidad.shift() - 1)[desde:]
    return [
        Problema(True, f"El nivel de los embalses cambió {100 * v:+.1f} puntos en un día ({d:%Y-%m-%d})")
        for d, v in salto[salto.abs() > SALTO_NIVEL].items()
    ] + [
        Problema(True, f"El nivel y la energía embalsada no concuerdan el {d:%Y-%m-%d}: la capacidad cambiaría {100 * v:+.0f} %")
        for d, v in cambio[cambio.abs() > SALTO_CAPACIDAD].items()
    ]


def _raros(df: pd.DataFrame) -> list[Problema]:
    problemas = []
    for columna, tope in VECES.items():
        serie = df[columna].dropna()
        veces = (serie / serie.shift()).tail(DATOS_RECIENTES)
        for d, v in veces[(veces > tope) | (veces < 1 / tope)].items():
            antes = serie[:d].iloc[-2]
            problemas.append(Problema(False, f"Salto raro en {NOMBRES[columna]} el {d:%Y-%m-%d}: de {antes:,.4g} a {serie[d]:,.4g}"))
    for columna in ("reservoir_kwh", "inflow_kwh", "price_cop_kwh", "demand_kwh"):
        ultimos = df[columna].dropna().tail(3)
        if len(ultimos) == 3 and ultimos.nunique() == 1:
            problemas.append(Problema(False, f"Dato congelado: {NOMBRES[columna]} lleva tres días con el mismo valor"))
    return problemas


def _precio_horario(df: pd.DataFrame, horario: Sequence[dict[str, Any]]) -> list[Problema]:
    if not horario:
        return [Problema(False, "XM no devolvió el precio por horas")]
    dias = pd.DataFrame(horario).groupby("date")["price_cop_kwh"].agg(["mean", "size"]).tail(DATOS_RECIENTES)
    problemas = []
    for d, fila in dias.iterrows():
        if fila["size"] != 24:
            problemas.append(Problema(False, f"El precio por horas del {d} tiene {fila['size']:.0f} horas y no 24"))
            continue
        diario = df["price_cop_kwh"].get(pd.Timestamp(d))
        if pd.notna(diario) and abs(diario / fila["mean"] - 1) > DIFERENCIA_PRECIOS:
            problemas.append(Problema(False, f"El {d} el precio diario ({diario:.0f}) no concuerda con el de sus horas ({fila['mean']:.0f})"))
    return problemas


def informar(problemas: Sequence[Problema]) -> None:
    """Muestra los problemas en pantalla y, en GitHub, también en el resumen de la tarea."""
    en_github = os.environ.get("GITHUB_ACTIONS") == "true"
    for p in problemas:
        marca = ("::error::" if p.grave else "::warning::") if en_github else ("GRAVE: " if p.grave else "Aviso: ")
        print(marca + p.texto)
    if not problemas:
        print("Control de calidad: sin problemas")
    if resumen := os.environ.get("GITHUB_STEP_SUMMARY"):
        lineas = [f"- **{'Grave' if p.grave else 'Aviso'}:** {p.texto}" for p in problemas] or ["Sin problemas."]
        with open(resumen, "a", encoding="utf-8") as f:
            f.write("## Control de calidad\n\n" + "\n".join(lineas) + "\n")
