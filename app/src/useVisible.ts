import { useEffect, useRef, useState } from "react";

/** Dice si el elemento está en pantalla. Las animaciones solo corren mientras se ven. */
export function useVisible<T extends Element>() {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);
  const [visto, setVisto] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observador = new IntersectionObserver(
      ([e]) => {
        const dentro = e?.isIntersecting ?? false;
        setVisible(dentro);
        if (dentro) setVisto(true);
      },
      { threshold: 0.2 },
    );
    observador.observe(ref.current);
    return () => observador.disconnect();
  }, []);
  return { ref, visible, visto };
}
