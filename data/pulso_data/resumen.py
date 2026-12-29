"""Resumen que lee la web: todo lo que muestra, ya calculado.

Se calcula aquí una vez al día y no en cada visita. Así la web descarga unos pocos KB y la base
de datos lee una fila en vez de miles.
"""

from __future__ import annotations

from typing import Any

import pandas as pd

# Antes de 2003 los registros de XM son menos comparables.
PRIMER_ANIO = 2003
VENTANA_DIAS = 15
DIAS_PRECIO = 30


def _redondear(serie: pd.Series, decimales: int, factor: float = 1) -> list[float | None]:
    """JSON no admite NaN: los huecos viajan como null."""
    return [None if pd.isna(v) else round(float(v) * factor, decimales) for v in serie]


def _banda(historia: pd.Series, dia: int) -> list[float | None]:
    """Percentiles 10, 50 y 90 de los días de otros años a menos de 15 días de este.

    El calendario es circular: el 2 de enero está a tres días del 30 de diciembre.
    """
    distancia = abs(historia.index.day_of_year - dia)
    cercanos = historia[(distancia <= VENTANA_DIAS) | (distancia >= 365 - VENTANA_DIAS)]
    return _redondear(cercanos.quantile([0.1, 0.5, 0.9]), 1, 100)


def resumir(diario: pd.DataFrame) -> dict[str, Any]:
    """Recibe una fila por día, como la que da `xm.descargar_diarios`, y devuelve el resumen."""
    df = diario.set_axis(pd.to_datetime(diario.index)).sort_index()
    df = df[df.index.year >= PRIMER_ANIO]
    nivel, aportes, precio = (df[c].dropna() for c in ("reservoir_pct", "inflow_pct", "price_cop_kwh"))

    hoy = nivel.index[-1]
    # Solo años completos: el que está en curso no puede ser su propia referencia.
    historia = nivel[nivel.index.year < hoy.year]
    if historia.empty:
        raise ValueError("Hace falta al menos un año completo de historia para comparar")
    # Últimos doce meses y no el año calendario, que en enero dejaría la gráfica vacía.
    semanas = pd.date_range(end=hoy, periods=53, freq="7D")
    estacional = [
        [f"{d:%Y-%m-%d}", *_banda(historia, d.day_of_year), valor]
        for d, valor in zip(semanas, _redondear(nivel.reindex(semanas), 1, 100))
    ]
    p10, normal, p90 = estacional[-1][1:4]

    def promedio(hasta: pd.Timestamp) -> float:
        return round(float(precio[hasta - pd.Timedelta(days=DIAS_PRECIO - 1) : hasta].mean()), 2)

    hasta = precio.index[-1]
    meses = df.resample("MS").mean()
    return {
        "fecha": f"{hoy:%Y-%m-%d}",
        # Con dos decimales, para que la web pueda restarlos sin arrastrar el redondeo.
        "nivel": round(float(nivel.iloc[-1]) * 100, 2),
        "normal": normal,
        "p10": p10,
        "p90": p90,
        "haceUnaSemana": round(float(nivel.asof(hoy - pd.Timedelta(days=7))) * 100, 2),
        "referencia": {"desde": int(historia.index[0].year), "hasta": int(historia.index[-1].year)},
        "aportes": {"fecha": f"{aportes.index[-1]:%Y-%m-%d}", "valor": round(float(aportes.iloc[-1]) * 100, 1)},
        "precio": {
            "hasta": f"{hasta:%Y-%m-%d}",
            "dias": DIAS_PRECIO,
            "valor": promedio(hasta),
            "haceUnAnio": promedio(hasta - pd.DateOffset(years=1)),
        },
        "estacional": estacional,
        "mensual": {
            "desde": int(meses.index[0].year),
            "nivel": _redondear(meses["reservoir_pct"], 1, 100),
            "aportes": _redondear(meses["inflow_pct"], 0, 100),
            "precio": _redondear(meses["price_cop_kwh"], 0),
        },
    }
