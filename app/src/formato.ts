import type { Medida } from "../shared/api";

const numero = (decimales: number) =>
  new Intl.NumberFormat("es-CO", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });

export const porcentaje = (fraccion: number, decimales = 1) => `${numero(decimales).format(fraccion * 100)} %`;
export const pesos = (valor: number) => `$${numero(0).format(valor)}`;

/** "2026-12-21" es un día, no un instante: se interpreta y se muestra en UTC para que no se corra. */
export const fechaLarga = (fecha: string) =>
  new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${fecha}T00:00:00Z`),
  );

/** Frase que compara el nivel con el de una semana antes. */
export function cambioSemanal(actual: Medida, antes: Medida): string {
  const puntos = (actual.value - antes.value) * 100;
  const texto = numero(1).format(Math.abs(puntos));
  if (texto === numero(1).format(0)) return `Igual que el ${fechaLarga(antes.date)}`;
  return `${puntos > 0 ? "Subió" : "Bajó"} ${texto} puntos desde el ${fechaLarga(antes.date)}`;
}
