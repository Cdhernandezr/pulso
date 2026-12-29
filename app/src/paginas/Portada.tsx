import type { ReactNode } from "react";
import type { Resumen } from "../../shared/resumen";
import { Encabezado } from "../Encabezado";
import { Embalse } from "../escena/Embalse";
import { decimal, diasDesde, fechaLarga, frenteAHaceUnAnio, frenteALoNormal, pct, pesos } from "../formato";
import { useVisible } from "../useVisible";

const MARCAS = [75, 50, 25];
/** XM suele publicar el nivel al día siguiente. Más allá de esto, algo se detuvo. */
const DIAS_VIGENTE = 4;

export function Portada({ datos }: { datos: Resumen }) {
  return (
    <>
      <main>
        <Nivel datos={datos} />
        <Rios aportes={datos.aportes.valor} fecha={datos.aportes.fecha} />
        <Precio precio={datos.precio} />
        <Enchufe />
        <section className="lejana bg-agua py-[clamp(44px,6vw,76px)] text-white">
          <div className="ancho flex flex-wrap items-center justify-between gap-x-16 gap-y-7">
            <h2 className="titulo grow basis-105">Ahora explora tú los datos desde 2003</h2>
            <a href="/embalses" className="rounded-md bg-white px-6.5 py-4 font-bold text-tinta">Ver embalses y precio</a>
          </div>
        </section>
      </main>
      <footer className="bg-hondo py-6.5 text-[15px] text-[#d5e5e6]">
        <p className="ancho">
          Datos públicos de <a className="text-white underline underline-offset-4" href="https://www.xm.com.co">XM</a>, operador del
          sistema eléctrico colombiano. Pulso es un proyecto independiente. «Lo normal» es la mediana de {datos.referencia.desde} a{" "}
          {datos.referencia.hasta} para la misma época del año.
        </p>
      </footer>
    </>
  );
}

function Nivel({ datos }: { datos: Resumen }) {
  const { nivel, normal, haceUnaSemana } = datos;
  const semana = Math.round((haceUnaSemana - nivel) * 10) / 10;
  const dias = diasDesde(datos.fecha);
  return (
    <section className="relative h-[max(680px,min(100svh,860px))] overflow-hidden bg-cielo">
      <Embalse nivel={nivel} />
      <div aria-hidden="true" className="absolute inset-y-0 right-0 w-[clamp(56px,16%,225px)] text-right text-[15px] font-semibold text-[#3a352b]">
        {MARCAS.map((m) => (
          <span key={m} className="absolute inset-x-0 border-t-2 border-[#aaa292] pt-1 pr-[clamp(12px,3vw,40px)]" style={{ top: `${100 - m}%` }}>
            {m}&nbsp;%
          </span>
        ))}
      </div>
      <div aria-hidden="true" className="absolute left-0 right-[clamp(62px,18%,246px)] border-t-2 border-tinta" style={{ bottom: `${normal}%` }} />
      <div className="ancho relative h-full">
        <Encabezado actual="portada" />
        <h1 className="titulo mr-[clamp(66px,20%,260px)] text-[clamp(25px,3.6vw,46px)]">
          Los embalses de Colombia están {frenteALoNormal(datos)}
        </h1>
        <p className="absolute text-base font-semibold" style={{ bottom: `calc(${normal}% - 30px)` }}>
          Lo normal a esta fecha: {pct(normal)}
        </p>
        <div className="absolute right-[clamp(92px,24%,320px)] bottom-[clamp(32px,6vw,72px)] left-[clamp(18px,4vw,40px)] text-white">
          <p className="text-[clamp(82px,18vw,232px)] leading-[.9] font-[750] tracking-[-0.045em] whitespace-nowrap">{pct(nivel)}</p>
          <p className="mt-5.5 max-w-[36ch] text-[clamp(18px,2vw,24px)] leading-snug">
            de su capacidad útil.{" "}
            {semana === 0 ? "Igual que hace una semana." : `${semana > 0 ? "Bajó" : "Subió"} ${decimal(Math.abs(semana))} puntos en una semana.`}
          </p>
          <p className="mt-3 text-base">
            Dato del {fechaLarga(datos.fecha)}
            {dias > DIAS_VIGENTE && <strong className="mt-1 block">Tiene {dias} días: el nivel de hoy puede ser distinto.</strong>}
          </p>
        </div>
      </div>
    </section>
  );
}

