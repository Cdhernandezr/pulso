import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import type { UltimosDatos } from "../shared/api";

const VACIA = {
  reservoir_pct: null,
  reservoir_kwh: null,
  inflow_pct: null,
  inflow_kwh: null,
  price_cop_kwh: null,
  scarcity_price_cop_kwh: null,
  demand_kwh: null,
};
const dia = (date: string, datos: Partial<Record<keyof typeof VACIA, number>>) => ({ date, ...VACIA, ...datos });

const enviar = (cuerpo: unknown, token: string | null = "token-de-prueba") =>
  exports.default.fetch("http://pulso.test/api/internal/grid", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
  });

const ultimos = async () =>
  (await (await exports.default.fetch("http://pulso.test/api/grid/latest")).json()) as UltimosDatos;

const contar = async (tabla: string) => (await env.DB.prepare(`SELECT count(*) n FROM ${tabla}`).first<number>("n"));

describe("POST /api/internal/grid", () => {
  it.each([["sin token", null], ["con un token falso", "otro"]])("rechaza peticiones %s", async (_, token) => {
    expect((await enviar({ daily: [dia("2026-12-20", { reservoir_pct: 0.7 })] }, token)).status).toBe(401);
    expect(await contar("grid_daily")).toBe(0);
  });

  it.each([
    ["un nivel imposible", { daily: [dia("2026-12-20", { reservoir_pct: 72.7 })] }],
    ["un precio negativo", { daily: [dia("2026-12-20", { price_cop_kwh: -1 })] }],
    ["una fecha inexistente", { daily: [dia("2026-02-30", {})] }],
    ["la hora 24", { hourly: [{ date: "2026-12-20", hour: 24, price_cop_kwh: 1 }] }],
    ["texto que no es JSON", "hola"],
  ])("rechaza %s", async (_, cuerpo) => {
    expect((await enviar(cuerpo)).status).toBe(400);
  });

  it("reenviar el mismo lote no crea duplicados", async () => {
    const lote = {
      daily: [dia("2026-12-20", { reservoir_pct: 0.7 })],
      hourly: [{ date: "2026-12-20", hour: 0, price_cop_kwh: 700 }],
    };
    expect((await enviar(lote)).status).toBe(200);
    expect((await enviar(lote)).status).toBe(200);
    expect(await contar("grid_daily")).toBe(1);
    expect(await contar("price_hourly")).toBe(1);
  });

  it("un valor nuevo corrige al anterior, pero un hueco no lo borra", async () => {
    await enviar({ daily: [dia("2026-12-20", { reservoir_pct: 0.7, price_cop_kwh: 900 })] });
    await enviar({ daily: [dia("2026-12-20", { reservoir_pct: 0.71 })] });
    const datos = await ultimos();
    expect(datos.reservoirPct?.value).toBe(0.71);
    expect(datos.priceCopKwh?.value).toBe(900);
  });

  it("acepta un lote de 500 días", async () => {
    const daily = Array.from({ length: 500 }, (_, i) =>
      dia(new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10), { reservoir_pct: 0.5 }),
    );
    expect(await (await enviar({ daily })).json()).toEqual({ daily: 500, hourly: 0 });
    expect(await contar("grid_daily")).toBe(500);
  });
});

describe("GET /api/grid/latest", () => {
  it("devuelve null cuando aún no hay datos", async () => {
    expect(await ultimos()).toEqual({
      reservoirPct: null,
      reservoirPctWeekAgo: null,
      inflowPct: null,
      priceCopKwh: null,
    });
  });

  it("da a cada métrica su propia fecha y compara con siete días antes", async () => {
    await enviar({
      daily: [
        dia("2026-12-14", { reservoir_pct: 0.743 }),
        dia("2026-12-19", { reservoir_pct: 0.729, price_cop_kwh: 725 }),
        dia("2026-12-21", { reservoir_pct: 0.725, inflow_pct: 0.44 }),
      ],
    });
    expect(await ultimos()).toEqual({
      reservoirPct: { date: "2026-12-21", value: 0.725 },
      reservoirPctWeekAgo: { date: "2026-12-14", value: 0.743 },
      inflowPct: { date: "2026-12-21", value: 0.44 },
      priceCopKwh: { date: "2026-12-19", value: 725 },
    });
  });
});

it("una ruta desconocida de la API responde 404 en JSON", async () => {
  const r = await exports.default.fetch("http://pulso.test/api/nada");
  expect(r.status).toBe(404);
  expect(await r.json()).toEqual({ error: "No existe esa ruta" });
});
