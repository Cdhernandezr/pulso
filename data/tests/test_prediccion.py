import numpy as np
import pandas as pd
import pytest

from pulso_data import prediccion as p


@pytest.fixture(scope="module")
def datos():
    """Ocho años inventados, con azar fijo para que la prueba dé siempre lo mismo."""
    azar = np.random.default_rng(7)
    dias = pd.date_range("2000-01-01", "2007-12-31")
    onda = np.sin(2 * np.pi * dias.day_of_year / 365.25)
    diario = pd.DataFrame(
        {
            "reservoir_pct": 0.6 + 0.2 * onda + azar.normal(0, 0.01, len(dias)),
            "reservoir_kwh": 1e10 * (0.6 + 0.2 * onda),
            "inflow_pct": 1 + azar.normal(0, 0.2, len(dias)),
            "price_cop_kwh": np.exp(5 + np.cumsum(azar.normal(0, 0.02, len(dias)))),
            "demand_kwh": 1.5e8 + azar.normal(0, 1e6, len(dias)),
        },
        index=dias.strftime("%Y-%m-%d"),
    )
    diario["programado"] = diario["price_cop_kwh"] * np.exp(azar.normal(-0.1, 0.05, len(dias)))
    meses = pd.date_range("1980-01-01", "2007-12-01", freq="MS")
    oceano = pd.DataFrame({"nino": azar.normal(size=len(meses)), "calor": azar.normal(size=len(meses))}, index=meses)
    oceano["giro"] = oceano["nino"].diff(3)
    ipc = pd.Series(100.0, index=pd.date_range("1999-07-01", "2027-07-01"))
    return diario, oceano.dropna(), ipc


@pytest.mark.parametrize("plazo", p.PLAZOS)
@pytest.mark.parametrize("fecha", ["2006-06-01", "2006-06-09", "2006-06-10"])
def test_no_mira_el_futuro(datos, plazo, fecha):
    """Si se borra todo lo que aún no se había publicado, los factores de ese día no cambian."""
    diario, oceano, ipc = datos
    dia = pd.Timestamp(fecha)
    recorte = diario[:fecha].copy()
    limite = lambda retraso: (dia - pd.Timedelta(days=retraso - 1)).strftime("%Y-%m-%d")  # noqa: E731
    recorte.loc[limite(p.RETRASO_PRECIO):, ["price_cop_kwh", "demand_kwh"]] = np.nan
    recorte.loc[limite(p.RETRASO_AGUA):, ["reservoir_pct", "reservoir_kwh", "inflow_pct"]] = np.nan
    ultimo_mes = "2006-05-01" if dia.day >= p.DIA_NOAA else "2006-04-01"

    completo = p.preparar(diario, oceano, ipc, plazo).loc[dia, p.FACTORES + p.OFERTAS + p.EPOCA]
    recortado = p.preparar(recorte, oceano[:ultimo_mes], ipc, plazo).loc[dia, p.FACTORES + p.OFERTAS + p.EPOCA]
    assert completo.notna().all()
    pd.testing.assert_series_equal(completo, recortado)


def test_el_objetivo_es_el_promedio_del_plazo(datos):
    diario, oceano, ipc = datos
    t = p.preparar(diario, oceano, ipc, "3 meses")
    esperado = diario.loc["2006-03-03":"2006-04-01", "price_cop_kwh"].mean()  # días 61 a 90 desde el 1 de enero
    assert np.exp(t.loc["2006-01-01", "objetivo"]) == pytest.approx(esperado)
    assert t.loc["2006-01-01", "conocido"] == pd.Timestamp("2006-04-03")


def test_entrena_solo_con_resultados_ya_conocidos(datos):
    diario, oceano, ipc = datos
    t = p.preparar(diario, oceano, ipc, "6 meses")
    corte, cols = pd.Timestamp("2006-01-01"), p.FACTORES + p.EPOCA
    nuevos = t.loc[["2006-01-01"]]
    trucado = t.copy()
    trucado.loc[trucado["conocido"] >= corte, "objetivo"] = 99
    assert p._predecir(t, corte, nuevos, cols) == pytest.approx(p._predecir(trucado, corte, nuevos, cols))


def test_un_caso_sin_prediccion_da_error():
    r = pd.DataFrame({"objetivo": [1.0, 2.0], "modelo": [1.0, np.nan]})
    with pytest.raises(ValueError, match="sin predicción"):
        p.error_pct(r, "modelo")


def _pronostico(valor: float) -> pd.DataFrame:
    columnas = ["hecho", "plazo", "desde", "hasta", "pronostico", "bajo", "alto", "como_la_ultima_semana"]
    return pd.DataFrame([["2026-01-01", "1 semana", "2026-01-02", "2026-01-03", valor, 90, 160, 100]], columns=columnas)


def test_un_pronostico_guardado_no_se_cambia(tmp_path, monkeypatch):
    monkeypatch.setattr(p, "REGISTRO", tmp_path / "r.csv")
    p.registrar(_pronostico(120))
    p.registrar(_pronostico(999))
    assert pd.read_csv(p.REGISTRO)["pronostico"].tolist() == [120]


def test_revisar_solo_juzga_periodos_terminados():
    precio = pd.Series([140.0, 160.0], index=["2026-01-02", "2026-01-03"])
    r = p.revisar(_pronostico(120), precio).iloc[0]
    assert (r["real"], r["en_rango"]) == (150, True)
    assert r["error_pronostico"] == pytest.approx(25)
    assert r["error_como_la_ultima_semana"] == pytest.approx(50)
    assert p.revisar(_pronostico(120), precio[:1]).empty


def test_la_razon_delata_un_cambio_de_reglas():
    diario = pd.DataFrame({"price_cop_kwh": [110.0] * 20 + [200.0] * 14 + [np.nan], "programado": 100.0})
    assert p.razon_reciente(diario[:20]) == pytest.approx(1.1)
    assert p.razon_reciente(diario) == pytest.approx(2)
    assert p.RAZON_NORMAL < 2