function Rios({ aportes, fecha }: { aportes: number; fecha: string }) {
  const { ref, visible, visto } = useVisible<HTMLDivElement>();
  const partes = aportes / 10;
  const enteras = Math.round(partes);
  const frase = partes < enteras ? `llegan menos de ${enteras}` : `llegan ${enteras === partes ? "" : "más de "}${enteras}`;
  return (
    <section className="lejana bg-arena py-[clamp(48px,7vw,92px)]">
      <div className="ancho flex flex-wrap items-end gap-x-16 gap-y-7">
        <h2 className="titulo grow basis-105">De cada 10 partes de agua que suelen traer los ríos, {frase}</h2>
        <p className="max-w-[46ch] grow basis-75">
          El {fechaLarga(fecha)} los ríos trajeron el {pct(aportes, 0)} de su promedio histórico. Si llega menos agua de la que se
          usa, el embalse baja.
        </p>
      </div>
      <div ref={ref} role="img" aria-label={`Diez cauces; el agua llena ${decimal(partes)}`} className={`ancho mt-11 grid grid-cols-10 gap-[clamp(4px,1vw,14px)] ${visible ? "" : "pausa"}`}>
        {Array.from({ length: 10 }, (_, i) => {
          const lleno = Math.max(0, Math.min(1, partes - i));
          return (
            <div key={i} className="relative h-60 overflow-hidden rounded-md bg-cauce">
              {lleno > 0 && (
                <div
                  className="absolute inset-x-0 top-0 origin-top overflow-hidden bg-[#1583a0] transition-[clip-path] duration-900 ease-out"
                  style={{ height: "100%", clipPath: `inset(${100 - lleno * 100}% 0 ${visto ? 0 : 100}% 0)`, transitionDelay: `${i * 180}ms` }}
                >
                  <svg aria-hidden="true" viewBox="0 0 60 320" preserveAspectRatio="none" className="corriente absolute inset-x-0 -top-20 h-80 w-full" fill="none" stroke="#5db4c8" strokeWidth="2.5" strokeLinecap="round">
                    {[0, 80, 160, 240].map((y) => (
                      <path key={y} d={`M16 ${y + 8}q5 11 0 22M42 ${y + 46}q-5 11 0 22`} vectorEffect="non-scaling-stroke" />
                    ))}
                  </svg>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

const CABLES = [
  "M-206 62Q-40 130 130 62 356 150 582 62 808 150 1034 62 1200 130 1400 62",
  "M-206 62Q20 130 246 62 472 150 698 62 924 150 1150 62 1300 120 1500 62",
];
const TORRE = "M0 200L38 0l38 200M10 148h56M19 100h38M10 148l47-48M66 148L19 100M-20 42H96M-6 14H82";

function Precio({ precio }: { precio: Resumen["precio"] }) {
  const { ref, visible, visto } = useVisible<HTMLElement>();
  const mayor = Math.max(precio.valor, precio.haceUnAnio);
  const barras = [
    { titulo: "Los mismos días de hace un año", valor: precio.haceUnAnio, color: "#8fb1b5" },
    { titulo: `Últimos ${precio.dias} días`, valor: precio.valor, color: "#f5a25a" },
  ];
  return (
    <section ref={ref} className={`lejana overflow-hidden bg-tinta py-[clamp(48px,7vw,92px)] text-white ${visible ? "" : "pausa"}`}>
      <svg aria-hidden="true" viewBox="0 0 1280 220" preserveAspectRatio="xMidYMin slice" className="h-[clamp(130px,17vw,220px)] w-full" fill="none">
        {[150, 602, 1054].map((x) => (
          <path key={x} d={TORRE} transform={`translate(${x} 20)`} stroke="#6f9aa0" strokeWidth="3" />
        ))}
        {CABLES.map((d) => (
          <g key={d}>
            <path d={d} stroke="#b8763f" strokeWidth="2" />
            <path d={d} className="electrones" stroke="#ffd2a1" strokeWidth="7" strokeLinecap="round" />
          </g>
        ))}
      </svg>
      <div className="ancho mt-11 flex flex-wrap gap-x-16 gap-y-9">
        <div className="grow basis-95">
          <h2 className="titulo">La energía en bolsa {frenteAHaceUnAnio(precio.valor, precio.haceUnAnio)}</h2>
          <p className="mt-5 max-w-[46ch] text-[#d5e5e6]">
            Es el precio entre empresas, no la tarifa de tu recibo. Los embalses influyen, pero no lo explican todo.
          </p>
        </div>
        <div className="flex grow basis-110 flex-col gap-6.5 self-center">
          {barras.map((b, i) => (
            <div key={b.titulo}>
              <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span>{b.titulo}</span>
                <strong className="text-3xl">{pesos(b.valor)}</strong>
              </p>
              <div className="mt-2 h-5.5 origin-left rounded-r transition-transform duration-1000 ease-out" style={{ width: `${(b.valor / mayor) * 100}%`, background: b.color, transform: visto ? "none" : "scaleX(0)", transitionDelay: `${i * 250}ms` }} />
            </div>
          ))}
          <p className="text-[15px] text-[#d5e5e6]">Promedio en pesos por kWh, con datos hasta el {fechaLarga(precio.hasta)}.</p>
        </div>
      </div>
    </section>
  );
}

const ONDA = "M0 150" + Array.from({ length: 121 }, (_, i) => `L${i * 6} ${(150 - 96 * Math.sin((i * 6 * Math.PI * 2) / 146)).toFixed(1)}`).join("");

function Enchufe(): ReactNode {
  const { ref, visible } = useVisible<HTMLElement>();
  return (
    <section ref={ref} className={`lejana bg-white py-[clamp(48px,7vw,92px)] ${visible ? "" : "pausa"}`}>
      <div className="ancho flex flex-wrap items-center gap-x-16 gap-y-9">
        <svg role="img" aria-label="Un tomacorriente del que sale una onda eléctrica" viewBox="0 0 620 300" className="h-auto max-w-160 min-w-0 grow basis-110">
          <clipPath id="salida"><path d="M182 0h438v300H182z" /></clipPath>
          <path d="M182 150h438" stroke="#c9d6d6" strokeWidth="2" />
          <g clipPath="url(#salida)">
            <g transform="translate(182)"><path d={ONDA} className="onda" fill="none" stroke="#c4520c" strokeWidth="5" strokeLinejoin="round" /></g>
          </g>
          <rect x="6" y="26" width="176" height="248" rx="16" fill="#f0dfbd" />
          <rect x="30" y="50" width="128" height="200" rx="26" fill="#fff" stroke="#cdb88c" strokeWidth="2" />
          <path d="M66 96h11v44H66zM111 102h11v38h-11zM80 192a14 14 0 0 1 28 0v12H80z" fill="#0b2a30" />
        </svg>
        <div className="grow basis-90">
          <h2 className="titulo">Y así llega a tu enchufe</h2>
          <p className="mt-4.5 max-w-[46ch]">Un aparato conectado en una casa medirá la tensión, la frecuencia y los apagones, minuto a minuto.</p>
          <p className="mt-5.5 inline-block rounded bg-tinta px-3 py-1.5 text-[15px] font-semibold text-white">Ejemplo simulado: aún no hay aparatos midiendo</p>
        </div>
      </div>
    </section>
  );
}
