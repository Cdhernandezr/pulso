from datetime import date

import pandas as pd
import pytest

from pulso_data import actualizar
from pulso_data.resumen import resumir


def historia(hasta: str, desde: str = "2003-01-01") -> pd.DataFrame:
    """Nivel 50 % antes de 2020 y 60 % después; el precio vale el número del año."""
    dias = pd.date_range(desde, hasta)
    return pd.DataFrame(
        {
            "reservoir_pct": [0.5 if d.year < 2020 else 0.6 for d in dias],
            "inflow_pct": 0.9,
            "price_cop_kwh": [float(d.year) for d in dias],
        },
        index=dias.strftime("%Y-%m-%d"),
    )


def test_compara_solo_con_anios_completos():
    r = resumir(historia("2026-12-27"))
    assert r["referencia"] == {"desde": 2003, "hasta": 2025}
    # 17 de los 23 años de referencia están al 50 %.
    assert (r["nivel"], r["normal"], r["p10"], r["p90"]) == (60.0, 50.0, 50.0, 60.0)


def test_el_cambio_semanal_no_arrastra_el_redondeo():
    df = historia("2026-12-28")
    df.loc["2026-12-21", "reservoir_pct"], df.loc["2026-12-28", "reservoir_pct"] = 0.72446, 0.70787
    r = resumir(df)
    assert round(r["haceUnaSemana"] - r["nivel"], 1) == 1.7  # con 72,4 y 70,8 saldría 1,6


def test_el_primero_de_enero_la_grafica_sigue_completa():
    r = resumir(historia("2027-01-01"))
    assert len(r["estacional"]) == 53
    assert (r["estacional"][0][0], r["estacional"][-1][0]) == ("2026-01-02", "2027-01-01")
    assert all(fila[4] is not None for fila in r["estacional"])
    assert r["referencia"]["hasta"] == 2026


def test_la_banda_une_diciembre_con_enero():
    df = historia("2026-01-02", "2024-01-01")
    df["reservoir_pct"] = 0.4
    # Los únicos valores altos están en diciembre, a menos de 15 días del 2 de enero.
    df.loc["2024-12-20":"2024-12-31", "reservoir_pct"] = 0.8
    assert resumir(df)["p90"] == 80.0


def test_el_precio_compara_los_mismos_dias_de_un_anio_a_otro():
    df = historia("2026-12-27")
    df.loc["2026-12-26":, "price_cop_kwh"] = None  # XM publica el precio con retraso
    assert resumir(df)["precio"] == {"hasta": "2026-12-25", "dias": 30, "valor": 2026.0, "haceUnAnio": 2025.0}


def test_un_mes_sin_datos_viaja_como_null():
    df = historia("2026-12-27")
    df.loc["2026-12-01":, "price_cop_kwh"] = None
    mensual = resumir(df)["mensual"]
    assert mensual["precio"][-2:] == [2026.0, None]
    assert len(mensual["precio"]) == len(mensual["nivel"]) == 24 * 12


def test_sin_un_anio_completo_avisa():
    with pytest.raises(ValueError, match="año completo"):
        resumir(historia("2026-12-27", "2026-01-01"))


@pytest.mark.parametrize(
    ("dia", "esperado"), [(date(2026, 12, 29), date(2026, 11, 16)), (date(2028, 1, 1), date(2026, 11, 16))]
)
def test_pide_todo_lo_que_falta_desde_el_archivo(monkeypatch, dia, esperado):
    monkeypatch.setattr(actualizar, "hoy", lambda: dia)
    assert actualizar.desde_cuando(historia("2026-12-21", "2025-01-01")) == esperado
