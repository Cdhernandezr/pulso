# Por qué este stack

Que una herramienta tenga mucha documentación o sea popular no demuestra que sea la adecuada. Aquí cada elección se defiende con lo que Pulso necesita, y se dice también cuándo la alternativa sería mejor o igual de buena.

## Lo que el proyecto exige

Estas condiciones deciden casi todo:

1. **Costo cero y sin servidor que mantener.** Otra comunidad debe poder montar su copia sin pagar una mensualidad ni administrar un Linux.
2. **Escrituras pequeñas y constantes.** Cada nodo envía una lectura por minuto, de día y de noche. Es lo contrario de una web normal, que lee mucho y escribe poco.
3. **Medir bien una onda de 60 Hz.** Una alerta de frecuencia se dispara con 0,2 Hz de desviación, así que el tiempo entre muestras importa.
4. **Series de datos cortas.** Hay 9.852 días de historia de XM. Para un modelo es poco.

## Resumen

| Pieza | Elección | Qué la decide | Solidez del argumento |
|---|---|---|---|
| Base de datos | Cloudflare D1 | Admite escrituras constantes gratis | Fuerte |
| API | Workers + Hono | Sin servidor, junto a la base de datos | Fuerte |
| Datos y modelos | Python | Los modelos de la fase 5 | Fuerte |
| Pronóstico | LightGBM | Pocos datos y rangos de incertidumbre | Media: debe ganarles a métodos simples |
| Lenguaje web y API | TypeScript | Un solo contrato entre las dos partes | Fuerte |
| Validación | Zod | Los datos de fuera no son confiables | Fuerte |
| Web | React + Vite | Escena 3D y datos en vivo con un mismo estado | Media: Svelte también serviría |
| Tiempo real | Durable Object + WebSocket | Gasta menos peticiones con muchos visitantes | Media: se decide en la fase 3 |
| Consultas | Drizzle | Tipos en las lecturas | Débil hoy |
| Estilos | Tailwind | Comodidad | Preferencia |
| Firmware | Arduino, según el plan | Se eligió por su documentación | **Insuficiente: propongo ESP-IDF** |

## Base de datos: D1

D1 es SQLite administrado por Cloudflare. **PostgreSQL es una base más completa**: tiene más tipos de datos, mejores funciones de análisis y extensiones para series de tiempo. No elegimos D1 por ser superior, sino porque la forma en que se cobra encaja con nuestras escrituras.

| Opción | Qué pasa con un nodo que escribe cada minuto |
|---|---|
| **D1** | Cobra por filas. Un nodo gasta unas 2.900 escrituras al día (1.440 al guardar, 1.440 al borrar lo antiguo y 24 resúmenes). El plan gratuito da 100.000: caben **unos 30 nodos** |
| **Neon** (PostgreSQL) | Cobra por tiempo encendida y se duerme tras 5 minutos sin uso. Con un dato por minuto nunca duerme: 0,25 CU × 720 horas = **180 CU-hora al mes, y el plan gratuito da 100** |
| **PostgreSQL + TimescaleDB** en servidor propio | Técnicamente, la mejor para series de tiempo. Exige pagar un servidor, actualizarlo y hacer copias de seguridad |

Con Neon se podrían agrupar las lecturas y enviarlas cada mucho tiempo, pero se perdería el dato en vivo.

**Lo que sacrificamos:** 500 MB por base, menos funciones de análisis y consultas que fallan hasta las 7 p. m. si se agota el límite diario.
**Cambiaría de opinión:** con cientos de nodos o análisis pesados dentro de la base. Entonces, PostgreSQL con TimescaleDB.

## API: Workers y Hono

Un Worker es código que Cloudflare ejecuta solo cuando llega una petición. Nuestra API hace poco: comprueba una clave, valida y consulta la base. El plan gratuito limita a 10 ms de procesador por petición, pero **esperar a la base de datos no cuenta** como procesador.

