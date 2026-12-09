import { AnnualPlanItem, Classroom, NoteCategory, Student, StudentNote } from '../types';

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayIsoDate(): string {
  return toIsoDate(new Date());
}

export function addDaysIso(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return toIsoDate(dt);
}

export function getWeekBounds(isoDate: string): { monday: string; friday: string } {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const day = dt.getDay(); // 0=Sun, 1=Mon
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(dt);
  mon.setDate(dt.getDate() + diffToMon);
  const fri = new Date(mon);
  fri.setDate(mon.getDate() + 4);
  return { monday: toIsoDate(mon), friday: toIsoDate(fri) };
}

export function formatTurkishDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dt);
}

export function formatTurkishShortDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
  }).format(dt);
}

export function generateSessionCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export const CATEGORY_LABELS: Record<NoteCategory, string> = {
  katilim: 'Ders İçi Katılım',
  sinav: 'Yazılı / Sınav',
  performans: 'Performans',
  odev: 'Ödev Takibi',
  gozlem: 'Gözlem Notu',
};

export function buildStructuredTemplateNote(plan: AnnualPlanItem, classroom?: Classroom): string {
  return [
    `## ${plan.topicTitle}`,
    `**Ünite:** ${plan.unitTitle}${classroom ? ` · **Sınıf:** ${classroom.name} (${classroom.subject})` : ''}`,
    '',
    '### Kazanımlar ve Hedefler',
    plan.objectives || 'Bu derste temel kavramlar kavranacak ve örnek problem çözümleri yapılacaktır.',
    '',
    '### Ders Akışı',
    '- **Giriş (10 dk):** Önceki haftanın kısa tekrarı ve günlük yaşamdan bağlantı sorusu.',
    '- **Konu Anlatımı (20 dk):** Ana kavramların tahta üzerinde görselleştirilmesi ve örnek çözümü.',
    '- **Uygulama (10 dk):** Öğrencilerin karekod üzerinden canlı katılım sorusunu yanıtlaması.',
    '',
    '### Değerlendirme Sorusu',
    `- "${plan.topicTitle}" konusundaki temel ilkeyi kendi cümlelerinizle bir örnekle açıklayınız.`,
  ].join('\n');
}

