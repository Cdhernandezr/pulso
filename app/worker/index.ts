import { Hono } from "hono";
import { requiereToken } from "./auth";
import { resumen } from "../shared/resumen";
import { guardarLote, loteXm, ultimosDatos } from "./grid";
import { guardarResumen, leerResumen } from "./resumen";

const app = new Hono<{ Bindings: Env }>().basePath("/api");

app.get("/grid/latest", async (c) => {
  // XM actualiza una vez al día: cinco minutos de caché no se notan y ahorran lecturas.
  c.header("Cache-Control", "public, max-age=300");
  return c.json(await ultimosDatos(c.env.DB));
});

app.get("/resumen", async (c) => {
  const texto = await leerResumen(c.env.DB);
  if (!texto) return c.json({ error: "Aún no hay datos" }, 404);
  c.header("Cache-Control", "public, max-age=300");
  return c.body(texto, 200, { "Content-Type": "application/json" });
});

app.post("/internal/resumen", requiereToken, async (c) => {
  const datos = resumen.safeParse(await c.req.json().catch(() => undefined));
  if (!datos.success) {
    return c.json({ error: "Datos inválidos", detalles: datos.error.issues.slice(0, 5) }, 400);
  }
  await guardarResumen(c.env.DB, datos.data);
  return c.json({ fecha: datos.data.fecha });
});

app.post("/internal/grid", requiereToken, async (c) => {
  const cuerpo = await c.req.json().catch(() => undefined);
  const lote = loteXm.safeParse(cuerpo);
  if (!lote.success) {
    return c.json({ error: "Datos inválidos", detalles: lote.error.issues.slice(0, 5) }, 400);
  }
  return c.json(await guardarLote(c.env.DB, lote.data));
});

app.notFound((c) => c.json({ error: "No existe esa ruta" }, 404));
app.onError((error, c) => {
  console.error(error);
  return c.json({ error: "Error interno" }, 500);
});

export default app;
