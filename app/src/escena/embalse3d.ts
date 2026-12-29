/*
 * Un embalse visto como a través de un vidrio: el frente (z = 0) coincide con la pantalla y una
 * unidad de altura es el 100 % de la capacidad. La cámara va casi a ras del agua, así que la
 * superficie se ve de canto y no tapa el nivel. Mirando desde arriba, el fondo del agua se
 * dibujaría más alto que el frente y el lector leería un nivel mayor que el real.
 *
 * Está escrito en WebGL, el lenguaje de la tarjeta gráfica en el navegador, sin three.js. Son
 * cinco piezas fijas y la librería ocupaba más que todo el resto de la página. Las medidas están
 * en docs/fase-2-diseno.md.
 */
const DISTANCIA = 2.2;
const SOBRE_EL_AGUA = 0.012;
const FPS = 30;
// Si los primeros cuadros tardan más que esto en promedio, el equipo no puede con la escena.
const CUADROS_DE_PRUEBA = 20;
const MS_ACEPTABLES = 60;

/** Se ejecuta una vez por esquina de cada triángulo: decide en qué punto de la pantalla cae. */
const VERTICE = `#version 300 es
in vec3 posicion;
uniform mat4 proyeccion;
uniform vec3 camara;
out vec3 mundo;
void main() {
  mundo = posicion;
  gl_Position = proyeccion * vec4(posicion - camara, 1.0);
}`;

/** Se ejecuta una vez por píxel: decide su color según la pieza a la que pertenece. */
const PIXEL = `#version 300 es
precision highp float;
const int FRENTE = 0, SUPERFICIE = 1, ROCA = 2;
uniform int pieza;
uniform vec3 color, camara;
uniform float t, nivel;
in vec3 mundo;
out vec4 salida;

vec3 frente() {
  float hondura = clamp((nivel - mundo.y) / nivel, 0.0, 1.0);
  vec3 c = mix(vec3(0.059, 0.435, 0.471), vec3(0.031, 0.216, 0.259), hondura);
  float x = mundo.x + (nivel - mundo.y) * 0.45;
  float rayos = sin(x * 9.0 + t * 0.25) * sin(x * 5.3 - t * 0.17) * 0.5 + 0.5;
  return c + vec3(0.05, 0.13, 0.13) * pow(rayos, 3.0) * pow(1.0 - hondura, 2.0);
}

vec3 superficie() {
  float lejos = clamp(-mundo.z / 7.0, 0.0, 1.0);
  float o = sin(mundo.x * 14.0 + mundo.z * 9.0 + t * 1.1) + sin(mundo.x * 23.0 - mundo.z * 17.0 - t * 1.6);
  return mix(vec3(0.23, 0.60, 0.62), vec3(0.76, 0.90, 0.89), lejos) + o * 0.05 * (1.0 - lejos);
}

// La luz se suma en escala lineal y se convierte al final a la de la pantalla.
vec3 roca() {
  vec3 normal = normalize(cross(dFdx(mundo), dFdy(mundo)));
  vec3 cielo = mix(vec3(0.255, 0.367, 0.328), vec3(0.888, 0.965, 0.965), normal.y * 0.5 + 0.5) * 2.0;
  vec3 sol = vec3(1.0, 0.896, 0.723) * 1.9 * max(0.0, dot(normal, normalize(vec3(-3.5, 3.0, 4.0))));
  return pow(pow(color, vec3(2.2)) * (cielo + sol) / 3.1416, vec3(1.0 / 2.2));
}

void main() {
  if (pieza == FRENTE) { salida = vec4(frente(), 1.0); return; }
  if (pieza == SUPERFICIE) { salida = vec4(superficie(), 1.0); return; }
  float niebla = smoothstep(3.6, 13.0, camara.z - mundo.z);
  salida = vec4(mix(pieza == ROCA ? roca() : color, vec3(0.847, 0.925, 0.925), niebla), 1.0);
}`;

const FRENTE = 0, SUPERFICIE = 1, ROCA = 2, LISA = 3;
type Punto = [number, number, number];

