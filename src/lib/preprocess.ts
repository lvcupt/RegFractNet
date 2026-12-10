/**
 * preprocess.ts
 * Convierte cualquier imagen aceptada por el navegador a la entrada del modelo:
 * 128×128 en un solo canal, en la escala original de la imagen (0-255 para 8
 * bits). No se reescala a [0,1]: la red se entrenó con los valores 0-255 y ella
 * misma resta su AverageImage (127.42) antes de la primera convolución.
 */

import { decodeTiff } from './tiff';
import type { SurfaceImage } from './types';

export const MODEL_SIZE = 128;

/** Lee un File y lo devuelve como SurfaceImage, o lanza con un mensaje claro. */
export async function loadSurfaceFile(file: File): Promise<SurfaceImage> {
  const isTiff = /\.tiff?$/i.test(file.name);

  let width: number;
  let height: number;
  let pixels: Float32Array;
  let preview: string;

  if (isTiff) {
    const buf = await file.arrayBuffer();
    const img = decodeTiff(buf);
    width = img.width;
    height = img.height;
    pixels = fitTo128(img.data, img.width, img.height);
    preview = makePreview(img.data, img.width, img.height);
  } else {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(bitmap, 0, 0);
    const rgba = ctx.getImageData(0, 0, bitmap.width, bitmap.height).data;
    width = bitmap.width;
    height = bitmap.height;

    const gray = new Uint8Array(width * height);
    for (let i = 0; i < width * height; i++) {
      const r = rgba[i * 4];
      const g = rgba[i * 4 + 1];
      const b = rgba[i * 4 + 2];
      gray[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    }
    pixels = fitTo128(gray, width, height);
    preview = makePreview(gray, width, height);
    bitmap.close();
  }

  return {
    name: file.name,
    pixels,
    preview,
    nativeSize: width === MODEL_SIZE && height === MODEL_SIZE,
    originalWidth: width,
    originalHeight: height,
  };
}

/** Redimensiona a 128×128 con nearest-neighbour (conserva la textura). */
function fitTo128(src: Uint8Array, w: number, h: number): Float32Array {
  // Sin dividir entre 255: el modelo trabaja en la escala 0-255 del TIFF.
  const out = new Float32Array(MODEL_SIZE * MODEL_SIZE);
  if (w === MODEL_SIZE && h === MODEL_SIZE) {
    for (let i = 0; i < out.length; i++) out[i] = src[i];
    return out;
  }
  for (let y = 0; y < MODEL_SIZE; y++) {
    const sy = Math.min(h - 1, Math.floor((y * h) / MODEL_SIZE));
    for (let x = 0; x < MODEL_SIZE; x++) {
      const sx = Math.min(w - 1, Math.floor((x * w) / MODEL_SIZE));
      out[y * MODEL_SIZE + x] = src[sy * w + sx];
    }
  }
  return out;
}

/** Data URL de la vista previa, a lo sumo 512 px de lado. */
function makePreview(src: Uint8Array, w: number, h: number): string {
  const max = 512;
  const scale = Math.min(1, max / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(cw, ch);
  for (let y = 0; y < ch; y++) {
    const sy = Math.min(h - 1, Math.floor((y * h) / ch));
    for (let x = 0; x < cw; x++) {
      const sx = Math.min(w - 1, Math.floor((x * w) / cw));
      const v = src[sy * w + sx];
      const o = (y * cw + x) * 4;
      img.data[o] = v;
      img.data[o + 1] = v;
      img.data[o + 2] = v;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}