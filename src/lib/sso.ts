/**
 * sso.ts
 * -----------------------------------------------------------------------------
 * Sesión compartida entre los subdominios de lvcupt.cloud.
 *
 * El problema
 * Firebase guarda la sesión en localStorage, y el almacenamiento del navegador
 * es por origen: una sesión abierta en www.lvcupt.cloud no se ve desde
 * regfractnet.lvcupt.cloud. Lo único que sí se comparte entre subdominios del
 * mismo dominio son las cookies.
 *
 * La solución
 * El sitio donde se inicia sesión copia a una cookie de `.lvcupt.cloud` el
 * registro que Firebase ya guardó. El otro sitio, ANTES de inicializar Auth,
 * devuelve ese registro a su propio localStorage; Firebase lo lee al arrancar y
 * restaura la sesión, refrescando el token por su cuenta. Al cerrar sesión se
 * borra la cookie.
 *
 * Si Firebase cambiara el formato interno del registro, la restauración
 * simplemente no ocurriría y el usuario iniciaría sesión a mano: no se rompe
 * nada.
 *
 * Aviso de seguridad: la cookie contiene el token de sesión, así que equivale
 * a una contraseña. No puede ser HttpOnly porque el navegador debe leerla y
 * escribirla, de modo que cualquier XSS en un subdominio de lvcupt.cloud
 * podría leerla. Es el precio de compartir sesión sin un servidor.
 */

const COOKIE = 'lvc_sso';
const DIAS = 30;

/**
 * Dominio de la cookie. En producción `.lvcupt.cloud`, para que la vean todos
 * los subdominios. En local se deja vacío: una cookie sin dominio vale para
 * `localhost` en cualquier puerto, que es justo lo que hace falta para probar
 * dos servidores de desarrollo a la vez.
 */
const DOMINIO: string = import.meta.env.VITE_SSO_COOKIE_DOMAIN ?? '';

/** Clave con la que el SDK de Firebase guarda la sesión en localStorage. */
function claveSesion(): string | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  return apiKey ? `firebase:authUser:${apiKey}:[DEFAULT]` : null;
}

/** Texto a base64 seguro para una cookie (admite acentos y comillas). */
function codificar(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let binario = '';
  for (const b of bytes) binario += String.fromCharCode(b);
  return encodeURIComponent(btoa(binario));
}

function decodificar(valor: string): string {
  const binario = atob(decodeURIComponent(valor));
  const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function escribirCookie(valor: string, segundos: number): void {
  const atributos = [`Path=/`, `Max-Age=${segundos}`, 'SameSite=Lax'];
  if (DOMINIO) atributos.push(`Domain=${DOMINIO}`);
  // Secure solo con HTTPS: en desarrollo (http) el navegador la descartaría.
  if (window.location.protocol === 'https:') atributos.push('Secure');
  document.cookie = `${COOKIE}=${valor}; ${atributos.join('; ')}`;
}

function leerCookie(): string | null {
  const encontrada = document.cookie
    .split('; ')
    .find((c) => c.startsWith(`${COOKIE}=`));
  return encontrada ? encontrada.slice(COOKIE.length + 1) : null;
}

/** Copia la sesión local a la cookie compartida. */
export function publicarSesion(): void {
  try {
    const clave = claveSesion();
    if (!clave) return;
    const guardada = window.localStorage.getItem(clave);
    if (!guardada) return;
    escribirCookie(codificar(guardada), DIAS * 24 * 60 * 60);
  } catch (error) {
    console.warn('[sso] no se pudo publicar la sesión:', error);
  }
}

/**
 * Restaura en este origen la sesión publicada por otro subdominio.
 * Hay que llamarla antes de inicializar Firebase Auth.
 */
export function importarSesion(): void {
  try {
    const clave = claveSesion();
    if (!clave) return;
    if (window.localStorage.getItem(clave)) return; // ya hay sesión aquí
    const compartida = leerCookie();
    if (!compartida) return;
    window.localStorage.setItem(clave, decodificar(compartida));
  } catch (error) {
    console.warn('[sso] no se pudo importar la sesión:', error);
  }
}

/** Borra la cookie compartida al cerrar sesión. */
export function borrarSesionCompartida(): void {
  try {
    escribirCookie('', 0);
  } catch (error) {
    console.warn('[sso] no se pudo borrar la sesión compartida:', error);
  }
}
