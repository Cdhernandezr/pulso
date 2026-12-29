import { integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Una fila por día. Las columnas admiten null porque XM publica cada métrica con
 * distinto retraso: el nivel de hoy puede existir antes que el precio de hoy.
 */
export const gridDaily = sqliteTable("grid_daily", {
  date: text("date").primaryKey().notNull(),
  reservoirPct: real("reservoir_pct"),
  reservoirKwh: real("reservoir_kwh"),
  inflowPct: real("inflow_pct"),
  inflowKwh: real("inflow_kwh"),
  priceCopKwh: real("price_cop_kwh"),
  scarcityPriceCopKwh: real("scarcity_price_cop_kwh"),
  demandKwh: real("demand_kwh"),
});

/** Lo que muestra la web, ya calculado. Una sola fila que se reemplaza cada día. */
export const summary = sqliteTable("summary", {
  id: integer("id").primaryKey().notNull(),
  body: text("body").notNull(),
});

/** Precio de bolsa por hora (0 a 23, hora de Colombia). Solo se guarda lo reciente. */
export const priceHourly = sqliteTable(
  "price_hourly",
  {
    date: text("date").notNull(),
    hour: integer("hour").notNull(),
    priceCopKwh: real("price_cop_kwh").notNull(),
  },
  (t) => [primaryKey({ columns: [t.date, t.hour] })],
);
