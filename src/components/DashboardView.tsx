import { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  Maximize2,
  Plus,
  QrCode,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  buildStructuredTemplateNote,
  formatTurkishDate,
  formatTurkishShortDate,
  getTodayIsoDate,
} from '../data/seedData';
import type {
  AnnualPlanItem,
  Classroom,
  ContentSource,
  Student,
  StudentNote,
} from '../types';
import { LessonContentRenderer } from './LessonContentRenderer';

interface DashboardViewProps {
  classes: Classroom[];
  students: Student[];
  annualPlans: AnnualPlanItem[];
  studentNotes: StudentNote[];
  selectedClassId: string;
  onSelectClass: (classId: string) => void;
  onUpsertPlan: (plan: Omit<AnnualPlanItem, 'id' | 'teacherId'> & { id?: string }) => Promise<string | void>;
  onOpenQuickNote: (student: Student, topicTitle?: string, planId?: string) => void;
  onOpenStudentDetail: (studentId: string) => void;
  onStartLiveActivity: (opts: {
    classId: string;
    className: string;
    topicTitle: string;
    promptText: string;
    lessonContent: string;
  }) => void;
  onOpenPresentation: (plan: AnnualPlanItem, content: string, sourceLabel: string) => void;
  onNavigateToPlans: () => void;
  onNavigateToClasses: () => void;
}

