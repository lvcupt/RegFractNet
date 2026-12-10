/**
 * extract-model.mjs
 * -----------------------------------------------------------------------------
 * Extrae los tensores de la red entrenada desde un MAT-file v5 de MATLAB y los
 * escribe en `model/weights.bin` + `model/architecture.json`.
 *
 * COMO SE LEEN LOS PESOS
 * El .mat guarda un objeto MCOS (`SeriesNetwork`). Dentro de ese objeto los
 * valores de las propiedades son elementos MAT v5 normales (misma cabecera
 * tipo+longitud, mismas dimensiones). El modelo se localiza recorriendo el arbol
 * y consumiendo los arrays en el ORDEN en que aparecen, comprobando cada forma
 * esperada. No hay offsets fijos: si el .mat cambia, el script falla con un
 * mensaje claro en vez de producir un modelo silenciosamente corrupto.
 *
 * POR QUE HAY UNA BUSQUEDA DEL PUNTO DE INICIO
 * El objeto mezcla la tabla de metadatos (nombres de clases y propiedades como
 * texto crudo, sin cabeceras MAT) con la seccion de datos (una cadena limpia de
 * matrices). Intentar recorrer todo desde la raiz se desincroniza al cruzar esa
 * tabla. En vez de fijar una posicion a mano, se prueban los candidatos que
 * parecen una matriz valida y se acepta el primero que produce la arquitectura
 * COMPLETA con todas las formas exactas. Un inicio equivocado no puede dar 40
 * tensores en el orden correcto con las dimensiones correctas, asi que el
 * criterio se valida solo.
 *
 * LA ARQUITECTURA
 * La define CNN_fbm_carpetas_regresion.m, el script con el que se entrenó:
 * 6 bloques conv+BN+ReLU+pool (el ultimo sin pool), dos capas densas de 250 y 1,
 * y salida de regresion que predice el exponente de Hurst.
 *
 * LOS PESOS SE GUARDAN EN EL ORDEN NATIVO DE MATLAB
 * Las convoluciones quedan como [kH, kW, C, F] en orden de columna, que es como
 * las escribio MATLAB; el kernel de la web lo recorre con ese mismo orden. Las
 * densas se aplanan a [salida, entrada] para poder hacer el producto escalar.
 *
 * Uso:  node scripts/extract-model.mjs [ruta/al/archivo.mat]
 */

import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const MAT_PATH =
  process.argv[2] ??
  'C:/Users/angel/OneDrive/Desktop/Nueva Armando-002/Nueva Armando/dataset_fbm_0.01/128x128/red_dim_fractal_regression_v2.mat';

// ---------------------------------------------------------------------------
// 1. Lectura del MAT-file v5
// ---------------------------------------------------------------------------

const CLASES = {
  1: 'cell', 2: 'struct', 3: 'object', 4: 'char', 5: 'sparse', 6: 'double',
  7: 'single', 8: 'int8', 9: 'uint8', 10: 'int16', 11: 'uint16', 12: 'int32',
  13: 'uint32', 14: 'int64', 15: 'uint64', 16: 'function', 17: 'opaque',
};

const buf = fs.readFileSync(MAT_PATH);
if (!buf.subarray(0, 19).toString('latin1').startsWith('MATLAB 5.0 MAT-file')) {
  throw new Error(`${MAT_PATH} no es un MAT-file v5`);
}

/** Elementos de nivel superior, descomprimiendo los miCOMPRESSED. */
function readPayloads(buf) {
  const out = [];
  let pos = 128;
  while (pos + 8 <= buf.length) {
    const w = buf.readUInt32LE(pos);
    const pequeno = w >>> 16;
    const tipo = pequeno ? w & 0xffff : w;
    const n = pequeno ? pequeno : buf.readUInt32LE(pos + 4);
    const datos = pos + (pequeno ? 4 : 8);
    if (tipo === 0 || n === 0) break;
    if (tipo === 15) out.push(zlib.inflateSync(buf.subarray(datos, datos + n)));
    else out.push(buf.subarray(datos, datos + n));
    // En el nivel superior los elementos van seguidos, sin relleno.
    pos = datos + n;
  }
  return out;
}

