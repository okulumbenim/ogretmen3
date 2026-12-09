import { useState } from 'react';
import { X } from 'lucide-react';
import { CATEGORY_LABELS, getTodayIsoDate } from '../data/seedData';
import type { NoteCategory, NoteSentiment, Student, StudentNote } from '../types';

interface QuickNoteModalProps {
  student: Student;
  defaultTopicTitle?: string;
  defaultPlanId?: string;
  onClose: () => void;
  onSave: (note: Omit<StudentNote, 'id' | 'teacherId'>) => Promise<string | void>;
}

const QUICK_PHRASES = [
  'Derste aktif söz aldı ve doğru çıkarımlar yaptı.',
  'Tahtadaki örneği başarıyla çözdü.',
  'Grup çalışmasına olumlu katkı sağladı.',
  'Ödevi eksiksiz ve zamanında tamamladı.',
  'Konu tekrarına ve ek alıştırmaya ihtiyacı var.',
];

export function QuickNoteModal({
  student,
  defaultTopicTitle = '',
  defaultPlanId = '',
  onClose,
  onSave,
}: QuickNoteModalProps) {
  const [category, setCategory] = useState<NoteCategory>('katilim');
  const [includeScore, setIncludeScore] = useState(true);
  const [score, setScore] = useState<number>(85);
  const [sentiment, setSentiment] = useState<NoteSentiment>('positive');
  const [noteText, setNoteText] = useState('');
  const [topicTitle, setTopicTitle] = useState(defaultTopicTitle);
  const [recordedDate, setRecordedDate] = useState(getTodayIsoDate());
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim() || saving) return;
    setSaving(true);
    try {
      await onSave({
        studentId: student.id,
        classId: student.classId,
        planId: defaultPlanId,
        topicTitle: topicTitle.trim(),
        category,
        score: includeScore ? score : -1,
        sentiment,
        noteText: noteText.trim(),
        recordedDate,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${student.fullName} için ders notu ekle`}
    >
      <div className="w-full md:max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl max-h-[90vh] overflow-y-auto">
        <div className="md:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3" />
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              No {student.studentNumber}
            </p>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {student.fullName} — Not Ekle
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Değerlendirme Türü
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(Object.keys(CATEGORY_LABELS) as NoteCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[44px] px-3 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap ${
                    category === cat
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Puan (0–100)
                </label>
                <button
                  type="button"
                  onClick={() => setIncludeScore((v) => !v)}
                  className="text-xs text-blue-600 dark:text-blue-400 font-medium hover:underline"
                >
                  {includeScore ? 'Puansız Not' : 'Puan Ekle'}
                </button>
              </div>
              {includeScore ? (
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={score}
                    onChange={(e) => setScore(Number(e.target.value))}
                    className="flex-1 accent-blue-600"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={score}
                    onChange={(e) => setScore(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
                    className="w-16 px-2.5 py-2 text-sm font-mono tabular-nums text-center border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                  Sadece nitel gözlem notu olarak kaydedilecek.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Tarih
              </label>
              <input
                type="date"
                value={recordedDate}
                onChange={(e) => setRecordedDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Durum İşareti
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'positive' as const, label: 'Olumlu' },
                { id: 'neutral' as const, label: 'Standart' },
                { id: 'attention' as const, label: 'Takip Gerekli' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSentiment(opt.id)}
                  className={`min-h-[44px] px-3 py-2 text-xs font-medium rounded-xl border transition-colors ${
                    sentiment === opt.id
                      ? opt.id === 'positive'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : opt.id === 'attention'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900'
                      : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              İlgili Konu (Opsiyonel)
            </label>
            <input
              type="text"
              value={topicTitle}
              onChange={(e) => setTopicTitle(e.target.value)}
              placeholder="Örn. Oran, Orantı ve Günlük Hayat Problemleri"
              maxLength={200}
              className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Ders İçi Gözlem Notu
            </label>
            <textarea
              required
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Öğrenci hakkında kısa gözleminizi yazın..."
              maxLength={1000}
              className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_PHRASES.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() => setNoteText(phrase)}
                  className="text-left text-xs px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors"
                >
                  + {phrase}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={saving || !noteText.trim()}
              className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl transition-colors"
            >
              {saving ? 'Kaydediliyor...' : 'Notu Kaydet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
