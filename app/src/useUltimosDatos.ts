import { useEffect, useState } from "react";
import type { UltimosDatos } from "../shared/api";

type Estado = { tipo: "cargando" } | { tipo: "error" } | { tipo: "listo"; datos: UltimosDatos };

export function useUltimosDatos(): Estado {
  const [estado, setEstado] = useState<Estado>({ tipo: "cargando" });

  useEffect(() => {
    const control = new AbortController();
    fetch("/api/grid/latest", { signal: control.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<UltimosDatos>;
      })
      .then((datos) => setEstado({ tipo: "listo", datos }))
      .catch(() => {
        if (!control.signal.aborted) setEstado({ tipo: "error" });
      });
    return () => control.abort();
  }, []);

  return estado;
}