const payloads = readPayloads(buf);
if (payloads.length < 2) {
  throw new Error(`Se esperaban 2 elementos comprimidos, hallados ${payloads.length}`);
}
// payloads[0] = la variable `net` (un MCOS vacio de nombre)
// payloads[1] = el objeto MCOS con toda la red
const d = payloads[1];

/**
 * Lee la etiqueta en `p`.
 *
 * La longitud de una etiqueta esta en BYTES, y el elemento ocupa 8 bytes de
 * cabecera mas esos datos, rellenados hasta el siguiente multiplo de 8. Una
 * etiqueta compacta (longitud <= 4) ocupa siempre 8 bytes en total.
 */
function tag(p) {
  if (p + 8 > d.length) return { tipo: 0, n: 0, datos: p, sig: d.length };
  const w = d.readUInt32LE(p);
  const pequeno = w >>> 16;
  if (pequeno) return { tipo: w & 0xffff, n: pequeno, datos: p + 4, sig: p + 8 };
  const n = d.readUInt32LE(p + 4);
  return { tipo: w, n, datos: p + 8, sig: p + 8 + Math.ceil(n / 8) * 8 };
}

// ---------------------------------------------------------------------------
// 2. Recorrido de un candidato
// ---------------------------------------------------------------------------

/**
 * Recorre el arbol desde `start` y devuelve los arrays numericos en orden,
 * o null si el recorrido no consume el buffer exactamente.
 */
function walk(start) {
  const arrays = [];
  let p = start;

  const visitar = (pos) => {
    const t = tag(pos);
    if (t.tipo !== 14) return t.sig; // no es una matriz: se ignora

    let q = t.datos;
    const tf = tag(q);
    if (tf.tipo !== 6) return t.sig;
    const clase = d.readUInt32LE(tf.datos) & 0xff;
    q = tf.sig;

    const td = tag(q);
    if (td.tipo !== 5 || td.n % 4 !== 0) return t.sig;
    // Las dimensiones son int32: n bytes son n/4 valores.
    const dims = [];
    for (let i = 0; i < td.n / 4; i++) dims.push(d.readInt32LE(td.datos + i * 4));
    q = td.sig;

    const tn = tag(q);
    q = tn.sig;

    const claseNom = CLASES[clase] ?? String(clase);
    const total = dims.reduce((a, b) => a * b, 1);

    if (claseNom === 'struct' || claseNom === 'object') {
      if (claseNom === 'object') q = tag(q).sig; // nombre de clase
      const tl = tag(q);
      const largo = d.readInt32LE(tl.datos);
      q = tl.sig;
      const tf2 = tag(q);
      const campos = [];
      for (let i = 0; i < tf2.n; i += largo) {
        const c = d.subarray(tf2.datos + i, tf2.datos + i + largo).toString('latin1').replace(/\0+$/, '');
        if (c) campos.push(c);
      }
      q = tf2.sig;
      for (let e = 0; e < total; e++) {
        for (const _ of campos) {
          const antes = q;
          q = visitar(q);
          if (q === antes) return q;
        }
      }
      return q;
    }

    if (claseNom === 'cell') {
      for (let e = 0; e < total; e++) {
        const antes = q;
        q = visitar(q);
        if (q === antes) break;
      }
      return q;
    }

    // Datos: la etiqueta esta en q y el contenido empieza justo despues.
    const td2 = tag(q);
    if (claseNom === 'single') arrays.push({ dims, total, offset: td2.datos });
    return td2.sig;
  };

  while (p + 8 < d.length) {
    const antes = p;
    p = visitar(p);
    if (p === antes) return null;
  }
  return { arrays, fin: p };
}

