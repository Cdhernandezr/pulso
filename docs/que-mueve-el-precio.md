# Qué mueve el precio de la energía

**Estado: exploración, 29 de diciembre de 2026.** Los números son provisionales y no están en la web.

La portada dice que el precio no sigue solo al nivel de los embalses. Aquí buscamos qué más influye.

## Cómo se forma el precio

Cada planta dice a cuánto vende. XM las ordena de la más barata a la más cara hasta cubrir la demanda, y la última que hace falta fija el precio de todas. Se llama **planta marginal**.

XM publica cuál fue en cada hora (`IndRecMargina`) y cuánto ofreció (`PrecOferIdeal`). Revisamos 202.502 horas, de enero de 2003 a noviembre de 2026:

- **El 95 % de las horas, el precio lo fijó una planta de agua.** El año más bajo, 2014, fue el 90 %.
- **Lo que ofreció esa planta casi coincide con el precio de bolsa:** en la mitad central de esas horas, la diferencia no pasó del 1 %.
- Desde 2022, Guavio y San Carlos juntas lo fijaron el 36 % de las horas.

Por eso la pregunta útil es **qué hace que los dueños de los embalses ofrezcan el agua más cara**.

## Causas que apoyan los estudios

| Causa | Qué encontraron | Fuerza de la prueba |
|---|---|---|
| **Falta de agua, hoy o esperada.** Agua usada hoy no estará mañana: si viene sequía, guardarla vale más | McRae y Wolak simularon El Niño de 2015-2016. Con un 20 % más de agua en los ríos, el precio habría pasado el límite de escasez menos del 1 % de las horas; con menos agua, el 75 % [1] | Alta: cambian solo el agua y dejan lo demás igual. Es una simulación |
| **Reglas de emergencia.** Con riesgo de desabastecimiento, se sube la oferta de las plantas de agua hasta la de la térmica más cara, para guardar agua | Lo explica la CREG [2]. XM le atribuye, junto con la sequía, los precios récord de 2024 [3] | Alta para 2024: el salto fue de un día para otro |
| **Poder de mercado.** Con poca agua, pocas empresas deciden el precio | McRae y Wolak muestran que puede convenirles provocar la escasez [1]. Otro estudio halló indicios de un acuerdo entre empresas: sus ofertas cayeron apenas se anunció una regla que lo dificultaba [4] | Media: el acuerdo es de hace más de quince años y no prueba que ocurra hoy |
| **Demanda y plantas térmicas** | Con datos de 2000 a 2019, un estudio señala la demanda, los embalses y el uso de combustibles como los factores principales [5] | Media: mide relación, no causa. En nuestros datos mensuales la demanda pesa poco |

**Una consecuencia para tu recibo:** cuando El Niño sube el precio de bolsa, la tarifa también sube, pero en menor proporción [6].

### El caso de octubre de 2024

El 28 de septiembre la CREG activó la regla de emergencia [2]. En nuestros datos, el precio pasó de **$914 el día 29 a $2.499 el día 30**. Comparando agosto con octubre, en pesos de 2026:

- La oferta típica de las plantas de agua pasó de $111 a $1.518.
- La de las plantas de gas casi no cambió: de $720 a $746.

Mientras tanto el embalse **subió**, del 49 % el 28 de septiembre al 55 % el 31 de octubre. Lo que cambió fue la regla. Por eso un modelo que solo mira agua y clima esperaba $606 y el precio real fue $1.695.

