from datetime import date, datetime

import httpx
import pandas as pd
import pytest

from pulso_data import actualizar, crudo, xm

LUNES, MARTES = datetime(2026, 12, 28, 15, 3), datetime(2026, 12, 29, 15, 3)


def diaria(**valores: str):
    """diaria(d26="840.9") equivale a que XM dé 840.9 para el 26 de diciembre."""
    return [("PPPrecBolsNaci", [{"Date": f"2026-12-{d[1:]}", "DailyEntities": [{"Id": "Sistema", "Value": v}]} for d, v in valores.items()])]


def test_solo_anota_lo_nuevo_y_lo_corregido(tmp_path):
    assert crudo.anotar(tmp_path, diaria(d24="902.50", d25="747.1"), LUNES) == 2
    assert crudo.anotar(tmp_path, diaria(d24="902.50", d25="747.1"), MARTES) == 0
    assert crudo.anotar(tmp_path, diaria(d24="902.50", d25="750.0", d26="840.9"), MARTES) == 2
    assert (tmp_path / "xm-2026.csv").read_text(encoding="utf-8").splitlines() == [
        "visto,metrica,fecha,valor",
        "2026-12-28 15:03,PPPrecBolsNaci,2026-12-24,902.50",
        "2026-12-28 15:03,PPPrecBolsNaci,2026-12-25,747.1",
        "2026-12-29 15:03,PPPrecBolsNaci,2026-12-25,750.0",
        "2026-12-29 15:03,PPPrecBolsNaci,2026-12-26,840.9",
    ]


def test_recuerda_lo_visto_el_anio_anterior(tmp_path):
    crudo.anotar(tmp_path, diaria(d30="900"), datetime(2026, 12, 31, 15, 0))
    assert crudo.anotar(tmp_path, diaria(d30="900"), datetime(2027, 1, 1, 15, 0)) == 0
    assert crudo.anotar(tmp_path, diaria(d30="905"), datetime(2027, 1, 2, 15, 0)) == 1
    assert len(crudo.leer(tmp_path)) == 2


def test_un_dato_retirado_queda_vacio_y_una_respuesta_cortada_no(tmp_path):
    crudo.anotar(tmp_path, diaria(d23="1", d24="2", d25="3", d26="4"), LUNES)
    # Falta el 24, entre fechas que sí llegaron. El 26 puede faltar por una respuesta cortada.
    assert crudo.anotar(tmp_path, diaria(d23="1", d25="3"), MARTES) == 1
    assert crudo.leer(tmp_path).iloc[-1].tolist() == ["2026-12-29 15:03", "PPPrecBolsNaci", "2026-12-24", ""]
    assert crudo.anotar(tmp_path, [("PPPrecBolsNaci", [])], MARTES) == 0


def test_las_horas_van_en_una_linea():
    horas = {f"Hour{h:02d}": str(h) for h in range(1, 24)}  # falta la 24
    items = [{"Date": "2026-12-28", "HourlyEntities": [{"Id": "Sistema", "Values": {"code": "Sistema", **horas}}]}]
    assert crudo.aplanar([("CostMargDesp", items)]) == {("CostMargDesp", "2026-12-28"): ";".join(map(str, range(1, 24))) + ";"}


def test_medir_atrasos_y_correcciones(tmp_path):
    crudo.anotar(tmp_path, diaria(d20="100", d21="100"), datetime(2026, 12, 24, 15, 0))
    crudo.anotar(tmp_path, diaria(d20="100", d21="100", d22="100"), datetime(2026, 12, 25, 15, 0))
    crudo.anotar(tmp_path, diaria(d20="102", d21="100", d22="100", d23="100"), datetime(2026, 12, 30, 15, 0))
    m = crudo.medir(crudo.leer(tmp_path)).loc["PPPrecBolsNaci"]
    # Los días 20 y 21 ya estaban publicados en la primera lectura: no cuentan como atraso.
    assert (m["nuevos"], m["atraso_mediano"], m["atraso_max"]) == (2, 5, 7)
    assert (m["correcciones"], m["cambio_max_%"], m["edad_max_corregida"]) == (1, 2.0, 10)


def test_si_falla_el_costo_programado_se_guarda_lo_demas(tmp_path, monkeypatch):
    def fallar(*_, **__):
        raise httpx.ConnectError("sin red")

    monkeypatch.setenv("PULSO_CRUDO", str(tmp_path))
    monkeypatch.setattr(xm, "descargar_costo_programado", fallar)
    actualizar.anotar_crudo(diaria(d26="840.9"), date(2026, 11, 25))
    assert len(crudo.leer(tmp_path)) == 1


def test_descargar_entrega_tambien_la_respuesta_sin_limpiar(monkeypatch):
    """La demanda del día en curso se anula al limpiar, pero la bitácora conserva lo que dijo XM."""
    items = [{"Date": "2026-12-28", "DailyEntities": [{"Id": "Sistema", "Value": "70670"}]}]
    monkeypatch.setattr(xm, "_consultar", lambda _c, _p, m, *_: items if m == "DemaSIN" else [])
    respuestas: xm.Crudo = []
    limpio = xm.descargar_diarios(date(2026, 12, 28), date(2026, 12, 28), crudo=respuestas)
    assert limpio.empty or pd.isna(limpio["demand_kwh"]).all()
    assert crudo.aplanar(respuestas) == {("DemaSIN", "2026-12-28"): "70670"}


@pytest.mark.parametrize("definida", [True, False])
def test_sin_la_variable_no_guarda_nada(tmp_path, monkeypatch, definida):
    monkeypatch.setattr(xm, "descargar_costo_programado", lambda *_, **__: None)
    monkeypatch.setenv("PULSO_CRUDO", str(tmp_path)) if definida else monkeypatch.delenv("PULSO_CRUDO", raising=False)
    actualizar.anotar_crudo(diaria(d26="840.9"), date(2026, 11, 25))
    assert bool(list(tmp_path.iterdir())) == definida
