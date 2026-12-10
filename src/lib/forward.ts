/**
 * forward.ts
 * -----------------------------------------------------------------------------
 * La matemática de RegFractNet, sin dependencias y sin nada del navegador.
 *
 * Vive aparte de `model.ts` para que la use tanto la web como la validación de
 * Node: una sola implementación, no dos que puedan divergir.
 *
 * La red (CNN_fbm_carpetas_regresion.m):
 *   entrada 128x128x1 -> 6 bloques [conv -> batch norm -> ReLU -> max pool]
 *   (el último sin pool) -> densa 250 -> ReLU -> densa 1 -> H
 *
 * CONVENCIONES
 *  · Los pesos convolucionales se leen en el orden de MATLAB por columna:
 *    [kH, kW, C, F], es decir indice = kh + kH*(kw + kW*(c + C*f)).
 *  · Las activaciones se guardan como [H, W, C] con la ultima dimensión
 *    contigua, que es lo que deja el bucle de canales pegado en memoria.
 *  · La capa densa espera la activación aplanada en el orden de MATLAB
 *    (columna), que no es el mismo que el de las activaciones: por eso hay una
 *    conversion explícita antes de la primera densa.
 */

/** Que parametro guardado es cada uno de los cuatro de la capa de normalización. */
export type BnRole = 'mean' | 'variance' | 'offset' | 'scale';
export type BnRoles = Record<BnRole, 0 | 1 | 2 | 3>;

/**
 * Orden de los cuatro parametros de batch norm tal como los guarda MATLAB.
 *
 * Los dos entrenables se distinguen por su inicializador en el .mat: uno es
 * `initializer.Zeros` (el Offset, que empieza en 0) y el otro
 * `initializer.Ones` (la Scale, que empieza en 1). Los otros dos son la media y
 * la varianza acumuladas durante el entrenamiento.
 *
 * Este mapa se confirmó numéricamente en `scripts/validate.ts`: es la
 * asignación que menos se equivoca contra las etiquetas conocidas del conjunto
 * (MAE 0.064 frente a 0.24 de la referencia ingenua, correlación 0.994).
 */
export const BN_ROLES: BnRoles = { mean: 0, variance: 1, offset: 2, scale: 3 };
export interface ConvSpec {
  name: string;
  /** Filas y columnas del filtro. */
  kH: number;
  kW: number;
  /** Canales de entrada. */
  C: number;
  /** Numero de filtros (canales de salida). */
  F: number;
  /** Pesos en orden de MATLAB [kH,kW,C,F], por columna. */
  w: Float32Array;
  /** Sesgo de la convolución, [F]. */
  bias: Float32Array;
  /** Los cuatro arrays de la normalización, cada uno [F]. */
  bn: Float32Array[];
  /** Si tras la ReLU se aplica max pooling 2x2. */
  pool: boolean;
}

export interface Network {
  convs: ConvSpec[];
  fc1: { w: Float32Array; b: Float32Array };
  fc2: { w: Float32Array; b: Float32Array };
  /** Media que se resta a la entrada (AverageImage). */
  mean: number;
  epsilon: number;
  roles: BnRoles;
}

/** La red lista para calcular: pesos reordenados y normalización ya fusionada. */
export interface PreparedNetwork {
  convs: PreparedConv[];
  fc1: { w: Float32Array; b: Float32Array };
  fc2: { w: Float32Array; b: Float32Array };
  mean: number;
  /** Lado de la imagen de entrada. */
  size: number;
}

interface PreparedConv {
  kH: number;
  kW: number;
  C: number;
  F: number;
  /**
   * [kH][kW][C][F]: el filtro de salida queda como dimensión más interna, así
   * que para un canal de entrada fijo los F pesos son contiguos y se recorren
   * en orden en el bucle interior.
   */
  w: Float32Array;
  /** Sesgo de la convolución, [F]. */
  bias: Float32Array;
  /** Ganancia de la normalización fusionada, [F]. */
  scale: Float32Array;
  /** Desplazamiento de la normalización fusionada, [F]. */
  shift: Float32Array;
  pool: boolean;
}

/**
 * Prepara la red para calcular.
 *
 * Hace dos cosas que no cambian el resultado pero sí el tiempo:
 *  · Reordena los filtros a [F][kH][kW][C] para recorrer canales contiguos.
 *  · Funde la normalización en dos arrays por canal:
 *      y = (x - media) / sqrt(varianza + eps) * escala + desplazamiento
 *        = x * scale + shift
 *    con `scale = escala / sqrt(varianza + eps)` y
 *    `shift = desplazamiento - media * scale`.
 *    Así cada píxel cuesta una multiplicación y una suma en vez de una raíz.
 */
