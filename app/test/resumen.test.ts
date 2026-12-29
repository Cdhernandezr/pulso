import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import type { Resumen } from "../shared/resumen";

const RESUMEN: Resumen = {
  fecha: "2026-12-27",
  nivel: 71.1,
  normal: 76,
  p10: 65.1,
  p90: 83.9,
  haceUnaSemana: 72.8,
  referencia: { desde: 2003, hasta: 2025 },
  aportes: { fecha: "2026-12-27", valor: 36.7 },
  precio: { hasta: "2026-12-25", dias: 30, valor: 950.48, haceUnAnio: 281.53 },
  estacional: [["2026-12-20", 65, 76, 84, 72.8], ["2026-12-27", 65.1, 76, 83.9, 71.1]],
  mensual: { desde: 2026, nivel: [71], aportes: [55], precio: [null] },
};

const enviar = (cuerpo: unknown, token = "token-de-prueba") =>
  exports.default.fetch("http://pulso.test/api/internal/resumen", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(cuerpo),
  });
const leer = () => exports.default.fetch("http://pulso.test/api/resumen");

describe("resumen de la web", () => {
  it("responde 404 mientras no hay datos", async () => {
    expect((await leer()).status).toBe(404);
  });

  it("devuelve lo último que se guardó", async () => {
    await enviar({ ...RESUMEN, nivel: 60 });
    expect((await enviar(RESUMEN)).status).toBe(200);
    const r = await leer();
    expect(r.headers.get("Content-Type")).toContain("application/json");
    expect(await r.json()).toEqual(RESUMEN);
  });

  it("rechaza una clave falsa", async () => {
    expect((await enviar(RESUMEN, "otra")).status).toBe(401);
    expect((await leer()).status).toBe(404);
  });

  it.each([
    ["sin nivel", { ...RESUMEN, nivel: null }],
    ["con un nivel imposible", { ...RESUMEN, nivel: 711 }],
    ["con una fecha inexistente", { ...RESUMEN, fecha: "2026-02-30" }],
  ])("rechaza un resumen %s y conserva el anterior", async (_, malo) => {
    await enviar(RESUMEN);
    expect((await enviar(malo)).status).toBe(400);
    expect(await (await leer()).json()).toEqual(RESUMEN);
  });
});
