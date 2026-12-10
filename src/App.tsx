import { useCallback, useEffect, useMemo, useState } from 'react';
import { Header, Hero, HOME_URL } from './components/Header';
import { PreferencesDock } from './components/PreferencesDock';
import { ControlPanel } from './components/ControlPanel';
import { ViewerPanel } from './components/ViewerPanel';
import { ResultsPanel } from './components/ResultsPanel';
import { RegFractNet } from './lib/model';
import { I18nProvider, useI18n } from './lib/i18n';
import { AccessGate } from './components/AccessGate';
import type { SurfaceImage, SurfaceResult } from './lib/types';

function Workspace() {
  const { t } = useI18n();
  const [model, setModel] = useState<RegFractNet | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [images, setImages] = useState<SurfaceImage[]>([]);
  const [results, setResults] = useState<SurfaceResult[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    RegFractNet.load()
      .then(setModel)
      .catch((e) => setLoadError(e instanceof Error ? e.message : '?'));
  }, []);

  const addImages = useCallback((loaded: SurfaceImage[]) => {
    setImages((prev) => {
      const names = new Set(prev.map((p) => p.name));
      return [...prev, ...loaded.filter((l) => !names.has(l.name))];
    });
  }, []);

  const removeImage = useCallback((name: string) => {
    setImages((prev) => prev.filter((i) => i.name !== name));
    setResults((prev) => prev.filter((r) => r.name !== name));
  }, []);

  const clear = useCallback(() => {
    setImages([]);
    setResults([]);
    setSelected(null);
  }, []);

  const calculate = useCallback(async () => {
    if (!model || images.length === 0) return;
    setBusy(true);
    await new Promise((r) => setTimeout(r, 0));
    const out: SurfaceResult[] = [];
    for (const img of images) {
      const t0 = performance.now();
      const p = model.predict(img.pixels);
      out.push({
        name: img.name,
        raw: p.raw,
        hurst: p.hurst,
        fractalDimension: p.fractalDimension,
        ms: performance.now() - t0,
      });
    }
    setResults(out);
    setSelected((cur) => cur ?? out[0]?.name ?? null);
    setBusy(false);
  }, [model, images]);

  const exportCsv = useCallback(() => {
    if (results.length === 0) return;
    const head = [t.colSurface, t.colHurst, t.colDf];
    const rows = results.map((r) => [r.name, r.hurst.toFixed(4), r.fractalDimension.toFixed(4)]);
    const csv = [head, ...rows].map((r) => r.map((c) => `"${c}"`).join(',')).join('\r\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `regfractnet_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }, [results, t]);

  const currentImage = useMemo(
    () => images.find((i) => i.name === selected) ?? images[0] ?? null,
    [images, selected],
  );

  return (
    <div className="min-h-screen">
      <Header />
      <Hero />

      {loadError && (
        <div className="mx-auto max-w-[1600px] px-6 pt-6">
          <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            {loadError}
          </p>
        </div>
      )}

      <main className="mx-auto grid max-w-[1600px] gap-6 px-6 py-8 lg:grid-cols-[320px_minmax(0,1fr)_400px] xl:grid-cols-[340px_minmax(0,1fr)_440px]">
        <ControlPanel
          images={images}
          busy={busy}
          onAdd={addImages}
          onRemove={removeImage}
          onClear={clear}
          onCalculate={() => void calculate()}
          onExport={exportCsv}
        />
        <ViewerPanel image={currentImage} busy={busy} />
        <ResultsPanel
          results={results}
          selected={currentImage?.name ?? null}
          busy={busy}
          onSelect={setSelected}
        />
      </main>

      {/* Pie: misma receta que el Footer del sitio principal
          (optica-vision-web/src/components/common/Footer.tsx): fondo ink,
          logo claro a la izquierda, navegacion a la derecha y una regla
          antes del bloque legal. */}
      <footer className="bg-ink text-slate-400">
        <div className="mx-auto max-w-[1600px] px-6 py-12">
          <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
            <button
              type="button"
              onClick={() => window.open(HOME_URL, '_blank', 'noopener')}
              className="cursor-pointer"
              aria-label={t.backHome}
            >
              <img
                src="/assets/lvc-upt-dark.png"
                alt="LVC-UPT"
                className="h-7 w-auto select-none object-contain"
              />
            </button>
            <nav className="flex items-center gap-8 text-sm font-medium">
              <a
                href={HOME_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors hover:text-white"
              >
                {t.home}
              </a>
            </nav>
          </div>
          <div className="mt-10 border-t border-white/10 pt-8 text-sm leading-7">
            <p>
              {t.affilUpt} · {t.affilPolito}
            </p>
            <p className="mt-2 text-xs text-slate-500">{t.footerNote}</p>
          </div>
        </div>
      </footer>

      <PreferencesDock />
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <AccessGate>
        <Workspace />
      </AccessGate>
    </I18nProvider>
  );
}
