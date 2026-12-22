import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  browserLocalPersistence,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  limit,
  orderBy,
  onSnapshot,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { Exam, WeeklyCapacityMap } from './utils/studyPlanner';
import {
  type StudySessionRecord,
  generateFriendCode,
} from './utils/sessionAnalytics';
import {
  type FriendshipRecord,
  buildDeterministicFriendshipId,
} from './utils/friendships';
import type {
  StudyRoom,
  StudyRoomMessage,
  StudyRoomParticipant,
} from './utils/studyRooms';
import {
  sanitizeExamForCloud,
  sanitizeSessionForCloud,
  sanitizeWeeklyCapacityForCloud,
  stripUndefinedDeep,
} from './utils/cloudSync';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
void setPersistence(auth, browserLocalPersistence).catch(() => {});
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface CloudUserProfile {
  firstName: string;
  lastName: string;
  degreeCourse: string;
  email: string;
  friendCode?: string;
  weeklyCapacity?: WeeklyCapacityMap;
}

export interface FriendCodeLookupResult {
  ownerId: string;
  firstName: string;
  lastName: string;
  degreeCourse: string;
  friendCode: string;
}

export interface SharedFriendPlanData {
  ownerId: string;
  firstName: string;
  lastName: string;
  degreeCourse: string;
  weeklyCapacity?: WeeklyCapacityMap;
  exams: Exam[];
}

const VALID_COLORS = new Set(['blue', 'emerald', 'amber', 'rose', 'indigo', 'teal']);

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : `id-${Date.now()}`;
}

function sanitizeFriendCode(raw: string): string {
  return (raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9\-]/g, '')
    .slice(0, 24);
}

function clampString(val: string, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

function parseWeeklyCapacity(raw: unknown): WeeklyCapacityMap | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: WeeklyCapacityMap = {};
  for (let d = 0; d <= 6; d++) {
    const val = (raw as Record<string, unknown>)[String(d)];
    if (val === 0 || val === 0.5 || val === 1) {
      out[d] = val;
    } else {
      out[d] = 1;
    }
  }
  return out;
}

