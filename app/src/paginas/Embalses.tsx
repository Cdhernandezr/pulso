import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { Resumen } from "../../shared/resumen";
import { Encabezado } from "../Encabezado";
import { decimal, frenteALoNormal, pct, pesos } from "../formato";

type Punto = readonly [number, number];
/** Une los puntos. Un hueco (NaN) corta la línea: unirlo inventaría un dato. */
const trazo = (puntos: Punto[]) =>
  puntos
    .map(([x, y], i) => (Number.isNaN(y) ? "" : `${i && !Number.isNaN(puntos[i - 1]![1]) ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`))
    .join("");
const enEscala = (v: number | null, y: (v: number) => number, factor: number) => (v === null ? NaN : y(v) * factor);
const enUtc = (opciones: Intl.DateTimeFormatOptions, d: Date) =>
  new Intl.DateTimeFormat("es-CO", { ...opciones, timeZone: "UTC" }).format(d);

export default function Embalses({ datos }: { datos: Resumen }) {
  return (
    <div className="ancho pb-18">
      <Encabezado actual="embalses" />
      <main>
        <Estacional datos={datos} />
        <Historia mensual={datos.mensual} />
      </main>
      <footer className="mt-14 max-w-[78ch] border-t border-[#c9d6d6] pt-5 text-[15px] text-[#35525a]">
        Datos públicos de <a className="underline underline-offset-4" href="https://www.xm.com.co">XM</a>. La franja va del percentil
        10 al 90 de {datos.referencia.desde} a {datos.referencia.hasta}, con una ventana de 31 días, y «lo normal» es la mediana. El mes en curso está incompleto. El precio
        de bolsa se paga entre empresas, no es la tarifa de tu recibo, y no descuenta la inflación.
      </footer>
    </div>
  );
}

/**
 * Zona que se explora con cursor, dedo o flechas del teclado. Las gráficas que comparten
 * `indice` muestran siempre el mismo momento.
 */
function Explorable(props: {
  nombre: string; lectura: string; cantidad: number; indice: number | null;
  elegir: (i: number | null) => void; className: string; children: ReactNode;
}) {
  const { cantidad, indice, elegir } = props;
  const ultimo = cantidad - 1;
  const apuntar = (e: PointerEvent<HTMLDivElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    elegir(Math.max(0, Math.min(ultimo, Math.round(((e.clientX - caja.left) / caja.width) * ultimo))));
  };
  const teclear = (e: KeyboardEvent) => {
    const actual = indice ?? ultimo;
    const destino = { ArrowLeft: actual - 1, ArrowRight: actual + 1, Home: 0, End: ultimo }[e.key];
    if (e.key === "Escape") elegir(null);
    if (destino === undefined) return;
    e.preventDefault();
    elegir(Math.max(0, Math.min(ultimo, destino)));
  };
  return (
    <div
      role="slider" tabIndex={0} aria-label={props.nombre} aria-valuemin={0} aria-valuemax={ultimo}
      aria-valuenow={indice ?? ultimo} aria-valuetext={props.lectura}
      className={`relative cursor-crosshair touch-pan-y outline-offset-4 ${props.className}`}
      onPointerMove={apuntar} onPointerDown={apuntar} onKeyDown={teclear}
      // Con el dedo, la lectura se queda al levantarlo; con el cursor, se va al salir.
      onPointerLeave={(e) => e.pointerType === "mouse" && elegir(null)}
    >
      {props.children}
    </div>
  );
}

/** Línea vertical con su lectura al lado. Cambia de lado para no salirse de la gráfica. */
function Lectura({ x, y, color, titulo, children }: { x: number; y: number | null; color: string; titulo: string; children: ReactNode }) {
  return (
    <div className="pointer-events-none absolute inset-y-0 z-10 border-l border-tinta" style={{ left: `${x}%` }}>
      {y !== null && (
        <span className="absolute -left-[7px] size-3.5 -translate-y-1/2 rounded-full border-2 border-white" style={{ top: `${y}%`, background: color }} />
      )}
      <div className={`absolute top-1 w-max max-w-52 rounded bg-tinta px-2.5 py-1.5 text-[15px] leading-snug text-white ${x > 50 ? "right-3" : "left-3"}`}>
        <span className="block text-sm text-[#c5dadc]">{titulo}</span>
        {children}
      </div>
    </div>
  );
}

