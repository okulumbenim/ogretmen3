export type AccentColor = 'blue' | 'emerald' | 'amber' | 'slate';

export type NoteCategory = 'katilim' | 'sinav' | 'performans' | 'odev' | 'gozlem';

export type NoteSentiment = 'positive' | 'neutral' | 'attention';

export type ContentSource = 'ai' | 'teacher';

export type ActivityType = 'question' | 'poll' | 'checkin';

export type UnderstandingLevel = 'understood' | 'question' | 'needs_help';

export type AppView = 'today' | 'plans' | 'classes' | 'student' | 'live' | 'join';

export type StorageMode = 'firebase' | 'local';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  schoolName?: string;
  subject?: string;
}

export interface Classroom {
  id: string;
  teacherId: string;
  name: string;
  subject: string;
  gradeLevel: string;
  academicYear: string;
  scheduleSummary?: string;
  accentColor: AccentColor;
}

export interface Student {
  id: string;
  teacherId: string;
  classId: string;
  studentNumber: string;
  fullName: string;
  guardianNote?: string;
}

export interface AnnualPlanItem {
  id: string;
  teacherId: string;
  classId: string;
  weekNumber: number;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  unitTitle: string;
  topicTitle: string;
  objectives?: string;
  teacherContent?: string;
  aiNotes?: string;
  activeContentSource: ContentSource;
}

export interface StudentNote {
  id: string;
  teacherId: string;
  studentId: string;
  classId: string;
  planId?: string;
  topicTitle?: string;
  category: NoteCategory;
  score: number; // 0..100 or -1 for qualitative observation only
  sentiment: NoteSentiment;
  noteText: string;
  recordedDate: string; // YYYY-MM-DD
}

export interface LiveSession {
  id: string; // equals sessionCode
  teacherId: string;
  classId: string;
  className: string;
  sessionCode: string;
  topicTitle: string;
  activityType: ActivityType;
  promptText: string;
  lessonContent?: string;
  options: string[];
  status: 'active' | 'ended';
}

export interface LiveResponse {
  id: string;
  sessionCode: string;
  studentName: string;
  studentNumber?: string;
  answerText: string;
  understanding: UnderstandingLevel;
  createdAtMs: number;
}
