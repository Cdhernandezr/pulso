"""Bitácora de lo que XM dice y cuándo lo dice, antes de limpiar nada.

XM corrige valores ya publicados y nuestra base de datos los sobrescribe. Aquí queda cada versión:
se agrega una línea cuando aparece un dato nuevo o cuando cambia uno conocido, y nunca se borra nada.
Así se puede saber qué mostraba la web cualquier día y medir cuánto tarda y cuánto corrige XM.

    python -m pulso_data.crudo CARPETA     resume los atrasos y las correcciones

Columnas: `visto` (hora de Colombia en que lo leímos), `metrica` (nombre que usa XM), `fecha` y
`valor`, tal como llegó. Las métricas por hora llevan sus 24 valores separados por «;». Un `valor`
vacío significa que XM retiró el dato.
"""

from __future__ import annotations

import csv
import sys
from collections.abc import Iterable
from datetime import datetime
from pathlib import Path
from typing import Any

import pandas as pd

COLUMNAS = ["visto", "metrica", "fecha", "valor"]
HORAS = [f"Hour{h:02d}" for h in range(1, 25)]


def aplanar(respuestas: Iterable[tuple[str, list[dict[str, Any]]]]) -> dict[tuple[str, str], str]:
    """De las respuestas de XM a {(métrica, fecha): valor}, sin interpretar los números."""
    datos = {}
    for metrica, items in respuestas:
        for item in items:
            for entidad in item.get("DailyEntities") or []:
                datos[metrica, item["Date"][:10]] = str(entidad["Value"] or "")
            for entidad in item.get("HourlyEntities") or []:
                datos[metrica, item["Date"][:10]] = ";".join(str(entidad["Values"].get(h) or "") for h in HORAS)
    return {clave: valor for clave, valor in datos.items() if valor.strip(";")}


def leer(carpeta: Path) -> pd.DataFrame:
    archivos = sorted(carpeta.glob("xm-*.csv"))
    # Todo como texto: «0.70» y «0.7» deben seguir siendo lo que XM escribió.
    partes = [pd.read_csv(a, dtype=str, keep_default_na=False) for a in archivos]
    return pd.concat(partes, ignore_index=True) if partes else pd.DataFrame(columns=COLUMNAS, dtype=str)


def anotar(carpeta: Path, respuestas: Iterable[tuple[str, list[dict[str, Any]]]], ahora: datetime) -> int:
    """Agrega a la bitácora lo nuevo y lo corregido. Devuelve cuántas líneas agregó."""
    actual = aplanar(respuestas)
    ultimo = {(f.metrica, f.fecha): f.valor for f in leer(carpeta).itertuples()}
    cambios = {clave: valor for clave, valor in actual.items() if ultimo.get(clave) != valor}
    # Un dato conocido que falta entre las fechas que XM sí devolvió fue retirado. Fuera de ellas no
    # se sabe: puede que no lo hayamos pedido o que la respuesta llegara cortada.
    for metrica in {m for m, _ in actual}:
        fechas = [f for m, f in actual if m == metrica]
        for (m, fecha), valor in ultimo.items():
            if m == metrica and valor and min(fechas) < fecha < max(fechas) and (m, fecha) not in actual:
                cambios[m, fecha] = ""
    if cambios:
        carpeta.mkdir(parents=True, exist_ok=True)
        archivo = carpeta / f"xm-{ahora:%Y}.csv"
        nuevo = not archivo.exists()
        with archivo.open("a", encoding="utf-8", newline="") as f:
            salida = csv.writer(f, lineterminator="\n")
            if nuevo:
                salida.writerow(COLUMNAS)
            salida.writerows([f"{ahora:%Y-%m-%d %H:%M}", m, d, v] for (m, d), v in sorted(cambios.items()))
    return len(cambios)


def _numero(valor: str) -> float:
    """El valor, o el promedio del día si la métrica es por horas."""
    partes = [float(v) for v in valor.split(";") if v]
    return sum(partes) / len(partes) if partes else float("nan")


def medir(bitacora: pd.DataFrame) -> pd.DataFrame:
    """Por métrica: días de atraso al publicar, y tamaño y antigüedad de las correcciones."""
    b = bitacora.assign(
        visto=pd.to_datetime(bitacora["visto"]), dia=pd.to_datetime(bitacora["fecha"]), numero=bitacora["valor"].map(_numero)
    )
    b["edad"] = (b["visto"].dt.normalize() - b["dia"]).dt.days
    grupo = b.groupby(["metrica", "fecha"], sort=False)
    b["cambio"] = 100 * (b["numero"] / grupo["numero"].shift() - 1).abs()
    primera = grupo.cumcount() == 0
    # La primera lectura trae meses ya publicados: no dice cuándo salieron.
    publicados = b[primera & (b["visto"] > b["visto"].min())]
    corregidos = b[~primera & (b["cambio"] > 0)]
    return pd.DataFrame(
        {
            "nuevos": publicados.groupby("metrica").size(),
            "atraso_mediano": publicados.groupby("metrica")["edad"].median(),
            "atraso_max": publicados.groupby("metrica")["edad"].max(),
            "correcciones": corregidos.groupby("metrica").size(),
            "cambio_mediano_%": corregidos.groupby("metrica")["cambio"].median().round(2),
            "cambio_max_%": corregidos.groupby("metrica")["cambio"].max().round(2),
            "edad_max_corregida": corregidos.groupby("metrica")["edad"].max(),
        },
        index=sorted(b["metrica"].unique()),
    ).fillna({"nuevos": 0, "correcciones": 0})


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit("Uso: python -m pulso_data.crudo CARPETA")
    bitacora = leer(Path(sys.argv[1]))
    if bitacora.empty:
        sys.exit("La bitácora está vacía")
    print(f"{len(bitacora)} líneas, desde {bitacora['visto'].min()} hasta {bitacora['visto'].max()}\n")
    print(medir(bitacora).to_string(na_rep="-"))


if __name__ == "__main__":
    main()
