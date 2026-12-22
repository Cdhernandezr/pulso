import { Hono } from "hono";
import { requiereToken } from "./auth";
import { guardarLote, loteXm, ultimosDatos } from "./grid";

const app = new Hono<{ Bindings: Env }>().basePath("/api");

app.get("/grid/latest", async (c) => {
  // XM actualiza una vez al día: cinco minutos de caché no se notan y ahorran lecturas.
  c.header("Cache-Control", "public, max-age=300");
  return c.json(await ultimosDatos(c.env.DB));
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
