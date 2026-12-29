const numero = (decimales: number) =>
  new Intl.NumberFormat("es-CO", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });

export const pesos = (valor: number) => `$${numero(0).format(valor)}`;

/** "2026-12-21" es un día, no un instante: se interpreta y se muestra en UTC para que no se corra. */
export const fechaLarga = (fecha: string) =>
  new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${fecha}T00:00:00Z`),
  );

/** Días completos entre una fecha y hoy, según el calendario de Colombia. */
export function diasDesde(fecha: string): number {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
  return Math.round((Date.parse(hoy) - Date.parse(fecha)) / 86_400_000);
}

/** Para valores que ya vienen en porcentaje: 71.1 -> "71,1 %". */
export const pct = (valor: number, decimales = 1) => `${numero(decimales).format(valor)}\u00a0%`;
export const decimal = (valor: number) => numero(1).format(valor);

/** El titular no exagera: solo dice «muy» si el nivel se sale de la franja habitual. */
export function frenteALoNormal(d: { nivel: number; normal: number; p10: number; p90: number }): string {
  if (d.nivel < d.p10) return "muy por debajo de lo normal";
  if (d.nivel > d.p90) return "muy por encima de lo normal";
  if (Math.abs(d.nivel - d.normal) < 1) return "en su nivel normal";
  return d.nivel < d.normal ? "algo por debajo de lo normal" : "algo por encima de lo normal";
}

/** Compara dos precios con la forma que mejor se entiende según el tamaño del cambio. */
export function frenteAHaceUnAnio(valor: number, antes: number): string {
  const veces = valor / antes;
  if (veces >= 2) return `cuesta ${decimal(veces)} veces lo que costaba hace un año`;
  const cambio = Math.round(Math.abs(veces - 1) * 100);
  if (cambio < 5) return "cuesta casi lo mismo que hace un año";
  return `cuesta un ${cambio}\u00a0% ${veces > 1 ? "más" : "menos"} que hace un año`;
}
