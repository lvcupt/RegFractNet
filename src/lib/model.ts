/**
 * model.ts
 * -----------------------------------------------------------------------------
 * Carga el modelo extraído y lo expone a la interfaz.
 *
 * El cálculo vive en `forward.ts`, sin dependencias del navegador, para que la
 * validación de Node use exactamente la misma implementación que la web. Aquí
 * solo está lo propio del navegador: traer `weights.bin` por HTTP y armar la
 * red a partir de `architecture.json`.
 */

import weightsUrl from '../../model/weights.bin?url';
import archJson from '../../model/architecture.json';
import { prepare, predict, BN_ROLES, type Network, type PreparedNetwork } from './forward';

export const INPUT_SIZE = 128;

interface TensorEntry {
  offset: number;
  length: number;
}

interface Architecture {
  input: { mean: number };
  bn: { epsilon: number };
  convs: Array<{
    name: string;
    shape: [number, number, number, number];
    pool: unknown;
  }>;
  tensors: Record<string, TensorEntry>;
  totalFloats: number;
}

/** Resultado de una predicción, con lo que se muestra en la interfaz. */
export interface Prediction {
  /** Salida cruda de la red. */
  raw: number;
  /** Exponente de Hurst. */
  hurst: number;
  /** Dimensión fractal de la superficie: 2 - H. */
  fractalDimension: number;
}

export class RegFractNet {
  private net: PreparedNetwork;

  static async load(): Promise<RegFractNet> {
    const weights = await fetch(weightsUrl).then((r) => r.arrayBuffer());
    return new RegFractNet(weights, archJson as unknown as Architecture);
  }

  private constructor(buf: ArrayBuffer, arch: Architecture) {
    const all = new Float32Array(buf);
    const tensor = (name: string): Float32Array => {
      const e = arch.tensors[name];
      if (!e) throw new Error(`Tensor ausente: ${name}`);
      return all.subarray(e.offset, e.offset + e.length);
    };

    const red: Network = {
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

    this.net = prepare(red);
  }

  /**
   * Ejecuta la red sobre una imagen de 128×128 en escala 0-255 (orden de fila).
   *
   * La salida es el exponente de Hurst; la dimensión fractal de la superficie se
   * deriva como 2 - H, que es la relación que usa el plugin original.
   */
  predict(pixeles: ArrayLike<number>): Prediction {
    const raw = predict(this.net, pixeles);
    return { raw, hurst: raw, fractalDimension: 2 - raw };
  }
}