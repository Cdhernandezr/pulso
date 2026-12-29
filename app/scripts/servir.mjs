// Sirve una compilación como lo haría Cloudflare: comprimida con brotli y con caché en /assets.
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { brotliCompressSync } from "node:zlib";

const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
// Respuesta real de la API, guardada el 29 de diciembre de 2026, para medir siempre con lo mismo.
const RESUMEN = readFileSync(new URL("./resumen-ejemplo.json", import.meta.url));

export function servir(carpeta) {
  const memoria = new Map();
  const servidor = createServer((pedido, respuesta) => {
    const ruta = new URL(pedido.url, "http://x").pathname;
    if (!memoria.has(ruta)) {
      let archivo = join(carpeta, ruta);
      if (ruta === "/" || !extname(ruta) || !existsSync(archivo)) archivo = join(carpeta, "index.html");
      const esApi = ruta.startsWith("/api/");
      const tipo = esApi ? TIPOS[".json"] : (TIPOS[extname(archivo)] ?? "application/octet-stream");
      const cuerpo = esApi ? RESUMEN : readFileSync(archivo);
      const comprime = !tipo.startsWith("font/");
      memoria.set(ruta, { tipo, comprime, cuerpo: comprime ? brotliCompressSync(cuerpo) : cuerpo });
    }
    const { tipo, comprime, cuerpo } = memoria.get(ruta);
    respuesta.writeHead(200, { "content-type": tipo, "content-length": cuerpo.length, ...(comprime && { "content-encoding": "br" }) });
    respuesta.end(cuerpo);
  });
  return new Promise((ok) => servidor.listen(0, "127.0.0.1", () => ok({ url: `http://127.0.0.1:${servidor.address().port}`, cerrar: () => servidor.close() })));
}