function Eje({ marcas }: { marcas: { y: number; texto: string }[] }) {
  return marcas.map((m) => (
    <span key={m.texto} aria-hidden="true" className="absolute inset-x-0 border-t border-[#dfe8e8]" style={{ top: `${m.y}%` }}>
      <span className="absolute right-full mr-2 -translate-y-1/2 text-sm whitespace-nowrap text-[#48636a]">{m.texto}</span>
    </span>
  ));
}

function Estacional({ datos }: { datos: Resumen }) {
  const [indice, elegir] = useState<number | null>(null);
  const filas = datos.estacional;
  const { desde, hasta } = datos.referencia;
  const x = (i: number) => (i / (filas.length - 1)) * 100;
  const y = (v: number) => ((100 - v) / 80) * 100;
  const linea = (columna: 1 | 2 | 3 | 4) => filas.map((f, i): Punto => [x(i) * 10, enEscala(f[columna], y, 4)]);
  const fecha = (texto: string, forma: "short" | "long" = "long") =>
    enUtc({ day: "numeric", month: forma, year: "numeric" }, new Date(texto));
  const mesActual = enUtc({ month: "long" }, new Date(datos.fecha));

  const leida = filas[indice ?? filas.length - 1]!;
  const nivel = (v: number | null) => (v === null ? "sin dato" : pct(v));
  // Una marca cada tres meses, en la primera semana que cae en ese mes.
  const meses = filas
    .map((f, i) => ({ i, mes: f[0].slice(0, 7) }))
    .filter((m, k, todos) => k > 0 && m.mes !== todos[k - 1]!.mes && Number(m.mes.slice(5)) % 3 === 1);

  return (
    <section>
      <h1 className="titulo mt-[clamp(24px,4vw,52px)] max-w-[26ch] text-[clamp(30px,4vw,52px)]">
        Los embalses llegan a {mesActual} {frenteALoNormal(datos)}
      </h1>
      <p className="mt-4.5 max-w-[62ch]">
        La línea oscura son los últimos doce meses. La franja muestra por dónde se movieron los embalses en la mayoría de los años
        entre {desde} y {hasta}.
      </p>
      <div className="mt-9 grid grid-cols-[46px_minmax(0,1fr)_clamp(84px,11vw,130px)]">
        <div />
        <Explorable
          nombre="Nivel de los embalses en los últimos doce meses" cantidad={filas.length} indice={indice} elegir={elegir}
          lectura={`${fecha(leida[0])}: ${nivel(leida[4])}. Lo normal es ${pct(leida[2])}.`}
          className="h-[clamp(280px,34vw,420px)]"
        >
          <Eje marcas={[80, 60, 40].map((v) => ({ y: y(v), texto: pct(v, 0) }))} />
          <svg aria-hidden="true" viewBox="0 0 1000 400" preserveAspectRatio="none" className="absolute inset-0 size-full" fill="none">
            <path d={`${trazo(linea(3))}${trazo(linea(1).reverse()).replace("M", "L")}Z`} fill="#c9e3e5" />
            <path d={trazo(linea(2))} stroke="#5f8f96" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            <path d={trazo(linea(4))} stroke="#00606f" strokeWidth="4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {indice !== null && (
            <Lectura x={x(indice)} y={leida[4] === null ? null : y(leida[4])} color="#00606f" titulo={fecha(leida[0], "short")}>
              <strong className="block text-lg">{nivel(leida[4])}</strong>
              Lo normal: {pct(leida[2])}
              <span className="block text-sm text-[#c5dadc]">Rango habitual: {decimal(leida[1])} a {pct(leida[3])}</span>
            </Lectura>
          )}
        </Explorable>
        <div aria-hidden="true" className={`relative pl-2.5 text-[15px] leading-tight ${indice !== null ? "max-sm:invisible" : ""}`}>
          <Extremos nivel={datos.nivel} normal={datos.normal} y={y} />
        </div>
        <div />
        <div aria-hidden="true" className="relative mt-2 h-6 text-sm text-[#48636a]">
          {meses.map(({ i, mes }) => (
            <span key={mes} className="absolute whitespace-nowrap" style={{ left: `${x(i)}%` }}>
              {mes.endsWith("-01") ? mes.slice(0, 4) : enUtc({ month: "short" }, new Date(`${mes}-01`))}
            </span>
          ))}
        </div>
      </div>
      <Ayuda />
    </section>
  );
}

