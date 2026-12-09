import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import {
  addDaysIso,
  formatTurkishShortDate,
  getTodayIsoDate,
  getWeekBounds,
} from '../data/seedData';
import type { AnnualPlanItem, Classroom } from '../types';

interface AnnualPlanViewProps {
  classes: Classroom[];
  annualPlans: AnnualPlanItem[];
  selectedClassId: string;
  onSelectClass: (classId: string) => void;
  onUpsertPlan: (plan: Omit<AnnualPlanItem, 'id' | 'teacherId'> & { id?: string }) => Promise<string | void>;
  onDeletePlan: (planId: string) => Promise<void>;
}

export function AnnualPlanView({
  classes,
  annualPlans,
  selectedClassId,
  onSelectClass,
  onUpsertPlan,
  onDeletePlan,
}: AnnualPlanViewProps) {
  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || classes[0],
    [classes, selectedClassId]
  );

  const [search, setSearch] = useState('');
  const [editingPlan, setEditingPlan] = useState<Partial<AnnualPlanItem> | null>(null);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkStartDate, setBulkStartDate] = useState(getWeekBounds(getTodayIsoDate()).monday);
  const [saving, setSaving] = useState(false);

  const today = getTodayIsoDate();

  const filteredPlans = useMemo(() => {
    const q = search.trim().toLowerCase();
    return annualPlans
      .filter((p) => p.classId === activeClass?.id)
      .filter(
        (p) =>
          !q ||
          p.topicTitle.toLowerCase().includes(q) ||
          p.unitTitle.toLowerCase().includes(q) ||
          (p.objectives || '').toLowerCase().includes(q)
      )
      .sort((a, b) => a.weekNumber - b.weekNumber);
  }, [annualPlans, activeClass?.id, search]);

  const openNewPlanModal = () => {
    const nextWeekNum =
      filteredPlans.length > 0
        ? Math.min(52, filteredPlans[filteredPlans.length - 1].weekNumber + 1)
        : 1;
    const bounds = getWeekBounds(today);
    setEditingPlan({
      classId: activeClass?.id || '',
      weekNumber: nextWeekNum,
      startDate: bounds.monday,
      endDate: bounds.friday,
      unitTitle: '',
      topicTitle: '',
      objectives: '',
      teacherContent: '',
      aiNotes: '',
      activeContentSource: 'teacher',
    });
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan || !activeClass || saving) return;
    setSaving(true);
    try {
      await onUpsertPlan({
        id: editingPlan.id,
        classId: editingPlan.classId || activeClass.id,
        weekNumber: Number(editingPlan.weekNumber) || 1,
        startDate: editingPlan.startDate || today,
        endDate: editingPlan.endDate || today,
        unitTitle: editingPlan.unitTitle || 'Genel Ünite',
        topicTitle: editingPlan.topicTitle || 'Konu Başlığı',
        objectives: editingPlan.objectives || '',
        teacherContent: editingPlan.teacherContent || '',
        aiNotes: editingPlan.aiNotes || '',
        activeContentSource: editingPlan.activeContentSource || 'teacher',
      });
      setEditingPlan(null);
    } finally {
      setSaving(false);
    }
  };

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !bulkText.trim() || saving) return;
    setSaving(true);
    try {
      const lines = bulkText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      let weekCursor =
        filteredPlans.length > 0
          ? filteredPlans[filteredPlans.length - 1].weekNumber + 1
          : 1;

      for (let i = 0; i < lines.length; i++) {
        const parts = lines[i].includes('\t')
          ? lines[i].split('\t')
          : lines[i].split(';').length >= 2
            ? lines[i].split(';')
            : lines[i].split('|');

        const unitTitle = (parts[0] || 'Ünite').trim();
        const topicTitle = (parts[1] || parts[0] || 'Konu').trim();
        const objectives = (parts[2] || '').trim();

        const startDate = addDaysIso(bulkStartDate, i * 7);
        const endDate = addDaysIso(startDate, 4);

        await onUpsertPlan({
          classId: activeClass.id,
          weekNumber: Math.min(52, weekCursor++),
          startDate,
          endDate,
          unitTitle,
          topicTitle,
          objectives,
          teacherContent: '',
          aiNotes: '',
          activeContentSource: 'teacher',
        });
      }
      setBulkText('');
      setShowBulkModal(false);
    } finally {
      setSaving(false);
    }
  };

  if (!activeClass) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Yıllık plan eklemek için önce Sınıflar sekmesinden bir sınıf oluşturun.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Yıllık Ders Planları
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Haftalık konu ve kazanımlar tarih aralığına göre ana ekranda otomatik gösterilir.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowBulkModal(true)}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-medium rounded-xl transition-colors whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            <span>Toplu Plan Aktar</span>
          </button>
          <button
            type="button"
            onClick={openNewPlanModal}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-xl transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Hafta Ekle</span>
          </button>
        </div>
      </div>

      {/* Class tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {classes.map((cls) => (
            <button
              key={cls.id}
              type="button"
              onClick={() => onSelectClass(cls.id)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                cls.id === activeClass.id
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
              }`}
            >
              {cls.name} · {cls.subject}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Konu veya ünite ara..."
            className="w-full min-h-[40px] pl-9 pr-3 py-1.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Plan Rows */}
      {filteredPlans.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {search ? 'Aramanızla eşleşen plan satırı bulunamadı.' : `${activeClass.name} için henüz yıllık plan eklenmemiş.`}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {filteredPlans.map((plan) => {
            const isCurrent = today >= plan.startDate && today <= plan.endDate;
            return (
              <div
                key={plan.id}
                className={`p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  isCurrent ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                }`}
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                      {plan.weekNumber}. Hafta
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatTurkishShortDate(plan.startDate)} – {formatTurkishShortDate(plan.endDate)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{plan.unitTitle}</span>
                    {isCurrent && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          Aktif Hafta
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {plan.topicTitle}
                  </h3>

                  {plan.objectives && (
                    <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                      {plan.objectives}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingPlan(plan)}
                    className="min-h-[44px] min-w-[44px] px-3 py-2 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Düzenle</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePlan(plan.id)}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition-colors"
                    aria-label="Haftayı sil"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Week Modal */}
      {editingPlan && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 md:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full md:max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {editingPlan.id ? 'Plan Haftasını Düzenle' : 'Yeni Plan Haftası Ekle'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingPlan(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-6 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Hafta No
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={52}
                    required
                    value={editingPlan.weekNumber ?? 1}
                    onChange={(e) =>
                      setEditingPlan({ ...editingPlan, weekNumber: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Başlangıç
                  </label>
                  <input
                    type="date"
                    required
                    value={editingPlan.startDate || ''}
                    onChange={(e) =>
                      setEditingPlan({ ...editingPlan, startDate: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Bitiş
                  </label>
                  <input
                    type="date"
                    required
                    value={editingPlan.endDate || ''}
                    onChange={(e) =>
                      setEditingPlan({ ...editingPlan, endDate: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Ünite Adı
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={editingPlan.unitTitle || ''}
                  onChange={(e) =>
                    setEditingPlan({ ...editingPlan, unitTitle: e.target.value })
                  }
                  placeholder="Örn. Denklemler ve Eşitsizlikler"
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Konu Başlığı
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={editingPlan.topicTitle || ''}
                  onChange={(e) =>
                    setEditingPlan({ ...editingPlan, topicTitle: e.target.value })
                  }
                  placeholder="Örn. Oran, Orantı ve Problemler"
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Kazanımlar
                </label>
                <textarea
                  rows={2}
                  maxLength={1500}
                  value={editingPlan.objectives || ''}
                  onChange={(e) =>
                    setEditingPlan({ ...editingPlan, objectives: e.target.value })
                  }
                  placeholder="Öğrencinin derste edineceği kazanımlar..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Öğretmen Ders İçeriği (Opsiyonel)
                </label>
                <textarea
                  rows={4}
                  maxLength={15000}
                  value={editingPlan.teacherContent || ''}
                  onChange={(e) =>
                    setEditingPlan({ ...editingPlan, teacherContent: e.target.value })
                  }
                  placeholder="## Ders Notu&#10;- Madde 1"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingPlan(null)}
                  className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl"
                >
                  {saving ? 'Kaydediliyor...' : 'Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Import Modal */}
      {showBulkModal && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 md:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full md:max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Toplu Yıllık Plan Aktar ({activeClass.name})
              </h2>
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleBulkImport} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  İlk Haftanın Başlangıç Pazartesi Tarihi
                </label>
                <input
                  type="date"
                  required
                  value={bulkStartDate}
                  onChange={(e) => setBulkStartDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Her satır bir hafta: Ünite ; Konu ; Kazanım (veya Excel’den kopyala-yapıştır)
                </label>
                <textarea
                  rows={6}
                  required
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder="Üçgenler ; Dik Üçgen ve Pisagor Bağıntısı ; Pisagor bağıntısını uygular&#10;Üçgenler ; Öklid Bağıntıları ; Dik üçgende öklid bağıntılarını kullanır"
                  className="w-full p-3 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowBulkModal(false)}
                  className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 rounded-xl"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl"
                >
                  {saving ? 'Aktarılıyor...' : 'Haftaları Oluştur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
