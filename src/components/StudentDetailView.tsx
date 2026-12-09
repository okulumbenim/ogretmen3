import { useMemo, useState } from 'react';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { CATEGORY_LABELS, formatTurkishDate } from '../data/seedData';
import type { Classroom, NoteCategory, Student, StudentNote } from '../types';
import { CategoryBreakdownChart, PerformanceLineChart } from './Charts';

interface StudentDetailViewProps {
  student: Student;
  classroom?: Classroom;
  notes: StudentNote[];
  onBack: () => void;
  onAddNote: () => void;
  onDeleteNote: (noteId: string) => Promise<void>;
}

export function StudentDetailView({
  student,
  classroom,
  notes,
  onBack,
  onAddNote,
  onDeleteNote,
}: StudentDetailViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<NoteCategory | 'all'>('all');

  const sortedNotes = useMemo(
    () => [...notes].sort((a, b) => b.recordedDate.localeCompare(a.recordedDate)),
    [notes]
  );

  const filteredNotes = useMemo(
    () =>
      categoryFilter === 'all'
        ? sortedNotes
        : sortedNotes.filter((n) => n.category === categoryFilter),
    [sortedNotes, categoryFilter]
  );

  const scoredNotes = sortedNotes.filter((n) => n.score >= 0);
  const averageScore =
    scoredNotes.length > 0
      ? Math.round(scoredNotes.reduce((sum, n) => sum + n.score, 0) / scoredNotes.length)
      : null;

  const positiveCount = sortedNotes.filter((n) => n.sentiment === 'positive').length;
  const attentionCount = sortedNotes.filter((n) => n.sentiment === 'attention').length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0"
            aria-label="Sınıf listesine dön"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono tabular-nums">No {student.studentNumber}</span>
              {classroom && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {classroom.name} ({classroom.subject})
                  </span>
                </>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              {student.fullName}
            </h1>
            {student.guardianNote && (
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                {student.guardianNote}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onAddNote}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Not / Puan Ekle</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Genel Ortalama</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {averageScore !== null ? averageScore : '—'}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Toplam Kayıt</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {sortedNotes.length}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Olumlu Gözlem</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {positiveCount}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Takip Gereken</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1">
            {attentionCount}
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Başarı Gelişim Grafiği
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tarih sırasına göre puan değişimi ve sınıf ortalaması çizgisi
            </p>
          </div>
          <PerformanceLineChart notes={sortedNotes} />
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Kategori Bazlı Dağılım
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sınav, performans, ders içi katılım ve ödev ortalamaları
            </p>
          </div>
          <CategoryBreakdownChart notes={sortedNotes} />
        </div>
      </div>

      {/* Chronological Notes History */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Ders İçi Not ve Gözlem Geçmişi
          </h2>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`min-h-[36px] px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                categoryFilter === 'all'
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Tümü
            </button>
            {(Object.keys(CATEGORY_LABELS) as NoteCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`min-h-[36px] px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        </div>

        {filteredNotes.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Bu filtrede kayıt bulunmuyor.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredNotes.map((note) => (
              <div
                key={note.id}
                className="px-6 py-4 flex items-start justify-between gap-4"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono tabular-nums">
                      {formatTurkishDate(note.recordedDate)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {CATEGORY_LABELS[note.category]}
                    </span>
                    {note.topicTitle && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{note.topicTitle}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        note.sentiment === 'positive'
                          ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                          : note.sentiment === 'attention'
                            ? 'text-amber-600 dark:text-amber-400 font-medium'
                            : 'text-slate-500'
                      }
                    >
                      {note.sentiment === 'positive'
                        ? 'Olumlu'
                        : note.sentiment === 'attention'
                          ? 'Takip Gerekli'
                          : 'Standart'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    {note.noteText}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {note.score >= 0 && (
                    <span className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-slate-100">
                      {note.score}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteNote(note.id)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                    aria-label="Notu sil"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