// ---------------------------------------------------------------------------
// 3. La arquitectura de la red
// ---------------------------------------------------------------------------

/**
 * Bloques convolucionales, en orden. Cada uno es
 * conv -> batch norm -> relu -> (max pool salvo el ultimo).
 * Las formas salen de CNN_fbm_carpetas_regresion.m.
 */
const CONV = [
  { nombre: 'conv_1', filtros: 64, k: 9, ent: 1, pool: true },
  { nombre: 'conv_2', filtros: 128, k: 9, ent: 64, pool: true },
  { nombre: 'conv_3', filtros: 64, k: 7, ent: 128, pool: true },
  { nombre: 'conv_4', filtros: 64, k: 7, ent: 64, pool: true },
  { nombre: 'conv_5', filtros: 64, k: 9, ent: 64, pool: true },
  { nombre: 'conv_6', filtros: 64, k: 9, ent: 64, pool: false },
];

/** Formas esperadas, en orden: por bloque W, b y 4 parametros de normalizacion; al final las densas. */
const ESPERADAS = [
  ...CONV.flatMap((c) => [
    { nombre: `${c.nombre}.W`, dims: [c.k, c.k, c.ent, c.filtros] },
    { nombre: `${c.nombre}.b`, dims: [1, 1, c.filtros] },
    ...Array.from({ length: 4 }, (_, j) => ({ nombre: `${c.nombre}.bn${j}`, dims: [1, 1, c.filtros] })),
  ]),
  { nombre: 'fc1.W', dims: [4, 4, 64, 250] },
  { nombre: 'fc1.b', dims: [1, 1, 250] },
  { nombre: 'fc.W', dims: [1, 1, 250] },
  // MATLAB guarda el sesgo final como 1x1 (quita las dimensiones finales de
  // tamano 1); el total sigue siendo 1 valor.
  { nombre: 'fc.b', dims: [1, 1] },
];

/**
 * Busca dentro de la lista la corrida contigua que coincide exactamente con la
 * arquitectura. Devuelve el indice donde empieza, o -1.
 *
 * Se permite que haya arrays antes de la corrida (por ejemplo, el AverageImage
 * vacio de la capa de entrada, que MATLAB guarda como un escalar suelto), pero
 * no dentro de ella: si en medio apareciera algo inesperado, no hay coincidencia
 * y el script falla. Esa es la garantia de que no se esta leyendo otra cosa.
 */
function encontrarCorrida(arrays) {
  for (let i0 = 0; i0 + ESPERADAS.length <= arrays.length; i0++) {
    let ok = true;
    for (let k = 0; k < ESPERADAS.length && ok; k++) {
      const a = arrays[i0 + k];
      const e = ESPERADAS[k];
      ok = a.dims.length === e.dims.length && a.dims.every((v, j) => v === e.dims[j]);
    }
    if (ok) return i0;
  }
  return -1;
}

// Candidatos: posiciones alineadas a 8 donde empieza una matriz con cabecera
// valida. Se prueban en orden y se toma el primero que encaja entero.
const candidatos = [];
for (let p = 128; p + 24 < d.length; p += 8) {
  if (d.readUInt32LE(p) !== 14) continue;
  const tf = tag(p + 8);
  if (tf.tipo !== 6) continue;
  const td = tag(tf.sig);
  if (td.tipo !== 5 || td.n === 0 || td.n % 4 !== 0) continue;
  candidatos.push(p);
}

let inicio = -1;
let arrays = null;
let prefijo = [];
for (const c of candidatos.slice(0, 500)) {
  const r = walk(c);
  if (!r) continue;
  const i0 = encontrarCorrida(r.arrays);
  if (process.env.TRAZA) {
    console.error(`  candidato ${c}: ${r.arrays.length} arrays, termina en ${r.fin} de ${d.length}, corrida en ${i0}`);
  }
  if (i0 >= 0) { inicio = c; arrays = r.arrays.slice(i0, i0 + ESPERADAS.length); prefijo = r.arrays.slice(0, i0); break; }
}
if (!arrays) {
  throw new Error(
    `Ninguno de los ${candidatos.length} candidatos produjo la arquitectura completa. ` +
      'El .mat no corresponde a la red esperada o cambio de formato.',
  );
}

