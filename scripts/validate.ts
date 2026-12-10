/**
 * validate.ts
 * -----------------------------------------------------------------------------
 * Comprueba el modelo extraído contra el conjunto de datos etiquetado.
 *
 * El .mat guarda cuatro parámetros de normalización por bloque, pero no dice
 * en los datos cuál es cuál: eso está en los metadatos del objeto, que no son
 * legibles de forma fiable. Aquí se prueban todas las asignaciones posibles y
 * se queda la que menos se equivoca contra las etiquetas conocidas (las
 * carpetas H0_XX, donde H = XX/100).
 *
 * Es la misma cuenta que hace la web, importada de src/lib/forward.ts, así que
 * lo que se valida aquí es exactamente lo que se ejecuta en el navegador.
 *
 * Uso:  node scripts/validate.ts [--imagenes N] [--rapido]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeTiff } from '../src/lib/tiff.ts';
import { prepare, predict, type Network, type BnRoles } from '../src/lib/forward.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const DATOS = 'C:/Users/angel/OneDrive/Desktop/Nueva Armando-002/Nueva Armando/dataset_fbm_0.01/128x128';
const IMAGENES = `${DATOS}/fbm_128_surfaces_p01a99_images`;

const arg = (nombre: string, porDefecto: number): number => {
  const i = process.argv.indexOf(`--${nombre}`);
  return i >= 0 ? Number(process.argv[i + 1]) : porDefecto;
};
const POR_H = arg('imagenes', 2);

// ---------------------------------------------------------------------------
// 1. El modelo
// ---------------------------------------------------------------------------

const arch = JSON.parse(fs.readFileSync(path.join(ROOT, 'model/architecture.json'), 'utf8'));
const pesos = new Float32Array(
  fs.readFileSync(path.join(ROOT, 'model/weights.bin')).buffer.slice(0),
);

function tensor(nombre: string): Float32Array {
  const e = arch.tensors[nombre];
  if (!e) throw new Error(`Falta el tensor ${nombre}`);
  return pesos.subarray(e.offset, e.offset + e.length);
}

function redCon(roles: BnRoles): Network {
  return {
    convs: arch.convs.map((c: any) => ({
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
    roles,
  };
}

// ---------------------------------------------------------------------------
// 2. Imágenes de prueba, repartidas por todo el rango de H
// ---------------------------------------------------------------------------

interface Muestra {
  h: number;
  pixeles: Uint8Array;
}

const muestras: Muestra[] = [];
const carpetas = fs
  .readdirSync(IMAGENES)
  .filter((n) => /^H0_\d+$/.test(n))
  .sort();

for (const carpeta of carpetas) {
  const h = Number(carpeta.slice(3)) / 100;
  const archivos = fs.readdirSync(path.join(IMAGENES, carpeta)).filter((n) => n.endsWith('.tiff')).sort();
  // Se reparten las muestras a lo largo de la carpeta en vez de tomar las
  // primeras, para no mirar siempre las mismas superficies.
  const paso = Math.max(1, Math.floor(archivos.length / POR_H));
  for (let k = 0; k < POR_H && k * paso < archivos.length; k++) {
    const f = archivos[k * paso];
    const buf = fs.readFileSync(path.join(IMAGENES, carpeta, f));
    const { width, height, data } = decodeTiff(
      buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer,
    );
    if (width !== 128 || height !== 128) throw new Error(`${carpeta}/${f}: ${width}x${height}, se esperaba 128x128`);
    muestras.push({ h, pixeles: data });
  }
}

console.log(`Modelo: ${arch.totalFloats} pesos   Imágenes: ${muestras.length} (${carpetas.length} valores de H, ${POR_H} por valor)`);

// ---------------------------------------------------------------------------
// 3. Todas las asignaciones de los cuatro parámetros
// ---------------------------------------------------------------------------

const NOMBRES: Array<keyof BnRoles> = ['mean', 'variance', 'offset', 'scale'];

function permutaciones(): BnRoles[] {
  const out: BnRoles[] = [];
  const idx = [0, 1, 2, 3];
  const permutar = (restantes: number[], actual: number[]) => {
    if (restantes.length === 0) {
      out.push({ mean: actual[0] as any, variance: actual[1] as any, offset: actual[2] as any, scale: actual[3] as any });
      return;
    }
    for (const r of restantes) {
      permutar(
        restantes.filter((v) => v !== r),
        [...actual, r],
      );
    }
  };
  permutar(idx, []);
  return out;
}

interface Resultado {
  roles: BnRoles;
  mae: number;
  rmse: number;
  correlacion: number;
}

const resultados: Resultado[] = [];
// Las muestras de la exploración se reparten por todo el rango de H: tomar las
// primeras sería mirar solo los H bajos y elegiría mal.
const SCAN = 8;
const primeras = muestras.filter((_, i) => i % Math.max(1, Math.floor(muestras.length / SCAN)) === 0).slice(0, SCAN);

const t = Date.now();
predict(prepare(redCon({ mean: 0, variance: 1, offset: 2, scale: 3 })), primeras[0].pixeles);
console.log(`Una imagen tarda ${Date.now() - t} ms\n`);

const t0 = Date.now();

for (const roles of permutaciones()) {
  const net = prepare(redCon(roles));
  const predichos = primeras.map((m) => predict(net, m.pixeles));
  const reales = primeras.map((m) => m.h);

  const errores = predichos.map((p, i) => p - reales[i]);
  const mae = errores.reduce((a, e) => a + Math.abs(e), 0) / errores.length;
  const rmse = Math.sqrt(errores.reduce((a, e) => a + e * e, 0) / errores.length);

  const media = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const mp = media(predichos);
  const mr = media(reales);
  const cov = predichos.reduce((a, p, i) => a + (p - mp) * (reales[i] - mr), 0);
  const sp = Math.sqrt(predichos.reduce((a, p) => a + (p - mp) ** 2, 0));
  const sr = Math.sqrt(reales.reduce((a, r) => a + (r - mr) ** 2, 0));
  const correlacion = cov / (sp * sr);

  resultados.push({ roles, mae, rmse, correlacion });
}

console.log(`\n${resultados.length} asignaciones probadas sobre ${primeras.length} imágenes en ${((Date.now() - t0) / 1000).toFixed(1)} s\n`);

resultados.sort((a, b) => a.mae - b.mae);
console.log('  #   media var  desp  gan    MAE     RMSE   correlación   asignación');
resultados.forEach((r, i) => {
  const nombre = (k: keyof BnRoles) => `${k[0]}${r.roles[k]}`;
  const etiqueta = `${nombre('mean')} ${nombre('variance')} ${nombre('offset')} ${nombre('scale')}`;
  console.log(
    `  ${String(i + 1).padStart(2)}  ${String(r.roles.mean).padEnd(5)} ${String(r.roles.variance).padEnd(4)} ${String(r.roles.offset).padEnd(5)} ${String(r.roles.scale).padEnd(4)}  ${r.mae.toFixed(4)}  ${r.rmse.toFixed(4)}  ${r.correlacion.toFixed(4).padStart(8)}     ${etiqueta}`,
  );
});

// Se compara ademas contra el mejor posible: predecir siempre la media.
const mediaH = primeras.reduce((a, m) => a + m.h, 0) / primeras.length;
console.log(`\n  Referencia: predecir siempre ${mediaH.toFixed(2)} daría MAE ${(primeras.reduce((a, m) => a + Math.abs(m.h - mediaH), 0) / primeras.length).toFixed(4)}`);