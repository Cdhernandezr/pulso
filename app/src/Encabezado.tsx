export function Encabezado({ actual }: { actual: "portada" | "embalses" }) {
  return (
    <header className="flex h-15 items-center gap-6">
      <a href="/" aria-current={actual === "portada" ? "page" : undefined} className="py-2 text-[22px] font-bold">
        Pulso
      </a>
      <nav aria-label="Principal">
        <a
          href="/embalses"
          aria-current={actual === "embalses" ? "page" : undefined}
          className="py-2.5 underline underline-offset-4 aria-[current=page]:font-bold"
        >
          Embalses y precio
        </a>
      </nav>
    </header>
  );
}
