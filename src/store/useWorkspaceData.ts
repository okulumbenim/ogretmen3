import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType, testConnection } from '../firebase';
import { createSeedDataset, generateId, generateSessionCode } from '../data/seedData';
import type {
  ActivityType,
  AnnualPlanItem,
  Classroom,
  LiveResponse,
  LiveSession,
  StorageMode,
  Student,
  StudentNote,
} from '../types';

const LOCAL_STORAGE_KEY = 'derspusula_workspace_v1';
const LOCAL_LIVE_CHANNEL = 'derspusula_live_v1';

interface LocalWorkspaceState {
  classes: Classroom[];
  students: Student[];
  annualPlans: AnnualPlanItem[];
  studentNotes: StudentNote[];
  liveSessions: LiveSession[];
  liveResponses: Record<string, LiveResponse[]>;
}

function clampStr(val: string | undefined, max: number): string {
  return (val || '').trim().slice(0, max);
}

function loadLocalWorkspace(): LocalWorkspaceState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalWorkspaceState>;
      return {
        classes: Array.isArray(parsed.classes) ? parsed.classes : [],
        students: Array.isArray(parsed.students) ? parsed.students : [],
        annualPlans: Array.isArray(parsed.annualPlans) ? parsed.annualPlans : [],
        studentNotes: Array.isArray(parsed.studentNotes) ? parsed.studentNotes : [],
        liveSessions: Array.isArray(parsed.liveSessions) ? parsed.liveSessions : [],
        liveResponses: parsed.liveResponses && typeof parsed.liveResponses === 'object' ? parsed.liveResponses : {},
      };
    }
  } catch {
    // Fallback to initial seed
  }
  const seeded = createSeedDataset('local_teacher');
  const initial: LocalWorkspaceState = {
    ...seeded,
    liveSessions: [],
    liveResponses: {},
  };
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(initial));
  } catch {
    // Ignore quota errors
  }
  return initial;
}

