import { lazy, Suspense, type ReactNode } from "react";
import type { Resumen } from "../shared/resumen";
import { Portada } from "./paginas/Portada";
import { useResumen } from "./useResumen";

// La página de gráficas se descarga solo si se visita.
const Embalses = lazy(() => import("./paginas/Embalses"));

export function App() {
  const estado = useResumen();
  if (estado.tipo === "cargando") return <Aviso><p role="status">Consultando los embalses…</p></Aviso>;
  if (estado.tipo === "error")
    return <Aviso><p role="alert">No pudimos consultar los datos. Recarga la página en un momento.</p></Aviso>;
  return <Pagina datos={estado.datos} />;
}

function Pagina({ datos }: { datos: Resumen }) {
  if (location.pathname.replace(/\/$/, "") !== "/embalses") return <Portada datos={datos} />;
  return (
    <Suspense fallback={<Aviso><p role="status">Preparando las gráficas…</p></Aviso>}>
      <Embalses datos={datos} />
    </Suspense>
  );
}

const Aviso = ({ children }: { children: ReactNode }) => (
  <main className="grid min-h-svh place-items-center bg-cielo p-6">{children}</main>
);
