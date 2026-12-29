import { useEffect, useRef, useState } from "react";
import type { Escena } from "./embalse3d";

/** Quien pide menos movimiento o ahorro de datos se queda con el dibujo plano. */
const admite3d = () =>
  !matchMedia("(prefers-reduced-motion: reduce)").matches &&
  !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

/**
 * El dibujo plano aparece de inmediato. La escena 3D se descarga después, cuando la
 * página ya es útil, y lo cubre. Si algo falla, el dibujo sigue ahí.
 */
export function Embalse({ nivel }: { nivel: number }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [lista, setLista] = useState(false);

  useEffect(() => {
    if (!admite3d()) return;
    let escena: Escena | undefined;
    let cancelado = false;
    const observador = new IntersectionObserver(([e]) => escena?.visible(e?.isIntersecting ?? false));

    const cargar = () =>
      import("./embalse3d")
        .then(async ({ crearEmbalse }) => {
          if (cancelado || !lienzo.current) return;
          const nueva = await crearEmbalse(lienzo.current, nivel / 100, () => {
            setLista(false);
            escena?.destruir();
            escena = undefined;
            performance.mark("escena-3d-retirada");
          });
          // La página pudo cerrarse mientras la tarjeta preparaba la escena.
          if (cancelado) return nueva.destruir();
          escena = nueva;
          observador.observe(lienzo.current);
          setLista(true);
          performance.mark("escena-3d-lista");
        })
        .catch((error: unknown) => console.warn("Sin escena 3D; se mantiene el dibujo plano.", error));

    // Tras el evento load y la animación inicial, para no competir con el contenido.
    let espera: ReturnType<typeof setTimeout>;
    const programar = () => (espera = setTimeout(cargar, 300));
    if (document.readyState === "complete") programar();
    else addEventListener("load", programar, { once: true });

    return () => {
      cancelado = true;
      clearTimeout(espera);
      removeEventListener("load", programar);
      observador.disconnect();
      escena?.destruir();
    };
  }, [nivel]);

  return (
    <div aria-hidden="true" className="absolute inset-0">
      <svg viewBox="0 0 1280 800" preserveAspectRatio="none" className={`absolute inset-0 size-full transition-opacity duration-700 ${lista ? "opacity-0" : ""}`}>
        <path d="M0 190C140 120 230 150 340 96 450 50 540 130 660 110 800 84 900 20 1020 60c110 36 180 10 260 36v704H0Z" fill="#c3dfdd" />
        <path d="M0 236c120-36 260-22 400-60 160-42 300 20 460-12 150-30 280 6 420-24v660H0Z" fill="#a9cfca" />
      </svg>
      <div className="sube absolute inset-x-0 bottom-0" style={{ height: `${nivel}%` }}>
        <svg viewBox="0 0 2400 12" preserveAspectRatio="none" className="oleaje absolute -top-[5px] left-0 h-[10px] w-[200%]">
          <path d={`M0 6${"q50 -6 100 0t100 0".repeat(12)}V12H0Z`} fill="#0f6f78" />
        </svg>
        <div className="absolute inset-0 top-[3px] bg-linear-to-b from-agua to-hondo" />
      </div>
      <svg viewBox="0 0 300 800" preserveAspectRatio="none" className="absolute top-0 -right-0.5 h-full w-[clamp(76px,22%,300px)]">
        <path d="M70 0h230v800H0Z" fill="#cfc8ba" />
        <path d="M70 0h42L52 800H0Z" fill="#e7e2d7" />
      </svg>
      <canvas ref={lienzo} className={`absolute inset-0 size-full transition-opacity duration-700 ${lista ? "opacity-100" : "opacity-0"}`} />
    </div>
  );
}
