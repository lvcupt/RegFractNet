export interface SurfaceImage {
  /** Nombre del archivo tal como lo subió el usuario. */
  name: string;
  /** 128×128 floats en [0,1], row-major. */
  pixels: Float32Array;
  /** Data URL para la vista previa. */
  preview: string;
  /** true si el archivo ya venía en 128×128 (recomendado por el modelo). */
  nativeSize: boolean;
  originalWidth?: number;
  originalHeight?: number;
}

export interface SurfaceResult {
  name: string;
  /** Salida de la red tal cual. */
  raw: number;
  /** Dimensión fractal estimada. */
  fractalDimension: number;
  /** Exponente de Hurst estimado. */
  hurst: number;
  /** Milisegundos de cómputo. */
  ms: number;
}

export type PanelState = 'idle' | 'ready' | 'computing' | 'done';