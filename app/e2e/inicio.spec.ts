import { expect, test, type Page } from "@playwright/test";
import type { Resumen } from "../shared/resumen";

const RESUMEN = "**/api/resumen";
const MESES = 24 * 12;

const DATOS: Resumen = {
  fecha: "2026-12-27", nivel: 71.1, normal: 76, p10: 65.1, p90: 83.9, haceUnaSemana: 72.8,
  referencia: { desde: 2003, hasta: 2025 },
  aportes: { fecha: "2026-12-27", valor: 36.7 },
  precio: { hasta: "2026-12-25", dias: 30, valor: 950.48, haceUnAnio: 281.53 },
  estacional: Array.from({ length: 53 }, (_, i) => [
    new Date(Date.UTC(2025, 11, 28 + i * 7)).toISOString().slice(0, 10), 50, 60, 70, 65,
  ]),
  mensual: {
    desde: 2003,
    nivel: Array.from({ length: MESES }, () => 60),
    aportes: Array.from({ length: MESES }, () => 90),
    precio: Array.from({ length: MESES }, (_, i) => 200 + i),
  },
};

const responder = (page: Page, cambios: Partial<Resumen> = {}) =>
  page.route(RESUMEN, (ruta) => ruta.fulfill({ json: { ...DATOS, ...cambios } }));

test("la portada dice el nivel, lo compara con lo normal y da la fecha", async ({ page }) => {
  await responder(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Los embalses de Colombia están algo por debajo de lo normal");
  await expect(page.getByText("71,1 %", { exact: true })).toBeVisible();
  await expect(page.getByText("Lo normal a esta fecha: 76,0 %")).toBeVisible();
  await expect(page.getByText("Bajó 1,7 puntos en una semana")).toBeVisible();
  await expect(page.getByText("Dato del 27 de diciembre de 2026")).toBeVisible();
  await expect(page.getByText("Ejemplo simulado")).toBeAttached();
});

for (const [nivel, frase] of [[60, "muy por debajo de lo normal"], [75.5, "en su nivel normal"], [90, "muy por encima de lo normal"]] as const) {
  test(`el titular con ${nivel} % dice «${frase}»`, async ({ page }) => {
    await responder(page, { nivel });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(frase);
  });
}

for (const [haceUnAnio, frase] of [[281.53, "cuesta 3,4 veces lo que"], [800, "un 19 % más"], [940, "casi lo mismo"], [1900, "un 50 % menos"]] as const) {
  test(`si hace un año costaba ${haceUnAnio}, dice «${frase}»`, async ({ page }) => {
    await responder(page, { precio: { ...DATOS.precio, haceUnAnio } });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "La energía en bolsa" })).toContainText(frase);
  });
}

test("un mes sin precio publicado dice «Sin dato» y no cero", async ({ page }) => {
  const precio = [...DATOS.mensual.precio.slice(0, -1), null];
  await responder(page, { mensual: { ...DATOS.mensual, precio } });
  await page.goto("/embalses");
  await expect(page.getByRole("slider", { name: "Precio en bolsa" })).toHaveAttribute("aria-valuetext", "diciembre de 2026: Sin dato");
});

test("las tres gráficas muestran la fecha y el valor junto al cursor", async ({ page }) => {
  await responder(page);
  await page.goto("/embalses");
  const precio = page.getByRole("slider", { name: "Precio en bolsa" });
  await precio.scrollIntoViewIfNeeded();
  await precio.hover({ position: { x: 2, y: 80 } });
  // Cinco años hasta diciembre de 2026: el primer punto es enero de 2022, en las tres a la vez.
  await expect(page.getByText("enero de 2022")).toHaveCount(3);
  await expect(precio.getByText("$428")).toBeVisible();
});

test("las gráficas se recorren con el teclado", async ({ page }) => {
  await responder(page);
  await page.goto("/embalses");
  const nivel = page.getByRole("slider", { name: "Nivel de los embalses", exact: true });
  await nivel.focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowRight");
  await expect(nivel).toHaveAttribute("aria-valuetext", /febrero de 2022: 60,0/);
});

for (const ruta of ["/", "/embalses"]) {
  test(`${ruta} cabe sin desplazamiento horizontal`, async ({ page }) => {
    await responder(page);
    await page.goto(ruta);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

test("quien pide menos movimiento no descarga la escena 3D", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const pedidos: string[] = [];
  page.on("request", (r) => pedidos.push(r.url()));
  await responder(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForTimeout(1000);
  expect(pedidos.filter((u) => u.includes("embalse3d"))).toEqual([]);
});

for (const [hoy, dias] of [["2026-12-31T12:00:00-05:00", 0], ["2027-01-06T23:30:00-05:00", 10]] as const) {
  test(`el ${hoy.slice(0, 10)} ${dias ? `avisa de que el dato tiene ${dias} días` : "no avisa de atraso"}`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(hoy));
    await responder(page);
    await page.goto("/");
    await expect(page.getByText("Dato del 27 de diciembre de 2026")).toBeVisible();
    await expect(page.getByText(/Tiene \d+ días/)).toHaveCount(dias ? 1 : 0);
    if (dias) await expect(page.getByText(`Tiene ${dias} días`)).toBeVisible();
  });
}

test("avisa si no hay datos", async ({ page }) => {
  await page.route(RESUMEN, (ruta) => ruta.fulfill({ status: 500 }));
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("No pudimos consultar los datos");
});
