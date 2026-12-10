import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useI18n } from '../lib/i18n';

/** Selector de tema persistente, calcado del sitio principal. */
export const ThemeToggle: React.FC = () => {
  const { theme, toggleTheme, t } = useI18n();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={t.themeToggle}
      title={t.themeToggle}
      className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-slate-100 text-slate-500 transition-colors hover:bg-brand-50 hover:text-brand-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-brand-500/20 dark:hover:text-brand-100"
    >
      {isDark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </button>
  );
};

const options = ['en', 'es'] as const;

/** Selector EN / ES con indicador deslizante, igual que en la web principal. */
export const LanguageSwitch: React.FC = () => {
  const { lang, setLang } = useI18n();

  return (
    <div
      role="group"
      aria-label="Language"
      className="relative flex rounded-full bg-slate-100 p-1 text-xs font-bold dark:bg-slate-800"
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-white shadow-sm transition-transform duration-300 dark:bg-slate-700 ${
          lang === 'es' ? 'translate-x-full' : ''
        }`}
      />
      {options.map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => setLang(code)}
          aria-pressed={lang === code}
          className={`relative z-10 w-10 cursor-pointer rounded-full py-1.5 uppercase transition-colors ${
            lang === code ? 'text-brand-600 dark:text-brand-100' : 'text-slate-400 hover:text-ink'
          }`}
        >
          {code}
        </button>
      ))}
    </div>
  );
};

/**
 * Dock flotante de preferencias (tema e idioma), siempre accesible en la
 * esquina inferior derecha sin competir con el contenido.
 */
export const PreferencesDock: React.FC = () => (
  <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl border border-white/80 bg-white/80 p-1.5 shadow-[0_12px_32px_-14px_rgba(30,41,90,0.35)] backdrop-blur-md dark:shadow-[0_12px_32px_-14px_rgba(0,0,0,0.6)]">
    <ThemeToggle />
    <LanguageSwitch />
  </div>
);