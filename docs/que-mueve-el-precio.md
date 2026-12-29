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

**En parte.** Explicar el pasado es más fácil que predecir. Probamos a predecir cada mes desde 2014 usando solo lo que se sabía entonces, y lo comparamos con la apuesta más simple: «costará lo mismo que hoy».

| A cuánto tiempo | Error medio de «igual que hoy» | Error medio del modelo | Cuánto mejora |
|---|---|---|---|
| 1 mes | 33 % | 31 % | 6 % (entre 0 y 13) |
| 3 meses | 67 % | 53 % | 17 % (entre 9 y 23) |
| 6 meses | 91 % | 68 % | 20 % (entre 12 y 29) |

- **A un mes casi no hay ventaja.** El precio de hoy ya contiene casi todo lo que saben las empresas sobre el agua.
- **A tres y seis meses sí hay ventaja, pero con errores de más del 50 %.** Sirve para decir «probablemente alto» o «probablemente bajo», no para dar una cifra.
- **Añadir agua y El Niño aporta poco** frente a un modelo que solo mira el precio de hoy y la época del año.
- Comparar con una apuesta simple es lo que recomienda la revisión de referencia sobre predicción de precios eléctricos [7].

## Límites

- **Relación no es causa.** Que dos cosas se muevan juntas no prueba que una provoque la otra.
- **Son pocos episodios.** Hay 241 meses, pero solo unos cuantos El Niño fuertes.
- **La inflación de 2026 está estimada** repitiendo la de 2025 (Banco Mundial). Hay que usar el IPC mensual del DANE.
- **El índice ONI promedia tres meses y se publica después.** Sirve para explicar; para predecir habría que usar solo lo conocido en cada fecha. Noviembre y diciembre de 2026 repiten el último valor.

## Qué sigue

Las causas anteriores dicen qué información le falta al modelo:

1. **Las ofertas de cada empresa**, que XM publica por planta y por día. Es lo más cercano a la causa.
2. **El estado de alerta de la CREG** y qué regla estaba vigente.
3. **El pronóstico de El Niño, no el índice pasado.** Las empresas deciden mirando hacia adelante. Hay que guardar el pronóstico que existía en cada fecha.
4. **Mostrar un rango o una probabilidad**, por ejemplo «7 de cada 10 posibilidades de que pase de $800», y publicar los aciertos y fallos.

Antes hay que pasar estos cálculos al proyecto, con pruebas y el IPC mensual del DANE. Hoy son un ensayo aparte.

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
