"""Predicción del precio de bolsa a 1 semana, 1 mes, 3 meses y 6 meses. Es un experimento.

    python -m pulso_data.prediccion              prueba el modelo con años pasados y predice desde hoy
    python -m pulso_data.prediccion --registrar  además guarda el pronóstico para juzgarlo después

La regla que sostiene todo: para cada fecha se usa solo lo que ya estaba publicado ese día.
`tests/test_prediccion.py` lo comprueba borrando el futuro y viendo que nada cambia.
"""

from __future__ import annotations

import argparse
import io
import json
from datetime import date, timedelta
from pathlib import Path

import httpx
import numpy as np
import pandas as pd

from . import xm
from .actualizar import DIAS_RECIENTES, HISTORICO, desde_cuando, hoy

CACHE = Path(__file__).resolve().parents[1] / ".cache"
PROGRAMADO = HISTORICO.with_name("costo_programado.parquet")
REGISTRO = HISTORICO.with_name("pronosticos.csv")
NOAA = "https://www.cpc.ncep.noaa.gov"
FUENTES = {
    "oceano.txt": f"{NOAA}/data/indices/sstoi.indices",
    "calor.txt": f"{NOAA}/products/analysis_monitoring/ocean/index/heat_content_index.txt",
    "ipc.json": "https://api.worldbank.org/v2/country/COL/indicator/FP.CPI.TOTL?format=json&date=1999:2100&per_page=200",
}
# Días que dura cada plazo, contados desde el día en que se predice.
PLAZOS = {"1 semana": (1, 7), "1 mes": (1, 30), "3 meses": (61, 90), "6 meses": (151, 180)}
# Días que tarda XM en publicar cada dato.
RETRASO_PRECIO, RETRASO_AGUA = 2, 1
# La NOAA publica el promedio de un mes en los primeros días del siguiente.
DIA_NOAA = 10
PRIMER_ENTRENAMIENTO = "2003-04-01"
FUERZA = 200  # cuánto se frena a cada factor para que no memorice el pasado
EPOCA = ["s1", "c1", "s2", "c2"]
FACTORES = [
    "p7", "p30", "p90", "vol",  # precio reciente y cuánto varía
    "nivel", "cambio", "rios15", "rios90", "reserva",  # agua
    "nino", "giro", "calor", "nino_previsto",  # océano Pacífico
]
# Lo que ya ofrecieron las empresas para hoy. A más de una semana no mejora la predicción.
OFERTAS = ["programado_hoy", "programado_3d"]
# La regla de emergencia que la CREG activó el 5 de septiembre de 2026 vence, a más tardar, este día.
FIN_REGLA = pd.Timestamp(2027, 5, 31)
# Sin emergencia, el precio queda entre 1,1 y 1,4 veces lo programado. En las de 2024 y 2026 pasó de ahí.
RAZON_NORMAL = 1.4


def factores(plazo: str) -> list[str]:
    return FACTORES + OFERTAS if plazo == "1 semana" else FACTORES


def descargar_fuentes() -> dict[str, str]:
    CACHE.mkdir(exist_ok=True)
    textos = {}
    with httpx.Client(timeout=60, follow_redirects=True) as cliente:
        for nombre, url in FUENTES.items():
            r = cliente.get(url)
            r.raise_for_status()
            (CACHE / nombre).write_text(r.text, encoding="utf-8")
            textos[nombre] = r.text
    return textos


def leer_oceano(temperatura: str, calor: str) -> pd.DataFrame:
    """Un mes por fila: anomalía de temperatura en la zona Niño 3.4 y calor bajo la superficie."""

    def serie(texto: str, saltar: int) -> pd.Series:
        t = pd.read_csv(io.StringIO(texto), sep=r"\s+", skiprows=saltar, header=None)
        # En ambos archivos: año, mes y, al final, la columna que nos interesa.
        return pd.Series(t.iloc[:, -1].astype(float).values, pd.to_datetime(dict(year=t[0], month=t[1], day=1)))

    m = pd.DataFrame({"nino": serie(temperatura, 1), "calor": serie(calor, 2)}).dropna()
    m["giro"] = m["nino"].diff(3)
    return m.dropna()


def leer_ipc(texto: str) -> pd.Series:
    """Índice de precios por día. Los años sin dato repiten la última inflación conocida."""
    anual = {int(f["date"]): f["value"] for f in json.loads(texto)[1] if f["value"]}
    ultimo = max(anual)
    for anio in range(ultimo + 1, hoy().year + 2):
        anual[anio] = anual[anio - 1] * anual[ultimo] / anual[ultimo - 1]
    puntos = pd.Series({pd.Timestamp(a, 7, 1): v for a, v in anual.items()}).sort_index()
    return puntos.resample("D").interpolate()


