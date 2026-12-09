import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, ExternalLink, Plus, StopCircle, Users, X } from 'lucide-react';
import type { ActivityType, LiveResponse, LiveSession, Student } from '../types';

interface LiveSessionModalProps {
  activeSession: LiveSession | null;
  draftConfig: {
    classId: string;
    className: string;
    topicTitle: string;
    promptText: string;
    lessonContent: string;
  } | null;
  responses: LiveResponse[];
  classStudents: Student[];
  storageMode: 'firebase' | 'local';
  onCreateSession: (input: {
    classId: string;
    className: string;
    topicTitle: string;
    activityType: ActivityType;
    promptText: string;
    lessonContent?: string;
    options: string[];
  }) => Promise<LiveSession | undefined>;
  onEndSession: (sessionCode: string) => Promise<void>;
  onSaveResponseAsNote: (resp: LiveResponse, matchedStudent?: Student) => void;
  onOpenStudentJoinPreview: (code: string) => void;
  onClose: () => void;
}

export function LiveSessionModal({
  activeSession,
  draftConfig,
  responses,
  classStudents,
  storageMode,
  onCreateSession,
  onEndSession,
  onSaveResponseAsNote,
  onOpenStudentJoinPreview,
  onClose,
}: LiveSessionModalProps) {
  const [activityType, setActivityType] = useState<ActivityType>('question');
  const [promptText, setPromptText] = useState(
    draftConfig?.promptText || 'Bugünkü konuyla ilgili temel fikri kendi cümlelerinizle özetleyin.'
  );
  const [optionsText, setOptionsText] = useState('Tamamen anladım\nKısmen anladım\nTekrar gerekiyor');
  const [includeLessonNotes, setIncludeLessonNotes] = useState(true);
  const [launching, setLaunching] = useState(false);
  const [copied, setCopied] = useState(false);

  const joinUrl = activeSession
    ? `${window.location.origin}${window.location.pathname}#join=${activeSession.sessionCode}`
    : '';

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftConfig || !promptText.trim() || launching) return;
    setLaunching(true);
    try {
      const options =
        activityType === 'poll'
          ? optionsText
              .split(/\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean)
              .slice(0, 6)
          : [];
      await onCreateSession({
        classId: draftConfig.classId,
        className: draftConfig.className,
        topicTitle: draftConfig.topicTitle,
        activityType,
        promptText: promptText.trim(),
        lessonContent: includeLessonNotes ? draftConfig.lessonContent : '',
        options,
      });
    } finally {
      setLaunching(false);
    }
  };

  const handleCopy = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const understoodCount = responses.filter((r) => r.understanding === 'understood').length;
  const questionCount = responses.filter((r) => r.understanding === 'question').length;
  const helpCount = responses.filter((r) => r.understanding === 'needs_help').length;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-0 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Canlı Ders Etkinliği"
    >
      <div className="w-full h-full md:h-auto md:max-h-[92vh] md:max-w-5xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 md:rounded-3xl overflow-y-auto flex flex-col">
        {/* Top bar */}
        <div className="sticky top-0 z-10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              Canlı Sınıf Etkinliği · Karekod & Katılım Kodu
            </p>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
              {activeSession ? activeSession.topicTitle : draftConfig?.topicTitle || 'Yeni Etkinlik'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!activeSession ? (
          <form onSubmit={handleLaunch} className="p-6 sm:p-8 space-y-6 max-w-2xl mx-auto w-full">
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Etkinlik Türü
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { id: 'question' as const, label: 'Açık Uçlu Soru' },
                  { id: 'poll' as const, label: 'Hızlı Anket' },
                  { id: 'checkin' as const, label: 'Anlama Kontrolü' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActivityType(t.id)}
                    className={`min-h-[44px] px-3 py-2 text-xs sm:text-sm font-medium rounded-xl border transition-colors ${
                      activityType === t.id
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Öğrencilere Gösterilecek Soru / Yönerge
              </label>
              <textarea
                required
                rows={3}
                maxLength={600}
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                className="w-full p-3.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            {activityType === 'poll' && (
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Anket Seçenekleri (Her satıra bir seçenek, en fazla 6)
                </label>
                <textarea
                  rows={4}
                  value={optionsText}
                  onChange={(e) => setOptionsText(e.target.value)}
                  className="w-full p-3 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950"
                />
              </div>
            )}

            {draftConfig?.lessonContent && (
              <label className="flex items-center gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeLessonNotes}
                  onChange={(e) => setIncludeLessonNotes(e.target.checked)}
                  className="w-4 h-4 accent-blue-600 rounded"
                />
                <span className="text-sm text-slate-700 dark:text-slate-300">
                  Bugünün ders notlarını da öğrencilerin telefon ekranında paylaş
                </span>
              </label>
            )}

            {storageMode === 'local' && (
              <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-3.5">
                Şu anda yerel moddasınız. Farklı telefonlardan karekodla gerçek zamanlı katılım için üst menüden Google ile giriş yapabilirsiniz; aynı tarayıcıda test etmek için önizleme linki hemen çalışır.
              </p>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 rounded-xl"
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={launching}
                className="min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors"
              >
                {launching ? 'Kod Oluşturuluyor...' : 'Karekod ve Katılım Kodu Oluştur'}
              </button>
            </div>
          </form>
        ) : (
          <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left 5 cols: Canva-style Join Code + QR Card */}
            <div className="lg:col-span-5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-6">
              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {activeSession.className} · Derse Katılım Kodu
                </p>
                <p className="text-4xl sm:text-5xl font-bold font-mono tracking-[0.18em] text-slate-900 dark:text-slate-100 select-all">
                  {activeSession.sessionCode}
                </p>
              </div>

              <div className="inline-flex p-4 bg-white rounded-2xl border border-slate-200">
                <QRCodeSVG value={joinUrl} size={208} level="M" includeMargin={false} />
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Öğrenciler telefon kamerasıyla karekodu okutabilir veya{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Derse Katıl
                </span>{' '}
                ekranından yukarıdaki 6 haneli kodu girebilir.
              </p>

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? 'Katılım Bağlantısı Kopyalandı' : 'Katılım Bağlantısını Kopyala'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenStudentJoinPreview(activeSession.sessionCode)}
                  className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-xl text-xs font-semibold transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Öğrenci Ekranını Test Et</span>
                </button>

                {activeSession.status === 'active' && (
                  <button
                    type="button"
                    onClick={() => onEndSession(activeSession.sessionCode)}
                    className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition-colors"
                  >
                    <StopCircle className="w-4 h-4" />
                    <span>Etkinliği Sonlandır</span>
                  </button>
                )}
              </div>
            </div>

            {/* Right 7 cols: Live Student Responses */}
            <div className="lg:col-span-7 space-y-5">
              <div className="p-5 rounded-2xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-900 space-y-1">
                <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                  Aktif Soru / Yönerge
                </p>
                <p className="text-base font-medium text-slate-900 dark:text-slate-100">
                  {activeSession.promptText}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Anladım</p>
                  <p className="text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {understoodCount}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Sorum Var</p>
                  <p className="text-xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400 mt-0.5">
                    {questionCount}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Destek Gerekli</p>
                  <p className="text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
                    {helpCount}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Users className="w-4 h-4 text-slate-500" />
                    <span>Gelen Öğrenci Yanıtları ({responses.length})</span>
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {activeSession.status === 'active' ? 'Katılım açık' : 'Etkinlik sonlandırıldı'}
                  </span>
                </div>

                {responses.length === 0 ? (
                  <div className="p-8 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500 dark:text-slate-400">
                    Öğrenciler karekodu okutup yanıt gönderdikçe burada anlık olarak listelenecek.
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                    {responses.map((resp) => {
                      const matchedStudent = classStudents.find(
                        (s) =>
                          (resp.studentNumber && s.studentNumber === resp.studentNumber) ||
                          s.fullName.toLowerCase() === resp.studentName.toLowerCase()
                      );

                      return (
                        <div
                          key={resp.id}
                          className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex items-start justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                                {resp.studentName}
                              </span>
                              {resp.studentNumber && (
                                <span className="font-mono tabular-nums">No {resp.studentNumber}</span>
                              )}
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  resp.understanding === 'understood'
                                    ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                                    : resp.understanding === 'needs_help'
                                      ? 'text-amber-600 dark:text-amber-400 font-medium'
                                      : 'text-blue-600 dark:text-blue-400 font-medium'
                                }
                              >
                                {resp.understanding === 'understood'
                                  ? 'Anladım'
                                  : resp.understanding === 'needs_help'
                                    ? 'Destek Gerekli'
                                    : 'Sorum Var'}
                              </span>
                            </div>
                            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                              {resp.answerText}
                            </p>
                          </div>

                          {matchedStudent && (
                            <button
                              type="button"
                              onClick={() => onSaveResponseAsNote(resp, matchedStudent)}
                              className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg shrink-0 whitespace-nowrap"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Notuna Ekle</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
