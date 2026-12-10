import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type Lang = 'es' | 'en';
export type Theme = 'light' | 'dark';

export const DICT = {
  es: {
    langName: 'Español',
    home: 'Inicio',
    backHome: 'Volver al sitio del laboratorio',
    themeToggle: 'Cambiar tema',
    title: 'Deep Learning Approach to Fractal Surfaces',
    subtitle: 'Application to satellite images of urban areas',
    authors:
      'Armando Delgadillo-Jiménez · Carina Toxqui-Quitl · Raúl Castro-Ortega · Aldo Aguilar-Vallejo · Alfonso Padilla-Vivanco · Anna Carbone',
    affilUpt: 'Universidad Politécnica de Tulancingo · Computer Vision Laboratory',
    affilPolito: 'Politecnico di Torino · Department of Applied Science and Technology (DISAT)',
    appName: 'RegFractNet',

    accessTitle: 'Necesitas una sesión',
    accessBody:
      'RegFractNet usa las mismas cuentas que el sitio del laboratorio. Inicia sesión para continuar; si ya lo hiciste allí, tendrás que volver a entrar aquí.',
    accessEmail: 'Correo',
    accessPassword: 'Contraseña',
    accessSubmit: 'Iniciar sesión',
    accessGoHome: 'Ir al sitio principal',
    accessError: 'No se pudo iniciar sesión. Revisa el correo y la contraseña.',
    accessNotConfigured: 'La autenticación no está configurada en este entorno.',
    signOut: 'Cerrar sesión',

    control: 'Control',
    upload: 'Cargar imagen',
    calculate: 'Calcular',
    export: 'Exportar',
    clear: 'Limpiar',
    queue: 'Imágenes',
    queueEmpty: 'Ninguna imagen cargada',
    queueHint: 'Archivos .tif de 128×128 px en escala de grises.',
    warnResized: 'Redimensionada a 128×128',

    viewer: 'Vista previa',
    viewerEmpty: 'Selecciona una imagen para visualizarla.',
    computing: 'Procesando…',
    modelInput: 'Entrada del modelo',

    results: 'Resultados',
    resultsEmpty: 'Los valores aparecerán aquí tras calcular.',
    colSurface: 'Image Surface',
    colHurst: 'Hurst Exponent',
    colDf: 'Fractal Dimension',

    modelTitle: 'Modelo',
    modelBody:
      'Red convolucional de 5 bloques con normalización por lotes, activaciones ReLU y agrupación máxima, seguida de dos capas completamente conectadas. Entrada de 128×128 px en escala de grises.',
    footerNote: 'Los cálculos se ejecutan íntegramente en tu navegador. Ninguna imagen se envía a un servidor.',
  },
  en: {
    langName: 'English',
    home: 'Home',
    backHome: 'Back to the laboratory website',
    themeToggle: 'Toggle theme',
    title: 'Deep Learning Approach to Fractal Surfaces',
    subtitle: 'Application to satellite images of urban areas',
    authors:
      'Armando Delgadillo-Jiménez · Carina Toxqui-Quitl · Raúl Castro-Ortega · Aldo Aguilar-Vallejo · Alfonso Padilla-Vivanco · Anna Carbone',
    affilUpt: 'Tulancingo Polytechnic University · Computer Vision Laboratory',
    affilPolito: 'Politecnico di Torino · Department of Applied Science and Technology (DISAT)',
    appName: 'RegFractNet',

    accessTitle: 'Sign in required',
    accessBody:
      'RegFractNet uses the same accounts as the laboratory site. Sign in to continue; if you already did there, you will have to sign in again here.',
    accessEmail: 'Email',
    accessPassword: 'Password',
    accessSubmit: 'Sign in',
    accessGoHome: 'Go to the main site',
    accessError: 'Could not sign in. Check your email and password.',
    accessNotConfigured: 'Authentication is not configured in this environment.',
    signOut: 'Sign out',

    control: 'Control',
    upload: 'Load Image',
    calculate: 'Calculate',
    export: 'Export',
    clear: 'Clear',
    queue: 'Images',
    queueEmpty: 'No images loaded',
    queueHint: '.tif files, 128×128 px, grayscale.',
    warnResized: 'Resized to 128×128',

    viewer: 'Preview',
    viewerEmpty: 'Select an image to view it.',
    computing: 'Computing…',
    modelInput: 'Model input',

    results: 'Results',
    resultsEmpty: 'Values will appear here after calculating.',
    colSurface: 'Image Surface',
    colHurst: 'Hurst Exponent',
    colDf: 'Fractal Dimension',

    modelTitle: 'Model',
    modelBody:
      'Five-block convolutional network with batch normalization, ReLU activations and max pooling, followed by two fully connected layers. Input of 128×128 px in grayscale.',
    footerNote: 'All computation runs in your browser. No image is uploaded to any server.',
  },
};

export type Dict = (typeof DICT)['es'];

interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: Theme;
  toggleTheme: () => void;
  t: Dict;
}

const I18nContext = createContext<Ctx | null>(null);

const LANG_KEY = 'rf.lang';
const THEME_KEY = 'rf.theme';

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(
    () => (localStorage.getItem(LANG_KEY) as Lang) ?? 'es',
  );
  const [theme, setTheme] = useState<Theme>(
    () => (localStorage.getItem(THEME_KEY) as Theme) ?? 'light',
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem(LANG_KEY, lang);
  }, [lang]);

  const toggleTheme = useCallback(() => setTheme((p) => (p === 'light' ? 'dark' : 'light')), []);
  const setLang = useCallback((l: Lang) => setLangState(l), []);

  const value = useMemo<Ctx>(
    () => ({ lang, setLang, theme, toggleTheme, t: DICT[lang] }),
    [lang, setLang, theme, toggleTheme],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): Ctx {
  const c = useContext(I18nContext);
  if (!c) throw new Error('useI18n debe usarse dentro de I18nProvider');
  return c;
}