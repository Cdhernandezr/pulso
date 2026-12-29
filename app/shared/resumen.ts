import { z } from "zod";

const porcentaje = z.number().nonnegative();
const pesos = z.number().nonnegative();
const serie = z.array(z.number().nonnegative().nullable()).min(1).max(1200);

/**
 * Lo que muestra la web, ya calculado por `data/pulso_data/resumen.py`.
 * Niveles y aportes van en porcentaje: 71.1 es 71,1 %.
 */
export const resumen = z.object({
  fecha: z.iso.date(),
  nivel: porcentaje.max(120),
  /** Mediana de los años de `referencia` para esta época, y percentiles 10 y 90. */
  normal: porcentaje,
  p10: porcentaje,
  p90: porcentaje,
  haceUnaSemana: porcentaje,
  referencia: z.object({ desde: z.number().int(), hasta: z.number().int() }),
  aportes: z.object({ fecha: z.iso.date(), valor: porcentaje }),
  /** Promedio de los últimos `dias` días y de esos mismos días un año antes. */
  precio: z.object({ hasta: z.iso.date(), dias: z.number().int(), valor: pesos, haceUnAnio: pesos }),
  /** Un punto por semana, los últimos doce meses: [fecha, p10, mediana, p90, nivel]. */
  estacional: z.array(z.tuple([z.iso.date(), porcentaje, porcentaje, porcentaje, porcentaje.nullable()])).min(2).max(60),
  /** Promedios mensuales seguidos, desde enero de `desde`. */
  mensual: z.object({ desde: z.number().int(), nivel: serie, aportes: serie, precio: serie }),
});

export type Resumen = z.infer<typeof resumen>;
