import sys
from datetime import date

import pandas as pd
import pytest

from pulso_data import actualizar, calidad

HOY = date(2026, 12, 29)


@pytest.fixture
def sano():
    """Un mes creíble con los atrasos normales de XM."""
    dias = pd.date_range("2026-11-25", "2026-12-28")
    n = range(len(dias))
    df = pd.DataFrame(
        {
            "reservoir_pct": [0.75 - 0.002 * i for i in n],
            "reservoir_kwh": [1.8e10 * (0.75 - 0.002 * i) for i in n],
            "inflow_pct": [0.5 + 0.01 * (i % 5) for i in n],
            "inflow_kwh": [9e7 + 1e6 * (i % 5) for i in n],
            "price_cop_kwh": [900.0 + 10 * (i % 4) for i in n],
            "scarcity_price_cop_kwh": 843.9,
            "demand_kwh": [2.4e8 + 1e6 * (i % 7) for i in n],
        },
        index=dias.strftime("%Y-%m-%d"),
    )
    df.loc["2026-12-27":, ["price_cop_kwh", "scarcity_price_cop_kwh", "demand_kwh"]] = None
    horario = [{"date": d, "hour": h, "price_cop_kwh": df.loc[d, "price_cop_kwh"]} for d in df.index[:-2] for h in range(24)]
    return df, horario


def revisar(sano, hoy=HOY):
    return [(p.grave, p.texto) for p in calidad.revisar(*sano, hoy)]


def test_un_dia_normal_no_avisa(sano):
    assert revisar(sano) == []


@pytest.mark.parametrize(
    ("cambio", "grave", "texto"),
    [
        (lambda d: d.__setitem__("reservoir_pct", None), True, "ningún dato de nivel"),
        (lambda d: d.__setitem__("demand_kwh", None), False, "ningún dato de demanda"),
        (lambda d: d.loc.__setitem__((slice("2026-12-18", None), "price_cop_kwh"), None), False, "hace 12 días"),
        (lambda d: d.loc.__setitem__("2026-12-10", None), False, "Faltan 1 días de demanda: 2026-12-10"),
        (lambda d: d.loc.__setitem__(("2026-12-28", ["reservoir_pct", "reservoir_kwh"]), [0.60, 1.08e10]), True, "puntos en un día"),
        (lambda d: d.loc.__setitem__(("2026-12-28", "reservoir_kwh"), 1e10), True, "no concuerdan"),
        (lambda d: d.loc.__setitem__(("2026-12-26", "demand_kwh"), 1e8), False, "Salto raro en demanda"),
        (lambda d: d.loc.__setitem__((slice("2026-12-24", "2026-12-26"), "demand_kwh"), 2.4e8), False, "congelado"),
        (lambda d: d.loc.__setitem__(("2026-12-26", "price_cop_kwh"), 1100), False, "no concuerda con el de sus horas"),
    ],
)
def test_detecta_cada_problema(sano, cambio, grave, texto):
    cambio(sano[0])
    encontrados = revisar(sano)
    assert any(g == grave and texto in t for g, t in encontrados), encontrados


def test_el_precio_de_escasez_no_avisa(sano):
    sano[0]["scarcity_price_cop_kwh"] = None
    assert revisar(sano) == []


def test_horas_incompletas(sano):
    assert "tiene 23 horas" in revisar((sano[0], sano[1][:-1]))[0][1]


def test_la_crisis_real_de_2024_avisa_pero_se_publica():
    """El 30 de septiembre de 2024 el precio pasó de 914 a 2.499: era cierto."""
    df = pd.read_parquet(actualizar.HISTORICO)["2024-08-28":"2024-09-30"]
    horario = [{"date": "2024-09-30", "hour": h, "price_cop_kwh": 2499.0} for h in range(24)]
    encontrados = revisar((df, horario), date(2024, 10, 1))
    assert [g for g, _ in encontrados] == [False]
    assert "Salto raro en precio de bolsa" in encontrados[0][1]


@pytest.mark.parametrize(("nivel", "se_envia"), [(0.10, False), (None, True)])
def test_lo_grave_no_se_envia_y_lo_raro_si(sano, monkeypatch, nivel, se_envia):
    df, horario = sano
    if nivel:
        df.loc["2026-12-28", "reservoir_pct"] = nivel
    else:
        df.loc["2026-12-26", "demand_kwh"] = 1e8
    enviados = []
    monkeypatch.setattr(sys, "argv", ["actualizar", "diario"])
    monkeypatch.setattr(actualizar, "hoy", lambda: HOY)
    monkeypatch.setattr(actualizar.xm, "descargar_diarios", lambda *_, **__: df)
    monkeypatch.setattr(actualizar.xm, "descargar_precio_horario", lambda *_, **__: horario)
    monkeypatch.setattr(actualizar, "enviar", lambda *a: enviados.append(a))
    with pytest.raises(SystemExit) as salida:
        actualizar.main()
    # Un mensaje de texto en SystemExit equivale a terminar con error: así GitHub manda el correo.
    assert isinstance(salida.value.code, str)
    assert bool(enviados) == se_envia


def test_informar_en_github(monkeypatch, tmp_path, capsys):
    monkeypatch.setenv("GITHUB_ACTIONS", "true")
    monkeypatch.setenv("GITHUB_STEP_SUMMARY", str(tmp_path / "s.md"))
    calidad.informar([calidad.Problema(True, "roto"), calidad.Problema(False, "raro")])
    assert capsys.readouterr().out == "::error::roto\n::warning::raro\n"
    assert "- **Grave:** roto\n- **Aviso:** raro" in (tmp_path / "s.md").read_text(encoding="utf-8")