export function createSeedDataset(teacherId: string) {
  const today = getTodayIsoDate();
  const currentWeek = getWeekBounds(today);
  const prevWeek = getWeekBounds(addDaysIso(today, -7));
  const nextWeek = getWeekBounds(addDaysIso(today, 7));

  const class1Id = 'cls_9a_mat';
  const class2Id = 'cls_10fen_bt';

  const classes: Classroom[] = [
    {
      id: class1Id,
      teacherId,
      name: '9-A',
      subject: 'Matematik',
      gradeLevel: '9. Sınıf',
      academicYear: '2026-2027',
      scheduleSummary: 'Pzt 09:00 · Çar 10:40 · Cum 13:30',
      accentColor: 'blue',
    },
    {
      id: class2Id,
      teacherId,
      name: '10-Fen',
      subject: 'Bilişim ve Algoritmalar',
      gradeLevel: '10. Sınıf',
      academicYear: '2026-2027',
      scheduleSummary: 'Sal 10:00 · Per 14:15',
      accentColor: 'emerald',
    },
  ];

  const students: Student[] = [
    { id: 'stu_101', teacherId, classId: class1Id, studentNumber: '104', fullName: 'Elif Yılmaz', guardianNote: 'Problem çözme hızı yüksek' },
    { id: 'stu_102', teacherId, classId: class1Id, studentNumber: '118', fullName: 'Kerem Demir', guardianNote: 'Görsel örneklerle daha iyi kavrıyor' },
    { id: 'stu_103', teacherId, classId: class1Id, studentNumber: '125', fullName: 'Zeynep Kaya', guardianNote: 'Grup çalışmalarında liderlik alıyor' },
    { id: 'stu_104', teacherId, classId: class1Id, studentNumber: '132', fullName: 'Arda Şahin', guardianNote: 'Ödev takibinde düzenli teşvik gerekli' },
    { id: 'stu_105', teacherId, classId: class1Id, studentNumber: '147', fullName: 'Defne Çelik', guardianNote: 'Tahta çözümlerinde istekli' },
    { id: 'stu_201', teacherId, classId: class2Id, studentNumber: '203', fullName: 'Mert Aksoy', guardianNote: 'Algoritma tasarımında başarılı' },
    { id: 'stu_202', teacherId, classId: class2Id, studentNumber: '211', fullName: 'Nehir Aydın', guardianNote: 'Hata ayıklama konusunda dikkatli' },
    { id: 'stu_203', teacherId, classId: class2Id, studentNumber: '219', fullName: 'Emir Öztürk', guardianNote: 'Proje sunumlarında aktif' },
  ];

  const annualPlans: AnnualPlanItem[] = [
    {
      id: 'plan_9a_w12',
      teacherId,
      classId: class1Id,
      weekNumber: 12,
      startDate: prevWeek.monday,
      endDate: prevWeek.friday,
      unitTitle: 'Denklemler ve Eşitsizlikler',
      topicTitle: 'Birinci Dereceden Bir Bilinmeyenli Denklemler',
      objectives: 'Gerçek yaşam durumlarını birinci dereceden denklem olarak modeller ve çözüm kümesini bulur.',
      teacherContent: '## Temel İlke\nEşitliğin her iki tarafına aynı işlem uygulandığında denge bozulmaz.\n\n### Örnek\n- $3x - 7 = 14 \\Rightarrow 3x = 21 \\Rightarrow x = 7$',
      aiNotes: '',
      activeContentSource: 'teacher',
    },
    {
      id: 'plan_9a_w13',
      teacherId,
      classId: class1Id,
      weekNumber: 13,
      startDate: currentWeek.monday,
      endDate: currentWeek.friday,
      unitTitle: 'Denklemler ve Eşitsizlikler',
      topicTitle: 'Oran, Orantı ve Günlük Hayat Problemleri',
      objectives: 'Doğru ve ters orantı kavramlarını gerçek yaşam verileriyle ilişkilendirir; yüzde ve hız problemlerini çözer.',
      teacherContent: [
        '## Oran ve Orantı Özeti',
        'İki çokluğun birbirine bölümüne **oran**, iki oranın eşitliğine ise **orantı** denir.',
        '',
        '### Temel Türler',
        '- **Doğru Orantı:** Biri artarken diğeri de aynı oranda artar ($y / x = k$).',
        '- **Ters Orantı:** Biri artarken diğeri aynı oranda azalır ($x \\cdot y = k$).',
        '',
        '### Sınıf İçi Örnek',
        '- Sabit hızla 3 saatte 240 km yol alan bir araç, aynı hızla 5 saatte kaç km yol alır?',
      ].join('\n'),
      aiNotes: '',
      activeContentSource: 'teacher',
    },
    {
      id: 'plan_9a_w14',
      teacherId,
      classId: class1Id,
      weekNumber: 14,
      startDate: nextWeek.monday,
      endDate: nextWeek.friday,
      unitTitle: 'Üçgenler',
      topicTitle: 'Üçgenlerde Temel Kavramlar ve Açı Özellikleri',
      objectives: 'Üçgende iç ve dış açı özelliklerini kullanarak bilinmeyen açıları hesaplar.',
      teacherContent: '## Üçgenlerde Açı Kuralları\n- İç açılar toplamı 180° dir.\n- Dış açılar toplamı 360° dir.',
      aiNotes: '',
      activeContentSource: 'teacher',
    },
    {
      id: 'plan_10fen_w13',
      teacherId,
      classId: class2Id,
      weekNumber: 13,
      startDate: currentWeek.monday,
      endDate: currentWeek.friday,
      unitTitle: 'Veri Yapıları ve Problem Çözme',
      topicTitle: 'Döngüler ve Koşullu Algoritma Tasarımı',
      objectives: 'Tekrarlı işlemler için uygun döngü yapısını seçer; akış şeması ve sözde kod oluşturur.',
      teacherContent: [
        '## Döngü Yapıları',
        'Belirli bir koşul sağlandığı sürece veya sabit sayıda tekrarlanan adımlar için **for** ve **while** döngüleri kullanılır.',
        '',
        '### Kontrol Listesi',
        '- Başlangıç değeri tanımlandı mı?',
        '- Sonlanma koşulu sonsuz döngüyü önlüyor mu?',
        '- Sayaç her adımda güncelleniyor mu?',
      ].join('\n'),
      aiNotes: '',
      activeContentSource: 'teacher',
    },
  ];

  const studentNotes: StudentNote[] = [
    {
      id: 'note_1',
      teacherId,
      studentId: 'stu_101',
      classId: class1Id,
      planId: 'plan_9a_w12',
      topicTitle: 'Birinci Dereceden Denklemler',
      category: 'sinav',
      score: 92,
      sentiment: 'positive',
      noteText: 'Denklem kurma sorularının tamamını eksiksiz çözdü.',
      recordedDate: addDaysIso(today, -14),
    },
    {
      id: 'note_2',
      teacherId,
      studentId: 'stu_101',
      classId: class1Id,
      planId: 'plan_9a_w12',
      topicTitle: 'Eşitsizlik Uygulamaları',
      category: 'performans',
      score: 88,
      sentiment: 'positive',
      noteText: 'Sınıf içi grup çalışmasında çözüm adımlarını net açıkladı.',
      recordedDate: addDaysIso(today, -7),
    },
    {
      id: 'note_3',
      teacherId,
      studentId: 'stu_101',
      classId: class1Id,
      planId: 'plan_9a_w13',
      topicTitle: 'Oran, Orantı ve Günlük Hayat Problemleri',
      category: 'katilim',
      score: 96,
      sentiment: 'positive',
      noteText: 'Tahtada ters orantı örneğini alternatif yöntemle çözdü.',
      recordedDate: today,
    },
    {
      id: 'note_4',
      teacherId,
      studentId: 'stu_101',
      classId: class1Id,
      planId: 'plan_9a_w12',
      topicTitle: 'Haftalık Çalışma Kağıdı',
      category: 'odev',
      score: 90,
      sentiment: 'positive',
      noteText: 'Tüm alıştırmaları zamanında teslim etti.',
      recordedDate: addDaysIso(today, -3),
    },
    {
      id: 'note_5',
      teacherId,
      studentId: 'stu_102',
      classId: class1Id,
      planId: 'plan_9a_w12',
      topicTitle: 'Birinci Dereceden Denklemler',
      category: 'sinav',
      score: 74,
      sentiment: 'neutral',
      noteText: 'İşlem basamaklarında işaret hatalarına dikkat etmeli.',
      recordedDate: addDaysIso(today, -12),
    },
    {
      id: 'note_6',
      teacherId,
      studentId: 'stu_102',
      classId: class1Id,
      planId: 'plan_9a_w13',
      topicTitle: 'Oran, Orantı ve Günlük Hayat Problemleri',
      category: 'katilim',
      score: 84,
      sentiment: 'positive',
      noteText: 'Görsel oran tablosu etkinliğinde doğru çıkarım yaptı.',
      recordedDate: today,
    },
    {
      id: 'note_7',
      teacherId,
      studentId: 'stu_104',
      classId: class1Id,
      planId: 'plan_9a_w12',
      topicTitle: 'Haftalık Çalışma Kağıdı',
      category: 'odev',
      score: 58,
      sentiment: 'attention',
      noteText: 'Ödevin ikinci sayfası eksik; ek tekrar önerildi.',
      recordedDate: addDaysIso(today, -5),
    },
  ];

  return { classes, students, annualPlans, studentNotes };
}