function saveLocalWorkspace(state: LocalWorkspaceState) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function useWorkspaceData() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [mode, setMode] = useState<StorageMode>('local');
  const [cloudReady, setCloudReady] = useState(false);

  const [localState, setLocalState] = useState<LocalWorkspaceState>(() => loadLocalWorkspace());

  const [cloudClasses, setCloudClasses] = useState<Classroom[]>([]);
  const [cloudStudents, setCloudStudents] = useState<Student[]>([]);
  const [cloudPlans, setCloudPlans] = useState<AnnualPlanItem[]>([]);
  const [cloudNotes, setCloudNotes] = useState<StudentNote[]>([]);
  const [cloudLiveSessions, setCloudLiveSessions] = useState<LiveSession[]>([]);
  const [activeLiveResponses, setActiveLiveResponses] = useState<LiveResponse[]>([]);
  const [activeLiveCode, setActiveLiveCode] = useState<string | null>(null);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setMode('firebase');
        // Ensure user profile doc exists safely
        const userRef = doc(db, 'users', nextUser.uid);
        getDoc(userRef)
          .then((snap) => {
            if (!snap.exists()) {
              return setDoc(userRef, {
                uid: nextUser.uid,
                displayName: clampStr(nextUser.displayName || 'Öğretmen', 120),
                email: clampStr(nextUser.email || 'ogretmen@derspusula.app', 180),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
            return undefined;
          })
          .catch((err) => {
            console.error('Profile sync skipped:', err);
          });
      } else {
        setMode('local');
        setCloudReady(false);
      }
    });
    return unsub;
  }, []);

  // BroadcastChannel sync for local mode live sessions across tabs
  useEffect(() => {
    if (mode !== 'local' || typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(LOCAL_LIVE_CHANNEL);
    channel.onmessage = () => {
      setLocalState(loadLocalWorkspace());
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_STORAGE_KEY) {
        setLocalState(loadLocalWorkspace());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      channel.close();
      window.removeEventListener('storage', onStorage);
    };
  }, [mode]);

  const notifyLocalUpdate = useCallback((next: LocalWorkspaceState) => {
    setLocalState(next);
    saveLocalWorkspace(next);
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(LOCAL_LIVE_CHANNEL);
      channel.postMessage({ type: 'sync' });
      channel.close();
    }
  }, []);

  // Firestore listeners (strictly gated on authReady && user && mode === 'firebase')
  useEffect(() => {
    if (!authReady || !user?.uid || mode !== 'firebase') {
      return;
    }
    const uid = user.uid;
    let settledCount = 0;
    const markSettled = () => {
      settledCount += 1;
      if (settledCount >= 4) {
        setCloudReady(true);
      }
    };

    const unsubClasses = onSnapshot(
      query(collection(db, 'classes'), where('teacherId', '==', uid), limit(50)),
      (snap) => {
        setCloudClasses(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Classroom, 'id'>),
          }))
        );
        markSettled();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'classes')
    );

    const unsubStudents = onSnapshot(
      query(collection(db, 'students'), where('teacherId', '==', uid), limit(300)),
      (snap) => {
        setCloudStudents(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Student, 'id'>),
          }))
        );
        markSettled();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'students')
    );

    const unsubPlans = onSnapshot(
      query(collection(db, 'annualPlans'), where('teacherId', '==', uid), limit(300)),
      (snap) => {
        setCloudPlans(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AnnualPlanItem, 'id'>),
          }))
        );
        markSettled();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'annualPlans')
    );

    const unsubNotes = onSnapshot(
      query(collection(db, 'studentNotes'), where('teacherId', '==', uid), limit(400)),
      (snap) => {
        setCloudNotes(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<StudentNote, 'id'>),
          }))
        );
        markSettled();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'studentNotes')
    );

    const unsubSessions = onSnapshot(
      query(collection(db, 'liveSessions'), where('teacherId', '==', uid), limit(30)),
      (snap) => {
        setCloudLiveSessions(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<LiveSession, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'liveSessions')
    );

    return () => {
      unsubClasses();
      unsubStudents();
      unsubPlans();
      unsubNotes();
      unsubSessions();
    };
  }, [authReady, user?.uid, mode]);

  // Active live session responses listener
  useEffect(() => {
    if (!activeLiveCode) {
      setActiveLiveResponses([]);
      return;
    }
    if (mode === 'local') {
      setActiveLiveResponses(localState.liveResponses[activeLiveCode] || []);
      return;
    }
    if (!authReady || !user?.uid) return;

    const path = `liveSessions/${activeLiveCode}/responses`;
    const unsub = onSnapshot(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(150)),
      (snap) => {
        setActiveLiveResponses(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              sessionCode: data.sessionCode,
              studentName: data.studentName,
              studentNumber: data.studentNumber || '',
              answerText: data.answerText,
              understanding: data.understanding,
              createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
            } as LiveResponse;
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
    return unsub;
  }, [activeLiveCode, mode, authReady, user?.uid, localState.liveResponses]);

  const classes = mode === 'firebase' ? cloudClasses : localState.classes;
  const students = mode === 'firebase' ? cloudStudents : localState.students;
  const annualPlans = mode === 'firebase' ? cloudPlans : localState.annualPlans;
  const studentNotes = mode === 'firebase' ? cloudNotes : localState.studentNotes;
  const liveSessions = mode === 'firebase' ? cloudLiveSessions : localState.liveSessions;

  // --- CRUD Actions ---
  const addClassroom = useCallback(
    async (input: Omit<Classroom, 'id' | 'teacherId'>) => {
      const id = generateId('cls');
      const teacherId = mode === 'firebase' && user ? user.uid : 'local_teacher';
      const payload = {
        teacherId,
        name: clampStr(input.name, 60),
        subject: clampStr(input.subject, 100),
        gradeLevel: clampStr(input.gradeLevel, 40),
        academicYear: clampStr(input.academicYear || '2026-2027', 20),
        scheduleSummary: clampStr(input.scheduleSummary, 160),
        accentColor: input.accentColor || 'blue',
      };

      if (mode === 'local') {
        notifyLocalUpdate({
          ...localState,
          classes: [...localState.classes, { id, ...payload }],
        });
        return id;
      }

      try {
        await setDoc(doc(db, 'classes', id), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `classes/${id}`);
      }
    },
    [mode, user, localState, notifyLocalUpdate]
  );

  const deleteClassroom = useCallback(
    async (classId: string) => {
      if (mode === 'local') {
        notifyLocalUpdate({
          ...localState,
          classes: localState.classes.filter((c) => c.id !== classId),
          students: localState.students.filter((s) => s.classId !== classId),
          annualPlans: localState.annualPlans.filter((p) => p.classId !== classId),
          studentNotes: localState.studentNotes.filter((n) => n.classId !== classId),
        });
        return;
      }
      try {
        await deleteDoc(doc(db, 'classes', classId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `classes/${classId}`);
      }
    },
    [mode, localState, notifyLocalUpdate]
  );

  const addStudent = useCallback(
    async (input: Omit<Student, 'id' | 'teacherId'>) => {
      const id = generateId('stu');
      const teacherId = mode === 'firebase' && user ? user.uid : 'local_teacher';
      const payload = {
        teacherId,
        classId: input.classId,
        studentNumber: clampStr(input.studentNumber, 20),
        fullName: clampStr(input.fullName, 100),
        guardianNote: clampStr(input.guardianNote, 300),
      };

      if (mode === 'local') {
        notifyLocalUpdate({
          ...localState,
          students: [...localState.students, { id, ...payload }],
        });
        return id;
      }

      try {
        await setDoc(doc(db, 'students', id), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `students/${id}`);
      }
    },
    [mode, user, localState, notifyLocalUpdate]
  );

  const addStudentsBulk = useCallback(
    async (classId: string, entries: Array<{ studentNumber: string; fullName: string }>) => {
      const cleaned = entries
        .map((e) => ({
          studentNumber: clampStr(e.studentNumber, 20),
          fullName: clampStr(e.fullName, 100),
        }))
        .filter((e) => e.studentNumber.length >= 1 && e.fullName.length >= 2);

      if (cleaned.length === 0) return;
      const teacherId = mode === 'firebase' && user ? user.uid : 'local_teacher';

      if (mode === 'local') {
        const added: Student[] = cleaned.map((e) => ({
          id: generateId('stu'),
          teacherId,
          classId,
          studentNumber: e.studentNumber,
          fullName: e.fullName,
          guardianNote: '',
        }));
        notifyLocalUpdate({
          ...localState,
          students: [...localState.students, ...added],
        });
        return;
      }

      try {
        const batch = writeBatch(db);
        cleaned.slice(0, 50).forEach((e) => {
          const id = generateId('stu');
          batch.set(doc(db, 'students', id), {
            teacherId,
            classId,
            studentNumber: e.studentNumber,
            fullName: e.fullName,
            guardianNote: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'students');
      }
    },
    [mode, user, localState, notifyLocalUpdate]
  );

  const deleteStudent = useCallback(
    async (studentId: string) => {
      if (mode === 'local') {
        notifyLocalUpdate({
          ...localState,
          students: localState.students.filter((s) => s.id !== studentId),
          studentNotes: localState.studentNotes.filter((n) => n.studentId !== studentId),
        });
        return;
      }
      try {
        await deleteDoc(doc(db, 'students', studentId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `students/${studentId}`);
      }
    },
    [mode, localState, notifyLocalUpdate]
  );

  const upsertAnnualPlan = useCallback(
    async (input: Omit<AnnualPlanItem, 'id' | 'teacherId'> & { id?: string }) => {
      const id = input.id || generateId('plan');
      const teacherId = mode === 'firebase' && user ? user.uid : 'local_teacher';
      const payload = {
        teacherId,
        classId: input.classId,
        weekNumber: Math.min(52, Math.max(1, Math.round(input.weekNumber))),
        startDate: clampStr(input.startDate, 10),
        endDate: clampStr(input.endDate, 10),
        unitTitle: clampStr(input.unitTitle, 160),
        topicTitle: clampStr(input.topicTitle, 200),
        objectives: clampStr(input.objectives, 1500),
        teacherContent: clampStr(input.teacherContent, 15000),
        aiNotes: clampStr(input.aiNotes, 15000),
        activeContentSource: input.activeContentSource || 'teacher',
      };

      if (mode === 'local') {
        const exists = localState.annualPlans.some((p) => p.id === id);
        const updatedPlans = exists
          ? localState.annualPlans.map((p) => (p.id === id ? { id, ...payload } : p))
          : [...localState.annualPlans, { id, ...payload }];
        notifyLocalUpdate({ ...localState, annualPlans: updatedPlans });
        return id;
      }

      try {
        if (input.id) {
          await updateDoc(doc(db, 'annualPlans', id), {
            weekNumber: payload.weekNumber,
            startDate: payload.startDate,
            endDate: payload.endDate,
            unitTitle: payload.unitTitle,
            topicTitle: payload.topicTitle,
            objectives: payload.objectives,
            teacherContent: payload.teacherContent,
            aiNotes: payload.aiNotes,
            activeContentSource: payload.activeContentSource,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'annualPlans', id), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        return id;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `annualPlans/${id}`);
      }
    },
    [mode, user, localState, notifyLocalUpdate]
  );

  const deleteAnnualPlan = useCallback(
    async (planId: string) => {
      if (mode === 'local') {
        notifyLocalUpdate({
          ...localState,
          annualPlans: localState.annualPlans.filter((p) => p.id !== planId),
        });
        return;
      }
      try {
        await deleteDoc(doc(db, 'annualPlans', planId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `annualPlans/${planId}`);
      }
    },
    [mode, localState, notifyLocalUpdate]
  );

  const addStudentNote = useCallback(
    async (input: Omit<StudentNote, 'id' | 'teacherId'>) => {
      const id = generateId('note');
      const teacherId = mode === 'firebase' && user ? user.uid : 'local_teacher';
      const numericScore = Number.isFinite(input.score) ? Math.min(100, Math.max(-1, Math.round(input.score))) : -1;
      const payload = {
        teacherId,
        studentId: input.studentId,
        classId: input.classId,
        planId: clampStr(input.planId, 128),
        topicTitle: clampStr(input.topicTitle, 200),
        category: input.category,
        score: numericScore,
        sentiment: input.sentiment,
        noteText: clampStr(input.noteText, 1000),
        recordedDate: clampStr(input.recordedDate, 10),
      };

      if (mode === 'local') {
        notifyLocalUpdate({
          ...localState,
          studentNotes: [{ id, ...payload }, ...localState.studentNotes],
        });
        return id;
      }

      try {
        await setDoc(doc(db, 'studentNotes', id), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `studentNotes/${id}`);
      }
    },
    [mode, user, localState, notifyLocalUpdate]
  );

  const deleteStudentNote = useCallback(
    async (noteId: string) => {
      if (mode === 'local') {
        notifyLocalUpdate({
          ...localState,
          studentNotes: localState.studentNotes.filter((n) => n.id !== noteId),
        });
        return;
      }
      try {
        await deleteDoc(doc(db, 'studentNotes', noteId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `studentNotes/${noteId}`);
      }
    },
    [mode, localState, notifyLocalUpdate]
  );

  const createLiveSession = useCallback(
    async (input: {
      classId: string;
      className: string;
      topicTitle: string;
      activityType: ActivityType;
      promptText: string;
      lessonContent?: string;
      options: string[];
    }) => {
      const sessionCode = generateSessionCode();
      const teacherId = mode === 'firebase' && user ? user.uid : 'local_teacher';
      const cleanedOptions = input.options.map((o) => clampStr(o, 120)).filter(Boolean).slice(0, 6);

      const sessionData: LiveSession = {
        id: sessionCode,
        teacherId,
        classId: input.classId,
        className: clampStr(input.className, 60),
        sessionCode,
        topicTitle: clampStr(input.topicTitle, 200),
        activityType: input.activityType,
        promptText: clampStr(input.promptText, 600),
        lessonContent: clampStr(input.lessonContent, 12000),
        options: cleanedOptions,
        status: 'active',
      };

      setActiveLiveCode(sessionCode);

      if (mode === 'local') {
        notifyLocalUpdate({
          ...localState,
          liveSessions: [sessionData, ...localState.liveSessions],
          liveResponses: { ...localState.liveResponses, [sessionCode]: [] },
        });
        return sessionData;
      }

      try {
        await setDoc(doc(db, 'liveSessions', sessionCode), {
          teacherId: sessionData.teacherId,
          classId: sessionData.classId,
          className: sessionData.className,
          sessionCode: sessionData.sessionCode,
          topicTitle: sessionData.topicTitle,
          activityType: sessionData.activityType,
          promptText: sessionData.promptText,
          lessonContent: sessionData.lessonContent || '',
          options: sessionData.options,
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return sessionData;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `liveSessions/${sessionCode}`);
      }
    },
    [mode, user, localState, notifyLocalUpdate]
  );

  const endLiveSession = useCallback(
    async (sessionCode: string) => {
      if (mode === 'local') {
        notifyLocalUpdate({
          ...localState,
          liveSessions: localState.liveSessions.map((s) =>
            s.sessionCode === sessionCode ? { ...s, status: 'ended' } : s
          ),
        });
        return;
      }
      try {
        await updateDoc(doc(db, 'liveSessions', sessionCode), {
          status: 'ended',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `liveSessions/${sessionCode}`);
      }
    },
    [mode, localState, notifyLocalUpdate]
  );

  // Student-facing public lookup & response submit (works across devices via Firestore!)
  const fetchLiveSessionByCode = useCallback(
    async (rawCode: string): Promise<LiveSession | null> => {
      const code = rawCode.trim().toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(code)) return null;

      // Always try Firestore first so QR links work even when student phone is not signed in
      try {
        const snap = await getDoc(doc(db, 'liveSessions', code));
        if (snap.exists()) {
          const data = snap.data();
          return {
            id: snap.id,
            teacherId: data.teacherId,
            classId: data.classId,
            className: data.className,
            sessionCode: data.sessionCode,
            topicTitle: data.topicTitle,
            activityType: data.activityType,
            promptText: data.promptText,
            lessonContent: data.lessonContent || '',
            options: Array.isArray(data.options) ? data.options : [],
            status: data.status,
          };
        }
      } catch (err) {
        console.warn('Firestore session lookup fallback to local:', err);
      }

      const localFound = loadLocalWorkspace().liveSessions.find((s) => s.sessionCode === code);
      return localFound || null;
    },
    []
  );

  const submitLiveResponse = useCallback(
    async (input: {
      sessionCode: string;
      studentName: string;
      studentNumber?: string;
      answerText: string;
      understanding: LiveResponse['understanding'];
    }) => {
      const code = input.sessionCode.trim().toUpperCase();
      const responseId = generateId('resp');
      const payload = {
        sessionCode: code,
        studentName: clampStr(input.studentName, 80),
        studentNumber: clampStr(input.studentNumber, 20),
        answerText: clampStr(input.answerText, 800),
        understanding: input.understanding,
      };

      // Check if session exists in Firestore first
      try {
        const sessionSnap = await getDoc(doc(db, 'liveSessions', code));
        if (sessionSnap.exists()) {
          await setDoc(doc(db, `liveSessions/${code}/responses`, responseId), {
            ...payload,
            createdAt: serverTimestamp(),
          });
          return;
        }
      } catch (err) {
        console.warn('Firestore response submit check:', err);
      }

      // Local fallback (same-browser preview / GitHub Pages offline test)
      const latest = loadLocalWorkspace();
      const existingList = latest.liveResponses[code] || [];
      const next: LocalWorkspaceState = {
        ...latest,
        liveResponses: {
          ...latest.liveResponses,
          [code]: [
            {
              id: responseId,
              ...payload,
              createdAtMs: Date.now(),
            },
            ...existingList,
          ],
        },
      };
      notifyLocalUpdate(next);
    },
    [notifyLocalUpdate]
  );

  // Guarded explicit seed action (<= 10 writes or small batch on user click)
  const seedSampleData = useCallback(async () => {
    const teacherId = mode === 'firebase' && user ? user.uid : 'local_teacher';
    const seed = createSeedDataset(teacherId);

    if (mode === 'local') {
      notifyLocalUpdate({
        ...seed,
        liveSessions: localState.liveSessions,
        liveResponses: localState.liveResponses,
      });
      return;
    }

    try {
      const batch = writeBatch(db);
      seed.classes.forEach((c) => {
        const { id, ...rest } = c;
        batch.set(doc(db, 'classes', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      seed.students.forEach((s) => {
        const { id, ...rest } = s;
        batch.set(doc(db, 'students', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      seed.annualPlans.forEach((p) => {
        const { id, ...rest } = p;
        batch.set(doc(db, 'annualPlans', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      seed.studentNotes.forEach((n) => {
        const { id, ...rest } = n;
        batch.set(doc(db, 'studentNotes', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'seedSampleData');
    }
  }, [mode, user, localState, notifyLocalUpdate]);

  const exportBackupJson = useCallback(() => {
    const data = {
      exportedAt: new Date().toISOString(),
      classes,
      students,
      annualPlans,
      studentNotes,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `derspusula-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [classes, students, annualPlans, studentNotes]);

  return {
    authReady,
    user,
    mode,
    cloudReady,
    classes,
    students,
    annualPlans,
    studentNotes,
    liveSessions,
    activeLiveCode,
    setActiveLiveCode,
    activeLiveResponses,
    addClassroom,
    deleteClassroom,
    addStudent,
    addStudentsBulk,
    deleteStudent,
    upsertAnnualPlan,
    deleteAnnualPlan,
    addStudentNote,
    deleteStudentNote,
    createLiveSession,
    endLiveSession,
    fetchLiveSessionByCode,
    submitLiveResponse,
    seedSampleData,
    exportBackupJson,
  };
}