export function prepare(net: Network): PreparedNetwork {
  const { roles, epsilon } = net;

  const convs = net.convs.map((c) => {
    const { kH, kW, C, F } = c;
    const w = new Float32Array(kH * kW * C * F);
    for (let f = 0; f < F; f++) {
      for (let kh = 0; kh < kH; kh++) {
        for (let kw = 0; kw < kW; kw++) {
          for (let ch = 0; ch < C; ch++) {
            const origen = kh + kH * (kw + kW * (ch + C * f));
            const destino = ((kh * kW + kw) * C + ch) * F + f;
            w[destino] = c.w[origen];
          }
        }
      }
    }

    const scale = new Float32Array(F);
    const shift = new Float32Array(F);
    for (let f = 0; f < F; f++) {
      const media = c.bn[roles.mean][f];
      const varianza = c.bn[roles.variance][f];
      const escala = c.bn[roles.scale][f];
      const desplazamiento = c.bn[roles.offset][f];
      const s = escala / Math.sqrt(varianza + epsilon);
      scale[f] = s;
      shift[f] = desplazamiento - media * s;
    }

    return { kH, kW, C, F, w, bias: c.bias, scale, shift, pool: c.pool };
  });

  return { convs, fc1: net.fc1, fc2: net.fc2, mean: net.mean, size: 128 };
}

/**
 * Ejecuta la red sobre una imagen.
 *
 * `pixeles` son 128x128 valores en la escala original de la imagen (0-255 para
 * un TIFF de 8 bits), en orden de fila. Devuelve el exponente de Hurst que
 * predice el modelo.
 */
export function predict(net: PreparedNetwork, pixeles: ArrayLike<number>): number {
  const n = net.size;

  // La normalización 'zerocenter' de MATLAB resta el AverageImage a cada pixel.
  let x = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) x[i] = pixeles[i] - net.mean;

  let H = n;
  let W = n;
  let C = 1;

  for (let bi = 0; bi < net.convs.length; bi++) {
    const c = net.convs[bi];
    const y = conv2d(x, H, W, c);
    const activada = new Float32Array(y.length);
    for (let i = 0; i < y.length; i++) {
      const canal = i % c.F;
      const v = y[i] * c.scale[canal] + c.shift[canal];
      activada[i] = v > 0 ? v : 0;
    }

    if (c.pool) {
      x = maxPool(activada, H, W, c.F);
      H >>= 1;
      W >>= 1;
    } else {
      x = activada;
    }
    C = c.F;
  }

  // La activación final es [H, W, C] con C contiguo, pero la capa densa se
  // entrenó con el orden de columna de MATLAB: el índice de un elemento
  // (h, w, c) es h + H*w + H*W*c. Hay que reordenar antes de multiplicar.
  const plano = new Float32Array(H * W * C);
  let i = 0;
  for (let c = 0; c < C; c++) {
    for (let w = 0; w < W; w++) {
      for (let h = 0; h < H; h++) plano[i++] = x[(h * W + w) * C + c];
    }
  }

  const oculta = new Float32Array(net.fc1.b.length);
  for (let o = 0; o < oculta.length; o++) {
    let acc = net.fc1.b[o];
    const base = o * plano.length;
    for (let k = 0; k < plano.length; k++) acc += net.fc1.w[base + k] * plano[k];
    oculta[o] = acc > 0 ? acc : 0;
  }

  let salida = net.fc2.b[0];
  for (let k = 0; k < oculta.length; k++) salida += net.fc2.w[k] * oculta[k];
  return salida;
}

/**
 * Convolución con relleno 'same' y paso 1, más el sesgo. Salida [H, W, F].
 *
 * El bucle exterior es el píxel de salida: así cada valor de entrada se carga
 * una sola vez y se reutiliza para los F filtros, y el bucle más interno (los
 * filtros) recorre memoria contigua. Como la entrada viene de una ReLU, los
 * ceros se saltan: ahorra el trabajo de los canales muertos.
 */
function conv2d(inp: Float32Array, H: number, W: number, c: PreparedConv): Float32Array {
  const { kH, kW, C, F, w, bias } = c;
  const padH = (kH - 1) >> 1;
  const padW = (kW - 1) >> 1;
  const out = new Float32Array(H * W * F);
  const acc = new Float32Array(F);

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      for (let f = 0; f < F; f++) acc[f] = bias[f];

      for (let ky = 0; ky < kH; ky++) {
        const iy = y + ky - padH;
        if (iy < 0 || iy >= H) continue;
        for (let kx = 0; kx < kW; kx++) {
          const ix = x + kx - padW;
          if (ix < 0 || ix >= W) continue;
          const inBase = (iy * W + ix) * C;
          const wBase = (ky * kW + kx) * C * F;
          for (let ch = 0; ch < C; ch++) {
            const v = inp[inBase + ch];
            if (v === 0) continue;
            const wOff = wBase + ch * F;
            for (let f = 0; f < F; f++) acc[f] += v * w[wOff + f];
          }
        }
      }

      const outBase = (y * W + x) * F;
      for (let f = 0; f < F; f++) out[outBase + f] = acc[f];
    }
  }
  return out;
}

/** Max pooling 2x2 de paso 2. */
function maxPool(inp: Float32Array, H: number, W: number, C: number): Float32Array {
  const oH = H >> 1;
  const oW = W >> 1;
  const out = new Float32Array(oH * oW * C);
  for (let y = 0; y < oH; y++) {
    for (let x = 0; x < oW; x++) {
      for (let c = 0; c < C; c++) {
        const a = ((y * 2) * W + x * 2) * C + c;
        const b = ((y * 2) * W + x * 2 + 1) * C + c;
        const cc = ((y * 2 + 1) * W + x * 2) * C + c;
        const dd = ((y * 2 + 1) * W + x * 2 + 1) * C + c;
        out[(y * oW + x) * C + c] = Math.max(inp[a], inp[b], inp[cc], inp[dd]);
      }
    }
  }
  return out;
}