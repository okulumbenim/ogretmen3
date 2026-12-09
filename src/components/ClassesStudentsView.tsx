import { useMemo, useState } from 'react';
import { ChevronRight, Plus, Search, Trash2, UserPlus, Users, X } from 'lucide-react';
import type { AccentColor, Classroom, Student, StudentNote } from '../types';

interface ClassesStudentsViewProps {
  classes: Classroom[];
  students: Student[];
  studentNotes: StudentNote[];
  selectedClassId: string;
  onSelectClass: (classId: string) => void;
  onAddClass: (cls: Omit<Classroom, 'id' | 'teacherId'>) => Promise<string | void>;
  onDeleteClass: (classId: string) => Promise<void>;
  onAddStudent: (stu: Omit<Student, 'id' | 'teacherId'>) => Promise<string | void>;
  onAddStudentsBulk: (
    classId: string,
    entries: Array<{ studentNumber: string; fullName: string }>
  ) => Promise<void>;
  onDeleteStudent: (studentId: string) => Promise<void>;
  onOpenStudentDetail: (studentId: string) => void;
  onOpenQuickNote: (student: Student) => void;
}

export function ClassesStudentsView({
  classes,
  students,
  studentNotes,
  selectedClassId,
  onSelectClass,
  onAddClass,
  onDeleteClass,
  onAddStudent,
  onAddStudentsBulk,
  onDeleteStudent,
  onOpenStudentDetail,
  onOpenQuickNote,
}: ClassesStudentsViewProps) {
  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || classes[0],
    [classes, selectedClassId]
  );

  const [search, setSearch] = useState('');
  const [showClassModal, setShowClassModal] = useState(false);
  const [showStudentModal, setShowStudentModal] = useState(false);
  const [showBulkStudentModal, setShowBulkStudentModal] = useState(false);

  const [clsName, setClsName] = useState('');
  const [clsSubject, setClsSubject] = useState('');
  const [clsGrade, setClsGrade] = useState('9. Sınıf');
  const [clsSchedule, setClsSchedule] = useState('');
  const [clsAccent, setClsAccent] = useState<AccentColor>('blue');

  const [stuNumber, setStuNumber] = useState('');
  const [stuName, setStuName] = useState('');
  const [stuNote, setStuNote] = useState('');
  const [bulkStudentsText, setBulkStudentsText] = useState('');
  const [saving, setSaving] = useState(false);

  const classStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => s.classId === activeClass?.id)
      .filter(
        (s) =>
          !q ||
          s.fullName.toLowerCase().includes(q) ||
          s.studentNumber.toLowerCase().includes(q)
      )
      .sort((a, b) => a.studentNumber.localeCompare(b.studentNumber, 'tr', { numeric: true }));
  }, [students, activeClass?.id, search]);

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clsName.trim() || !clsSubject.trim() || saving) return;
    setSaving(true);
    try {
      const id = await onAddClass({
        name: clsName.trim(),
        subject: clsSubject.trim(),
        gradeLevel: clsGrade.trim() || 'Genel',
        academicYear: '2026-2027',
        scheduleSummary: clsSchedule.trim(),
        accentColor: clsAccent,
      });
      if (id) onSelectClass(id);
      setClsName('');
      setClsSubject('');
      setClsSchedule('');
      setShowClassModal(false);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !stuNumber.trim() || !stuName.trim() || saving) return;
    setSaving(true);
    try {
      await onAddStudent({
        classId: activeClass.id,
        studentNumber: stuNumber.trim(),
        fullName: stuName.trim(),
        guardianNote: stuNote.trim(),
      });
      setStuNumber('');
      setStuName('');
      setStuNote('');
      setShowStudentModal(false);
    } finally {
      setSaving(false);
    }
  };

  const handleBulkStudents = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !bulkStudentsText.trim() || saving) return;
    setSaving(true);
    try {
      const rows = bulkStudentsText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line, idx) => {
          const match = line.match(/^(\d+)[\s\t,;.-]+(.+)$/);
          if (match) {
            return { studentNumber: match[1].trim(), fullName: match[2].trim() };
          }
          return { studentNumber: String(100 + idx + 1), fullName: line };
        });

      await onAddStudentsBulk(activeClass.id, rows);
      setBulkStudentsText('');
      setShowBulkStudentModal(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Sınıflar ve Öğrenciler
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Öğrenci adına dokunarak kişisel başarı grafiklerini ve ders içi not geçmişini açabilirsiniz.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowClassModal(true)}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-xl transition-colors self-start whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Yeni Sınıf Oluştur</span>
        </button>
      </div>

      {/* Class Cards Grid */}
      {classes.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3">
          <Users className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Henüz sınıf oluşturulmadı. Başlamak için ilk sınıfınızı ekleyin.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {classes.map((cls) => {
            const count = students.filter((s) => s.classId === cls.id).length;
            const isSelected = cls.id === activeClass?.id;
            return (
              <div
                key={cls.id}
                className={`rounded-2xl border p-5 transition-colors bg-white dark:bg-slate-900 ${
                  isSelected
                    ? 'border-blue-600 dark:border-blue-500'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectClass(cls.id)}
                    className="text-left flex-1 min-w-0"
                  >
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {cls.gradeLevel} · <span className="font-mono tabular-nums">{count} öğrenci</span>
                    </p>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                      {cls.name} — {cls.subject}
                    </h2>
                    {cls.scheduleSummary && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
                        {cls.scheduleSummary}
                      </p>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteClass(cls.id)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                    aria-label={`${cls.name} sınıfını sil`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Selected Class Student Roster */}
      {activeClass && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {activeClass.name} Öğrenci Listesi
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeClass.subject} · {classStudents.length} kayıtlı öğrenci
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Öğrenci veya no ara..."
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowBulkStudentModal(true)}
                className="min-h-[44px] px-3.5 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl whitespace-nowrap"
              >
                Toplu Liste Ekle
              </button>
              <button
                type="button"
                onClick={() => setShowStudentModal(true)}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-xl whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                <span>Öğrenci Ekle</span>
              </button>
            </div>
          </div>

          {classStudents.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {search ? 'Eşleşen öğrenci bulunamadı.' : 'Bu sınıfta henüz öğrenci yok.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {classStudents.map((stu) => {
                const notes = studentNotes.filter((n) => n.studentId === stu.id);
                const scored = notes.filter((n) => n.score >= 0);
                const avg =
                  scored.length > 0
                    ? Math.round(scored.reduce((s, n) => s + n.score, 0) / scored.length)
                    : null;

                return (
                  <div
                    key={stu.id}
                    className="px-5 sm:px-6 py-4 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenStudentDetail(stu.id)}
                      className="flex-1 min-w-0 text-left flex items-center gap-4 group"
                    >
                      <span className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-mono tabular-nums text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                        {stu.studentNumber}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate transition-colors">
                            {stu.fullName}
                          </span>
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                          {avg !== null ? `Ortalama: ${avg}` : 'Henüz puan yok'} · {notes.length} not
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenQuickNote(stu)}
                        className="min-h-[44px] px-3 py-2 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-xl whitespace-nowrap"
                      >
                        + Not
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteStudent(stu.id)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-xl"
                        aria-label={`${stu.fullName} öğrencisini sil`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* New Class Modal */}
      {showClassModal && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 md:p-4">
          <div className="w-full md:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Yeni Sınıf Oluştur</h2>
              <button
                type="button"
                onClick={() => setShowClassModal(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateClass} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Sınıf / Şube Adı
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={clsName}
                  onChange={(e) => setClsName(e.target.value)}
                  placeholder="Örn. 11-B"
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Ders Adı
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={clsSubject}
                  onChange={(e) => setClsSubject(e.target.value)}
                  placeholder="Örn. Fizik"
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Sınıf Düzeyi
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={clsGrade}
                    onChange={(e) => setClsGrade(e.target.value)}
                    placeholder="11. Sınıf"
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Renk Etiketi
                  </label>
                  <select
                    value={clsAccent}
                    onChange={(e) => setClsAccent(e.target.value as AccentColor)}
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950"
                  >
                    <option value="blue">Mavi</option>
                    <option value="emerald">Yeşil</option>
                    <option value="amber">Kehribar</option>
                    <option value="slate">Gri</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Haftalık Ders Saatleri (Opsiyonel)
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={clsSchedule}
                  onChange={(e) => setClsSchedule(e.target.value)}
                  placeholder="Örn. Sal 09:40 · Per 11:20"
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowClassModal(false)}
                  className="min-h-[44px] px-4 py-2 text-sm text-slate-600 dark:text-slate-300"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl"
                >
                  {saving ? 'Oluşturuluyor...' : 'Oluştur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Single Student Modal */}
      {showStudentModal && activeClass && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 md:p-4">
          <div className="w-full md:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {activeClass.name} — Öğrenci Ekle
              </h2>
              <button
                type="button"
                onClick={() => setShowStudentModal(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateStudent} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Okul Numarası
                </label>
                <input
                  type="text"
                  required
                  maxLength={20}
                  value={stuNumber}
                  onChange={(e) => setStuNumber(e.target.value)}
                  placeholder="Örn. 312"
                  className="w-full px-3 py-2.5 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Ad Soyad
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={stuName}
                  onChange={(e) => setStuName(e.target.value)}
                  placeholder="Örn. Deniz Arslan"
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Genel Not (Opsiyonel)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={stuNote}
                  onChange={(e) => setStuNote(e.target.value)}
                  placeholder="Örn. Ön sırada oturuyor, görsel materyal seviyor"
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowStudentModal(false)}
                  className="min-h-[44px] px-4 py-2 text-sm text-slate-600 dark:text-slate-300"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl"
                >
                  {saving ? 'Ekleniyor...' : 'Öğrenciyi Ekle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Student Paste Modal */}
      {showBulkStudentModal && activeClass && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 md:p-4">
          <div className="w-full md:max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {activeClass.name} — Toplu Öğrenci Ekle
              </h2>
              <button
                type="button"
                onClick={() => setShowBulkStudentModal(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleBulkStudents} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Her satıra bir öğrenci yazın (Numara Ad Soyad)
                </label>
                <textarea
                  rows={6}
                  required
                  value={bulkStudentsText}
                  onChange={(e) => setBulkStudentsText(e.target.value)}
                  placeholder="101 Ahmet Yılmaz&#10;102 Ayşe Demir&#10;103 Mehmet Kaya"
                  className="w-full p-3 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowBulkStudentModal(false)}
                  className="min-h-[44px] px-4 py-2 text-sm text-slate-600 dark:text-slate-300"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl"
                >
                  {saving ? 'Ekleniyor...' : 'Listeyi Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