En septiembre de 2026 hubo otra emergencia, pero con [reglas nuevas](https://sci.org.co/la-creg-suspende-el-estatuto-de-riesgo-de-desabastecimiento-y-adopta-un-esquema-transitorio-frente-a-el-nino/) que obligan a generar más con térmicas. Esa vez el precio bajó: $937 el día 4 y $582 el día 10. No basta con saber si hay emergencia; importa qué regla se aplica.

## Cuánto explica cada factor

Usamos 241 meses, de diciembre de 2006 a diciembre de 2026, con el precio sin inflación. Para no engañarnos, el modelo predice cada año sin haberlo visto. 0 % es no acertar más que el promedio y 100 % es acertar siempre.

| Factor, por separado | Variación del precio que explica |
|---|---|
| Agua que traen los ríos, este mes y los tres últimos | 44 % |
| El Niño y La Niña (índice ONI de la NOAA) | 32 % |
| Nivel de los embalses, comparado con lo normal de ese mes | 25 % |
| Nivel de los embalses, el porcentaje solo | 8 % |
| Demanda | 3 % |
| Combustible y dólar (precio de escasez) | Nada |
| Energía comprada en bolsa y no por contrato | Nada |
| **Todos juntos, con la época del año** | **59 %** |

- **No se suman.** El Niño reduce los ríos, y los ríos el embalse: en parte cuentan la misma historia.
- **El nivel sí importa si se mide bien.** Un 60 % en abril, antes de las lluvias, no es lo mismo que en diciembre. Los días de reserva (agua guardada entre consumo diario), con la época del año, explican un 43 %.
- **El margen de error es amplio.** Al repetir el cálculo con otras combinaciones de años, los ríos quedan entre 28 % y 53 %, y el total entre 46 % y 67 %. Los ríos ganaron al nivel solo siempre.
- **Prediciendo solo hacia adelante desde 2014, el total baja a 48 %.**

## Lo que no explica

Queda cerca de un 40 %. Los mayores fallos, en pesos de 2026:

| Mes | Precio real | El modelo esperaba | Qué sabemos |
|---|---|---|---|
| Octubre de 2015 | $2.024 | $656 | El Niño fuerte y ofertas de agua muy altas: $1.451 |
| Octubre de 2024 | $1.695 | $606 | Regla de emergencia |
| Julio de 2026 | $795 | $324 | Sin explicar todavía |

## ¿Se puede predecir?

**Algo, pero no con precisión.** El modelo está en `data/pulso_data/prediccion.py`. Para cada fecha usa solo lo ya publicado ese día, y una prueba automática lo comprueba borrando el futuro.

Se eligió con los años 2014-2021 y se probó con 2022-2026, comparándolo con la apuesta simple «costará como la última semana»:

| A cuánto tiempo | Error de la apuesta simple | Error del modelo | Mejora |
|---|---|---|---|
| 1 semana | 28 % | 20 % | 26 % (entre 12 y 39) |
| 1 mes | 35 % | 32 % | 9 % (entre 0 y 17) |
| 3 meses | 81 % | 63 % | 17 % (entre 10 y 25) |
| 6 meses | 108 % | 80 % | 19 % (entre 2 y 33) |

Un error del 63 % significa equivocarse, en promedio, por un factor de 1,63.

**Qué ayudó**

- **Usar la última semana** y no el último mes como punto de partida: a un mes, el error de la apuesta simple baja de 39 % a 35 %.
- **La época del año.** El precio tiende a volver a lo habitual de cada temporada.
- **Un pronóstico propio de El Niño**, hecho con la temperatura y el calor del océano. A tres meses acierta con una correlación de 0,87. En la prueba, agua y océano juntos bajan el error a 3 meses de 67 % a 63 %, y a 6 meses de 88 % a 80 %.

**Qué no ayudó**

- **Las ofertas detalladas de cada planta.** XM las publica con un mes de retraso, y el precio de la última semana ya las refleja. Sirve un resumen que sale el mismo día (siguiente sección).
- **Modelos más complejos** (bosques de árboles y refuerzo de gradiente). Empatan con una regresión lineal, que además se puede explicar.

**Cuál es el techo.** Le dimos al modelo el agua que *realmente* trajeron los ríos después, algo imposible en la práctica. El error a 3 meses solo bajó de 63 % a 53 %. El resto depende de lo que decidan las empresas y la CREG.

**Lo que todavía no sirve**

- **Los rangos son demasiado confiados.** Prometen acertar el 80 % y aciertan entre el 56 % y el 71 %. Usar solo los errores recientes no lo arregló.
- **Decir solo «alto» o «bajo»** (más o menos de $600) tampoco ayuda a 6 meses: acierta el 65 %, y decir siempre «bajo» acierta el 63 %. A 3 meses, 72 % frente a 65 %.

## Las decisiones de las empresas y de la CREG

### Las empresas

Cada día las empresas dicen a qué precio venderán la energía del día siguiente. Esto es lo que se puede saber:

| Dato de XM | Cuándo sale | ¿Mejora la predicción? |
|---|---|---|
| Costo del despacho programado (`CostMargDesp`), que resume las ofertas | El mismo día | **Sí, a 1 semana:** el error baja de 29 % a 20 % |
| Oferta de cada planta | Un mes después | No |
| Energía ya vendida en contratos | Unos 5 días después | No. Parecía ayudar a 3 y 6 meses en 2014-2021, pero falló en 2022-2026 |
| Combustible que queman las térmicas | Unos 3 días después | No |

A más de una semana no hay mejora: las empresas cambian sus ofertas cada día, y las de hoy dicen poco sobre las de marzo.

### La CREG

La CREG decide cuándo intervenir, pero sigue una fórmula pública. La [Resolución 101 127 de 2026](https://gestornormativo.creg.gov.co/gestor/entorno/docs/resolucion_creg_101-127_2026.htm) declara **alerta** si se cumplen tres condiciones a la vez:

1. El embalse está por debajo de una curva de referencia.
2. El precio superó el «precio de escasez» menos de 4 de los últimos 7 días.
3. Las térmicas generan menos de lo que pide la curva.

Con la alerta, la CREG decide si activa la emergencia. La activó el [5 de septiembre](https://gestornormativo.creg.gov.co/gestor/entorno/docs/circular_creg_0343_2026.htm). Mientras dure, las plantas con embalse grande deben ofertar según su nivel: caro si está bajo, barato si está lleno. En los datos se nota: en 13 de las 15 plantas que revisamos, la oferta subió cuando bajó el embalse.

La emergencia termina cuando el embalse supere la curva o cuando la CREG lo decida. La resolución rige, a más tardar, hasta el **31 de mayo de 2027**.

**Una señal que delata la intervención.** Sin emergencia, el precio queda entre 1,1 y 1,4 veces lo programado:

| Mes | Precio ÷ programado |
|---|---|
| Agosto de 2024 | 1,2 |
| Octubre y noviembre de 2024 (emergencia) | 1,4 y 1,6 |
| Agosto de 2026 | 1,1 |
| Septiembre a diciembre de 2026 (emergencia) | 1,7 a 2,4 |

El programa avisa cuando pasa de 1,4. Además, el modelo recalcula esta relación con los últimos 14 días, para adaptarse a una regla nueva.

**Lo que no se puede**

- **Aprender el efecto de una emergencia.** Solo hay dos, y movieron el precio en sentidos opuestos: en 2024 lo subieron y en 2026 lo bajaron.
- **Anticipar cambios a la regla.** Según el gremio de las térmicas, en diciembre [ajustaron una variable que subió el precio y días después la redujeron](https://www.eltiempo.com/economia/sectores/si-no-llueve-en-abril-sera-dificil-evitar-un-racionamiento-andeg-advierte-que-colombia-sigue-al-filo-de-la-navaja-3611553). Con cada cambio, el modelo falla unas dos semanas: en diciembre se equivocó más (22 %) que la apuesta simple (14 %).
- **Seguir la curva en automático.** XM la publica en su página, no en la API.

### Cuidado con estos resultados

- La memoria de 14 días se eligió después de ver diciembre de 2026. En 2014-2021 empata con la de 30 (13,8 % y 13,7 %), así que el cambio es razonable, pero la cifra de 20 % puede ser algo optimista. Con 60 días era 21 %.
- En 2026 el modelo a 1 semana empata con la apuesta simple (21 %). La mejora viene de 2022 a 2025.

## Límites

- **Relación no es causa.** Que dos cosas se muevan juntas no prueba que una provoque la otra.
- **Son pocos episodios.** Hay 241 meses, pero solo unos cuantos El Niño fuertes.
- **La inflación de 2026 está estimada** repitiendo la de 2025 (Banco Mundial). Hay que usar el IPC mensual del DANE.
- **El índice ONI promedia tres meses y se publica después.** Sirve para explicar, no para predecir. La predicción usa la temperatura mensual del océano y espera a que la NOAA la publique.
- **El Niño actual es extremo.** El modelo ha visto muy pocos parecidos.

## Qué sigue

1. **Comparar los pronósticos guardados con lo que pase.** Están en `data/historico/pronosticos.csv` desde el 29 de diciembre de 2026. Una tarea semanal agregará uno cada lunes cuando se suba a GitHub. Es la única prueba imposible de trucar.
2. **Corregir los rangos** hasta que acierten lo que prometen. Sin eso no deben llegar a la web.
3. **Precios de futuros de energía (Derivex).** Reúnen lo que esperan las empresas. No encontramos una descarga pública del histórico; hay que pedirla.
4. **Un pronóstico oficial de caudales**, que se acerque al techo medido arriba.
5. **La curva de la CREG.** Copiarla de la página de XM para medir a cuánto está el embalse de salir de la emergencia.

Para repetirlo, desde `data/`: `.venv\Scripts\python -m pulso_data.prediccion` (con `--registrar`, además guarda el pronóstico). Falta cambiar la inflación anual del Banco Mundial por el IPC mensual del DANE.

## Fuentes

| N.º | Fuente | Leído |
|---|---|---|
| 1 | McRae, S. y Wolak, F. (2019). [*Market power and incentive-based capacity payment mechanisms*](https://web.stanford.edu/group/fwolak/cgi-bin/sites/default/files/2019-03-mcrae-wolak-capacity.pdf) | Resumen, introducción y resultados |
| 2 | CREG (2024). [Documento 901 138: ajustes del estatuto para situaciones de riesgo de desabastecimiento](https://gestornormativo.creg.gov.co/gestor/entorno/docs/originales/Proyecto_Resoluci%C3%B3n_CREG_701_071_2024/Documento_CREG_901_138_2024.pdf) | Activación, precios y ajuste de ofertas |
| 3 | Villarreal, J. (2025), XM. [*Análisis de los altos precios en el mercado de energía mayorista colombiano*](https://www.xm.com.co/sites/default/files/documents/Paper%20N%C2%B052_An%C3%A1lisis%20de%20los%20altos%20precios%20en%20el%20Mercado%20de%20Energ%C3%ADa%20Mayorista%20colombiano%20causas,%20consecuencias%20y%20estrategias%20regulatorias.pdf) | Completo |
| 4 | Bernasconi, M., Espinosa, M., Macchiavello, R. y Suarez, C. (2022). [*Market Transparency, Relational Contracts and Collusion in the Colombian Electricity Market*](https://conference.nber.org/conf_papers/f175317/f175317.pdf). Borrador; hay [versión de 2023](https://ideas.repec.org/p/ces/ceswps/_10384.html) | Resumen e inicio |
| 5 | Oviedo-Gómez, A., Londoño-Hernández, S. y Manotas-Duque, D. (2021). [*Electricity Price Fundamentals in Hydrothermal Power Generation Markets*](https://www.econjournals.com/index.php/ijeep/article/download/11346/6002) | Resumen y parte de las conclusiones |
| 6 | Ríos, D. y otros (2025). [*Market power and adverse weather events in a market dominated by hydroelectric energy*](https://doi.org/10.18046/j.estger.2025.177.7528) | Resumen |
| 7 | Lago, J., Marcjasz, G., De Schutter, B. y Weron, R. (2021). [*Forecasting day-ahead electricity prices*](https://arxiv.org/abs/2008.08004) | Resumen y parte sobre medidas de error |

No pudimos abrir el [estudio del Banco de la República](https://banrep.gov.co/en/borrador-886) sobre cómo ofrecen las hidroeléctricas ni [*Saving for a Dry Day*](https://hal-sciencespo.archives-ouvertes.fr/hal-03389152v1), sobre cómo se preparan para la sequía. Son los siguientes por leer.
