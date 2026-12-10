/**
 * predict-image.mjs
 * -----------------------------------------------------------------------------
 * Pasa una imagen en escala de grises por el modelo y devuelve H y la dimensión
 * fractal. Sirve para comprobar que la web y el plugin original dan lo mismo
 * sobre una misma imagen.
 *
 * Uso:
 *   node scripts/predict-image.mjs <archivo.bin|archivo.tiff>
 *
 * Un .bin son 128x128 bytes en escala de grises, en orden de fila. Un .tiff lo
 * lee el mismo decodificador que usa la web, así que de paso sirve para
 * comprobar que el TIFF que se le entrega al plugin es válido.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeTiff } from '../src/lib/tiff.ts';
import { prepare, predict, BN_ROLES } from '../src/lib/forward.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const entrada = process.argv[2];
if (!entrada) {
  console.error('Uso: node scripts/predict-image.mjs <archivo.bin|archivo.tiff>');
  process.exit(1);
}

// --- imagen ---------------------------------------------------------------
const buf = fs.readFileSync(entrada);
let pixeles;
if (/\.tiff?$/i.test(entrada)) {
  const img = decodeTiff(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  if (img.width !== 128 || img.height !== 128) {
    throw new Error(`La imagen es ${img.width}x${img.height}; el modelo necesita 128x128`);
  }
  pixeles = img.data;
} else {
  if (buf.length !== 128 * 128) throw new Error(`Se esperaban 16384 bytes, hay ${buf.length}`);
  pixeles = buf;
}

// --- modelo ---------------------------------------------------------------
const arch = JSON.parse(fs.readFileSync(path.join(ROOT, 'model/architecture.json'), 'utf8'));
const pesos = new Float32Array(fs.readFileSync(path.join(ROOT, 'model/weights.bin')).buffer.slice(0));
const tensor = (nombre) => {
  const e = arch.tensors[nombre];
  if (!e) throw new Error(`Falta el tensor ${nombre}`);
  return pesos.subarray(e.offset, e.offset + e.length);
};

const red = {
  convs: arch.convs.map((c) => ({
    name: c.name,
    kH: c.shape[0],
    kW: c.shape[1],
    C: c.shape[2],
    F: c.shape[3],
    w: tensor(`${c.name}.W`),
    bias: tensor(`${c.name}.b`),
    bn: [0, 1, 2, 3].map((j) => tensor(`${c.name}.bn${j}`)),
    pool: c.pool !== null,
  })),
  fc1: { w: tensor('fc1.W'), b: tensor('fc1.b') },
  fc2: { w: tensor('fc.W'), b: tensor('fc.b') },
  mean: arch.input.mean,
  epsilon: arch.bn.epsilon,
  roles: BN_ROLES,
};

const preparada = prepare(red);
const t0 = performance.now();
const H = predict(preparada, pixeles);
const ms = performance.now() - t0;

let suma = 0;
for (const v of pixeles) suma += v;
const media = suma / pixeles.length;

console.log(`imagen : ${path.basename(entrada)}  (media ${media.toFixed(1)})`);
console.log(`H      : ${H.toFixed(4)}`);
console.log(`Df     : ${(2 - H).toFixed(4)}   (2 - H)`);
console.log(`tiempo : ${ms.toFixed(0)} ms`);
