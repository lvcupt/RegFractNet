/**
 * tiff.ts — decodificador TIFF para navegador.
 *
 * El modelo solo acepta 128×128 en escala de grises, y el plugin original
 * trabaja con .tif. Este lector cubre los esquemas que aparecen en los
 * conjuntos del laboratorio: sin comprimir, PackBits y LZW, con 8 bits por
 * muestra y una sola banda.
 */

interface IfdEntry {
  tag: number;
  type: number;
  count: number;
  value: number;
  /** Posición absoluta del campo de 4 bytes donde se almacena el valor. */
  fieldOffset: number;
}

const TYPE_SIZE: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 };

function readIfd(view: DataView, offset: number): IfdEntry[] {
  const n = view.getUint16(offset, true);
  const out: IfdEntry[] = [];
  for (let i = 0; i < n; i++) {
    const o = offset + 2 + i * 12;
    out.push({
      tag: view.getUint16(o, true),
      type: view.getUint16(o + 2, true),
      count: view.getUint32(o + 4, true),
      value: view.getUint32(o + 8, true),
      fieldOffset: o + 8,
    });
  }
  return out;
}

/**
 * Lee los valores de una entrada.
 * Si el bloque cabe en 4 bytes (lo habitual para count=1) el dato está EN LÍNEA
 * dentro del campo de valor: hay que leerlo en `fieldOffset`, no interpretarlo
 * como desplazamiento. Solo cuando excede 4 bytes es un puntero al buffer.
 */
function readValues(view: DataView, e: IfdEntry): number[] {
  const size = TYPE_SIZE[e.type] ?? 1;
  const total = size * e.count;
  const base = total <= 4 ? e.fieldOffset : e.value;
  const out: number[] = [];
  for (let i = 0; i < e.count; i++) {
    const o = base + i * size;
    if (o + size > view.byteLength) break;
    switch (e.type) {
      case 3: out.push(view.getUint16(o, true)); break;
      case 4: out.push(view.getUint32(o, true)); break;
      case 1: case 2: case 6: case 7: out.push(view.getUint8(o)); break;
      case 16: out.push(view.getUint16(o, true)); break;
      default: out.push(0);
    }
  }
  return out;
}

// --- PackBits ---
function unpackBits(src: Uint8Array, expected: number): Uint8Array {
  const out = new Uint8Array(expected);
  let o = 0;
  for (let i = 0; i < src.length && o < expected; ) {
    const n = src[i++];
    if (n < 128) {
      const count = n + 1;
      for (let k = 0; k < count && o < expected; k++) out[o++] = src[i++];
    } else if (n > 128) {
      const count = 257 - n;
      const v = src[i++];
      for (let k = 0; k < count && o < expected; k++) out[o++] = v;
    } // n === 128: no-op
  }
  return out;
}

// --- LZW ---
function lzwDecode(src: Uint8Array, expected: number): Uint8Array {
  const out = new Uint8Array(expected);
  const dict: Uint8Array[] = [];
  const reset = () => {
    dict.length = 0;
    for (let i = 0; i < 256; i++) dict.push(Uint8Array.of(i));
    dict.push(new Uint8Array(0)); // 256 = clear
    dict.push(new Uint8Array(0)); // 257 = EOI
  };
  reset();
  let codeLen = 9;
  let prev: Uint8Array | null = null;
  let bitPos = 0;
  let o = 0;

  const readCode = (): number => {
    if ((bitPos + codeLen) > src.length * 8) return 257;
    let code = 0;
    for (let i = 0; i < codeLen; i++) {
      const bit = (src[bitPos >> 3] >> (7 - (bitPos & 7))) & 1;
      code = (code << 1) | bit;
      bitPos++;
    }
    return code;
  };

  while (o < expected) {
    const code = readCode();
    if (code === 257) break;
    if (code === 256) {
      reset();
      codeLen = 9;
      prev = null;
      continue;
    }
    let entry: Uint8Array;
    if (code < dict.length) entry = dict[code];
    else if (prev) entry = Uint8Array.of(...prev, prev[0]);
    else break;
    for (const b of entry) {
      if (o < expected) out[o++] = b;
    }
    if (prev) {
      const ne = new Uint8Array(prev.length + 1);
      ne.set(prev);
      ne[prev.length] = entry[0];
      dict.push(ne);
    }
    prev = entry;
    if (dict.length + 1 >= 1 << codeLen && codeLen < 12) codeLen++;
  }
  return out;
}

