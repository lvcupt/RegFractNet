import { Loader2 } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { Card, SectionTitle } from './ui';
import type { SurfaceResult } from '../lib/types';

interface Props {
  results: SurfaceResult[];
  selected: string | null;
  busy: boolean;
  onSelect: (name: string) => void;
}

export function ResultsPanel({ results, selected, busy, onSelect }: Props) {
  const { t } = useI18n();

  return (
    <Card className="flex flex-col">
      <div className="mb-5 flex items-center justify-between">
        <SectionTitle>{t.results}</SectionTitle>
        {busy && <Loader2 className="h-4 w-4 animate-spin text-brand-500" />}
      </div>

      {results.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-800/50">
          <p className="text-sm text-slate-400">{t.resultsEmpty}</p>
        </div>
      ) : (
        <div className="max-h-[460px] overflow-auto rounded-2xl border border-slate-200 dark:border-slate-700">
          <table className="w-full border-collapse text-sm">
            <thead className="sticky top-0 bg-slate-50 text-left dark:bg-slate-800">
              <tr>
                <th className="border-b border-slate-200 px-4 py-3 text-xs font-semibold text-slate-500 dark:border-slate-700">
                  {t.colSurface}
                </th>
                <th className="border-b border-slate-200 px-4 py-3 text-right text-xs font-semibold text-slate-500 dark:border-slate-700">
                  {t.colHurst}
                </th>
                <th className="border-b border-slate-200 px-4 py-3 text-right text-xs font-semibold text-slate-500 dark:border-slate-700">
                  {t.colDf}
                </th>
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr
                  key={r.name}
                  onClick={() => onSelect(r.name)}
                  className={`cursor-pointer transition-colors ${
                    selected === r.name
                      ? 'bg-brand-50 dark:bg-brand-500/15'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <td className="border-b border-slate-100 px-4 py-2.5 text-ink dark:border-slate-800">
                    {r.name}
                  </td>
                  <td className="border-b border-slate-100 px-4 py-2.5 text-right font-mono tabular-nums text-slate-600 dark:border-slate-800 dark:text-slate-300">
                    {r.hurst.toFixed(5)}
                  </td>
                  <td className="border-b border-slate-100 px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-brand-600 dark:border-slate-800 dark:text-brand-100">
                    {r.fractalDimension.toFixed(4)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}