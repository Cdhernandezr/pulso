import { and, desc, isNotNull, lte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { z } from "zod";
import type { Medida, UltimosDatos } from "../shared/api";
import { gridDaily } from "./schema";

const positivo = z.number().nonnegative().nullable();

const filaDiaria = z.object({
  date: z.iso.date(),
  reservoir_pct: z.number().min(0).max(1.2).nullable(),
  reservoir_kwh: positivo,
  inflow_pct: positivo,
  inflow_kwh: positivo,
  price_cop_kwh: positivo,
  scarcity_price_cop_kwh: positivo,
  demand_kwh: positivo,
});

const filaHoraria = z.object({
  date: z.iso.date(),
  hour: z.number().int().min(0).max(23),
  price_cop_kwh: z.number().nonnegative(),
});

export const loteXm = z.object({
  daily: z.array(filaDiaria).max(1000).default([]),
  hourly: z.array(filaHoraria).max(1000).default([]),
});

const METRICAS = [
  "reservoir_pct",
  "reservoir_kwh",
  "inflow_pct",
  "inflow_kwh",
  "price_cop_kwh",
  "scarcity_price_cop_kwh",
  "demand_kwh",
] as const;

const campo = (nombre: string) => `value ->> '$.${nombre}'`;

/*
 * El lote entero viaja como un único parámetro JSON y json_each lo abre dentro de SQLite.
 * Así se evita el límite de 100 parámetros por consulta de D1.
 *
 * COALESCE(excluded.x, tabla.x): un dato nuevo corrige al anterior, pero un hueco no lo borra.
 * WHERE true: sin él, SQLite confunde ON CONFLICT con el ON de un JOIN.
 */
const GUARDAR_DIARIO = `
  INSERT INTO grid_daily (date, ${METRICAS.join(", ")})
  SELECT ${["date", ...METRICAS].map(campo).join(", ")} FROM json_each(?1) WHERE true
  ON CONFLICT (date) DO UPDATE SET
  ${METRICAS.map((m) => `${m} = COALESCE(excluded.${m}, grid_daily.${m})`).join(", ")}`;

const GUARDAR_HORARIO = `
  INSERT INTO price_hourly (date, hour, price_cop_kwh)
  SELECT ${["date", "hour", "price_cop_kwh"].map(campo).join(", ")} FROM json_each(?1) WHERE true
  ON CONFLICT (date, hour) DO UPDATE SET price_cop_kwh = excluded.price_cop_kwh`;

export async function guardarLote(d1: D1Database, lote: z.infer<typeof loteXm>) {
  const consultas = [];
  if (lote.daily.length) consultas.push(d1.prepare(GUARDAR_DIARIO).bind(JSON.stringify(lote.daily)));
  if (lote.hourly.length) consultas.push(d1.prepare(GUARDAR_HORARIO).bind(JSON.stringify(lote.hourly)));
  // batch es una transacción: se guarda todo o nada.
  if (consultas.length) await d1.batch(consultas);
  return { daily: lote.daily.length, hourly: lote.hourly.length };
}

type ColumnaPublica = "reservoirPct" | "inflowPct" | "priceCopKwh";

export async function ultimosDatos(d1: D1Database): Promise<UltimosDatos> {
  const db = drizzle(d1);

  /** Último valor existente de una métrica, opcionalmente hasta una fecha. */
  const ultimo = async (columna: ColumnaPublica, hasta?: string): Promise<Medida | null> => {
    const col = gridDaily[columna];
    const [fila] = await db
      .select({ date: gridDaily.date, value: col })
      .from(gridDaily)
      .where(and(isNotNull(col), hasta ? lte(gridDaily.date, hasta) : undefined))
      .orderBy(desc(gridDaily.date))
      .limit(1);
    return fila && fila.value !== null ? { date: fila.date, value: fila.value } : null;
  };

  const [reservoirPct, inflowPct, priceCopKwh] = await Promise.all([
    ultimo("reservoirPct"),
    ultimo("inflowPct"),
    ultimo("priceCopKwh"),
  ]);
  const reservoirPctWeekAgo = reservoirPct
    ? await ultimo("reservoirPct", restarDias(reservoirPct.date, 7))
    : null;
  return { reservoirPct, reservoirPctWeekAgo, inflowPct, priceCopKwh };
}

function restarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - dias);
  return d.toISOString().slice(0, 10);
}
