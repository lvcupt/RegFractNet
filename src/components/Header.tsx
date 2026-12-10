import { useState } from 'react';
import { ArrowLeft, LogOut } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { useNavbarVisibility } from '../hooks/useNavbarVisibility';
import { firebaseSignOut, useAuthUser } from '../lib/firebase';

/** Sitio del laboratorio. Se usa en el menú superior y en el pie. */
export const HOME_URL = 'https://lvc-upt.vercel.app/#/';

export function Header() {
  const { t, theme } = useI18n();
  const visible = useNavbarVisibility();
  const [near, setNear] = useState(false);
  const usuario = useAuthUser();

  const show = visible || near;

  return (
    <>
      {/* Franja sensible: al salir de ella hay que devolver `near` a false,
          si no la barra queda anclada visible para siempre. */}
      <div
        className="fixed inset-x-0 top-0 z-40 h-5"
        onMouseEnter={() => setNear(true)}
        onMouseLeave={() => setNear(false)}
        aria-hidden="true"
      />
      <header
        onMouseEnter={() => setNear(true)}
        onMouseLeave={() => setNear(false)}
        className={`fixed left-4 top-4 z-50 will-change-transform transition-transform duration-300 ease-out motion-reduce:transition-none ${
          show ? 'translate-y-0' : '-translate-y-[calc(100%+1rem)]'
        }`}
      >
        <div className="rounded-3xl bg-white shadow-[0_8px_30px_-12px_rgba(30,41,90,0.25)] dark:bg-slate-900 dark:shadow-[0_8px_30px_-12px_rgba(0,0,0,0.55)]">
          <div className="flex h-[4.5rem] items-center gap-8 px-5 sm:px-6">
            <button
              type="button"
              onClick={() => window.open(HOME_URL, '_blank', 'noopener')}
              className="flex shrink-0 cursor-pointer items-center border-r border-slate-200 pr-8 dark:border-slate-700"
              aria-label={t.backHome}
              title={t.backHome}
            >
              <img
                src={theme === 'dark' ? '/assets/lvc-upt-dark.png' : '/assets/lvc-upt.png'}
                alt="LVC-UPT"
                className="h-6 w-auto object-contain"
              />
            </button>

            <a
              href={HOME_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative flex items-center gap-2 text-[15px] font-medium text-ink transition-colors hover:text-brand-500"
            >
              <ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-0.5" />
              {t.home}
              <span
                aria-hidden="true"
                className="absolute -bottom-1 left-0 h-px w-full origin-left scale-x-0 bg-brand-500 transition-transform duration-300 group-hover:scale-x-100"
              />
            </a>

            {usuario && (
              <button
                type="button"
                onClick={() => void firebaseSignOut()}
                className="ml-auto flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-ink dark:hover:bg-slate-800 dark:hover:text-slate-100"
                title={t.signOut}
                aria-label={t.signOut}
              >
                <LogOut className="h-4 w-4" />
                {t.signOut}
              </button>
            )}
          </div>
        </div>
      </header>
    </>
  );
}

export function Hero() {
  const { t } = useI18n();

  return (
    <section className="border-b border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto grid max-w-[1600px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-8 px-6 pb-11 pt-28 lg:pt-32">
        <img
          src="/assets/LogoUPT.png"
          alt="Universidad Politécnica de Tulancingo"
          className="hidden h-24 w-auto object-contain md:block"
        />

        {/* min-w-0: sin esto la columna central no puede encogerse, el titulo
            empuja el grid y toda la pagina se desborda en horizontal. */}
        <div className="animate-fade-up min-w-0 text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-brand-500">
            RegFractNet Plugin
          </p>
          <h1 className="text-balance text-3xl font-bold tracking-tight text-ink sm:text-4xl lg:text-[2.75rem] lg:leading-[1.1]">
            {t.title}
          </h1>
          <p className="mt-4 text-lg leading-8 text-slate-500">{t.subtitle}</p>
          <p className="mx-auto mt-5 max-w-3xl text-sm leading-7 text-slate-400">{t.authors}</p>
        </div>

        <img
          src="/assets/LogoPOLITO.png"
          alt="Politecnico di Torino"
          className="hidden h-20 w-auto object-contain md:block"
        />
      </div>
    </section>
  );
}