export interface DecodedTiff {
  width: number;
  height: number;
  /** 8-bit grayscale, row-major. */
  data: Uint8Array;
}

/** Decodifica un TIFF de una sola banda en 8 bits. Lanza si no es compatible. */
export function decodeTiff(buffer: ArrayBuffer): DecodedTiff {
  const view = new DataView(buffer);
  const b0 = view.getUint8(0);
  const b1 = view.getUint8(1);
  let little = true;
  if (b0 === 0x49 && b1 === 0x49) little = true;
  else if (b0 === 0x4d && b1 === 0x4d) little = false;
  else throw new Error('No es un archivo TIFF');

  const magic = view.getUint16(2, little);
  if (magic === 43) {
    // BigTIFF — no soportado
    throw new Error('Formato BigTIFF no soportado');
  }
  if (magic !== 42) throw new Error('TIFF inválido');

  const ifdOffset = view.getUint32(4, little);
  const ifd = readIfd(view, ifdOffset);

  const find = (tag: number) => ifd.find((e) => e.tag === tag);
  const width = readValues(view, find(256)!)[0];
  const height = readValues(view, find(257)!)[0];
  const bitsPerSample = readValues(view, find(258)!)[0] ?? 8;
  const compression = readValues(view, find(259)!)[0] ?? 1;
  const samples = readValues(view, find(277)!)[0] ?? 1;
  const photometric = readValues(view, find(262)!)[0] ?? 1;

  if (bitsPerSample !== 8) throw new Error(`Solo se admiten 8 bits por muestra (este tiene ${bitsPerSample})`);
  if (samples !== 1) throw new Error('Solo imágenes de una sola banda');

  const strips = ifd.filter((e) => e.tag === 273 || e.tag === 324 || e.tag === 325);
  if (strips.length === 0) throw new Error('TIFF sin bloques de píxeles');
  const offsets = readValues(view, strips[0]);
  const counts = ifd.find((e) => e.tag === 279);
  const byteCounts = counts ? readValues(view, counts) : offsets.map(() => 0);
  const rowsPerStrip = readValues(view, ifd.find((e) => e.tag === 278)!)[0] || height;

  const expected = width * height;
  const raw = new Uint8Array(expected);
  let written = 0;

  for (let s = 0; s < offsets.length; s++) {
    const start = offsets[s];
    const len = byteCounts[s] || 0;
    // Cada strip es una unidad de compresión independiente: solo produce las
    // filas que le tocan, no el resto de la imagen.
    const rowsHere = Math.min(rowsPerStrip, height - s * rowsPerStrip);
    const target = rowsHere * width;
    if (target <= 0) break;

    const slice = new Uint8Array(buffer, start, len > 0 ? len : undefined);
    let chunk: Uint8Array;
    if (compression === 1) chunk = slice;
    else if (compression === 32773) chunk = unpackBits(slice, target);
    else if (compression === 5) chunk = lzwDecode(slice, target);
    else throw new Error(`Compresión TIFF no soportada (${compression})`);
    const n = Math.min(chunk.length, target);
    raw.set(chunk.subarray(0, n), written);
    written += n;
  }

  // PhotometricInterpretation 0 = WhiteIsZero -> invertir
  if (photometric === 0) for (let i = 0; i < raw.length; i++) raw[i] = 255 - raw[i];

  return { width, height, data: raw };
}