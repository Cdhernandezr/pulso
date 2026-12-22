import type { ReactNode } from "react";
import type { Medida, UltimosDatos } from "../shared/api";
import { cambioSemanal, fechaLarga, pesos, porcentaje } from "./formato";
import { useUltimosDatos } from "./useUltimosDatos";

export function App() {
  const estado = useUltimosDatos();
  const nivel = estado.tipo === "listo" ? estado.datos.reservoirPct : null;

  return (
    <div className="relative isolate flex min-h-svh flex-col overflow-hidden">
      {/* El agua ocupa la misma fracción de la pantalla que los embalses de su capacidad. */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 -z-10 bg-linear-to-b from-agua/60 to-noche transition-[height] duration-1000 ease-out motion-reduce:transition-none"
        style={{ height: `${Math.min(nivel?.value ?? 0, 1) * 100}%` }}
      />

      <header className="px-6 pt-8 sm:px-12">
        <p className="text-lg font-semibold">Pulso</p>
      </header>

      <main className="flex flex-1 flex-col justify-center gap-12 px-6 py-12 sm:px-12">
        {estado.tipo === "cargando" && <p role="status">Consultando los embalses…</p>}
        {estado.tipo === "error" && (
          <p role="alert">No pudimos consultar los datos. Recarga la página en un momento.</p>
        )}
        {estado.tipo === "listo" && <Datos datos={estado.datos} />}
      </main>

      <footer className="px-6 pb-8 text-sm text-niebla sm:px-12">
        Datos públicos de{" "}
        <a className="text-white underline underline-offset-4" href="https://www.xm.com.co">
          XM
        </a>
        , operador del sistema eléctrico colombiano.
      </footer>
    </div>
  );
}

function Datos({ datos }: { datos: UltimosDatos }) {
  const { reservoirPct, reservoirPctWeekAgo, inflowPct, priceCopKwh } = datos;
  if (!reservoirPct) return <p>Todavía no hay datos cargados.</p>;

  return (
    <>
      <section>
        <h1 className="max-w-[20ch] text-2xl text-balance sm:text-3xl">Los embalses de Colombia están al</h1>
        <p className="text-7xl font-semibold tracking-tight tabular-nums sm:text-9xl">
          {porcentaje(reservoirPct.value)}
        </p>
        <p className="mt-3">Dato del {fechaLarga(reservoirPct.date)}</p>
        {reservoirPctWeekAgo && <p>{cambioSemanal(reservoirPct, reservoirPctWeekAgo)}</p>}
      </section>

      <dl className="grid max-w-3xl gap-8 sm:grid-cols-2">
        <Cifra titulo="Agua que llega por los ríos" medida={inflowPct} explica="del promedio histórico">
          {(v) => porcentaje(v, 0)}
        </Cifra>
        <Cifra
          titulo="Precio de la energía en bolsa"
          medida={priceCopKwh}
          explica="por kWh entre empresas; no es la tarifa de tu recibo"
        >
          {pesos}
        </Cifra>
      </dl>
    </>
  );
}

function Cifra(props: {
  titulo: string;
  medida: Medida | null;
  explica: string;
  children: (valor: number) => ReactNode;
}) {
  if (!props.medida) return null;
  return (
    <div>
      <dt>{props.titulo}</dt>
      <dd>
        <span className="block text-4xl font-semibold tabular-nums">{props.children(props.medida.value)}</span>
        <span className="block">{props.explica}</span>
        <span className="block text-sm">{fechaLarga(props.medida.date)}</span>
      </dd>
    </div>
  );
}