- **Frente a un servidor propio (Express, FastAPI):** no hay sistema que actualizar ni proceso que se caiga de madrugada. Un servidor propio gana si se necesitan procesos largos o conexiones sin límites de plan.
- **Frente a Next.js:** generar páginas en el servidor sí gasta procesador y se acerca a los 10 ms. Next.js también puede exportar una web estática, pero entonces no aporta nada que Vite no dé.
- **Por qué Hono:** con las dos rutas actuales podríamos no usar nada. Se justifica por lo que viene: un token por nodo, eventos, mapa y reportes. Además usa las peticiones y respuestas estándar de la web, así que también corre en Node.

**El límite compartido:** 30 nodos hacen 43.200 peticiones al día de las 100.000 gratuitas. El resto queda para los visitantes.
**Lo más cercano al límite:** validar lotes de 500 filas. El 28 de diciembre de 2026 los 20 lotes del histórico entraron en producción sin errores, aunque no medimos cuánto procesador gastó cada uno.

## Datos y modelos: Python

Para la descarga diaria, **Python no es imprescindible**: TypeScript también podría hacerla. Lo decide la fase 5. Limpiar, entrenar y evaluar con el mismo código evita un error clásico: entrenar con datos tratados de una forma y pronosticar con datos tratados de otra.

Se ejecuta en GitHub Actions porque es un trabajo de minutos, una vez al día, y no cabe en los 10 ms de un Worker.
**Lo que sacrificamos:** el proyecto tiene dos lenguajes, y la hora de ejecución no es exacta.

### LightGBM

Es un modelo de árboles de decisión, y es una **hipótesis por demostrar**, no una conclusión.

- **A favor:** 9.852 filas son pocas para una red neuronal. Los árboles captan relaciones no lineales, como que un embalse bajo afecte más al precio durante El Niño. Además pueden estimar cuantiles, que es como se obtiene un rango («entre 180 y 260») en vez de un único número.
- **En contra:** un árbol no pronostica valores mayores que los que vio al entrenar. El precio va de 29 a 2.499 COP/kWh, con una mediana de 117, y los picos extremos son justo lo que más importa anticipar.

Por eso la regla del proyecto es compararlo con métodos simples, como repetir el último valor o el promedio de la época. **Si no los supera, se publica el simple.**

## Web: TypeScript, Zod, React y Vite

**TypeScript.** La API y la web importan la misma definición, `shared/api.ts`. Si la API cambia un campo, la web deja de compilar en vez de fallar ante el visitante. Con una API en Python habría que generar esos tipos con otra herramienta.

**Zod.** TypeScript desaparece al ejecutar el programa: no puede revisar lo que llega por la red. Zod sí, y por eso rechaza un embalse al `72.4` cuando esperamos `0.724`.

**React.** Para la pantalla de hoy, tres cifras, **React sobra**: la web descarga 69 KB comprimidos de JavaScript y sin él serían muchos menos. Se justifica con lo que viene: seis páginas, datos en vivo y una escena 3D donde el agua, el número y la gráfica deben moverse con el mismo dato. React Three Fiber permite describir esa escena con los mismos componentes y estado que el resto.

Svelte podría hacer lo mismo con Threlte y pesaría menos. No hay una superioridad técnica clara de React aquí; lo mantenemos porque la ventaja de Svelte no compensa reescribir. La escena 3D se cargará aparte para no castigar a los celulares modestos.

**Vite.** Produce archivos estáticos, que Cloudflare sirve gratis, y su complemento de Cloudflare ejecuta la API en local con el mismo motor que en producción. Si en la fase 6 queremos que Google encuentre una página por municipio, **Astro sería mejor**.

**Drizzle.** Da tipos a las lecturas y genera migraciones. Pero la escritura importante ya es SQL a mano, y `WITHOUT ROWID` también se añadió a mano. Hoy ahorra poco; si en la fase 3 sigue así, lo razonable es quitarlo.

**Tailwind.** Es preferencia. Mantiene coherentes colores y espacios, pero CSS normal daría el mismo resultado.

## Tiempo real: Durable Object con WebSocket (fase 3)

Un WebSocket es una conexión abierta por la que el servidor avisa. La alternativa es que el navegador pregunte cada cierto tiempo.

