import { expect, test, type Page } from "@playwright/test";
import type { UltimosDatos } from "../shared/api";

const DATOS: UltimosDatos = {
  reservoirPct: { date: "2026-12-21", value: 0.72446 },
  reservoirPctWeekAgo: { date: "2026-12-14", value: 0.74295 },
  inflowPct: { date: "2026-12-21", value: 0.40591 },
  priceCopKwh: { date: "2026-12-19", value: 725.51525 },
};

const responder = (page: Page, json: UltimosDatos) =>
  page.route("**/api/grid/latest", (ruta) => ruta.fulfill({ json }));

test("muestra el nivel, su fecha y el cambio semanal", async ({ page }) => {
  await responder(page, DATOS);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Los embalses de Colombia están al");
  await expect(page.getByText("72,4 %")).toBeVisible();
  await expect(page.getByText("Dato del 21 de diciembre de 2026")).toBeVisible();
  await expect(page.getByText("Bajó 1,8 puntos desde el 14 de diciembre de 2026")).toBeVisible();
  await expect(page.getByText("$726")).toBeVisible();
  await expect(page.getByText("19 de diciembre de 2026")).toBeVisible();
});

test("cabe en la pantalla sin desplazamiento horizontal", async ({ page }) => {
  await responder(page, DATOS);
  await page.goto("/");
  await expect(page.getByText("72,4 %")).toBeVisible();
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(sobra).toBeLessThanOrEqual(0);
});

test("avisa si la API falla", async ({ page }) => {
  await page.route("**/api/grid/latest", (ruta) => ruta.fulfill({ status: 500 }));
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("No pudimos consultar los datos");
});

test("lo dice cuando todavía no hay datos", async ({ page }) => {
  await responder(page, { reservoirPct: null, reservoirPctWeekAgo: null, inflowPct: null, priceCopKwh: null });
  await page.goto("/");
  await expect(page.getByText("Todavía no hay datos cargados.")).toBeVisible();
});
