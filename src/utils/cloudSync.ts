import type { Exam, WeeklyCapacityMap } from './studyPlanner';
import type { StudySessionRecord } from './sessionAnalytics';

export const VALID_EXAM_COLORS = new Set([
  'blue',
  'emerald',
  'amber',
  'rose',
  'indigo',
  'teal',
]);

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function sanitizeFirestoreDocId(raw: string): string {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : `id-${Date.now()}`;
}

export function clampCloudString(val: string | undefined | null, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

export function sanitizeIsoDateForCloud(raw: string | undefined, fallbackDate: string): string {
  const trimmed = (raw || '').trim().slice(0, 10);
  if (ISO_DATE_RE.test(trimmed)) return trimmed;
  if (ISO_DATE_RE.test(fallbackDate)) return fallbackDate;
  return new Date().toISOString().slice(0, 10);
}

export function sanitizeOptionalIsoDateForCloud(raw: string | undefined): string {
  const trimmed = (raw || '').trim().slice(0, 10);
  return ISO_DATE_RE.test(trimmed) ? trimmed : '';
}

export function sanitizeWeeklyCapacityForCloud(
  map?: WeeklyCapacityMap
): Record<string, number> {
  const out: Record<string, number> = {};
  for (let d = 0; d <= 6; d++) {
    const val = map?.[d];
    out[String(d)] = val === 0 || val === 0.5 || val === 1 ? val : 1;
  }
  return out;
}

export interface SanitizedCloudExamPayload {
  title: string;
  professor: string;
  cfu: number;
  color: Exam['color'];
  studyMode: 'medicina' | 'ingegneria';
  startDate: string;
  examDate: string;
  oralExamDate: string;
  totalPages: number;
  repetitions: number;
  totalExercises: number;
  totalPastPapers: number;
  bufferDays: number;
  chapters: NonNullable<Exam['chapters']>;
  milestones: NonNullable<Exam['milestones']>;
  mockExams: NonNullable<Exam['mockExams']>;
  writtenExamDurationMinutes: number;
  exerciseTypes: NonNullable<Exam['exerciseTypes']>;
  partials: NonNullable<Exam['partials']>;
  targetGrade: number;
  theoremProofs: NonNullable<Exam['theoremProofs']>;
  isBlockingPrerequisite: boolean;
  unlocksExams: string;
  dailyLogs: Exam['dailyLogs'];
  notes: Exam['notes'];
}

/**
 * Rimuove ricorsivamente tutte le proprietà `undefined` da oggetti e array,
 * perché Firestore rifiuta qualsiasi payload contenente `undefined`
 * (es. `dailyLogs[date].note: undefined`).
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

/**
 * Normalizza e garantisce che ogni campo di Exam rispetti al 100%
 * i vincoli e i limiti volumetrici dichiarati in firestore.rules,
 * eliminando qualsiasi valore `undefined` rifiutato da Firestore.
 */
export function sanitizeExamForCloud(
  exam: Exam,
  fallbackDate: string
): SanitizedCloudExamPayload {
  const rawDailyLogs =
    exam.dailyLogs && typeof exam.dailyLogs === 'object' && !Array.isArray(exam.dailyLogs)
      ? exam.dailyLogs
      : {};

  return stripUndefinedDeep({
    title: clampCloudString(exam.title, 160) || 'Esame',
    professor: clampCloudString(exam.professor, 120),
    cfu: Math.min(30, Math.max(1, Math.round(Number(exam.cfu) || 6))),
    color: VALID_EXAM_COLORS.has(exam.color) ? exam.color : 'blue',
    studyMode: exam.studyMode === 'ingegneria' ? 'ingegneria' : 'medicina',
    startDate: sanitizeIsoDateForCloud(exam.startDate, fallbackDate),
    examDate: sanitizeIsoDateForCloud(exam.examDate, fallbackDate),
    oralExamDate: sanitizeOptionalIsoDateForCloud(exam.oralExamDate),
    totalPages: Math.min(20000, Math.max(1, Math.round(Number(exam.totalPages) || 1))),
    repetitions: Math.min(20, Math.max(1, Math.round(Number(exam.repetitions) || 1))),
    totalExercises: Math.min(5000, Math.max(0, Math.round(Number(exam.totalExercises) || 0))),
    totalPastPapers: Math.min(500, Math.max(0, Math.round(Number(exam.totalPastPapers) || 0))),
    bufferDays: Math.min(14, Math.max(0, Math.round(Number(exam.bufferDays) || 0))),
    chapters: Array.isArray(exam.chapters) ? exam.chapters.slice(0, 100) : [],
    milestones: Array.isArray(exam.milestones) ? exam.milestones.slice(0, 100) : [],
    mockExams: Array.isArray(exam.mockExams) ? exam.mockExams.slice(0, 100) : [],
    writtenExamDurationMinutes: Math.min(
      360,
      Math.max(30, Math.round(Number(exam.writtenExamDurationMinutes) || 120))
    ),
    exerciseTypes: Array.isArray(exam.exerciseTypes) ? exam.exerciseTypes.slice(0, 60) : [],
    partials: Array.isArray(exam.partials) ? exam.partials.slice(0, 20) : [],
    targetGrade: Math.min(30, Math.max(18, Math.round(Number(exam.targetGrade) || 26))),
    theoremProofs: Array.isArray(exam.theoremProofs) ? exam.theoremProofs.slice(0, 100) : [],
    isBlockingPrerequisite: Boolean(exam.isBlockingPrerequisite),
    unlocksExams: clampCloudString(exam.unlocksExams, 200),
    dailyLogs: rawDailyLogs,
    notes: Array.isArray(exam.notes) ? exam.notes.slice(0, 200) : [],
  });
}

export interface SanitizedCloudSessionPayload {
  examId: string;
  examTitle: string;
  date: string;
  startedAt: string;
  durationMinutes: number;
  pagesCompleted: number;
  exercisesCompleted?: number;
  mockScore?: number;
  topicsStudied: string;
  mode: string;
}

/**
 * Normalizza StudySessionRecord affinché rispetti sempre firestore.rules.
 */
export function sanitizeSessionForCloud(
  session: StudySessionRecord,
  fallbackDate: string
): SanitizedCloudSessionPayload {
  const payload: SanitizedCloudSessionPayload = {
    examId: sanitizeFirestoreDocId(session.examId),
    examTitle: clampCloudString(session.examTitle, 160) || 'Esame',
    date: sanitizeIsoDateForCloud(session.date, fallbackDate),
    startedAt: clampCloudString(session.startedAt, 40) || '09:00',
    durationMinutes: Math.min(
      1440,
      Math.max(1, Math.round(Number(session.durationMinutes) || 1))
    ),
    pagesCompleted: Math.min(
      2000,
      Math.max(0, Math.round(Number(session.pagesCompleted) || 0))
    ),
    topicsStudied: clampCloudString(session.topicsStudied, 500),
    mode: clampCloudString(session.mode, 60) || 'Pomodoro 25m',
  };

  if (typeof session.exercisesCompleted === 'number' && Number.isFinite(session.exercisesCompleted)) {
    payload.exercisesCompleted = Math.min(
      500,
      Math.max(0, Math.round(session.exercisesCompleted))
    );
  }
  if (typeof session.mockScore === 'number' && Number.isFinite(session.mockScore)) {
    payload.mockScore = Math.min(31, Math.max(0, Math.round(session.mockScore)));
  }

  return stripUndefinedDeep(payload);
}

/**
 * Calcola quali esami e sessioni locali vanno importati nel Cloud senza duplicare
 * quelli già presenti nell'account Cloud dell'utente.
 */
export function computeLocalToCloudMigrationPlan(params: {
  localExams: Exam[];
  localSessions: StudySessionRecord[];
  existingCloudExamIds: Set<string>;
  existingCloudSessionIds: Set<string>;
}): {
  examsToCreate: Exam[];
  examsToUpdate: Exam[];
  sessionsToCreate: StudySessionRecord[];
  skippedSessionCount: number;
} {
  const examsToCreate: Exam[] = [];
  const examsToUpdate: Exam[] = [];

  for (const ex of params.localExams) {
    const safeId = sanitizeFirestoreDocId(ex.id);
    if (params.existingCloudExamIds.has(safeId) || params.existingCloudExamIds.has(ex.id)) {
      examsToUpdate.push(ex);
    } else {
      examsToCreate.push(ex);
    }
  }

  const sessionsToCreate: StudySessionRecord[] = [];
  let skippedSessionCount = 0;
  for (const s of params.localSessions.slice(0, 100)) {
    const safeId = sanitizeFirestoreDocId(s.id);
    if (params.existingCloudSessionIds.has(safeId) || params.existingCloudSessionIds.has(s.id)) {
      skippedSessionCount += 1;
    } else {
      sessionsToCreate.push(s);
    }
  }

  return {
    examsToCreate,
    examsToUpdate,
    sessionsToCreate,
    skippedSessionCount,
  };
}

/**
 * Restituisce un messaggio italiano chiaro e azionabile per gli errori di accesso Google.
 */
export function formatFirebaseAuthErrorItalian(
  error: unknown,
  currentHostname?: string
): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';

  if (code === 'auth/popup-blocked') {
    return 'Il browser ha bloccato la finestra di accesso Google. Consenti i popup per questo sito e riprova.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Accesso con Google annullato prima del completamento. Riprova quando sei pronto.';
  }
  if (code === 'auth/unauthorized-domain') {
    const host =
      currentHostname ??
      (typeof window !== 'undefined' ? window.location.hostname : '');
    if (host) {
      return `Dominio "${host}" non ancora autorizzato su Firebase Authentication. Aggiungi "${host}" in Firebase Console → Authentication → Impostazioni → Domini autorizzati e riprova.`;
    }
    return 'Dominio non autorizzato su Firebase Authentication. Aggiungi l’URL dell’app in Firebase Console → Authentication → Impostazioni → Domini autorizzati.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Connessione di rete assente o instabile. Verifica internet e riprova l’accesso con Google.';
  }
  return 'Impossibile completare l’accesso con Google in questo momento. Riprova tra qualche secondo.';
}
