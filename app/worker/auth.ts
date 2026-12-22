import { createMiddleware } from "hono/factory";

const sha256 = (texto: string) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));

/**
 * Compara sin revelar por el tiempo de respuesta cuántos caracteres coinciden.
 * timingSafeEqual exige longitudes iguales, y el hash siempre mide 32 bytes.
 */
async function iguales(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([sha256(a), sha256(b)]);
  return crypto.subtle.timingSafeEqual(ha, hb);
}

export const requiereToken = createMiddleware<{ Bindings: Env }>(async (c, next) => {
  const esperado = c.env.INGEST_TOKEN;
  // Sin clave configurada se cierra la puerta, en vez de aceptar un token vacío.
  if (!esperado) return c.json({ error: "Falta configurar INGEST_TOKEN" }, 503);

  const recibido = c.req.header("Authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!recibido || !(await iguales(recibido, esperado))) {
    return c.json({ error: "Token inválido" }, 401);
  }
  await next();
});
