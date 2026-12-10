import { ImageIcon, Loader2, ScanLine } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { Card, SectionTitle } from './ui';
import type { SurfaceImage } from '../lib/types';

interface Props {
  image: SurfaceImage | null;
  busy: boolean;
}

export function ViewerPanel({ image, busy }: Props) {
  const { t } = useI18n();

  return (
    <Card className="flex min-h-[460px] flex-col">
      <SectionTitle className="mb-5">{t.viewer}</SectionTitle>

      <div className="relative flex flex-1 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50">
        {image ? (
          <>
            <img
              src={image.preview}
              alt={image.name}
              className="max-h-[520px] max-w-full object-contain"
              style={{ imageRendering: 'pixelated' }}
            />
            {busy && (
              <div className="absolute inset-0 grid place-items-center bg-white/70 backdrop-blur-[1px] dark:bg-slate-900/70">
                <span className="flex items-center gap-2.5 rounded-full bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t.computing}
                </span>
              </div>
            )}
          </>
        ) : (
          <div className="px-8 text-center">
            <ImageIcon className="mx-auto mb-4 h-12 w-12 text-slate-300 dark:text-slate-600" />
            <p className="text-sm text-slate-400">{t.viewerEmpty}</p>
          </div>
        )}
      </div>

      {image && (
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-500">
          <span className="font-semibold text-ink">{image.name}</span>
          <span className="flex items-center gap-1.5">
            <ScanLine className="h-4 w-4 text-brand-500" />
            {image.originalWidth}×{image.originalHeight} px
          </span>
          <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-100">
            128×128 · {t.modelInput}
          </span>
        </div>
      )}
    </Card>
  );
}