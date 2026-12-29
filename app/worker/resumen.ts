import type { Resumen } from "../shared/resumen";

/** Guarda el resumen entero en una sola fila: el nuevo reemplaza al anterior. */
export const guardarResumen = (d1: D1Database, datos: Resumen) =>
  d1
    .prepare("INSERT INTO summary (id, body) VALUES (1, ?1) ON CONFLICT (id) DO UPDATE SET body = excluded.body")
    .bind(JSON.stringify(datos))
    .run();

/** Devuelve el texto JSON tal como se guardó: volver a leerlo aquí solo gastaría procesador. */
export const leerResumen = (d1: D1Database) => d1.prepare("SELECT body FROM summary WHERE id = 1").first<string>("body");