def _regresion(x: np.ndarray, y: np.ndarray, fuerza: float) -> np.ndarray:
    """Regresión lineal con freno (ridge). El primer coeficiente es el punto de partida."""
    a = np.c_[np.ones(len(x)), x]
    freno = np.eye(a.shape[1]) * fuerza
    freno[0, 0] = 0
    return np.linalg.solve(a.T @ a + freno, a.T @ y)


def prever_nino(oceano: pd.DataFrame, mes: pd.Timestamp, adelanto: int) -> float:
    """Temperatura esperada `adelanto` meses después de `mes`, aprendida de años anteriores.

    Se ajusta por separado para cada mes del año: El Niño suele crecer desde mitad de año y
    apagarse hacia marzo.
    """
    cols = ["nino", "calor", "giro"]
    antes = oceano[(oceano.index.month == mes.month) & (oceano.index < mes)]
    destino = antes.index + pd.DateOffset(months=adelanto)
    despues = oceano["nino"].reindex(destino).values
    sirve = (destino <= mes) & ~np.isnan(despues)
    b = _regresion(antes[cols].values[sirve], despues[sirve], 2)
    return float(np.r_[1, oceano.loc[mes, cols].astype(float)] @ b)


def _normal(nivel: pd.Series) -> pd.Series:
    """Nivel mediano de los años anteriores en la misma época."""
    salida = pd.Series(np.nan, nivel.index)
    for anio in range(2003, nivel.index[-1].year + 1):
        h = nivel[nivel.index.year < anio].dropna()
        dia, valores = h.index.day_of_year.values, h.values
        fechas = nivel.index[nivel.index.year == anio]
        distancia = {k: abs(dia - k) for k in set(fechas.day_of_year)}
        medianas = {k: np.median(valores[(d <= 15) | (d >= 350)]) for k, d in distancia.items()}
        salida[fechas] = [medianas[f.day_of_year] for f in fechas]
    return salida


