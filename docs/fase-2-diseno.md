# Fase 2: propuesta de diseño

**Estado: en prueba, en la rama `fase-2-portada`, sin publicar.** Usa datos reales de XM hasta el 27 de diciembre de 2026. Lo único simulado es la onda del enchufe, y lleva etiqueta.

## Qué cambia frente al plan

La investigación contradijo tres ideas que teníamos:

| Teníamos | Propongo | Por qué |
|---|---|---|
| Fondo oscuro en toda la web | Fondo claro para leer; oscuro solo en una sección con poco texto | Se lee mejor texto oscuro sobre claro [1] |
| Escena 3D en la portada | 3D con el agua de frente, en computador y celular; ver [la prueba](#la-prueba-3d-frente-a-dibujo-plano) | El 3D dificulta comparar alturas [2]. Se aceptó porque el nivel se lee en un plano recto y casi no pesa |
| Contar que «embalse bajo significa precio alto» | Mostrar nivel, ríos y precio por separado | Nuestros propios datos no muestran una relación tan simple |

## Decisiones

### 1. La primera pantalla responde la pregunta

El dato aparece antes que la explicación, y el título dice la conclusión: «algo por debajo de lo normal». No dice «Nivel de embalses».

**Por qué:** Borkin y su equipo estudiaron con seguimiento ocular qué se reconoce y qué se recuerda de una gráfica. Concluyen que el título y el texto deben transmitir el mensaje [3].

### 2. El agua es la gráfica

La altura del agua es exactamente el porcentaje, y el muro de la presa hace de regla.

**Por qué:** comparar posiciones sobre una misma escala es lo que hacemos con más precisión; ángulos, áreas y colores van peor. Lo midieron Cleveland y McGill en 1984 [4], y Heer y Bostock lo repitieron con resultados consistentes en 2010 [5]. Por eso no hay un medidor circular.

Además, el dibujo **es** el dato. Haroz, Kosara y Franconeri encontraron que las imágenes de adorno distraen, mientras que los pictogramas que representan el dato no perjudican la lectura y ayudan a la memoria [6]. De ahí también los diez cauces: son pocos y se pueden contar.

### 3. Un número necesita su contexto

71,1 % no dice si es mucho o poco. Lo comparamos con la misma época de otros años, porque en abril lo normal ronda el 50 % y en diciembre el 76 %.

- «Lo normal» es la **mediana** de 2003 a 2025, usando 15 días antes y después de cada fecha.
- La franja va del percentil 10 al 90: ahí cayeron 8 de cada 10 valores.
- Empieza en 2003 por los saltos de cálculo de 2001 descritos en [la fase 1](fase-1.md).

**Cuidado al redactar:** hoy estamos 4,9 puntos bajo la mediana, pero **dentro** de la franja. Por eso dice «algo por debajo» y no «en crisis». El valor exacto depende del método: con 7 días a cada lado, la mediana es 75,6 % en vez de 76,0 %.

### 4. Primero un recorrido, después exploración libre

La portada cuenta una historia en orden: embalse, ríos, precio y enchufe. Al final invita a explorar.

**Por qué:** Segel y Heer analizaron visualizaciones narrativas y llamaron a esta estructura «copa de martini»: un tallo guiado que se abre cuando el lector ya sabe qué mirar [7]. Es una estructura común, no una demostrada como la mejor.

Cambié el orden del plan, que empezaba en el río, para que la respuesta esté en la primera pantalla.

### 5. Desplazamiento normal y poca animación

El agua sube una vez hasta su nivel. La página nunca se apodera del desplazamiento.

- **A favor de animar:** en un estudio con 240 personas, las transiciones animadas lograron más interés que las imágenes fijas. Entre avanzar con clic o con desplazamiento no hubo diferencia significativa [8].
- **En contra de animar mucho:** Tversky, Morrison y Betrancourt revisaron los estudios y no hallaron una ventaja clara de la animación para **comprender**. Suele ser demasiado rápida o compleja [9].

Por eso la animación llama la atención, pero nunca es la única forma de obtener un dato. Quien pide menos movimiento en su sistema ve todo quieto, como recomienda WCAG [10].

### 6. Tres gráficas alineadas, nunca dos ejes

Nivel, ríos y precio van uno encima del otro, con el mismo eje de tiempo. Una línea vertical marca la misma fecha en las tres.

**Por qué no juntarlas:** tienen unidades distintas. Few explica que con dos escalas el cruce entre líneas es arbitrario, pero invita a interpretarlo, y propone justamente gráficas separadas y cercanas [11].

**Nuestro caso lo demuestra.** En 2024:

| | Nivel medio | Precio medio |
|---|---|---|
| Abril | **30,7 %**, el mínimo mensual desde 2003 | $755 |
| Octubre | 53,1 % | **$1.553**, el máximo mensual desde 2003 |

Si solo importara el nivel, el pico habría sido en abril. Con dos ejes habríamos podido «ajustar» la escala hasta que pareciera una relación perfecta. No sabemos aún qué explica el resto; es trabajo de la fase 5.

**Pendiente:** los precios son nominales, sin descontar la inflación, así que la vista «Desde 2003» exagera la subida a largo plazo. Al programarla hay que ajustarlos con el IPC del DANE o avisarlo junto a la gráfica.

**En contra:** Javed, McDonnel y Elmqvist vieron que las gráficas separadas son más rápidas para comparar puntos lejanos, pero las superpuestas ganan en comparaciones puntuales [12]. La línea vertical compartida compensa esa desventaja.

### 7. Color con significado y verificado

| Color | Significa |
|---|---|
| Verde azulado `#007f9c` | Agua almacenada |
| Azul `#2f6fd6` | Agua que llega |
| Naranja `#c4520c` | Energía y precio |

**Por qué:** Crameri, Shephard y Heron piden evitar combinaciones que distorsionan los datos o que no distinguen las personas con daltonismo, como rojo y verde [13]. Comprobé estos tres con una simulación de daltonismo y pasan. Aun así, cada gráfica lleva su nombre: el color nunca es la única pista.

No usamos rojo para «malo» y verde para «bueno»: un embalse alto tampoco es siempre buena noticia.

### 8. Una sola tipografía: Archivo

Aquí el argumento es práctico, **no científico**. Un solo archivo de letra variable da títulos anchos y texto normal, así que pesa menos que dos familias. La serviremos desde nuestra web, sin depender de Google.

## Qué implica para el código

- **El 3D va sin three.js:** la escena está escrita en WebGL directo. Añade 3 KB en vez de 112.
- **Se debilita un argumento de [decisiones técnicas](decisiones-tecnicas.md):** allí React se justificaba en parte por la escena 3D, que al final no usa React. Quedan los datos en vivo y las páginas compartiendo estado. Alcanza para no reescribir, y ese documento ya está corregido.
- **Gráficas propias en SVG:** son dos tipos y sencillos, así que una librería pesaría más de lo que ahorra. Con más tipos, convendría Observable Plot o D3.
- **Accesibilidad:** cada gráfica tendrá su tabla y se podrá recorrer con el teclado. Ya está hecho.
- **La API ya entrega estos datos:** el trabajo diario calcula el resumen con `data/pulso_data/resumen.py`, lo envía y la web lo lee en `/api/resumen`. Cada visita lee una sola fila.
- **La gráfica muestra los últimos doce meses** y no el año calendario, que en enero la dejaría vacía. Por lo mismo, el precio compara los últimos 30 días con los mismos días del año anterior.

## La prueba: 3D frente a dibujo plano

Probamos tres portadas: el dibujo plano, el 3D con la librería three.js y el mismo 3D en WebGL directo. **Queda la última**, y el dibujo plano aparece mientras carga.

**Cómo evitamos que el 3D engañe.** Vista desde arriba, el agua del fondo se dibuja más alta que la del frente y parecería haber más. Por eso la cámara va casi a ras del agua y el frente coincide con la regla.

Mediana de 7 cargas del 29 de diciembre de 2026. «Celular» es una simulación en el computador: procesador 4 veces más lento, 1,6 Mbps y 150 ms de espera.

| Celular modesto | Publicada hoy | 3D con three.js | 3D final |
|---|---|---|---|
| Descarga | 63 KB | 216 KB | 107 KB |
| Aparece el primer contenido | 0,84 s | 0,88 s | 0,89 s |
| Aparece el contenido principal | 1,14 s | 1,28 s | 1,28 s |
| Tiempo con la página bloqueada | 32 ms | 235 ms | 96 ms |
| Saltos de contenido al cargar | 0,180 | 0,001 | 0,001 |
| Escena 3D lista | – | 2,5 s | 1,8 s |

- **De dónde salía el bloqueo:** three.js se preparaba y dibujaba por primera vez en una sola tarea de unos 200 ms. Una librería general trae mucho que cinco piezas fijas no usan.
- **Qué se hizo:** escribir la escena en WebGL, dejar que la tarjeta gráfica la prepare sin detener la página y no calcular las secciones de abajo hasta que el lector se acerca.
- **Qué cuesta:** el código gráfico es más difícil de leer. Si algún día hay una escena compleja, con modelos u objetos que se toquen, convendrá volver a three.js.
- **El bloqueo cambia entre tandas:** la web publicada dio 138 ms el día 28 y 32 ms el 29. Solo se comparan cifras de una misma tanda. Google recomienda [menos de 200 ms](https://web.dev/articles/tbt).
- **La versión nueva corrige un defecto de la actual:** su contenido salta al cargar. Google recomienda no pasar de [0,1](https://web.dev/articles/cls).
- **Pedir por adelantado la letra y los datos no ayudó:** retrasó el primer contenido unos 0,24 s, así que se quitó.

**Protecciones del 3D:** no se descarga si la persona pide menos movimiento o ahorro de datos, se pausa fuera de pantalla y se retira si el equipo dibuja muy lento. También se retira si el sistema le quita la tarjeta gráfica a la página. Sin tarjeta gráfica se retiró en menos de 3 segundos.

**Qué falta medir:** un celular real. La simulación no frena la tarjeta gráfica ni mide batería o temperatura, que es donde más puede costar el 3D.

Para repetirla, desde `app/`: `pnpm build` y `node scripts/medir.mjs celular 7 "3D=dist/client"`. El script usa [Playwright](https://playwright.dev) para abrir Edge y las mediciones del propio navegador.

## Qué no demuestran estos estudios

- Casi todos se hicieron en laboratorio o por internet, con gráficas simples y no con vecinos de un pueblo colombiano. **Orientan, no garantizan.** Algunos son pequeños: el de Javed tuvo 16 participantes.
- Por eso, antes de cerrar la fase propongo mostrarle la web a 3 a 5 personas de tu comunidad y preguntarles: ¿cómo están los embalses?, ¿es normal?, ¿esto es lo que pagas en el recibo?

## Referencias

La columna «Leído» dice hasta dónde llegué con cada fuente.

| | Referencia | Leído |
|---|---|---|
| 1 | Piepenbrock, C., Mayr, S., Mund, I. y Buchner, A. (2013). [Positive display polarity is advantageous for both younger and older adults](https://informahealthcare.com/doi/abs/10.1080/00140139.2013.790485). *Ergonomics*, 56(7). Un [estudio de 2023](https://pubmed.ncbi.nlm.nih.gov/36533999/) da resultados más matizados según la edad y la luz | Resúmenes |
| 2 | Munzner, T. (2014). *[Visualization Analysis and Design](https://oreilly.com/library/view/visualization-analysis-and/9781466508910)*. CRC Press. Capítulo 6, «No Unjustified 3D» | Índice y [diapositivas de la autora](https://cs.ubc.ca/~tmm/talks/vad/VAD-rules.pdf) |
| 3 | Borkin, M. y otros (2016). [Beyond Memorability: Visualization Recognition and Recall](https://vcg.seas.harvard.edu/publications/20150101-beyond-memorability-visualization-recognition-and-recall). *IEEE TVCG*, 22(1), 519–528 | Resumen |
| 4 | Cleveland, W. y McGill, R. (1984). Graphical Perception. *Journal of the American Statistical Association*, 79, 531–554 | A través de [5] |
| 5 | Heer, J. y Bostock, M. (2010). [Crowdsourcing Graphical Perception](http://vis.stanford.edu/files/2010-MTurk-CHI.pdf). *CHI* | Partes del artículo |
| 6 | Haroz, S., Kosara, R. y Franconeri, S. (2015). [ISOTYPE Visualization](https://www.tableau.com/research/publications/isotype-visualization-working-memory-performance-and-engagement-pictographs). *CHI*, 1191–1200 | Resumen |
| 7 | Segel, E. y Heer, J. (2010). [Narrative Visualization: Telling Stories with Data](http://vis.stanford.edu/files/2010-Narrative-InfoVis.pdf). *IEEE TVCG* | Partes del artículo |
| 8 | McKenna, S. y otros (2017). [Visual Narrative Flow](https://users.cs.utah.edu/~miriah/publications/narrative-flow.pdf). *Computer Graphics Forum*, 36(3), 377–387 | Resumen y resultados |
| 9 | Tversky, B., Morrison, J. y Betrancourt, M. (2002). [Animation: can it facilitate?](https://hci.stanford.edu/courses/cs448b/papers/Tversky_AnimationFacilitate_IJHCS02.pdf) *Int. J. Human-Computer Studies*, 57, 247–262 | Resumen y partes |
| 10 | W3C. [WCAG 2.2, criterio 2.3.3](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) | Extracto |
| 11 | Few, S. (2008). [Dual-Scaled Axes in Graphs](https://www.perceptualedge.com/articles/visual_business_intelligence/dual-scaled_axes.pdf). *Perceptual Edge*. Es un ensayo, no un experimento | Conclusión |
| 12 | Javed, W., McDonnel, B. y Elmqvist, N. (2010). [Graphical Perception of Multiple Time Series](https://cs.au.dk/~elm/pdf/multilinevis.pdf). *IEEE TVCG*, 16(6) | Resultados |
| 13 | Crameri, F., Shephard, G. y Heron, P. (2020). [The misuse of colour in science communication](https://www.nature.com/articles/s41467-020-19160-7). *Nature Communications*, 11, 5444 | Resumen |