export function DashboardView({
  classes,
  students,
  annualPlans,
  studentNotes,
  selectedClassId,
  onSelectClass,
  onUpsertPlan,
  onOpenQuickNote,
  onOpenStudentDetail,
  onStartLiveActivity,
  onOpenPresentation,
  onNavigateToPlans,
  onNavigateToClasses,
}: DashboardViewProps) {
  const [selectedDate, setSelectedDate] = useState(getTodayIsoDate());
  const [editingTeacherContent, setEditingTeacherContent] = useState(false);
  const [draftTeacherContent, setDraftTeacherContent] = useState('');
  const [customFocus, setCustomFocus] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [suggestedQuestion, setSuggestedQuestion] = useState<string>('');
  const [savedNotice, setSavedNotice] = useState(false);

  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || classes[0],
    [classes, selectedClassId]
  );

  const classPlans = useMemo(
    () =>
      annualPlans
        .filter((p) => p.classId === activeClass?.id)
        .sort((a, b) => a.weekNumber - b.weekNumber),
    [annualPlans, activeClass?.id]
  );

  // Match selectedDate inside startDate..endDate, or pick nearest upcoming/latest week
  const todayPlan = useMemo(() => {
    if (classPlans.length === 0) return null;
    const exact = classPlans.find(
      (p) => selectedDate >= p.startDate && selectedDate <= p.endDate
    );
    if (exact) return exact;
    const upcoming = classPlans.find((p) => p.startDate >= selectedDate);
    return upcoming || classPlans[classPlans.length - 1];
  }, [classPlans, selectedDate]);

  const isExactDateMatch =
    !!todayPlan && selectedDate >= todayPlan.startDate && selectedDate <= todayPlan.endDate;

  const classStudents = useMemo(
    () =>
      students
        .filter((s) => s.classId === activeClass?.id)
        .sort((a, b) => a.studentNumber.localeCompare(b.studentNumber, 'tr', { numeric: true })),
    [students, activeClass?.id]
  );

  const activeSource: ContentSource = todayPlan?.activeContentSource || 'teacher';
  const activeLessonText =
    activeSource === 'ai' ? todayPlan?.aiNotes || '' : todayPlan?.teacherContent || '';

  const handleSwitchSource = async (src: ContentSource) => {
    if (!todayPlan) return;
    setEditingTeacherContent(false);
    await onUpsertPlan({
      ...todayPlan,
      activeContentSource: src,
    });
  };

  const handleStartEditContent = () => {
    if (!todayPlan) return;
    setDraftTeacherContent(todayPlan.teacherContent || '');
    setEditingTeacherContent(true);
  };

  const handleSaveTeacherContent = async () => {
    if (!todayPlan) return;
    await onUpsertPlan({
      ...todayPlan,
      teacherContent: draftTeacherContent,
      activeContentSource: 'teacher',
    });
    setEditingTeacherContent(false);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleGenerateAiNotes = async () => {
    if (!todayPlan || !activeClass || generatingAi) return;
    setGeneratingAi(true);
    setAiError(null);
    try {
      const res = await fetch('/api/lesson-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicTitle: todayPlan.topicTitle,
          unitTitle: todayPlan.unitTitle,
          gradeLevel: activeClass.gradeLevel,
          subject: activeClass.subject,
          objectives: todayPlan.objectives || '',
          customFocus,
        }),
      });
      const data = (await res.json()) as {
        markdownNotes?: string;
        suggestedQuestion?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Ders notu üretilemedi.');
      }
      if (data.suggestedQuestion) {
        setSuggestedQuestion(data.suggestedQuestion);
      }
      await onUpsertPlan({
        ...todayPlan,
        aiNotes: data.markdownNotes || '',
        activeContentSource: 'ai',
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Sunucuya ulaşılamadı. Statik barındırmada şablon kullanabilirsiniz.';
      setAiError(msg);
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleApplyStructuredTemplate = async () => {
    if (!todayPlan) return;
    const template = buildStructuredTemplateNote(todayPlan, activeClass);
    await onUpsertPlan({
      ...todayPlan,
      aiNotes: template,
      activeContentSource: 'ai',
    });
    setAiError(null);
  };

  if (classes.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          İlk Sınıfınızı ve Yıllık Planınızı Ekleyin
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          Günün konusunu otomatik görmek ve ders içinde öğrencilerinize not eklemek için sınıf oluşturun.
        </p>
        <button
          type="button"
          onClick={onNavigateToClasses}
          className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-xl transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Sınıf Oluştur</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Top Toolbar: Class switcher & Date picker */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {classes.map((cls) => {
            const active = cls.id === activeClass?.id;
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => onSelectClass(cls.id)}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 border ${
                  active
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {cls.name} · {cls.subject}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Calendar className="w-4 h-4 text-slate-400" />
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            aria-label="Ders tarihini seç"
            className="min-h-[44px] px-3 py-1.5 text-sm font-mono tabular-nums bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-slate-200"
          />
          {selectedDate !== getTodayIsoDate() && (
            <button
              type="button"
              onClick={() => setSelectedDate(getTodayIsoDate())}
              className="min-h-[44px] px-3 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              Bugüne Dön
            </button>
          )}
        </div>
      </div>

      {/* Main 2-column Classroom Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: Today's Topic + Dual-Mode Lesson Notes */}
        <section className="lg:col-span-7 space-y-6">
          {todayPlan ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-medium text-blue-600 dark:text-blue-400">
                    {isExactDateMatch ? 'Bugünün Konusu' : 'En Yakın Planlanan Konu'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatTurkishDate(selectedDate)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {todayPlan.weekNumber}. Hafta ({formatTurkishShortDate(todayPlan.startDate)} –{' '}
                    {formatTurkishShortDate(todayPlan.endDate)})
                  </span>
                </div>

                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight [text-wrap:balance]">
                  {todayPlan.topicTitle}
                </h1>

                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Ünite: <span className="font-medium text-slate-800 dark:text-slate-200">{todayPlan.unitTitle}</span>
                  {activeClass?.scheduleSummary && (
                    <>
                      {' · '}
                      <span>{activeClass.scheduleSummary}</span>
                    </>
                  )}
                </p>

                {todayPlan.objectives && (
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed pt-1">
                    {todayPlan.objectives}
                  </p>
                )}
              </div>

              {/* Primary Classroom Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() =>
                    onStartLiveActivity({
                      classId: activeClass.id,
                      className: activeClass.name,
                      topicTitle: todayPlan.topicTitle,
                      promptText:
                        suggestedQuestion ||
                        `"${todayPlan.topicTitle}" konusundan bugün aklınızda kalan en önemli nokta nedir?`,
                      lessonContent: activeLessonText,
                    })
                  }
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-xl transition-colors whitespace-nowrap"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Karekod ile Canlı Etkinlik</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onOpenPresentation(
                      todayPlan,
                      activeLessonText,
                      activeSource === 'ai' ? 'Hazırlanan Ders Notu' : 'Öğretmen İçeriği'
                    )
                  }
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-medium rounded-xl transition-colors whitespace-nowrap"
                >
                  <Maximize2 className="w-4 h-4" />
                  <span>Tahta Modu</span>
                </button>
              </div>

              {/* Dual-Mode Lesson Notes Section */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl self-start">
                    <button
                      type="button"
                      onClick={() => handleSwitchSource('teacher')}
                      className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        activeSource === 'teacher'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      Benim İçeriğim
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchSource('ai')}
                      className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        activeSource === 'ai'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      Otomatik Ders Notu
                    </button>
                  </div>

                  {activeSource === 'teacher' && !editingTeacherContent && (
                    <div className="flex items-center gap-3">
                      {savedNotice && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          <Check className="w-3.5 h-3.5" />
                          Kaydedildi
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={handleStartEditContent}
                        className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                      >
                        İçeriği Düzenle
                      </button>
                    </div>
                  )}
                </div>

                {activeSource === 'teacher' ? (
                  editingTeacherContent ? (
                    <div className="space-y-3">
                      <textarea
                        rows={8}
                        value={draftTeacherContent}
                        onChange={(e) => setDraftTeacherContent(e.target.value)}
                        placeholder="## Başlık&#10;- Madde 1&#10;- Madde 2"
                        className="w-full p-3.5 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingTeacherContent(false)}
                          className="min-h-[40px] px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                        >
                          Vazgeç
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveTeacherContent}
                          className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl"
                        >
                          İçeriği Kaydet
                        </button>
                      </div>
                    </div>
                  ) : todayPlan.teacherContent?.trim() ? (
                    <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
                      <LessonContentRenderer content={todayPlan.teacherContent} />
                    </div>
                  ) : (
                    <div className="p-6 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center space-y-3">
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        Bu ders için henüz kendi içeriğinizi eklemediniz.
                      </p>
                      <button
                        type="button"
                        onClick={handleStartEditContent}
                        className="min-h-[40px] px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-xl"
                      >
                        Kendi İçeriğimi Yaz
                      </button>
                    </div>
                  )
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={customFocus}
                        onChange={(e) => setCustomFocus(e.target.value)}
                        placeholder="İsteğe bağlı odak (ör. günlük hayat örnekleri, 5 soru)"
                        className="flex-1 min-h-[44px] px-3.5 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={handleGenerateAiNotes}
                        disabled={generatingAi}
                        className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-slate-200 text-white dark:text-slate-900 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap disabled:opacity-50"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>{generatingAi ? 'Hazırlanıyor...' : 'Ders Notu Hazırla'}</span>
                      </button>
                    </div>

                    {aiError && (
                      <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-2">
                        <p className="text-xs text-amber-900 dark:text-amber-200">{aiError}</p>
                        <button
                          type="button"
                          onClick={handleApplyStructuredTemplate}
                          className="text-xs font-semibold text-amber-800 dark:text-amber-300 underline"
                        >
                          Çevrimdışı Hazır Ders Planı Şablonunu Yükle
                        </button>
                      </div>
                    )}

                    {todayPlan.aiNotes?.trim() ? (
                      <div className="space-y-4">
                        <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
                          <LessonContentRenderer content={todayPlan.aiNotes} />
                        </div>
                        {suggestedQuestion && (
                          <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                              <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                                Önerilen Canlı Ders Sorusu
                              </p>
                              <p className="text-sm text-slate-800 dark:text-slate-200 mt-0.5">
                                {suggestedQuestion}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onStartLiveActivity({
                                  classId: activeClass.id,
                                  className: activeClass.name,
                                  topicTitle: todayPlan.topicTitle,
                                  promptText: suggestedQuestion,
                                  lessonContent: todayPlan.aiNotes || '',
                                })
                              }
                              className="min-h-[40px] px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-xl whitespace-nowrap shrink-0"
                            >
                              Karekodla Sor
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-6 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center space-y-2">
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                          Bugünün konusu için otomatik özet, kavramlar ve örnek soru oluşturabilirsiniz.
                        </p>
                        <button
                          type="button"
                          onClick={handleApplyStructuredTemplate}
                          className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          Veya hızlı ders akışı şablonunu kullan
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
              <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {activeClass.name} için Yıllık Plan Bulunamadı
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Günün konusunu burada görmek için bu sınıfa haftalık yıllık plan ekleyin.
              </p>
              <button
                type="button"
                onClick={onNavigateToPlans}
                className="min-h-[44px] px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-xl"
              >
                Yıllık Plan Ekle
              </button>
            </div>
          )}
        </section>

        {/* Right 5 cols: In-Class Quick Student Notes */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Ders İçi Öğrenci Notları
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {activeClass.name} · {classStudents.length} öğrenci
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateToClasses}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              Listeyi Yönet
            </button>
          </div>

          {classStudents.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <UserCheck className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Bu sınıfta henüz kayıtlı öğrenci yok.
              </p>
              <button
                type="button"
                onClick={onNavigateToClasses}
                className="min-h-[40px] px-4 py-2 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-xl"
              >
                Öğrenci Ekle
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {classStudents.map((stu) => {
                const notes = studentNotes.filter((n) => n.studentId === stu.id);
                const scored = notes.filter((n) => n.score >= 0);
                const avg =
                  scored.length > 0
                    ? Math.round(scored.reduce((acc, n) => acc + n.score, 0) / scored.length)
                    : null;
                const todayCount = notes.filter((n) => n.recordedDate === selectedDate).length;

                return (
                  <div
                    key={stu.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenStudentDetail(stu.id)}
                      className="min-w-0 flex-1 text-left py-1 group"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500 w-9 shrink-0">
                          {stu.studentNumber}
                        </span>
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate transition-colors">
                          {stu.fullName}
                        </span>
                      </div>
                      <div className="pl-11 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                        <span>{avg !== null ? `Ort: ${avg}` : 'Puan yok'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{notes.length} not</span>
                        {todayCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-sans font-medium">
                              Bugün +{todayCount}
                            </span>
                          </>
                        )}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onOpenQuickNote(stu, todayPlan?.topicTitle || '', todayPlan?.id || '')
                      }
                      className="min-h-[44px] px-3.5 py-2 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 rounded-xl transition-colors whitespace-nowrap shrink-0"
                    >
                      + Not Ekle
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
