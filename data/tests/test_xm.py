from datetime import date

import httpx
import pandas as pd
import pytest

from pulso_data import xm
from pulso_data.actualizar import a_filas

# Respuestas reales de XM, recortadas (consultadas el 2026-12-22).
DIARIA = [
    {"Date": "2026-12-19", "DailyEntities": [{"Id": "Sistema", "Value": "0.72932"}]},
    {"Date": "2026-12-20", "DailyEntities": [{"Id": "Sistema", "Value": "0.72758"}]},
]
HORARIA = [
    {
        "Date": "2026-12-14",
        "HourlyEntities": [
            {"Id": "Sistema", "Values": {"code": "Sistema", "Hour01": "637.52438", "Hour02": "", "Hour24": "927.43838"}}
        ],
    }
]


def test_ventanas_cubren_todo_sin_solaparse():
    tramos = xm.ventanas(date(2026, 1, 1), date(2026, 3, 15))
    assert tramos[0][0] == date(2026, 1, 1) and tramos[-1][1] == date(2026, 3, 15)
    assert all((b - a).days + 1 <= xm.MAX_DIAS for a, b in tramos)
    assert all((sig[0] - ant[1]).days == 1 for ant, sig in zip(tramos, tramos[1:]))


def test_ventanas_de_un_solo_dia_y_fechas_invertidas():
    assert xm.ventanas(date(2026, 1, 1), date(2026, 1, 1)) == [(date(2026, 1, 1), date(2026, 1, 1))]
    with pytest.raises(ValueError):
        xm.ventanas(date(2026, 1, 2), date(2026, 1, 1))


def test_leer_diarios():
    assert xm.leer_diarios(DIARIA) == {"2026-12-19": 0.72932, "2026-12-20": 0.72758}


def test_leer_horarios_empieza_en_cero_y_omite_vacios():
    assert xm.leer_horarios(HORARIA) == [
        {"date": "2026-12-14", "hour": 0, "price_cop_kwh": 637.52438},
        {"date": "2026-12-14", "hour": 23, "price_cop_kwh": 927.43838},
    ]


def test_limpiar_descarta_el_dia_incompleto_pero_conserva_su_nivel():
    df = pd.DataFrame(
        {"reservoir_pct": [0.729, 0.727], "demand_kwh": [249206020.1, 70670.0]},
        index=["2026-12-19", "2026-12-20"],
    )
    limpio = xm.limpiar(df)
    assert limpio["demand_kwh"].notna().tolist() == [True, False]
    assert limpio.loc["2026-12-20", "reservoir_pct"] == 0.727


def test_a_filas_convierte_huecos_en_null():
    df = pd.DataFrame({"price_cop_kwh": [725.5, None]}, index=["2026-12-19", "2026-12-20"])
    assert a_filas(df)[1] == {"date": "2026-12-20", "price_cop_kwh": None}


@pytest.mark.parametrize(("codigos", "llamadas"), [([500, 200], 2), ([400], 1)])
def test_reintenta_fallos_del_servidor_pero_no_los_nuestros(monkeypatch, codigos, llamadas):
    monkeypatch.setattr(xm.time, "sleep", lambda _: None)
    hechas = []

    def responder(_):
        hechas.append(1)
        return httpx.Response(codigos[len(hechas) - 1], json={"Items": DIARIA})

    with httpx.Client(transport=httpx.MockTransport(responder)) as cliente:
        args = (cliente, "daily", "PorcVoluUtilDiar", date(2026, 12, 19), date(2026, 12, 20))
        if codigos[-1] == 200:
            assert xm._consultar(*args) == DIARIA
        else:
            with pytest.raises(httpx.HTTPStatusError):
                xm._consultar(*args)
    assert len(hechas) == llamadas
