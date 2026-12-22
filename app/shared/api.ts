/** Contrato entre la API y la web: si uno cambia, TypeScript avisa en el otro. */

export interface Medida {
  /** Día al que corresponde el dato, AAAA-MM-DD. XM publica cada métrica con distinto retraso. */
  date: string;
  value: number;
}

export interface UltimosDatos {
  /** Volumen útil de los embalses, fracción de 0 a 1. */
  reservoirPct: Medida | null;
  /** El mismo dato, siete días antes del anterior. */
  reservoirPctWeekAgo: Medida | null;
  /** Aportes de los ríos como fracción de la media histórica; puede superar 1. */
  inflowPct: Medida | null;
  /** Precio de bolsa promedio del día, COP/kWh. */
  priceCopKwh: Medida | null;
}
