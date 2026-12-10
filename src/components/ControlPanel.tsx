import { useRef, useState } from 'react';
import { Upload, Play, Download, Trash2, AlertTriangle, Loader2, ListPlus } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { loadSurfaceFile } from '../lib/preprocess';
import { Card, Button, SectionTitle } from './ui';
import type { SurfaceImage } from '../lib/types';

interface Props {
  images: SurfaceImage[];
  busy: boolean;
  onAdd: (loaded: SurfaceImage[]) => void;
  onRemove: (name: string) => void;
  onClear: () => void;
  onCalculate: () => void;
  onExport: () => void;
}

export function ControlPanel({
  images,
  busy,
  onAdd,
  onRemove,
  onClear,
  onCalculate,
  onExport,
}: Props) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleFiles(list: FileList | null) {
    if (!list || list.length === 0) return;
    setError(null);
    setLoading(true);
    try {
      const loaded: SurfaceImage[] = [];
      const errors: string[] = [];
      for (const f of Array.from(list)) {
        try {
          loaded.push(await loadSurfaceFile(f));
        } catch (e) {
          errors.push(`${f.name}: ${e instanceof Error ? e.message : '?'}`);
        }
      }
      if (errors.length) setError(errors.join(' · '));
      if (loaded.length) onAdd(loaded);
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <Card className="flex flex-col gap-5">
      <SectionTitle>{t.control}</SectionTitle>

      <input
        ref={inputRef}
        type="file"
        accept=".tif,.tiff,image/*"
        multiple
        className="hidden"
        onChange={(e) => void handleFiles(e.target.files)}
      />

      <Button variant="outline" block onClick={() => inputRef.current?.click()} disabled={busy}>
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin text-brand-500" />
        ) : (
          <Upload className="h-4 w-4 text-brand-500" />
        )}
        {t.upload}
      </Button>

      <Button block onClick={onCalculate} disabled={images.length === 0 || busy}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
        {busy ? t.computing : t.calculate}
      </Button>

      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" className="!h-10 !px-4 !text-sm" onClick={onExport} disabled={images.length === 0}>
          <Download className="h-4 w-4 text-brand-500" />
          {t.export}
        </Button>
        <Button variant="outline" className="!h-10 !px-4 !text-sm" onClick={onClear} disabled={images.length === 0 || busy}>
          <Trash2 className="h-4 w-4" />
          {t.clear}
        </Button>
      </div>

      {error && (
        <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs leading-relaxed text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      )}

      <div className="border-t border-slate-100 pt-5 dark:border-slate-700">
        <div className="mb-3 flex items-center justify-between">
          <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <ListPlus className="h-4 w-4" />
            {t.queue}
          </span>
          <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-600 dark:bg-brand-500/15 dark:text-brand-100">
            {images.length}
          </span>
        </div>

        {images.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center dark:border-slate-700 dark:bg-slate-800/50">
            <p className="text-sm text-slate-500">{t.queueEmpty}</p>
            <p className="mt-1 text-xs text-slate-400">{t.queueHint}</p>
          </div>
        ) : (
          <ul className="max-h-64 space-y-1 overflow-y-auto pr-1">
            {images.map((img) => (
              <li
                key={img.name}
                className="group flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition-colors hover:bg-brand-50 dark:hover:bg-slate-800"
              >
                <span className="min-w-0 flex-1 truncate text-ink" title={img.name}>
                  {img.name}
                </span>
                {!img.nativeSize && (
                  <span title={t.warnResized} className="text-amber-500">
                    <AlertTriangle className="h-4 w-4" />
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onRemove(img.name)}
                  disabled={busy}
                  className="cursor-pointer text-slate-400 transition hover:text-red-500 disabled:opacity-40"
                  aria-label={`Quitar ${img.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}