# Fase 1: del servidor de XM a la pantalla

## Qué hace y por qué

XM opera el sistema eléctrico de Colombia y publica cada día el nivel de los embalses, el agua que llega por los ríos y el precio de la energía. Pulso copia esos datos a una base propia y la web lee de ahí.

¿Por qué no pedirlos a XM directamente desde el navegador?

- **Velocidad:** XM entrega máximo 31 días y una métrica por consulta. Descargar los 27 años tomó más de un minuto; leer nuestra copia es inmediato.
- **Independencia:** si XM se cae, la web sigue mostrando el último dato con su fecha.
- **Limpieza:** los datos traen errores que conviene corregir una sola vez.

## Recorrido del código

Seguimos un dato, «72,4 % el 21 de diciembre», desde XM hasta la pantalla.

### 1. Pedirlo: `data/pulso_data/xm.py`

`ventanas()` parte el periodo en tramos de 31 días. Cada tramo empieza un día después de que termina el anterior; si compartieran el día límite, lo pediríamos dos veces.

`descargar_diarios()` hace las consultas con 8 hilos. Un hilo que espera una respuesta de red no usa el procesador, así que tener varios esperando a la vez ahorra casi todo el tiempo. Ocho es un número prudente para no abusar de un servicio público.

`_consultar()` reintenta si falla la red o el servidor (errores 5xx), esperando 2, 4 y 8 segundos. Si el error es 4xx no insiste: la petición está mal y repetirla no la arregla.

### 2. Limpiarlo: `limpiar()`

Encontramos dos errores reales en los datos de XM:

| Qué reporta XM | Por qué es falso | Qué hacemos |
|---|---|---|
| Demanda de 70.670 kWh el 20-dic-2026 | El mínimo desde 2000 es 86,8 millones: el día estaba incompleto | Dejar un hueco |
| Embalses al 149 % en enero de 2000 | La energía guardada ese mes era normal, unos 10.500 GWh | Dejar un hueco |

Se borra solo el valor malo, no el día completo: las otras métricas de ese día sí sirven.

### 3. Enviarlo: `data/pulso_data/actualizar.py`

La orden `diario` pide siempre los últimos 35 días, no solo el de ayer. XM corrige valores publicados y los entrega con distinto retraso: el 22 de diciembre ya estaba el nivel del 21, pero el precio solo llegaba hasta el 19. Repetir el último mes corrige y rellena sin llevar cuentas de qué falta.

### 4. Recibirlo: `app/worker/auth.ts` y `grid.ts`

**Primero, la clave.** Comparar con `===` puede terminar antes cuanto antes difieran los textos, y midiendo ese tiempo se podría adivinar una clave poco a poco. `timingSafeEqual` tarda siempre lo mismo. Como exige longitudes iguales, comparamos los hash SHA-256, que siempre miden 32 bytes.

**Después, los valores.** Zod comprueba que cada dato sea posible. Un nivel de `72.4` se rechaza porque esperamos fracciones (`0.724`): es el error de unidades más fácil de cometer.

**Por último, guardar.** Todo el lote entra en una sola consulta:

```sql
INSERT INTO grid_daily (...)
SELECT value ->> '$.date', ... FROM json_each(?1) WHERE true
ON CONFLICT (date) DO UPDATE SET price = COALESCE(excluded.price, grid_daily.price)
```

- `json_each` convierte una lista JSON en filas. D1 admite 100 parámetros por consulta; así usamos uno, sin importar cuántos días lleguen.
- `ON CONFLICT ... DO UPDATE` hace la operación **idempotente**: repetirla deja el mismo resultado, así que reintentar nunca duplica.
- `COALESCE(nuevo, viejo)` toma el primer valor que no sea nulo: un dato corrige, un hueco no borra.

### 5. Guardarlo: `app/migrations/0000_inicial.sql`

SQLite normalmente crea la tabla y, aparte, un índice para la clave primaria. D1 cobra las dos escrituras. Con `WITHOUT ROWID` la tabla se ordena por la propia clave y cada fila cuesta una. Con un dato diario da igual; en la fase 3, con un nodo que escribe cada minuto, duplica la cantidad de nodos que caben gratis.

### 6. Mostrarlo: `app/src`

`ultimosDatos()` busca el último valor **de cada métrica por separado** y devuelve cada uno con su fecha. Pedir simplemente la última fila mostraría el precio vacío casi siempre.

`fechaLarga()` interpreta las fechas en UTC. `new Date("2026-12-21")` es la medianoche en Londres, que en Colombia todavía es el 20 de diciembre: sin ese cuidado, toda la web mostraría un día menos.

`shared/api.ts` define la forma de la respuesta y lo importan la API y la web. Si cambias un campo en un lado, TypeScript señala el otro.

## Lo que quizá harías distinto

| Lo habitual | Lo que hicimos | Cuándo sería mejor lo habitual |
|---|---|---|
| Next.js para todo | Web estática con API aparte | Si Google debe indexar cientos de páginas con contenido propio |
| Insertar con el ORM | SQL con `json_each`; Drizzle solo para el esquema y las lecturas | Con lotes pequeños, donde se lee mejor |
| Usar `pydataxm`, la librería para XM | 40 líneas propias con `httpx` | Si vas a explorar muchas de sus 193 métricas en un cuaderno |
| Rellenar huecos al guardar (interpolar) | Guardar el hueco | Al entrenar un modelo, y dejándolo explícito ahí |
| React Query | Un hook de 25 líneas | Desde que varias pantallas compartan datos; lo revisaremos en la fase 2 |

## Pendiente para los modelos (fase 5)

El nivel de embalses tiene saltos de un día para otro que el agua no explica: −21 puntos el 1-ene-2001 y −20 el 16-dic-2001, cuando después de 2002 el mayor es de 3,5. Probablemente cambió la forma de calcular la capacidad total. No los tocamos, pero entrenar con ellos sin tratarlos enseñaría al modelo algo que no ocurrió.
