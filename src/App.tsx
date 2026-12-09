import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Download,
  LogIn,
  LogOut,
  Moon,
  QrCode,
  Sparkles,
  Sun,
  Users,
} from 'lucide-react';
import { AnnualPlanView } from './components/AnnualPlanView';
import { ClassesStudentsView } from './components/ClassesStudentsView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LiveSessionModal } from './components/LiveSessionModal';
import { PresentationView } from './components/PresentationView';
import { QuickNoteModal } from './components/QuickNoteModal';
import { StudentDetailView } from './components/StudentDetailView';
import { StudentJoinView } from './components/StudentJoinView';
import { getTodayIsoDate } from './data/seedData';
import { signInWithGoogle, signOutTeacher } from './firebase';
import { useWorkspaceData } from './store/useWorkspaceData';
import type { AnnualPlanItem, AppView, LiveResponse, Student } from './types';

function parseHashJoinCode(): string {
  const hash = window.location.hash || '';
  const match = hash.match(/^#join=([A-Za-z0-9]{6})$/);
  return match ? match[1].toUpperCase() : '';
}

function DersPusulaApp() {
  const workspace = useWorkspaceData();
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('derspusula_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [initialJoinCode, setInitialJoinCode] = useState<string>(() => parseHashJoinCode());
  const [view, setView] = useState<AppView>(() => (parseHashJoinCode() ? 'join' : 'today'));
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');

  const [quickNoteTarget, setQuickNoteTarget] = useState<{
    student: Student;
    topicTitle?: string;
    planId?: string;
  } | null>(null);

  const [liveDraft, setLiveDraft] = useState<{
    classId: string;
    className: string;
    topicTitle: string;
    promptText: string;
    lessonContent: string;
  } | null>(null);

  const [liveModalOpen, setLiveModalOpen] = useState(false);

  const [presentationState, setPresentationState] = useState<{
    plan: AnnualPlanItem;
    content: string;
    sourceLabel: string;
  } | null>(null);

  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('derspusula_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, [darkMode]);

  useEffect(() => {
    const onHashChange = () => {
      const code = parseHashJoinCode();
      if (code) {
        setInitialJoinCode(code);
        setView('join');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (workspace.classes.length > 0 && !workspace.classes.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(workspace.classes[0].id);
    }
  }, [workspace.classes, selectedClassId]);

  const activeClass = useMemo(
    () => workspace.classes.find((c) => c.id === selectedClassId) || workspace.classes[0],
    [workspace.classes, selectedClassId]
  );

  const activeLiveSession = useMemo(() => {
    if (!workspace.activeLiveCode) return null;
    return (
      workspace.liveSessions.find((s) => s.sessionCode === workspace.activeLiveCode) || null
    );
  }, [workspace.liveSessions, workspace.activeLiveCode]);

  const selectedStudent = useMemo(
    () => workspace.students.find((s) => s.id === selectedStudentId) || null,
    [workspace.students, selectedStudentId]
  );

  const handleOpenLiveFromHeader = () => {
    const today = getTodayIsoDate();
    const classPlans = workspace.annualPlans
      .filter((p) => p.classId === activeClass?.id)
      .sort((a, b) => a.weekNumber - b.weekNumber);
    const todayPlan =
      classPlans.find((p) => today >= p.startDate && today <= p.endDate) || classPlans[0];

    if (activeLiveSession && activeLiveSession.status === 'active') {
      setLiveModalOpen(true);
      return;
    }

    if (!activeClass) {
      setView('classes');
      return;
    }

    workspace.setActiveLiveCode(null);
    setLiveDraft({
      classId: activeClass.id,
      className: activeClass.name,
      topicTitle: todayPlan?.topicTitle || `${activeClass.name} Canlı Ders Etkinliği`,
      promptText: todayPlan
        ? `"${todayPlan.topicTitle}" konusundan bugün aklınızda kalan en önemli nokta nedir?`
        : 'Bugünkü ders hakkında görüşünüzü paylaşın.',
      lessonContent:
        todayPlan?.activeContentSource === 'ai'
          ? todayPlan.aiNotes || ''
          : todayPlan?.teacherContent || '',
    });
    setLiveModalOpen(true);
  };

  const handleSaveLiveResponseAsNote = async (resp: LiveResponse, matchedStudent?: Student) => {
    if (!matchedStudent) return;
    await workspace.addStudentNote({
      studentId: matchedStudent.id,
      classId: matchedStudent.classId,
      planId: '',
      topicTitle: activeLiveSession?.topicTitle || 'Canlı Etkinlik',
      category: 'katilim',
      score: resp.understanding === 'understood' ? 95 : resp.understanding === 'question' ? 85 : 75,
      sentiment: resp.understanding === 'needs_help' ? 'attention' : 'positive',
      noteText: `Canlı QR yanıtı: "${resp.answerText}"`,
      recordedDate: getTodayIsoDate(),
    });
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google ile giriş yapılırken bir sorun oluştu.'
      );
    }
  };

  // Student Join standalone experience
  if (view === 'join') {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 px-4 py-6">
        <StudentJoinView
          initialCode={initialJoinCode}
          onFetchSession={workspace.fetchLiveSessionByCode}
          onSubmitResponse={workspace.submitLiveResponse}
          onExit={() => {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
            setInitialJoinCode('');
            setView('today');
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-20 md:pb-12">
      {/* Desktop & Mobile Top Navigation Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setView('today')}
            className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 font-display"
          >
            DersPusula
          </button>

          {/* Zone 2: 4 clean single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {[
              { id: 'today' as const, label: 'Bugün' },
              { id: 'plans' as const, label: 'Yıllık Planlar' },
              { id: 'classes' as const, label: 'Sınıflar' },
              { id: 'join' as const, label: 'Derse Katıl' },
            ].map((item) => {
              const active =
                view === item.id || (view === 'student' && item.id === 'classes');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-blue-600 text-slate-900 dark:text-slate-100'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleOpenLiveFromHeader}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <QrCode className="w-4 h-4" />
              <span>Canlı QR Başlat</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
        {/* Cloud / Local Workspace Sync Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-slate-800/80 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-400">
            {workspace.mode === 'firebase' && workspace.user ? (
              <>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  Bulut Eşitleme Aktif
                </span>
                <span aria-hidden="true">·</span>
                <span>{workspace.user.displayName || workspace.user.email}</span>
                {workspace.cloudReady && workspace.classes.length === 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => void workspace.seedSampleData()}
                      className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Örnek Sınıf ve Plan Yükle
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Yerel Tarayıcı Modu
                </span>
                <span aria-hidden="true">·</span>
                <span>Veriler bu cihazda saklanır</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={workspace.exportBackupJson}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Yedek İndir</span>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              aria-label={darkMode ? 'Açık temaya geç' : 'Koyu temaya geç'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {workspace.mode === 'firebase' && workspace.user ? (
              <button
                type="button"
                onClick={() => void signOutTeacher()}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Çıkış</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-medium hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Google ile Eşitle</span>
              </button>
            )}
          </div>
        </div>

        {authError && (
          <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
            {authError}
          </div>
        )}

        {/* Active View */}
        {view === 'today' && (
          <DashboardView
            classes={workspace.classes}
            students={workspace.students}
            annualPlans={workspace.annualPlans}
            studentNotes={workspace.studentNotes}
            selectedClassId={activeClass?.id || ''}
            onSelectClass={setSelectedClassId}
            onUpsertPlan={workspace.upsertAnnualPlan}
            onOpenQuickNote={(student, topicTitle, planId) =>
              setQuickNoteTarget({ student, topicTitle, planId })
            }
            onOpenStudentDetail={(studentId) => {
              setSelectedStudentId(studentId);
              setView('student');
            }}
            onStartLiveActivity={(opts) => {
              workspace.setActiveLiveCode(null);
              setLiveDraft(opts);
              setLiveModalOpen(true);
            }}
            onOpenPresentation={(plan, content, sourceLabel) =>
              setPresentationState({ plan, content, sourceLabel })
            }
            onNavigateToPlans={() => setView('plans')}
            onNavigateToClasses={() => setView('classes')}
          />
        )}

        {view === 'plans' && (
          <AnnualPlanView
            classes={workspace.classes}
            annualPlans={workspace.annualPlans}
            selectedClassId={activeClass?.id || ''}
            onSelectClass={setSelectedClassId}
            onUpsertPlan={workspace.upsertAnnualPlan}
            onDeletePlan={workspace.deleteAnnualPlan}
          />
        )}

        {view === 'classes' && (
          <ClassesStudentsView
            classes={workspace.classes}
            students={workspace.students}
            studentNotes={workspace.studentNotes}
            selectedClassId={activeClass?.id || ''}
            onSelectClass={setSelectedClassId}
            onAddClass={workspace.addClassroom}
            onDeleteClass={workspace.deleteClassroom}
            onAddStudent={workspace.addStudent}
            onAddStudentsBulk={workspace.addStudentsBulk}
            onDeleteStudent={workspace.deleteStudent}
            onOpenStudentDetail={(studentId) => {
              setSelectedStudentId(studentId);
              setView('student');
            }}
            onOpenQuickNote={(student) => setQuickNoteTarget({ student })}
          />
        )}

        {view === 'student' && selectedStudent && (
          <StudentDetailView
            student={selectedStudent}
            classroom={workspace.classes.find((c) => c.id === selectedStudent.classId)}
            notes={workspace.studentNotes.filter((n) => n.studentId === selectedStudent.id)}
            onBack={() => setView('classes')}
            onAddNote={() => setQuickNoteTarget({ student: selectedStudent })}
            onDeleteNote={workspace.deleteStudentNote}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
        aria-label="Mobil alt gezinme"
      >
        <div className="grid grid-cols-4 h-14 items-center">
          {[
            { id: 'today' as const, label: 'Bugün', icon: BookOpen },
            { id: 'plans' as const, label: 'Planlar', icon: CalendarDays },
            { id: 'classes' as const, label: 'Sınıflar', icon: Users },
            { id: 'join' as const, label: 'Katıl', icon: QrCode },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = view === tab.id || (view === 'student' && tab.id === 'classes');
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setView(tab.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium tracking-tight">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals & Overlays */}
      {quickNoteTarget && (
        <QuickNoteModal
          student={quickNoteTarget.student}
          defaultTopicTitle={quickNoteTarget.topicTitle}
          defaultPlanId={quickNoteTarget.planId}
          onClose={() => setQuickNoteTarget(null)}
          onSave={workspace.addStudentNote}
        />
      )}

      {liveModalOpen && (
        <LiveSessionModal
          activeSession={activeLiveSession}
          draftConfig={liveDraft}
          responses={workspace.activeLiveResponses}
          classStudents={workspace.students.filter(
            (s) => s.classId === (activeLiveSession?.classId || liveDraft?.classId)
          )}
          storageMode={workspace.mode}
          onCreateSession={workspace.createLiveSession}
          onEndSession={workspace.endLiveSession}
          onSaveResponseAsNote={handleSaveLiveResponseAsNote}
          onOpenStudentJoinPreview={(code) => {
            setLiveModalOpen(false);
            setInitialJoinCode(code);
            setView('join');
          }}
          onClose={() => setLiveModalOpen(false)}
        />
      )}

      {presentationState && (
        <PresentationView
          classroom={activeClass}
          plan={presentationState.plan}
          content={presentationState.content}
          sourceLabel={presentationState.sourceLabel}
          onClose={() => setPresentationState(null)}
          onLaunchLiveQr={() => {
            const currentPlan = presentationState.plan;
            const currentContent = presentationState.content;
            setPresentationState(null);
            if (activeClass) {
              workspace.setActiveLiveCode(null);
              setLiveDraft({
                classId: activeClass.id,
                className: activeClass.name,
                topicTitle: currentPlan.topicTitle,
                promptText: `"${currentPlan.topicTitle}" konusundan bugün aklınızda kalan en önemli nokta nedir?`,
                lessonContent: currentContent,
              });
              setLiveModalOpen(true);
            }
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DersPusulaApp />
    </ErrorBoundary>
  );
}