| | Preguntar cada 10 s | WebSocket |
|---|---|---|
| Peticiones por visitante y hora | 360 | 1 para conectar; los mensajes que salen no se cobran |
| Complejidad | Muy baja | Media: reconexiones y estado |
| Dependencia de Cloudflare | Ninguna | Alta: es la pieza más difícil de trasladar |

Con pocos visitantes, **preguntar cada 30 segundos basta** para mostrar un apagón en menos de un minuto. El WebSocket gana con muchos visitantes a la vez, que es lo que ocurriría durante un apagón grande. Lo decidiremos en la fase 3.

## Firmware: revisar la elección (fase 4)

El plan decía Arduino con PlatformIO por ser «lo más documentado». Ese motivo no basta. La pregunta correcta es cuál mide mejor.

**Por qué importa el tiempo.** Para medir la frecuencia se cuentan ciclos durante un intervalo. Si medimos un segundo y nos equivocamos en 1 ms, el error es de 0,06 Hz: casi un tercio del margen de 0,2 Hz de la alerta. Las muestras debe tomarlas el hardware a ritmo fijo (DMA), no un bucle que el WiFi puede interrumpir.

| Opción | A favor | En contra |
|---|---|---|
| **ESP-IDF** | Es la base oficial del fabricante. Controla el muestreo por DMA y **avisa si se perdieron muestras** | Más código y más difícil de aprender |
| **Arduino** | Más corto; también ofrece muestreo continuo | Es una capa sobre ESP-IDF. La versión 3 no tenía soporte oficial en PlatformIO en lo que encontramos, de 2024 y 2025 |
| **MicroPython** | El más fácil de leer y modificar | Su documentación del ADC solo describe lecturas sueltas, y las pausas para liberar memoria estropean el ritmo |
| **ESPHome** | El más fácil de replicar: se configura sin programar | No encontramos un componente que mida la frecuencia con el ADC del ESP32 |
| **Chip medidor** (ATM90E32) | Mide tensión y frecuencia por sí mismo | Otra pieza que comprar, y reduce la parte de electrónica que queremos construir |

**Propuesta: ESP-IDF**, con el cálculo de tensión y frecuencia en una librería de C++ independiente que se pueda probar en el computador. La facilidad de Arduino pesa menos aquí, porque quien replique el nodo instalará el programa ya compilado. Si la medición no baja del 2 % de error frente al multímetro, el chip medidor es el siguiente paso.

Aún no hay firmware escrito, así que cambiar no cuesta nada. **Queda pendiente de aprobación.**

## Si hubiera que irse de Cloudflare

Es el mayor riesgo del stack, porque aloja la web, la API y los datos. La salida existe: D1 se exporta como SQL, Hono corre en Node y los modelos no dependen de Cloudflare. Habría que rehacer la publicación, adaptar el acceso a la base y, si llegamos a usarlo, reemplazar el Durable Object.

## Fuentes

Límites consultados el 28 de diciembre de 2026; pueden cambiar.

- Cloudflare: [precios de D1](https://developers.cloudflare.com/d1/platform/pricing/), [límites de D1](https://developers.cloudflare.com/d1/platform/limits/), [límites de Workers](https://developers.cloudflare.com/workers/platform/limits/) y [precios de Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- Neon: [planes](https://neon.com/docs/introduction/plans)
- ESP32: [muestreo continuo en ESP-IDF](https://docs.espressif.com/projects/esp-idf/en/latest/esp32/api-reference/peripherals/adc_continuous.html), [ADC en Arduino](https://docs.espressif.com/projects/arduino-esp32/en/latest/api/adc.html), [estado de Arduino 3 en PlatformIO](https://community.platformio.org/t/esp32-arduino-core-3-x-and-platformio-status/42008), [ADC en MicroPython](https://docs.micropython.org/en/latest/esp32/quickref.html) y [ATM90E32 en ESPHome](https://esphome.io/components/sensor/atm90e32/)
- LightGBM: [parámetros](https://lightgbm.readthedocs.io/en/latest/Parameters.html)
- Días de historia y precios: `data/historico/grid_daily.parquet`. Peso de la web: compilación del 22 de diciembre.
