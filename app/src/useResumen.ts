import { useEffect, useState } from "react";
import type { Resumen } from "../shared/resumen";

export type Estado = { tipo: "cargando" } | { tipo: "error" } | { tipo: "listo"; datos: Resumen };

export function useResumen(): Estado {
  const [estado, setEstado] = useState<Estado>({ tipo: "cargando" });
  useEffect(() => {
    const control = new AbortController();
    fetch("/api/resumen", { signal: control.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<Resumen>;
      })
      .then((datos) => setEstado({ tipo: "listo", datos }))
      .catch(() => {
        if (!control.signal.aborted) setEstado({ tipo: "error" });
      });
    return () => control.abort();
  }, []);
  return estado;
}