/** Dos triángulos por cada cuatro esquinas. */
const cuadro = (a: Punto, b: Punto, c: Punto, d: Punto) => [...a, ...b, ...d, ...b, ...c, ...d];

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** Relieve facetado, siempre el mismo: suma de ondas en vez de azar. */
function montanas(ancho: number, z: number, fondo: number, base: number, alto: number, semilla: number) {
  const COLUMNAS = 64, FILAS = 14;
  const punto = (columna: number, fila: number): Punto => {
    const x = (columna / COLUMNAS - 0.5) * ancho, v = fila / FILAS;
    const cresta = 0.55 + 0.25 * Math.sin(x * 1.7 + semilla) + 0.2 * Math.sin(x * 4.1 + semilla * 2.3);
    const grano = 0.07 * Math.sin(x * 11 + v * 9 + semilla) + 0.05 * Math.sin(x * 19 - v * 14);
    const altura = Math.max(0, (cresta + grano) * Math.sin(Math.min(1, (1 - v) * 1.15) * Math.PI * 0.62));
    return [x, base + alto * altura, z - fondo + v * fondo];
  };
  const puntos: number[] = [];
  for (let f = 0; f < FILAS; f++)
    for (let c = 0; c < COLUMNAS; c++)
      puntos.push(...cuadro(punto(c, f), punto(c, f + 1), punto(c + 1, f + 1), punto(c + 1, f)));
  return puntos;
}

/**
 * Compila sin detener la página: la tarjeta trabaja aparte y se le pregunta en cada cuadro si
 * terminó. Preguntar antes de tiempo obligaría al navegador a esperar.
 */
async function compilar(gl: WebGL2RenderingContext) {
  const aparte = gl.getExtension("KHR_parallel_shader_compile");
  const programa = gl.createProgram();
  for (const [tipo, codigo] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, PIXEL]] as const) {
    const parte = gl.createShader(tipo);
    if (!parte) throw new Error("La tarjeta gráfica no respondió");
    gl.shaderSource(parte, codigo);
    gl.compileShader(parte);
    gl.attachShader(programa, parte);
  }
  gl.linkProgram(programa);
  do await new Promise(requestAnimationFrame);
  while (aparte && !gl.isContextLost() && !gl.getProgramParameter(programa, aparte.COMPLETION_STATUS_KHR));
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS))
    throw new Error(`No se pudo preparar la escena: ${gl.getProgramInfoLog(programa) ?? ""}`);
  return programa;
}

export interface Escena { destruir(): void; visible(si: boolean): void }