/** Rótulos al final de las líneas: el más alto va encima de la suya y el otro debajo, para no chocar. */
function Extremos({ nivel, normal, y }: { nivel: number; normal: number; y: (v: number) => number }) {
  const lado = (arriba: boolean) => `absolute ${arriba ? "-translate-y-full" : ""}`;
  return (
    <>
      <span className={`${lado(normal >= nivel)} text-[#3c6168]`} style={{ top: `${y(normal)}%` }}>Lo normal: {pct(normal)}</span>
      <strong className={`${lado(nivel > normal)} text-[17px] text-[#00606f]`} style={{ top: `${y(nivel)}%` }}>Ahora: {pct(nivel)}</strong>
    </>
  );
}

const Ayuda = () => <p className="mt-2 text-[15px] text-[#48636a]">Recorre las gráficas con el cursor, el dedo o las flechas del teclado.</p>;

const RANGOS = [
  { anios: 2, texto: "2 años" },
  { anios: 5, texto: "5 años" },
  { anios: 0, texto: "Desde 2003" },
];

function Historia({ mensual }: { mensual: Resumen["mensual"] }) {
  const [anios, setAnios] = useState(5);
  const [indice, elegir] = useState<number | null>(null);
  const total = mensual.nivel.length;
  const inicio = anios ? Math.max(0, total - anios * 12) : 0;
  const cantidad = total - inicio;
  const x = (i: number) => (i / (cantidad - 1)) * 100;
  const mes = (i: number, forma: "short" | "long" = "long") =>
    enUtc({ month: forma, year: "numeric" }, new Date(Date.UTC(mensual.desde, i + inicio)));

  const paneles = [
    { titulo: "Nivel de los embalses", valores: mensual.nivel, color: "#007f9c", tope: 100, eje: [0, 50, 100], f: (v: number) => pct(v), extremo: Math.min },
    { titulo: "Agua de los ríos, frente a su promedio histórico", valores: mensual.aportes, color: "#2f6fd6", tope: 250, eje: [0, 100, 200], f: (v: number) => pct(v, 0), extremo: null },
    { titulo: "Precio en bolsa, pesos por kWh", valores: mensual.precio, color: "#c4520c", tope: 1700, eje: [0, 750, 1500], f: pesos, extremo: Math.max },
  ].map((p) => {
    const visibles = p.valores.slice(inicio);
    const conDato = visibles.filter((v) => v !== null);
    return {
      ...p,
      visibles,
      marca: p.extremo && conDato.length ? visibles.indexOf(p.extremo(...conDato)) : -1,
      texto: (v: number | null) => (v === null ? "Sin dato" : p.f(v)),
      y: (v: number) => (1 - v / p.tope) * 100,
    };
  });

  const primerAnio = mensual.desde + Math.floor(inicio / 12);
  const anos = Array.from({ length: Math.ceil(cantidad / 12) }, (_, i) => primerAnio + i).filter((a) => anios || a % 5 === 0);

  return (
    <section className="mt-[clamp(48px,7vw,88px)]">
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-5">
        <div className="grow basis-120">
          <h2 className="titulo max-w-[24ch]">El precio no sigue solo al nivel de los embalses</h2>
          <p className="mt-4 max-w-[62ch]">
            En 2024 los embalses tocaron fondo en abril, pero el precio más alto llegó en octubre, cuando ya se habían recuperado en parte.
          </p>
        </div>
        <div role="group" aria-label="Periodo" className="flex gap-2">
          {RANGOS.map((r) => (
            <button
              key={r.texto} type="button" aria-pressed={anios === r.anios}
              onClick={() => { setAnios(r.anios); elegir(null); }}
              className="min-h-11 cursor-pointer rounded-md border border-[#0b5a63] px-4 text-base text-[#0b5a63] aria-pressed:bg-[#0b5a63] aria-pressed:text-white"
            >
              {r.texto}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-8 pl-14">
        {paneles.map((p) => {
          const i = indice ?? cantidad - 1;
          const valor = p.visibles[i] ?? null;
          const { marca } = p;
          return (
            <div key={p.titulo}>
              <h3 className="-ml-14 text-lg font-bold">{p.titulo}</h3>
              <Explorable nombre={p.titulo} cantidad={cantidad} indice={indice} elegir={elegir} lectura={`${mes(i)}: ${p.texto(valor)}`} className="mt-3 h-42">
                <Eje marcas={p.eje.map((v) => ({ y: p.y(v), texto: p.titulo.startsWith("Precio") ? pesos(v) : pct(v, 0) }))} />
                <svg aria-hidden="true" viewBox="0 0 1000 170" preserveAspectRatio="none" className="absolute inset-0 size-full" fill="none">
                  <path d={trazo(p.visibles.map((v, k): Punto => [x(k) * 10, enEscala(v, p.y, 1.7)]))} stroke={p.color} strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                </svg>
                {indice === null ? (
                  marca >= 0 && (
                    <div aria-hidden="true" className="absolute" style={{ left: `${x(marca)}%`, top: `${p.y(p.visibles[marca] ?? 0)}%` }}>
                      <span className="absolute size-3.5 -translate-1/2 rounded-full border-2 border-white" style={{ background: p.color }} />
                      <span className={`absolute -translate-y-1/2 bg-white px-1 text-[15px] font-semibold whitespace-nowrap ${x(marca) > 40 ? "right-3" : "left-3"}`}>
                        {mes(marca, "short")}: {p.texto(p.visibles[marca] ?? null)}
                      </span>
                    </div>
                  )
                ) : (
                  <Lectura x={x(indice)} y={valor === null ? null : p.y(valor)} color={p.color} titulo={mes(indice)}>
                    <strong className="block text-lg">{p.texto(valor)}</strong>
                  </Lectura>
                )}
              </Explorable>
            </div>
          );
        })}
        <div aria-hidden="true" className="relative -mt-5 h-6 text-sm text-[#48636a]">
          {anos.map((a) => (
            <span key={a} className="absolute" style={{ left: `${x((a - mensual.desde) * 12 - inicio)}%` }}>{a}</span>
          ))}
        </div>
      </div>
      <Ayuda />

      <details className="mt-6">
        <summary className="min-h-11 cursor-pointer py-2.5 font-semibold underline underline-offset-4">Ver los datos en una tabla</summary>
        <div className="mt-2 max-h-100 max-w-3xl overflow-auto">
          <table className="w-full text-left text-[15px] tabular-nums">
            <thead className="sticky top-0 bg-white">
              <tr>{["Mes", "Nivel", "Ríos", "Precio"].map((t) => <th key={t} scope="col" className="border-b border-tinta py-2 pr-4">{t}</th>)}</tr>
            </thead>
            <tbody>
              {Array.from({ length: cantidad }, (_, k) => cantidad - 1 - k).map((k) => (
                <tr key={k} className="border-b border-[#dfe8e8]">
                  <th scope="row" className="py-1.5 pr-4 font-normal">{mes(k, "short")}</th>
                  {paneles.map((p) => <td key={p.titulo} className="py-1.5 pr-4">{p.texto(p.visibles[k] ?? null)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