export async function loadCloudAccountData(uid: string): Promise<{
  profile: CloudUserProfile | null;
  exams: Exam[];
  sessions: StudySessionRecord[];
}> {
  const userPath = `users/${uid}`;
  let profile: CloudUserProfile | null = null;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      const data = snap.data();
      const firstName = String(data.firstName || '');
      profile = {
        firstName,
        lastName: String(data.lastName || ''),
        degreeCourse: String(data.degreeCourse || ''),
        email: String(data.email || ''),
        friendCode:
          typeof data.friendCode === 'string' && data.friendCode.length >= 4
            ? data.friendCode
            : generateFriendCode(firstName, uid),
        weeklyCapacity: parseWeeklyCapacity(data.weeklyCapacity),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!profile) {
    return { profile: null, exams: [], sessions: [] };
  }

  const examsPath = `users/${uid}/exams`;
  const exams: Exam[] = [];
  try {
    const examsQuery = query(
      collection(db, examsPath),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(examsQuery);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      exams.push({
        id: docSnap.id,
        title: String(d.title || ''),
        professor: String(d.professor || ''),
        cfu: Number(d.cfu || 6),
        color: VALID_COLORS.has(String(d.color)) ? (d.color as Exam['color']) : 'blue',
        studyMode: d.studyMode === 'ingegneria' ? 'ingegneria' : 'medicina',
        startDate: String(d.startDate || ''),
        examDate: String(d.examDate || ''),
        oralExamDate: typeof d.oralExamDate === 'string' && d.oralExamDate.length === 10 ? d.oralExamDate : undefined,
        totalPages: Number(d.totalPages || 100),
        repetitions: Number(d.repetitions || 1),
        totalExercises: Number(d.totalExercises || 0),
        totalPastPapers: Number(d.totalPastPapers || 0),
        bufferDays: Number(d.bufferDays || 0),
        chapters: Array.isArray(d.chapters) ? (d.chapters as Exam['chapters']) : [],
        milestones: Array.isArray(d.milestones) ? (d.milestones as Exam['milestones']) : [],
        mockExams: Array.isArray(d.mockExams) ? (d.mockExams as Exam['mockExams']) : [],
        writtenExamDurationMinutes:
          typeof d.writtenExamDurationMinutes === 'number'
            ? Number(d.writtenExamDurationMinutes)
            : undefined,
        exerciseTypes: Array.isArray(d.exerciseTypes)
          ? (d.exerciseTypes as Exam['exerciseTypes'])
          : [],
        partials: Array.isArray(d.partials) ? (d.partials as Exam['partials']) : [],
        targetGrade: typeof d.targetGrade === 'number' ? Number(d.targetGrade) : undefined,
        theoremProofs: Array.isArray(d.theoremProofs)
          ? (d.theoremProofs as Exam['theoremProofs'])
          : [],
        isBlockingPrerequisite: Boolean(d.isBlockingPrerequisite),
        unlocksExams: typeof d.unlocksExams === 'string' ? d.unlocksExams : '',
        dailyLogs: (d.dailyLogs as Exam['dailyLogs']) || {},
        notes: Array.isArray(d.notes) ? (d.notes as Exam['notes']) : [],
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, examsPath);
  }

  const sessionsPath = `users/${uid}/sessions`;
  const sessions: StudySessionRecord[] = [];
  try {
    const sessionsQuery = query(
      collection(db, sessionsPath),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(sessionsQuery);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      sessions.push({
        id: docSnap.id,
        examId: String(d.examId || ''),
        examTitle: String(d.examTitle || ''),
        date: String(d.date || ''),
        startedAt: String(d.startedAt || '09:00'),
        durationMinutes: Number(d.durationMinutes || 25),
        pagesCompleted: Number(d.pagesCompleted || 0),
        exercisesCompleted:
          typeof d.exercisesCompleted === 'number' ? Number(d.exercisesCompleted) : undefined,
        mockScore: typeof d.mockScore === 'number' ? Number(d.mockScore) : undefined,
        topicsStudied: String(d.topicsStudied || ''),
        mode: String(d.mode || 'Pomodoro 25m'),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, sessionsPath);
  }

  sessions.sort((a, b) =>
    `${b.date}T${b.startedAt}`.localeCompare(`${a.date}T${a.startedAt}`)
  );

  return { profile, exams, sessions };
}

function parseExamDoc(docId: string, d: Record<string, unknown>): Exam {
  return {
    id: docId,
    title: String(d.title || ''),
    professor: String(d.professor || ''),
    cfu: Number(d.cfu || 6),
    color: VALID_COLORS.has(String(d.color)) ? (d.color as Exam['color']) : 'blue',
    studyMode: d.studyMode === 'ingegneria' ? 'ingegneria' : 'medicina',
    startDate: String(d.startDate || ''),
    examDate: String(d.examDate || ''),
    oralExamDate:
      typeof d.oralExamDate === 'string' && d.oralExamDate.length === 10
        ? d.oralExamDate
        : undefined,
    totalPages: Number(d.totalPages || 100),
    repetitions: Number(d.repetitions || 1),
    totalExercises: Number(d.totalExercises || 0),
    totalPastPapers: Number(d.totalPastPapers || 0),
    bufferDays: Number(d.bufferDays || 0),
    chapters: Array.isArray(d.chapters) ? (d.chapters as Exam['chapters']) : [],
    milestones: Array.isArray(d.milestones) ? (d.milestones as Exam['milestones']) : [],
    mockExams: Array.isArray(d.mockExams) ? (d.mockExams as Exam['mockExams']) : [],
    writtenExamDurationMinutes:
      typeof d.writtenExamDurationMinutes === 'number'
        ? Number(d.writtenExamDurationMinutes)
        : undefined,
    exerciseTypes: Array.isArray(d.exerciseTypes)
      ? (d.exerciseTypes as Exam['exerciseTypes'])
      : [],
    partials: Array.isArray(d.partials) ? (d.partials as Exam['partials']) : [],
    targetGrade: typeof d.targetGrade === 'number' ? Number(d.targetGrade) : undefined,
    theoremProofs: Array.isArray(d.theoremProofs)
      ? (d.theoremProofs as Exam['theoremProofs'])
      : [],
    isBlockingPrerequisite: Boolean(d.isBlockingPrerequisite),
    unlocksExams: typeof d.unlocksExams === 'string' ? d.unlocksExams : '',
    dailyLogs: (d.dailyLogs as Exam['dailyLogs']) || {},
    notes: Array.isArray(d.notes) ? (d.notes as Exam['notes']) : [],
  };
}

function parseSessionDoc(docId: string, d: Record<string, unknown>): StudySessionRecord {
  return {
    id: docId,
    examId: String(d.examId || ''),
    examTitle: String(d.examTitle || ''),
    date: String(d.date || ''),
    startedAt: String(d.startedAt || '09:00'),
    durationMinutes: Number(d.durationMinutes || 25),
    pagesCompleted: Number(d.pagesCompleted || 0),
    exercisesCompleted:
      typeof d.exercisesCompleted === 'number' ? Number(d.exercisesCompleted) : undefined,
    mockScore: typeof d.mockScore === 'number' ? Number(d.mockScore) : undefined,
    topicsStudied: String(d.topicsStudied || ''),
    mode: String(d.mode || 'Pomodoro 25m'),
  };
}

function isFirestoreCode(error: unknown, targetCode: string): boolean {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code?: unknown }).code || '').includes(targetCode);
  }
  return error instanceof Error && error.message.toLowerCase().includes(targetCode);
}

