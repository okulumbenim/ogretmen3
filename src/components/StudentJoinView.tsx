import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Send } from 'lucide-react';
import type { LiveResponse, LiveSession } from '../types';
import { LessonContentRenderer } from './LessonContentRenderer';

interface StudentJoinViewProps {
  initialCode?: string;
  onFetchSession: (code: string) => Promise<LiveSession | null>;
  onSubmitResponse: (input: {
    sessionCode: string;
    studentName: string;
    studentNumber?: string;
    answerText: string;
    understanding: LiveResponse['understanding'];
  }) => Promise<void>;
  onExit: () => void;
}

export function StudentJoinView({
  initialCode = '',
  onFetchSession,
  onSubmitResponse,
  onExit,
}: StudentJoinViewProps) {
  const [codeInput, setCodeInput] = useState(initialCode.toUpperCase());
  const [session, setSession] = useState<LiveSession | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [studentName, setStudentName] = useState('');
  const [studentNumber, setStudentNumber] = useState('');
  const [understanding, setUnderstanding] = useState<LiveResponse['understanding']>('understood');
  const [answerText, setAnswerText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const lookupSession = async (rawCode: string) => {
    const clean = rawCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(clean)) {
      setError('Lütfen 6 haneli geçerli bir katılım kodu girin.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const found = await onFetchSession(clean);
      if (!found) {
        setError('Bu koda ait aktif bir ders etkinliği bulunamadı.');
        setSession(null);
      } else if (found.status === 'ended') {
        setError('Bu ders etkinliği öğretmen tarafından sonlandırılmış.');
        setSession(null);
      } else {
        setSession(found);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode && /^[A-Z0-9]{6}$/i.test(initialCode.trim())) {
      void lookupSession(initialCode);
    }
  }, [initialCode]);

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !studentName.trim() || !answerText.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onSubmitResponse({
        sessionCode: session.sessionCode,
        studentName: studentName.trim(),
        studentNumber: studentNumber.trim(),
        answerText: answerText.trim(),
        understanding,
      });
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 py-2">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onExit}
          className="min-h-[44px] inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Öğretmen Ekranına Dön</span>
        </button>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Öğrenci Katılım Ekranı
        </span>
      </div>

      {!session ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Canlı Derse Katıl
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Tahtadaki 6 haneli katılım kodunu girerek etkinliğe ve ders notlarına ulaşın.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void lookupSession(codeInput);
            }}
            className="space-y-4"
          >
            <input
              type="text"
              maxLength={6}
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="ÖRN. K7M4P2"
              className="w-full px-4 py-4 text-center text-2xl font-bold font-mono tracking-[0.25em] uppercase border border-slate-200 dark:border-slate-700 rounded-2xl bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
            <button
              type="submit"
              disabled={loading || codeInput.length < 6}
              className="min-h-[48px] w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors"
            >
              {loading ? 'Bağlanıyor...' : 'Derse Katıl'}
            </button>
          </form>
        </div>
      ) : submitted ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 dark:text-emerald-400 mx-auto" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Yanıtın Öğretmenine İletildi
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Katılımın için teşekkürler, {studentName}. Ders notlarını aşağıda incelemeye devam edebilirsin.
          </p>
          <button
            type="button"
            onClick={() => {
              setSubmitted(false);
              setAnswerText('');
            }}
            className="min-h-[44px] px-5 py-2.5 text-sm font-medium border border-slate-200 dark:border-slate-700 rounded-xl"
          >
            Yeni Yanıt Gönder
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="space-y-1">
              <p className="text-xs font-mono text-blue-600 dark:text-blue-400">
                {session.className} · Kod: {session.sessionCode}
              </p>
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                {session.topicTitle}
              </h1>
              <p className="text-base text-slate-800 dark:text-slate-200 pt-2">
                {session.promptText}
              </p>
            </div>

            <form onSubmit={handleSubmitAnswer} className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Ad Soyad
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Adınız Soyadınız"
                    className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Okul No
                  </label>
                  <input
                    type="text"
                    maxLength={20}
                    value={studentNumber}
                    onChange={(e) => setStudentNumber(e.target.value)}
                    placeholder="Örn. 104"
                    className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Konuyu Anlama Durumun
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'understood' as const, label: 'Anladım' },
                    { id: 'question' as const, label: 'Sorum Var' },
                    { id: 'needs_help' as const, label: 'Tekrar Gerekli' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setUnderstanding(item.id)}
                      className={`min-h-[44px] px-2 py-2 text-xs font-medium rounded-xl border transition-colors ${
                        understanding === item.id
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900'
                          : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {session.activityType === 'poll' && session.options.length > 0 ? (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Seçiminiz
                  </label>
                  <div className="space-y-2">
                    {session.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswerText(opt)}
                        className={`w-full min-h-[44px] text-left px-4 py-2.5 text-sm rounded-xl border transition-colors ${
                          answerText === opt
                            ? 'bg-blue-600 text-white border-blue-600 font-medium'
                            : 'bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Yanıtın veya Sorun
                  </label>
                  <textarea
                    required
                    rows={3}
                    maxLength={800}
                    value={answerText}
                    onChange={(e) => setAnswerText(e.target.value)}
                    placeholder="Cevabını buraya yaz..."
                    className="w-full p-3 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !answerText.trim() || !studentName.trim()}
                className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'Gönderiliyor...' : 'Yanıtı Gönder'}</span>
              </button>
            </form>
          </div>

          {session.lessonContent && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Paylaşılan Ders Notları
              </h2>
              <LessonContentRenderer content={session.lessonContent} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
