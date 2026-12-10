/**
 * firebase.ts
 * -----------------------------------------------------------------------------
 * Sesión compartida con el sitio principal: mismo proyecto de Firebase, mismas
 * cuentas de usuario.
 *
 * La configuración llega por variables de entorno de Vite (VITE_FIREBASE_*).
 * Son valores públicos de navegador, los mismos que ya viajan en el paquete del
 * sitio principal; los secretos no se ponen aquí.
 *
 * IMPORTANTE SOBRE LA SESIÓN
 * Firebase guarda la sesión en el almacenamiento del navegador, y ese
 * almacenamiento es por origen: una sesión abierta en lvc-upt-test.vercel.app
 * NO se ve desde otro dominio. Por eso este sitio comprueba su propia sesión
 * (iniciada aquí, con la misma cuenta) en vez de confiar en la del sitio
 * principal. La alternativa para compartirla de verdad sería servir las dos
 * aplicaciones bajo el mismo origen.
 */

import { getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import { useEffect, useState } from 'react';
import { borrarSesionCompartida, importarSesion, publicarSesion } from './sso';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

/** Si faltan las variables, el sitio avisa en vez de dejar pasar sin sesión. */
export const isFirebaseConfigured = Boolean(config.apiKey && config.projectId && config.appId);

let auth: ReturnType<typeof getAuth> | null = null;

/** Instancia de Auth, creada una sola vez y bajo demanda. */
export function getFirebaseAuth() {
  if (!isFirebaseConfigured) {
    throw new Error('Falta la configuración de Firebase (VITE_FIREBASE_*).');
  }
  if (!auth) {
    // Antes de inicializar Auth: si otro subdominio dejó la sesión en la
    // cookie compartida, se devuelve a localStorage para que Firebase la lea.
    importarSesion();
    const app = getApps().length ? getApps()[0] : initializeApp(config);
    auth = getAuth(app);
  }
  return auth;
}

export function signIn(email: string, password: string) {
  return signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
}

export function firebaseSignOut() {
  borrarSesionCompartida();
  return signOut(getFirebaseAuth());
}

/**
 * Usuario de la sesión actual.
 * `undefined` mientras se comprueba, `null` si no hay sesión.
 */
export function useAuthUser(): User | null | undefined {
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setUser(null);
      return;
    }
    return onAuthStateChanged(getFirebaseAuth(), (u) => {
      setUser(u);
      // Con sesión, se deja la cookie para que la vean los demás subdominios.
      if (u) publicarSesion();
    });
  }, []);

  return user;
}
