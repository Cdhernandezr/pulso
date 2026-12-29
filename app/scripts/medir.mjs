/*
 * Compara cuánto tardan en cargar varias compilaciones.
 *   node scripts/medir.mjs celular|computador repeticiones nombre=carpeta[?consulta] ...
 * Si el nombre empieza por 3D, espera a que la escena esté lista.
 * «celular» imita un equipo modesto: procesador 4 veces más lento, 1,6 Mbps y 150 ms de ida y vuelta.
 * No frena la tarjeta gráfica, así que los cuadros por segundo del 3D salen optimistas.
 */
import { chromium } from "@playwright/test";
import { servir } from "./servir.mjs";

const [perfil, repeticiones, ...versiones] = process.argv.slice(2);
const celular = perfil === "celular";
const mediana = (v) => v.filter((x) => x != null).sort((a, b) => a - b)[Math.floor(v.filter((x) => x != null).length / 2)] ?? null;
const navegador = await chromium.launch({ channel: process.env.CI ? undefined : "msedge", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });

async function medir(url, es3d) {
  const contexto = await navegador.newContext({ viewport: celular ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: celular ? 2.6 : 1 });
  const pagina = await contexto.newPage();
  const cdp = await contexto.newCDPSession(pagina);
  await cdp.send("Network.enable");
  let bytes = 0;
  cdp.on("Network.loadingFinished", (e) => (bytes += e.encodedDataLength));
  if (celular) {
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 93_750 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
  await pagina.addInitScript(() => {
    const m = (window.__m = { lcp: 0, bloqueo: 0, saltos: 0 });
    const ver = (type, f) => new PerformanceObserver((l) => l.getEntries().forEach(f)).observe({ type, buffered: true });
    ver("largest-contentful-paint", (e) => (m.lcp = e.startTime));
    ver("longtask", (e) => (m.bloqueo += e.duration - 50));
    ver("layout-shift", (e) => !e.hadRecentInput && (m.saltos += e.value));
  });
  await pagina.goto(url);
  if (es3d) await pagina.waitForFunction(() => performance.getEntriesByName("escena-3d-lista").length, null, { timeout: 20_000 });
  await pagina.waitForTimeout(celular ? 1200 : 700);
  const r = await pagina.evaluate(async () => {
    const m = { ...window.__m };
    const cuadros = await new Promise((ok) => {
      const inicio = performance.now(); let n = 0;
      const paso = (t) => (t - inicio < 1000 ? (n++, requestAnimationFrame(paso)) : ok(n));
      requestAnimationFrame(paso);
    });
    return { fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime, ...m, escena: performance.getEntriesByName("escena-3d-lista")[0]?.startTime, cuadros };
  });
  await contexto.close();
  return { ...r, kb: bytes / 1024 };
}

const tabla = {};
for (const v of versiones) {
  const [nombre, resto] = v.split(/=(.*)/s);
  const [carpeta, consulta = ""] = resto.split("?");
  const servidor = await servir(carpeta);
  const datos = [];
  for (let i = 0; i < Number(repeticiones); i++) datos.push(await medir(`${servidor.url}/${consulta && `?${consulta}`}`, nombre.startsWith("3D")));
  servidor.cerrar();
  const de = (k, d = 0) => { const x = mediana(datos.map((r) => r[k])); return x == null ? "-" : Number(x.toFixed(d)); };
  tabla[nombre] = { "KB": de("kb"), "primer contenido ms": de("fcp"), "contenido principal ms": de("lcp"), "bloqueo ms": de("bloqueo"), "saltos": de("saltos", 3), "3D lista ms": de("escena"), "cuadros/s": de("cuadros"), "rango principal": `${Math.round(Math.min(...datos.map((r) => r.lcp)))}-${Math.round(Math.max(...datos.map((r) => r.lcp)))}` };
}
await navegador.close();
console.log(perfil); console.table(tabla);
