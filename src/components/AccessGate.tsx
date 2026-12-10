/**
 * AccessGate.tsx
 * -----------------------------------------------------------------------------
 * Puerta de entrada: sin sesión iniciada no se monta la aplicación.
 *
 * Se usan las mismas cuentas que el sitio principal porque es el mismo proyecto
 * de Firebase. La sesión, en cambio, es de este origen: si alguien guarda la URL
 * y abre el sitio con la sesión ya iniciada y recordada, entra directo; si no la
 * tiene, se le pide iniciar sesión aquí mismo o volver al sitio principal.
 */

import { useState, type FormEvent, type ReactNode } from 'react';
import { Loader2, LockKeyhole, LogIn } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import {
  isFirebaseConfigured,
  signIn,
  useAuthUser,
} from '../lib/firebase';
import { HOME_URL } from './Header';

export function AccessGate({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const user = useAuthUser();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Mientras Firebase responde no se decide todavía.
  if (user === undefined && isFirebaseConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-brand-500" />
      </div>
    );
  }

  // Con sesión, la aplicación.
  if (user) return <>{children}</>;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    if (!isFirebaseConfigured) {
      setError(t.accessNotConfigured);
      return;
    }

    setBusy(true);
    try {
      await signIn(email, password);
    } catch (failure) {
      const code = (failure as { code?: string }).code ?? '';
      console.error('[acceso] no se pudo iniciar sesión:', code, failure);
      setError(`${t.accessError}${code ? ` (${code})` : ''}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-6 py-16">
      <div className="w-full max-w-md">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-[0_8px_30px_-12px_rgba(30,41,90,0.25)] dark:border-slate-700 dark:bg-slate-900 dark:shadow-[0_8px_30px_-12px_rgba(0,0,0,0.55)] sm:p-10">
          <img
            src="/assets/lvc-upt.png"
            alt="LVC-UPT"
            className="h-7 w-auto object-contain dark:hidden"
          />
          <img
            src="/assets/lvc-upt-dark.png"
            alt="LVC-UPT"
            className="hidden h-7 w-auto object-contain dark:block"
          />

          <div className="mt-8 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 dark:bg-brand-500/20">
            <LockKeyhole className="h-6 w-6 text-brand-500" />
          </div>

          <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {t.accessTitle}
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">{t.accessBody}</p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                {t.accessEmail}
              </span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-ink outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-brand-500/20"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                {t.accessPassword}
              </span>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-ink outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-brand-500/20"
              />
            </label>

            {error && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
              {t.accessSubmit}
            </button>
          </form>

          <a
            href={HOME_URL}
            className="mt-5 block text-center text-xs font-medium text-slate-500 underline-offset-4 transition hover:text-brand-500 hover:underline"
          >
            {t.accessGoHome}
          </a>
        </div>
      </div>
    </div>
  );
}