def preparar(diario: pd.DataFrame, oceano: pd.DataFrame, ipc: pd.Series, plazo: str) -> pd.DataFrame:
    """Una fila por día: lo que se sabía ese día, y en `objetivo` lo que pasó después."""
    d = diario.set_axis(pd.to_datetime(diario.index)).asfreq("D")
    inicio, fin = PLAZOS[plazo]
    # Pesos de julio de 2026, siempre los mismos, para que los umbrales signifiquen lo mismo.
    real = (d["price_cop_kwh"] / ipc.reindex(d.index) * ipc[pd.Timestamp(2026, 7, 1)]).interpolate(limit=3, limit_area="inside")
    precio = np.log(real).shift(RETRASO_PRECIO)
    agua = d.shift(RETRASO_AGUA)
    nivel = agua["reservoir_pct"].ffill(limit=5)

    t = pd.DataFrame(index=d.index)
    for dias in (7, 30, 90):
        t[f"p{dias}"] = precio.rolling(dias, min_periods=dias * 2 // 3).mean()
    t["vol"] = precio.diff().rolling(30, min_periods=20).std()
    # Lo programado suele quedar algo por debajo del precio final: se suma la diferencia habitual.
    # Solo de los últimos 14 días, porque una regla nueva de la CREG la cambia de un día para otro.
    programado = np.log(d["programado"] / ipc.reindex(d.index) * ipc[pd.Timestamp(2026, 7, 1)])
    habitual = (precio - programado.shift(RETRASO_PRECIO)).rolling(14, min_periods=7).median()
    t["programado_hoy"] = programado + habitual - t["p7"]
    t["programado_3d"] = programado.rolling(3, min_periods=2).mean() + habitual - t["p7"]
    t["nivel"] = nivel - _normal(d["reservoir_pct"])
    t["cambio"] = t["nivel"].diff(30)
    t["rios15"] = agua["inflow_pct"].rolling(15, min_periods=10).mean()
    t["rios90"] = agua["inflow_pct"].rolling(90, min_periods=60).mean()
    consumo = d["demand_kwh"].shift(RETRASO_PRECIO).rolling(30, min_periods=15).mean()
    t["reserva"] = agua["reservoir_kwh"].ffill(limit=5) / consumo

    atraso = np.where(t.index.day >= DIA_NOAA, 1, 2)
    mes = (t.index.to_period("M") - atraso).to_timestamp()
    for c in ("nino", "calor", "giro"):
        t[c] = oceano[c].reindex(mes).values
    centro = (inicio + fin) // 2
    adelanto = round(centro / 30) + 1
    previsto = {m: prever_nino(oceano, m, adelanto) for m in mes.unique() if m in oceano.index and m.year >= 2002}
    t["nino_previsto"] = [previsto.get(m, np.nan) for m in mes]

    vuelta = 2 * np.pi * (t.index + pd.Timedelta(days=centro)).day_of_year / 365.25
    for k in (1, 2):
        t[f"s{k}"], t[f"c{k}"] = np.sin(k * vuelta), np.cos(k * vuelta)

    largo = fin - inicio + 1
    t["objetivo"] = np.log(real.rolling(largo, min_periods=largo * 4 // 5).mean().shift(-fin))
    t["conocido"] = t.index + pd.Timedelta(days=fin + RETRASO_PRECIO)
    return t[t.index >= PRIMER_ENTRENAMIENTO]


def _predecir(tabla: pd.DataFrame, corte: pd.Timestamp, nuevos: pd.DataFrame, cols: list[str]) -> np.ndarray:
    """Entrena con lo que ya se conocía en `corte`. Predice cuánto se alejará del precio de hoy."""
    pasado = tabla[tabla["conocido"] < corte].dropna(subset=[*cols, "objetivo"]).iloc[::5]
    media, escala = pasado[cols].mean(), pasado[cols].std()
    b = _regresion(((pasado[cols] - media) / escala).values, (pasado["objetivo"] - pasado["p7"]).values, FUERZA)
    x = ((nuevos[cols] - media) / escala).values
    return nuevos["p7"].values + np.c_[np.ones(len(x)), x] @ b


def probar(tabla: pd.DataFrame, cols: list[str], desde: int = 2014) -> pd.DataFrame:
    """Repite la historia: el día 1 de cada mes predice con un modelo entrenado hasta ese año."""
    casos = tabla[(tabla.index.day == 1) & (tabla.index.year >= desde)].dropna(subset=[*cols, "objetivo"])
    partes = []
    for anio, c in casos.groupby(casos.index.year):
        corte = pd.Timestamp(anio, 1, 1)
        partes.append(
            c[["objetivo", "conocido", "p7", "p30"]].assign(
                modelo=_predecir(tabla, corte, c, cols + EPOCA),
                solo_precio=_predecir(tabla, corte, c, ["p7", "p30", "p90", *EPOCA]),
            )
        )
    return pd.concat(partes)


def error_pct(r: pd.DataFrame, columna: str) -> float:
    """Error medio: 50 significa equivocarse, en promedio, por un factor de 1,5."""
    if r[columna].isna().any():
        raise ValueError(f"Hay casos sin predicción en «{columna}»; el error saldría mejor de lo que es")
    return 100 * float(np.exp((r["objetivo"] - r[columna]).abs().mean()) - 1)


def rango(errores: np.ndarray, centro: float) -> tuple[float, float]:
    bajo, alto = np.quantile(errores, [0.1, 0.9])
    return centro + bajo, centro + alto


def cobertura(r: pd.DataFrame, desde: int) -> float:
    """Porcentaje de veces que el precio cayó en un rango que prometía contener el 80 %."""
    aciertos = []
    for fecha, fila in r[r.index.year >= desde].iterrows():
        previos = r[r["conocido"] <= fecha]
        bajo, alto = rango((previos["objetivo"] - previos["modelo"]).values, fila["modelo"])
        aciertos.append(bajo <= fila["objetivo"] <= alto)
    return 100 * float(np.mean(aciertos))


def leer_programado() -> pd.Series:
    """El archivo guardado más lo reciente. Si no hay archivo, lo crea."""
    if not PROGRAMADO.exists():
        xm.descargar_costo_programado(date(2002, 12, 1), hoy()).to_frame().to_parquet(PROGRAMADO)
    guardado = pd.read_parquet(PROGRAMADO)["programado"]
    inicio = min(date.fromisoformat(guardado.index[-1]), hoy()) - timedelta(days=DIAS_RECIENTES)
    return xm.descargar_costo_programado(inicio, hoy()).combine_first(guardado)


def razon_reciente(diario: pd.DataFrame) -> float:
    """Cuántas veces lo programado costó el precio final en los últimos 14 días con dato."""
    return float((diario["price_cop_kwh"] / diario["programado"]).dropna().tail(14).median())


def registrar(nuevos: pd.DataFrame) -> None:
    """Agrega los pronósticos. Uno ya guardado nunca se cambia: si no, la prueba no valdría."""
    todo = pd.concat([pd.read_csv(REGISTRO), nuevos]) if REGISTRO.exists() else nuevos
    todo.drop_duplicates(["hecho", "plazo"], keep="first").to_csv(REGISTRO, index=False, lineterminator="\n")


def revisar(registro: pd.DataFrame, precio: pd.Series) -> pd.DataFrame:
    """Compara con la realidad los pronósticos cuyo periodo ya terminó."""
    precio = precio.dropna()
    r = registro[registro["hasta"] <= precio.index[-1]].copy()
    r["real"] = [precio[a:b].mean() for a, b in zip(r["desde"], r["hasta"])]
    for c in ("pronostico", "como_la_ultima_semana"):
        r[f"error_{c}"] = 100 * (np.exp(np.abs(np.log(r["real"] / r[c]))) - 1)
    r["en_rango"] = r["real"].between(r["bajo"], r["alto"])
    return r


def main() -> None:
    p = argparse.ArgumentParser(description="Predicción experimental del precio de bolsa")
    p.add_argument("--registrar", action="store_true", help="guarda el pronóstico de hoy")
    guardar = p.parse_args().registrar

    textos = descargar_fuentes()
    oceano, ipc = leer_oceano(textos["oceano.txt"], textos["calor.txt"]), leer_ipc(textos["ipc.json"])
    historico = pd.read_parquet(HISTORICO)
    diario = xm.descargar_diarios(desde_cuando(historico), hoy()).combine_first(historico)
    diario = diario.join(leer_programado(), how="outer")[diario.index[0]:]

    print("Error medio al predecir 2022-2026, años que no se usaron para elegir el modelo")
    print(f"{'plazo':10}{'casos':>6}{'como el último mes':>20}{'como la última semana':>23}{'solo precio':>13}{'modelo':>8}{'rango 80 %':>12}")
    pronosticos, filas = [], []
    for plazo, (inicio, fin) in PLAZOS.items():
        tabla = preparar(diario, oceano, ipc, plazo)
        cols = factores(plazo)
        r = probar(tabla, cols)
        f = r[r.index.year >= 2022]
        acierto = cobertura(r, 2022)
        e = [error_pct(f, c) for c in ("p30", "p7", "solo_precio", "modelo")]
        print(f"{plazo:10}{len(f):6}{e[0]:19.0f}%{e[1]:22.0f}%{e[2]:12.0f}%{e[3]:7.0f}%{acierto:11.0f}%")

        ahora = tabla.dropna(subset=cols).iloc[[-1]]
        dia = ahora.index[0]
        centro = float(_predecir(tabla, dia + pd.Timedelta(days=1), ahora, cols + EPOCA)[0])
        bajo, alto = rango((r["objetivo"] - r["modelo"]).values, centro)
        # De pesos de julio de 2026 a los del periodo que se predice.
        a, b = dia + pd.Timedelta(days=inicio), dia + pd.Timedelta(days=fin)
        pesos = ipc[a + pd.Timedelta(days=(fin - inicio) // 2)] / ipc[pd.Timestamp(2026, 7, 1)]
        v = [round(float(np.exp(x) * pesos) / 10) * 10 for x in (centro, bajo, alto, float(ahora["p7"].iloc[0]))]
        filas.append([dia.date(), plazo, a.date(), b.date(), *v])
        aviso = "  OJO: la regla de emergencia puede haber terminado" if b > FIN_REGLA else ""
        pronosticos.append(f"{plazo:10}{a:%Y-%m-%d} a {b:%Y-%m-%d}   ${v[0]:,}   entre ${v[1]:,} y ${v[2]:,} (rangos así acertaron el {acierto:.0f} %){aviso}")
    print(f"\nPronóstico hecho con datos hasta {dia:%Y-%m-%d}, en pesos por kWh")
    print("\n".join(pronosticos))
    if (razon := razon_reciente(diario)) > RAZON_NORMAL:
        print(f"OJO: el precio es {razon:.1f} veces lo programado; lo normal es hasta {RAZON_NORMAL}. Las reglas del mercado cambiaron.")
    if guardar:
        columnas = ["hecho", "plazo", "desde", "hasta", "pronostico", "bajo", "alto", "como_la_ultima_semana"]
        registrar(pd.DataFrame(filas, columns=columnas))
        print(f"\nGuardado en {REGISTRO}")
    if REGISTRO.exists():
        juzgados = revisar(pd.read_csv(REGISTRO), diario["price_cop_kwh"])
        if len(juzgados):
            print("\nPronósticos guardados que ya se pueden juzgar (error medio en %, y proporción dentro del rango)")
            print(juzgados.groupby("plazo", sort=False)[["error_pronostico", "error_como_la_ultima_semana", "en_rango"]].mean().round(2))


if __name__ == "__main__":
    main()
