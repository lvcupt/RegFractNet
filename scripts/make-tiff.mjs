// Genera un TIFF de 8 bits en escala de grises (sin comprimir, una banda) a
// partir de 128x128 bytes en bruto. Es el formato que lee el plugin original.
import fs from 'node:fs';

const [origen, destino] = process.argv.slice(2);
const pixeles = fs.readFileSync(origen);
if (pixeles.length !== 128 * 128) throw new Error(`Se esperaban 16384 bytes, hay ${pixeles.length}`);

const ancho = 128;
const alto = 128;
const entradas = [
  // [tag, tipo, cuenta, valor]  (tipo 3 = SHORT, 4 = LONG)
  [256, 4, 1, ancho], // ImageWidth
  [257, 4, 1, alto], // ImageLength
  [258, 3, 1, 8], // BitsPerSample
  [259, 3, 1, 1], // Compression: ninguna
  [262, 3, 1, 1], // Photometric: BlackIsZero
  [273, 4, 1, 0], // StripOffsets (se rellena abajo)
  [277, 3, 1, 1], // SamplesPerPixel
  [278, 4, 1, alto], // RowsPerStrip
  [279, 4, 1, pixeles.length], // StripByteCounts
];

const inicioDatos = 8 + 2 + entradas.length * 12 + 4;
entradas[5][3] = inicioDatos;

const cabecera = Buffer.alloc(inicioDatos);
cabecera.write('II', 0, 'latin1');
cabecera.writeUInt16LE(42, 2);
cabecera.writeUInt32LE(8, 4); // el IFD va justo despues de la cabecera
cabecera.writeUInt16LE(entradas.length, 8);
let p = 10;
for (const [tag, tipo, cuenta, valor] of entradas) {
  cabecera.writeUInt16LE(tag, p);
  cabecera.writeUInt16LE(tipo, p + 2);
  cabecera.writeUInt32LE(cuenta, p + 4);
  if (tipo === 3) cabecera.writeUInt16LE(valor, p + 8);
  else cabecera.writeUInt32LE(valor, p + 8);
  p += 12;
}
cabecera.writeUInt32LE(0, p); // sin IFD siguiente

fs.writeFileSync(destino, Buffer.concat([cabecera, pixeles]));
console.log(`  TIFF escrito: ${destino}  (${fs.statSync(destino).size} bytes)`);