console.log(`Punto de inicio: ${inicio} (elegido entre ${candidatos.length} candidatos, por coincidencia exacta de la arquitectura)`);
console.log(`${arrays.length} tensores, todas las formas coinciden`);

// El unico array suelto antes de la red es el AverageImage de la capa de
// entrada, que con normalizacion 'zerocenter' se resta a cada pixel. Si viniera
// vacio valdria 0 y no cambiaria nada; si no, hay que restarlo.
if (prefijo.some((a) => a.total !== 1)) {
  throw new Error('Hay arrays inesperados antes de la red: ' + prefijo.map((a) => a.dims.join('x')).join(', '));
}
const promedio = prefijo.length ? d.readFloatLE(prefijo[0].offset) : 0;
console.log(`AverageImage de la entrada: ${promedio}`);

// ---------------------------------------------------------------------------
// 4. Escritura
// ---------------------------------------------------------------------------

const chunks = [];
const index = {};
let total = 0;
function emitir(nombre, t) {
  index[nombre] = { offset: total, length: t.length };
  chunks.push(Buffer.from(t.buffer, t.byteOffset, t.byteLength));
  total += t.length;
}

for (let i = 0; i < ESPERADAS.length; i++) {
  const { nombre } = ESPERADAS[i];
  const a = arrays[i];

  if (nombre === 'fc1.W') {
    // [4,4,64,250] en orden de columna: indice = i + 1024*o. Se aplana a
    // [250, 1024] para que la capa densa sea un producto escalar seguido.
    const origen = new Float32Array(256000);
    for (let k = 0; k < 256000; k++) origen[k] = d.readFloatLE(a.offset + k * 4);
    const destino = new Float32Array(256000);
    for (let o = 0; o < 250; o++) for (let k = 0; k < 1024; k++) destino[o * 1024 + k] = origen[k + 1024 * o];
    emitir(nombre, destino);
  } else {
    const t = new Float32Array(a.total);
    for (let k = 0; k < a.total; k++) t[k] = d.readFloatLE(a.offset + k * 4);
    emitir(nombre, t);
  }
}

fs.mkdirSync(path.join(ROOT, 'model'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'model', 'weights.bin'), Buffer.concat(chunks));

const arch = {
  format: 'regfractnet-weights/1',
  source: path.basename(MAT_PATH),
  input: { size: [128, 128, 1], normalization: 'zerocenter', mean: promedio, nota: promedio === 0 ? 'AverageImage vacio en el .mat: no se resta nada.' : 'AverageImage escalar: se resta a cada pixel.' },
  convs: CONV.map((c) => ({
    name: c.nombre,
    shape: [c.k, c.k, c.ent, c.filtros],
    layout: 'MATLAB column-major [kH, kW, C, F]',
    padding: 'same',
    stride: 1,
    pool: c.pool ? { size: [2, 2], stride: [2, 2] } : null,
  })),
  bn: { epsilon: 1e-5, parametros: ['bn0', 'bn1', 'bn2', 'bn3'] },
  fc: { fc1: [250, 1024], fc2: [1, 250] },
  output: { kind: 'regression', size: 1, semantics: 'Exponente de Hurst (H)' },
  derived: { fractalDimension: '2 - H' },
  tensors: index,
  totalFloats: total,
};

fs.writeFileSync(path.join(ROOT, 'model', 'architecture.json'), JSON.stringify(arch, null, 2));

console.log(`weights.bin       ${fs.statSync(path.join(ROOT, 'model', 'weights.bin')).size} bytes (${total} float32)`);
console.log(`architecture.json ${Object.keys(index).length} tensores`);
console.log('OK -> model/ escrito');