export function subscribeCloudUserProfile(
  uid: string,
  onProfile: (profile: CloudUserProfile | null) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onProfile(null);
        return;
      }
      const data = snap.data();
      const firstName = String(data.firstName || '');
      onProfile({
        firstName,
        lastName: String(data.lastName || ''),
        degreeCourse: String(data.degreeCourse || ''),
        email: String(data.email || ''),
        friendCode:
          typeof data.friendCode === 'string' && data.friendCode.length >= 4
            ? data.friendCode
            : generateFriendCode(firstName, uid),
        weeklyCapacity: parseWeeklyCapacity(data.weeklyCapacity),
      });
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export function subscribeCloudExams(
  uid: string,
  onExams: (exams: Exam[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `users/${uid}/exams`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items: Exam[] = [];
      snap.forEach((docSnap) => {
        items.push(parseExamDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      items.sort((a, b) => a.examDate.localeCompare(b.examDate));
      onExams(items);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export function subscribeCloudSessions(
  uid: string,
  onSessions: (sessions: StudySessionRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `users/${uid}/sessions`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const items: StudySessionRecord[] = [];
      snap.forEach((docSnap) => {
        items.push(parseSessionDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      items.sort((a, b) =>
        `${b.date}T${b.startedAt}`.localeCompare(`${a.date}T${a.startedAt}`)
      );
      onSessions(items);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export function subscribeCloudFriendships(
  uid: string,
  onFriendships: (friendships: FriendshipRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'friendships';
  const q = query(
    collection(db, path),
    where('userIds', 'array-contains', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: FriendshipRecord[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const ids =
          Array.isArray(d.userIds) && d.userIds.length === 2
            ? ([String(d.userIds[0]), String(d.userIds[1])] as [string, string])
            : ([String(d.requesterId || ''), String(d.recipientId || '')] as [string, string]);
        items.push({
          id: docSnap.id,
          userIds: ids,
          requesterId: String(d.requesterId || ''),
          recipientId: String(d.recipientId || ''),
          requesterName: String(d.requesterName || ''),
          requesterDegree: String(d.requesterDegree || ''),
          recipientName: String(d.recipientName || ''),
          recipientDegree: String(d.recipientDegree || ''),
          status: (d.status as FriendshipRecord['status']) || 'pending',
          createdAt: new Date().toISOString().slice(0, 10),
          source: 'cloud',
        });
      });
      onFriendships(items);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export async function saveCloudProfile(
  uid: string,
  profile: CloudUserProfile,
  existsAlready: boolean
): Promise<string> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const firstName = clampString(profile.firstName, 80) || 'Studente';
  const lastName = clampString(profile.lastName, 80) || 'Universitario';
  const degreeCourse = clampString(profile.degreeCourse, 120) || 'Medicina e Chirurgia';
  const email = clampString(profile.email, 160);
  const friendCode =
    sanitizeFriendCode(profile.friendCode || '') ||
    generateFriendCode(firstName, uid);
  const weeklyCapacity = sanitizeWeeklyCapacityForCloud(profile.weeklyCapacity);

  const mutableFields = {
    firstName,
    lastName,
    degreeCourse,
    email,
    friendCode,
    weeklyCapacity,
    updatedAt: serverTimestamp(),
  };

  try {
    if (existsAlready) {
      try {
        await updateDoc(ref, mutableFields);
      } catch (err) {
        if (isFirestoreCode(err, 'not-found')) {
          await setDoc(ref, {
            ownerId: uid,
            ...mutableFields,
            createdAt: serverTimestamp(),
          });
        } else {
          throw err;
        }
      }
    } else {
      try {
        await setDoc(ref, {
          ownerId: uid,
          ...mutableFields,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        if (isFirestoreCode(err, 'permission-denied')) {
          await updateDoc(ref, mutableFields);
        } else {
          throw err;
        }
      }
    }

    // Aggiorna anche il profilo pubblico privo di PII (/publicProfiles/{uid}) e l'indice Codice Amico
    // senza bloccare mai il salvataggio principale del profilo/esami in caso di collisione indice.
    try {
      await setDoc(doc(db, 'publicProfiles', uid), {
        ownerId: uid,
        firstName,
        lastName,
        degreeCourse,
        friendCode,
        weeklyCapacity,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non bloccare il salvataggio profilo principale
    }

    try {
      await setDoc(doc(db, 'friendCodes', friendCode), {
        ownerId: uid,
        firstName,
        lastName,
        degreeCourse,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non bloccare il salvataggio profilo principale
    }

    return friendCode;
  } catch (error) {
    handleFirestoreError(
      error,
      existsAlready ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function saveCloudExam(
  uid: string,
  exam: Exam,
  existsAlready: boolean
): Promise<void> {
  const safeExamId = sanitizeId(exam.id);
  const path = `users/${uid}/exams/${safeExamId}`;
  const ref = doc(db, 'users', uid, 'exams', safeExamId);
  const fallbackDate = new Date().toISOString().slice(0, 10);
  const sanitized = sanitizeExamForCloud(exam, fallbackDate);

  const mutablePayload = {
    ...sanitized,
    updatedAt: serverTimestamp(),
  };

  try {
    if (existsAlready) {
      try {
        await updateDoc(ref, mutablePayload);
      } catch (err) {
        if (isFirestoreCode(err, 'not-found')) {
          await setDoc(ref, {
            ownerId: uid,
            ...mutablePayload,
            createdAt: serverTimestamp(),
          });
        } else {
          throw err;
        }
      }
    } else {
      try {
        await setDoc(ref, {
          ownerId: uid,
          ...mutablePayload,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        if (isFirestoreCode(err, 'permission-denied')) {
          await updateDoc(ref, mutablePayload);
        } else {
          throw err;
        }
      }
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existsAlready ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function deleteCloudExam(uid: string, examId: string): Promise<void> {
  const safeExamId = sanitizeId(examId);
  const path = `users/${uid}/exams/${safeExamId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'exams', safeExamId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudSession(
  uid: string,
  session: StudySessionRecord,
  existsAlready = false
): Promise<void> {
  const safeSessionId = sanitizeId(session.id);
  const path = `users/${uid}/sessions/${safeSessionId}`;
  const ref = doc(db, 'users', uid, 'sessions', safeSessionId);
  const fallbackDate = new Date().toISOString().slice(0, 10);
  const sanitized = sanitizeSessionForCloud(session, fallbackDate);

  const createPayload: Record<string, unknown> = {
    ownerId: uid,
    examId: sanitized.examId,
    examTitle: sanitized.examTitle,
    date: sanitized.date,
    startedAt: sanitized.startedAt,
    durationMinutes: sanitized.durationMinutes,
    pagesCompleted: sanitized.pagesCompleted,
    topicsStudied: sanitized.topicsStudied,
    mode: sanitized.mode,
    createdAt: serverTimestamp(),
  };
  if (typeof sanitized.exercisesCompleted === 'number') {
    createPayload.exercisesCompleted = sanitized.exercisesCompleted;
  }
  if (typeof sanitized.mockScore === 'number') {
    createPayload.mockScore = sanitized.mockScore;
  }

  const updatePayload = {
    topicsStudied: sanitized.topicsStudied,
    pagesCompleted: sanitized.pagesCompleted,
    durationMinutes: sanitized.durationMinutes,
  };

  try {
    if (existsAlready) {
      try {
        await updateDoc(ref, updatePayload);
      } catch (err) {
        if (isFirestoreCode(err, 'not-found')) {
          await setDoc(ref, createPayload);
        } else {
          throw err;
        }
      }
    } else {
      try {
        await setDoc(ref, createPayload);
      } catch (err) {
        if (isFirestoreCode(err, 'permission-denied')) {
          await updateDoc(ref, updatePayload);
        } else {
          throw err;
        }
      }
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existsAlready ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function updateCloudSessionTopics(
  uid: string,
  sessionId: string,
  topicsStudied: string
): Promise<void> {
  const safeSessionId = sanitizeId(sessionId);
  const path = `users/${uid}/sessions/${safeSessionId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'sessions', safeSessionId), {
      topicsStudied: clampString(topicsStudied, 500),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudSession(uid: string, sessionId: string): Promise<void> {
  const safeSessionId = sanitizeId(sessionId);
  const path = `users/${uid}/sessions/${safeSessionId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'sessions', safeSessionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Amicizie Cloud & Condivisione Piano di Studio ---

export async function lookupCloudFriendByCode(
  rawCode: string
): Promise<FriendCodeLookupResult | null> {
  const code = sanitizeFriendCode(rawCode);
  if (code.length < 4) return null;
  const path = `friendCodes/${code}`;
  try {
    const snap = await getDoc(doc(db, 'friendCodes', code));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      ownerId: String(d.ownerId || ''),
      firstName: String(d.firstName || ''),
      lastName: String(d.lastName || ''),
      degreeCourse: String(d.degreeCourse || ''),
      friendCode: code,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function sendCloudFriendRequest(
  fromUid: string,
  fromName: string,
  fromDegree: string,
  target: FriendCodeLookupResult
): Promise<FriendshipRecord> {
  const fid = buildDeterministicFriendshipId(fromUid, target.ownerId);
  const userIds: [string, string] =
    fromUid < target.ownerId ? [fromUid, target.ownerId] : [target.ownerId, fromUid];
  const path = `friendships/${fid}`;

  const recipientName = `${target.firstName} ${target.lastName}`.trim();
  try {
    await setDoc(doc(db, 'friendships', fid), {
      userIds,
      requesterId: fromUid,
      recipientId: target.ownerId,
      requesterName: clampString(fromName, 160),
      requesterDegree: clampString(fromDegree, 120),
      recipientName: clampString(recipientName, 160),
      recipientDegree: clampString(target.degreeCourse, 120),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      id: fid,
      userIds,
      requesterId: fromUid,
      recipientId: target.ownerId,
      requesterName: fromName,
      requesterDegree: fromDegree,
      recipientName,
      recipientDegree: target.degreeCourse,
      status: 'pending',
      createdAt: new Date().toISOString().slice(0, 10),
      source: 'cloud',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadCloudFriendships(uid: string): Promise<FriendshipRecord[]> {
  const path = 'friendships';
  try {
    const q = query(
      collection(db, 'friendships'),
      where('userIds', 'array-contains', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const items: FriendshipRecord[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const ids = Array.isArray(d.userIds) && d.userIds.length === 2
        ? ([String(d.userIds[0]), String(d.userIds[1])] as [string, string])
        : ([String(d.requesterId || ''), String(d.recipientId || '')] as [string, string]);
      items.push({
        id: docSnap.id,
        userIds: ids,
        requesterId: String(d.requesterId || ''),
        recipientId: String(d.recipientId || ''),
        requesterName: String(d.requesterName || ''),
        requesterDegree: String(d.requesterDegree || ''),
        recipientName: String(d.recipientName || ''),
        recipientDegree: String(d.recipientDegree || ''),
        status: (d.status as FriendshipRecord['status']) || 'pending',
        createdAt: new Date().toISOString().slice(0, 10),
        source: 'cloud',
      });
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function respondToCloudFriendRequest(
  friendshipId: string,
  status: 'accepted' | 'declined'
): Promise<void> {
  const safeId = sanitizeId(friendshipId);
  const path = `friendships/${safeId}`;
  try {
    await updateDoc(doc(db, 'friendships', safeId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeCloudFriendship(friendshipId: string): Promise<void> {
  const safeId = sanitizeId(friendshipId);
  const path = `friendships/${safeId}`;
  try {
    await deleteDoc(doc(db, 'friendships', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadFriendSharedStudyPlan(
  friendUid: string
): Promise<SharedFriendPlanData | null> {
  const safeUid = sanitizeId(friendUid);
  const profilePath = `publicProfiles/${safeUid}`;
  let firstName = 'Collega';
  let lastName = '';
  let degreeCourse = '';
  let weeklyCapacity: WeeklyCapacityMap | undefined;

  try {
    const pSnap = await getDoc(doc(db, 'publicProfiles', safeUid));
    if (!pSnap.exists()) return null;
    const p = pSnap.data();
    firstName = String(p.firstName || 'Collega');
    lastName = String(p.lastName || '');
    degreeCourse = String(p.degreeCourse || '');
    weeklyCapacity = parseWeeklyCapacity(p.weeklyCapacity);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  const examsPath = `users/${safeUid}/exams`;
  const exams: Exam[] = [];
  try {
    const q = query(
      collection(db, examsPath),
      where('ownerId', '==', safeUid),
      limit(50)
    );
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      exams.push({
        id: docSnap.id,
        title: String(d.title || ''),
        professor: String(d.professor || ''),
        cfu: Number(d.cfu || 6),
        color: VALID_COLORS.has(String(d.color)) ? (d.color as Exam['color']) : 'blue',
        studyMode: d.studyMode === 'ingegneria' ? 'ingegneria' : 'medicina',
        startDate: String(d.startDate || ''),
        examDate: String(d.examDate || ''),
        oralExamDate: typeof d.oralExamDate === 'string' && d.oralExamDate.length === 10 ? d.oralExamDate : undefined,
        totalPages: Number(d.totalPages || 100),
        repetitions: Number(d.repetitions || 1),
        totalExercises: Number(d.totalExercises || 0),
        totalPastPapers: Number(d.totalPastPapers || 0),
        bufferDays: Number(d.bufferDays || 0),
        chapters: Array.isArray(d.chapters) ? (d.chapters as Exam['chapters']) : [],
        milestones: Array.isArray(d.milestones) ? (d.milestones as Exam['milestones']) : [],
        mockExams: Array.isArray(d.mockExams) ? (d.mockExams as Exam['mockExams']) : [],
        writtenExamDurationMinutes:
          typeof d.writtenExamDurationMinutes === 'number'
            ? Number(d.writtenExamDurationMinutes)
            : undefined,
        exerciseTypes: Array.isArray(d.exerciseTypes)
          ? (d.exerciseTypes as Exam['exerciseTypes'])
          : [],
        partials: Array.isArray(d.partials) ? (d.partials as Exam['partials']) : [],
        targetGrade: typeof d.targetGrade === 'number' ? Number(d.targetGrade) : undefined,
        theoremProofs: Array.isArray(d.theoremProofs)
          ? (d.theoremProofs as Exam['theoremProofs'])
          : [],
        isBlockingPrerequisite: Boolean(d.isBlockingPrerequisite),
        unlocksExams: typeof d.unlocksExams === 'string' ? d.unlocksExams : '',
        dailyLogs: (d.dailyLogs as Exam['dailyLogs']) || {},
        notes: Array.isArray(d.notes) ? (d.notes as Exam['notes']) : [],
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, examsPath);
  }

  return {
    ownerId: safeUid,
    firstName,
    lastName,
    degreeCourse,
    weeklyCapacity,
    exams,
  };
}

// --- Stanze Studio Insieme in Tempo Reale (Firestore onSnapshot) ---

export function subscribeCloudStudyRooms(
  uid: string,
  onRooms: (rooms: StudyRoom[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'studyRooms';
  const q = query(
    collection(db, path),
    where('participantIds', 'array-contains', uid),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rooms: StudyRoom[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const participantIds = Array.isArray(d.participantIds)
          ? d.participantIds.map(String)
          : [];
        rooms.push({
          id: docSnap.id,
          hostId: String(d.hostId || ''),
          title: String(d.title || 'Sessione di Studio'),
          participantIds,
          participants:
            (d.participants as Record<string, StudyRoomParticipant>) || {},
          timerStatus:
            d.timerStatus === 'running' ||
            d.timerStatus === 'paused' ||
            d.timerStatus === 'completed'
              ? d.timerStatus
              : 'idle',
          timerMode: String(d.timerMode || 'Pomodoro 25m'),
          durationMinutes: Number(d.durationMinutes || 25),
          timerRemainingSeconds: Number(d.timerRemainingSeconds ?? 1500),
          timerStartedAtMs: Number(d.timerStartedAtMs || 0),
          roomStatus: d.roomStatus === 'ended' ? 'ended' : 'active',
          createdAt: new Date().toISOString().slice(0, 10),
          source: 'cloud',
        });
      });
      rooms.sort((a, b) => {
        if (a.roomStatus !== b.roomStatus) {
          return a.roomStatus === 'active' ? -1 : 1;
        }
        return b.id.localeCompare(a.id);
      });
      onRooms(rooms);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export function subscribeCloudRoomMessages(
  roomId: string,
  onMessages: (messages: StudyRoomMessage[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const safeRoomId = sanitizeId(roomId);
  const path = `studyRooms/${safeRoomId}/messages`;
  const q = query(
    collection(db, 'studyRooms', safeRoomId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const msgs: StudyRoomMessage[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const tsMs =
          d.createdAt && typeof d.createdAt.toMillis === 'function'
            ? d.createdAt.toMillis()
            : Date.now();
        const dt = new Date(tsMs);
        const timeLabel = `${String(dt.getHours()).padStart(2, '0')}:${String(
          dt.getMinutes()
        ).padStart(2, '0')}`;
        msgs.push({
          id: docSnap.id,
          roomId: safeRoomId,
          senderId: String(d.senderId || ''),
          senderName: String(d.senderName || 'Studente'),
          text: String(d.text || ''),
          kind: d.kind === 'checkin' ? 'checkin' : 'chat',
          createdAtMs: tsMs,
          timeLabel,
        });
      });
      onMessages(msgs);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export async function createCloudStudyRoom(room: StudyRoom): Promise<void> {
  const safeRoomId = sanitizeId(room.id);
  const path = `studyRooms/${safeRoomId}`;
  try {
    await setDoc(doc(db, 'studyRooms', safeRoomId), {
      hostId: sanitizeId(room.hostId),
      title: clampString(room.title, 120) || 'Sessione di Studio',
      participantIds: room.participantIds.map(sanitizeId).slice(0, 10),
      participants: stripUndefinedDeep(room.participants || {}),
      timerStatus: room.timerStatus,
      timerMode: clampString(room.timerMode, 40) || 'Pomodoro 25m',
      durationMinutes: Math.min(240, Math.max(1, Math.round(room.durationMinutes || 25))),
      timerRemainingSeconds: Math.min(
        14400,
        Math.max(0, Math.round(room.timerRemainingSeconds || 0))
      ),
      timerStartedAtMs: Math.max(0, Math.round(room.timerStartedAtMs || 0)),
      roomStatus: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudStudyRoom(
  roomId: string,
  room: StudyRoom
): Promise<void> {
  const safeRoomId = sanitizeId(roomId);
  const path = `studyRooms/${safeRoomId}`;
  try {
    await updateDoc(doc(db, 'studyRooms', safeRoomId), {
      title: clampString(room.title, 120) || 'Sessione di Studio',
      participants: stripUndefinedDeep(room.participants || {}),
      timerStatus: room.timerStatus,
      timerMode: clampString(room.timerMode, 40) || 'Pomodoro 25m',
      durationMinutes: Math.min(240, Math.max(1, Math.round(room.durationMinutes || 25))),
      timerRemainingSeconds: Math.min(
        14400,
        Math.max(0, Math.round(room.timerRemainingSeconds || 0))
      ),
      timerStartedAtMs: Math.max(0, Math.round(room.timerStartedAtMs || 0)),
      roomStatus: room.roomStatus === 'ended' ? 'ended' : 'active',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudStudyRoom(roomId: string): Promise<void> {
  const safeRoomId = sanitizeId(roomId);
  const path = `studyRooms/${safeRoomId}`;
  try {
    await deleteDoc(doc(db, 'studyRooms', safeRoomId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function postCloudStudyRoomMessage(
  roomId: string,
  msg: {
    id: string;
    senderId: string;
    senderName: string;
    text: string;
    kind: 'chat' | 'checkin';
  }
): Promise<void> {
  const safeRoomId = sanitizeId(roomId);
  const safeMsgId = sanitizeId(msg.id);
  const path = `studyRooms/${safeRoomId}/messages/${safeMsgId}`;
  try {
    await setDoc(doc(db, 'studyRooms', safeRoomId, 'messages', safeMsgId), {
      roomId: safeRoomId,
      senderId: sanitizeId(msg.senderId),
      senderName: clampString(msg.senderName, 160) || 'Studente',
      text: clampString(msg.text, 400),
      kind: msg.kind === 'checkin' ? 'checkin' : 'chat',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