/** Dibuja la escena y devuelve cómo pararla. Falla si el equipo no tiene WebGL 2. */
export async function crearEmbalse(lienzo: HTMLCanvasElement, nivel: number, alFallar: () => void): Promise<Escena> {
  const gl = lienzo.getContext("webgl2", { antialias: true, powerPreference: "low-power" });
  if (!gl) throw new Error("Este equipo no tiene WebGL 2");
  const programa = await compilar(gl);
  gl.useProgram(programa);
  gl.enable(gl.DEPTH_TEST);
  const u = (nombre: string) => gl.getUniformLocation(programa, nombre);
  const uProyeccion = u("proyeccion"), uCamara = u("camara"), uTiempo = u("t"), uPieza = u("pieza"), uColor = u("color");
  gl.uniform1f(u("nivel"), nivel);

  function pieza(tipo: number, color: string, puntos: number[] = []) {
    const memoria = gl!.createBuffer(), forma = gl!.createVertexArray(), tono = rgb(color);
    let cantidad = 0;
    gl!.bindVertexArray(forma);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, memoria);
    const lugar = gl!.getAttribLocation(programa, "posicion");
    gl!.enableVertexAttribArray(lugar);
    gl!.vertexAttribPointer(lugar, 3, gl!.FLOAT, false, 0, 0);
    const cambiar = (nuevos: number[]) => {
      cantidad = nuevos.length / 3;
      gl!.bindBuffer(gl!.ARRAY_BUFFER, memoria);
      gl!.bufferData(gl!.ARRAY_BUFFER, new Float32Array(nuevos), gl!.STATIC_DRAW);
    };
    cambiar(puntos);
    return {
      cambiar,
      dibujar() {
        gl!.uniform1i(uPieza, tipo);
        gl!.uniform3fv(uColor, tono);
        gl!.bindVertexArray(forma);
        gl!.drawArrays(gl!.TRIANGLES, 0, cantidad);
      },
    };
  }

  const frente = pieza(FRENTE, "#000000");
  // Mismos tonos que el dibujo plano: frente en sombra y cara del agua iluminada.
  const muro = pieza(LISA, "#cfc8ba"), caraDelAgua = pieza(LISA, "#e7e2d7");
  const piezas = [
    frente, muro, caraDelAgua,
    pieza(SUPERFICIE, "#000000", cuadro([-13, nivel, -7], [-13, nivel, 0], [13, nivel, 0], [13, nivel, -7])),
    pieza(ROCA, "#6fa899", montanas(16, -3.4, 2.6, nivel - 0.06, 0.52, 1.1)),
    pieza(ROCA, "#86b8b3", montanas(26, -6, 3, nivel - 0.06, 1.05, 4.2)),
  ];

  let aspecto = 1, objetivo = 0, x = 0, segundos = 0;

  function dibujar() {
    // Ventana asimétrica: el frente llena la pantalla exacta aunque la cámara se mueva.
    const cy = nivel + SOBRE_EL_AGUA, cerca = 0.1, lejos = 40, k = cerca / DISTANCIA, m = aspecto / 2;
    const izq = (-m - x) * k, der = (m - x) * k, arriba = (1 - cy) * k, abajo = -cy * k;
    gl!.uniformMatrix4fv(uProyeccion, false, [
      (2 * cerca) / (der - izq), 0, 0, 0,
      0, (2 * cerca) / (arriba - abajo), 0, 0,
      (der + izq) / (der - izq), (arriba + abajo) / (arriba - abajo), -(lejos + cerca) / (lejos - cerca), -1,
      0, 0, (-2 * lejos * cerca) / (lejos - cerca), 0,
    ]);
    gl!.uniform3f(uCamara, x, cy, DISTANCIA);
    gl!.uniform1f(uTiempo, segundos);
    gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
    for (const p of piezas) p.dibujar();
  }

  function medir() {
    const { clientWidth: w, clientHeight: h } = lienzo;
    if (!w || !h) return;
    // Más de 1,5 píxeles por punto casi no se nota y multiplica el trabajo de la tarjeta.
    const densidad = Math.min(devicePixelRatio, 1.5);
    lienzo.width = Math.round(w * densidad);
    lienzo.height = Math.round(h * densidad);
    gl!.viewport(0, 0, lienzo.width, lienzo.height);
    aspecto = w / h;
    const m = aspecto / 2;
    frente.cambiar(cuadro([-m, nivel, 0], [-m, 0, 0], [m, 0, 0], [m, nivel, 0]));
    // Mismo ancho que la regla de la portada: 22 % de la pantalla, entre 76 y 300 px.
    const ancho = Math.min(300, Math.max(76, w * 0.22)) / h, z = 0.02, fondo = -2.4, alto = 1.02;
    const pie = m - ancho, corona = m - ancho * 0.77;
    muro.cambiar(cuadro([corona, alto, z], [pie, 0, z], [m + 0.2, 0, z], [m + 0.2, alto, z]));
    caraDelAgua.cambiar(cuadro([corona, alto, fondo], [pie, 0, fondo], [pie, 0, z], [corona, alto, z]));
    dibujar();
  }

  let pedido = 0, ultimo = 0, probados = 0, inicioPrueba = 0;
  function ciclo(ahora: number) {
    pedido = requestAnimationFrame(ciclo);
    if (ahora - ultimo < 1000 / FPS - 4) return;
    ultimo = ahora;
    segundos = ahora / 1000;
    x += (objetivo + Math.sin(ahora / 5200) * 0.05 - x) * 0.06;
    dibujar();
    if (probados <= CUADROS_DE_PRUEBA) {
      if (probados === 0) inicioPrueba = ahora;
      if (probados === CUADROS_DE_PRUEBA && (ahora - inicioPrueba) / CUADROS_DE_PRUEBA > MS_ACEPTABLES) alFallar();
      probados++;
    }
  }
  const visible = (si: boolean) => {
    cancelAnimationFrame(pedido);
    // Una pausa a mitad de la prueba no cuenta como lentitud.
    if (probados <= CUADROS_DE_PRUEBA) probados = 0;
    if (si) pedido = requestAnimationFrame(ciclo);
  };
  const mover = (e: PointerEvent) => {
    if (e.pointerType === "mouse") objetivo = (e.clientX / innerWidth - 0.5) * 0.36;
  };

  const tamano = new ResizeObserver(medir);
  tamano.observe(lienzo);
  addEventListener("pointermove", mover, { passive: true });
  // El sistema puede quitarle la tarjeta a la página, por ejemplo si falta memoria.
  lienzo.addEventListener("webglcontextlost", alFallar);
  medir();
  visible(true);

  return {
    visible,
    destruir() {
      visible(false);
      tamano.disconnect();
      removeEventListener("pointermove", mover);
      lienzo.removeEventListener("webglcontextlost", alFallar);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
