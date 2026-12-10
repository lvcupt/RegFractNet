import React from 'react';

/** Superficie base: misma receta que Card en la web principal. */
export const Card: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = '',
  children,
  ...props
}) => (
  <div
    className={`rounded-3xl border border-slate-200/80 bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-700 dark:bg-slate-900 ${className}`}
    {...props}
  >
    {children}
  </div>
);

/** Caja de icono con fondo de marca. */
export const IconBox: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <div
    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-500/15 dark:text-brand-100 ${className}`}
  >
    {children}
  </div>
);

type Variant = 'primary' | 'dark' | 'outline' | 'ghost';

const variants: Record<Variant, string> = {
  primary: 'bg-brand-500 text-white shadow-sm hover:bg-brand-600',
  dark: 'bg-ink text-white hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700',
  outline:
    'bg-white text-ink border border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800',
  ghost: 'bg-transparent text-ink hover:bg-white/60 dark:hover:bg-white/10',
};

/** Botón con las mismas variantes que la web principal. */
export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; block?: boolean }
> = ({ variant = 'primary', block = false, className = '', children, ...props }) => (
  <button
    className={`inline-flex h-11 cursor-pointer select-none items-center justify-center gap-2 rounded-xl px-5 text-[15px] font-semibold transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${variants[variant]} ${block ? 'w-full' : ''} ${className}`}
    {...props}
  >
    {children}
  </button>
);

/** Encabezado de sección, calcado de SectionHeader. */
export const SectionTitle: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <h2 className={`text-xs font-semibold uppercase tracking-wider text-slate-400 ${className}`}>
    {children}
  </h2>
);