<div align="center">

<img src="public/assets/LogoUPT.png" alt="Universidad Politécnica de Tulancingo" height="84" />
&nbsp;&nbsp;&nbsp;&nbsp;
<img src="public/assets/LogoPOLITO.png" alt="Politecnico di Torino" height="84" />

<h1>RegFractNet Web</h1>

<p>Regresión del exponente de Hurst sobre superficies fractales, en el navegador.</p>

<p>Armando Delgadillo-Jiménez, Carina Toxqui-Quitl, Raúl Castro-Ortega,<br/>
Aldo Aguilar-Vallejo, Alfonso Padilla-Vivanco, Anna Carbone</p>

</div>

---

Regresión del exponente de Hurst sobre superficies fractales, directamente en el
navegador. Subes una imagen (TIFF, PNG o JPG), la red la analiza y devuelve **H**
y la **dimensión fractal** de la superficie, `Df = 2 − H`.

Es la versión web de RegFractNet, la red entrenada en MATLAB en el Laboratorio de
Visión Computacional de la UPT. Todo el cálculo corre en el navegador: la imagen
no se sube a ningún servidor.

## Qué hace

- Carga de imágenes TIFF (8 bits, una banda), PNG y JPG.
- Redimensionado a 128×128 conservando la textura.
- Inferencia en TypeScript puro, sin dependencias de cálculo.
- Resultados por imagen: H, dimensión fractal y tiempo de cálculo.
- Exportación de la tabla a CSV.
- Interfaz bilingüe (EN / ES) y tema claro y oscuro.

## El modelo

RegFractNet es una CNN de regresión definida en `CNN_fbm_carpetas_regresion.m`,
el script de entrenamiento del laboratorio:

| Bloque | Capa | Salida |
|---|---|---|
| entrada | imagen en escala de grises | 128×128×1 |
| conv_1 | 9×9, 64 filtros + BN + ReLU + maxpool | 64×64×64 |
| conv_2 | 9×9, 128 filtros + BN + ReLU + maxpool | 32×32×128 |
| conv_3 | 7×7, 64 filtros + BN + ReLU + maxpool | 16×16×64 |
| conv_4 | 7×7, 64 filtros + BN + ReLU + maxpool | 8×8×64 |
| conv_5 | 9×9, 64 filtros + BN + ReLU + maxpool | 4×4×64 |
| conv_6 | 9×9, 64 filtros + BN + ReLU | 4×4×64 |
| fc | 250 → 1 | H |

Son **2.193.141 pesos**. La entrada se normaliza restando el `AverageImage` del
entrenamiento (127.42), así que se trabaja en la escala 0–255 original de la
imagen, no en [0, 1].

### Precisión

Sobre imágenes del propio conjunto de datos, con H conocido:

| H real | Predicho |
|---|---|
| 0.30 | 0.3462 |
| 0.50 | 0.4722 |
| 0.70 | 0.6458 |

Error absoluto medio ≈ **0,05** en H (muestra pequeña; ~1 s por imagen).

## Uso

Requiere Node 22 o superior.

```bash
npm install
npm run dev      # servidor de desarrollo
npm run build    # compila a dist/
npm run preview  # sirve lo compilado
```

### Configuración

Copia `.env.example` como `.env.local` y rellena los valores de Firebase
(mismo proyecto que el sitio del laboratorio). En Vercel se configuran las
mismas variables en *Settings → Environment Variables*.

### Acceso

El sitio pide una sesión iniciada con las mismas cuentas que el sitio
principal; sin ella no se monta la aplicación y solo aparece la pantalla de
acceso con un enlace de vuelta.

La sesión se comparte entre subdominios de `lvcupt.cloud` con una cookie: al
iniciar sesión, el registro que guarda Firebase se publica en una cookie del
dominio padre, y los demás subdominios lo devuelven a su almacenamiento local
antes de inicializar Auth. Basta con entrar una vez en cualquiera de ellos.

En Vercel hay que definir `VITE_SSO_COOKIE_DOMAIN=.lvcupt.cloud`. En local se
deja vacío: una cookie sin dominio vale para `localhost` en cualquier puerto.

## Modelo y scripts

El modelo se extrae del `.mat` de MATLAB. Ese archivo no está en el repositorio
(es material del laboratorio); los tensores ya extraídos sí:

```
model/architecture.json   formas, orden de los parámetros y offsets
model/weights.bin         los 2.193.141 pesos en float32
```

| Script | Para qué |
|---|---|
| `extract-model.mjs` | Extrae los pesos de un `.mat` de MATLAB y escribe `model/` |
| `validate.ts` | Comprueba la asignación de parámetros de normalización contra etiquetas conocidas |
| `predict-image.mjs` | Calcula H y Df de una imagen concreta (`.bin` o `.tiff`) |
| `make-tiff.mjs` | Convierte 128×128 en gris a un TIFF de 8 bits de una banda |
| `dump_regfractnet.m` | Script de MATLAB del laboratorio que vuelca la red entrenada |

```bash
node scripts/extract-model.mjs "ruta/al/red_dim_fractal_regression_v2.mat"
node scripts/predict-image.mjs "ruta/a/imagen.tiff"
```

## Estructura

```
src/
  components/    interfaz: panel de control, visor, resultados, cabecera
  hooks/         utilidades de React
  lib/
    forward.ts   la matemática de la red (compartida con los scripts)
    model.ts     carga del modelo en el navegador
    preprocess.ts imagen a 128×128 en gris
    tiff.ts      lector de TIFF
    i18n.tsx     textos en inglés y español
model/           pesos y arquitectura extraídos
scripts/         extracción, validación y utilidades
```

## Créditos

Desarrollado para el Laboratorio de Visión Computacional de la Universidad
Politécnica de Tulancingo (UPT), Tulancingo, Hidalgo, con el modelo de
RegFractNet entrenado en MATLAB. Diseño de interfaz alineado con el sistema de
diseño de `optica-vision-web`.

<div align="center">
<br/>
<img src="public/assets/lvc-upt.png" alt="LVC UPT" height="72" />
</div>
