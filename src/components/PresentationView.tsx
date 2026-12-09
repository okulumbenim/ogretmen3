import { QrCode, X } from 'lucide-react';
import { LessonContentRenderer } from './LessonContentRenderer';
import type { AnnualPlanItem, Classroom } from '../types';

interface PresentationViewProps {
  classroom?: Classroom;
  plan: AnnualPlanItem;
  content: string;
  sourceLabel: string;
  onClose: () => void;
  onLaunchLiveQr: () => void;
}

export function PresentationView({
  classroom,
  plan,
  content,
  sourceLabel,
  onClose,
  onLaunchLiveQr,
}: PresentationViewProps) {
  return (
    <div className="fixed inset-0 z-50 bg-white dark:bg-slate-950 overflow-y-auto">
      <div className="sticky top-0 z-10 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            {classroom && <span>{classroom.name}</span>}
            {classroom && <span aria-hidden="true">·</span>}
            <span>{plan.unitTitle}</span>
            <span aria-hidden="true">·</span>
            <span>{sourceLabel}</span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 truncate">
            {plan.topicTitle}
          </h1>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onLaunchLiveQr}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors whitespace-nowrap"
          >
            <QrCode className="w-4 h-4" />
            <span>Karekod ile Katılım</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Tahta modundan çık"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <main className="max-w-4xl mx-auto px-6 py-10 space-y-8">
        {plan.objectives && (
          <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Ders Kazanımı
            </p>
            <p className="text-lg text-slate-900 dark:text-slate-100 leading-relaxed">
              {plan.objectives}
            </p>
          </div>
        )}

        <div className="py-2">
          {content.trim() ? (
            <LessonContentRenderer content={content} large />
          ) : (
            <p className="text-lg text-slate-500 dark:text-slate-400">
              Bu konu için henüz içerik eklenmemiş.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
