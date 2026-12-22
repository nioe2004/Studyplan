import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import { User, Cloud } from 'lucide-react';
import {
  Exam,
  ExamChapter,
  ExamMilestone,
  MockWrittenExam,
  ExamPlanSummary,
  ExamTopicNote,
  WeeklyCapacityMap,
  DEFAULT_WEEKLY_CAPACITY,
  computeExamPlan,
  createInitialExams,
  createPartnerDemoExams,
  createEngineeringDemoExams,
  createEngineeringPartnerDemoExams,
  formatISODate,
} from './utils/studyPlanner';
import {
  StudentAccount,
  StudySessionRecord,
  createInitialSessions,
  createEngineeringInitialSessions,
  generateFriendCode,
} from './utils/sessionAnalytics';
import {
  RecallRating,
  computeNextReviewUpdate,
  computeRealPaceForecast,
  getDueReviewItems,
} from './utils/studyInsights';
import {
  FriendshipRecord,
  buildDeterministicFriendshipId,
  partitionFriendshipsForUser,
  getOtherParty,
  canViewStudyPlan,
} from './utils/friendships';
import {
  StudyRoom,
  StudyRoomMessage,
  ParticipantStudyStatus,
  applyRoomTimerTransition,
  appendRoomMessageIdempotent,
  createStudyRoomObject,
} from './utils/studyRooms';
import {
  computeLocalToCloudMigrationPlan,
  formatFirebaseAuthErrorItalian,
  sanitizeFirestoreDocId,
} from './utils/cloudSync';
import {
  auth,
  googleProvider,
  loadCloudAccountData,
  subscribeCloudUserProfile,
  subscribeCloudExams,
  subscribeCloudSessions,
  subscribeCloudFriendships,
  saveCloudProfile,
  saveCloudExam,
  deleteCloudExam,
  saveCloudSession,
  updateCloudSessionTopics,
  deleteCloudSession,
  loadCloudFriendships,
  lookupCloudFriendByCode,
  sendCloudFriendRequest,
  respondToCloudFriendRequest,
  removeCloudFriendship,
  loadFriendSharedStudyPlan,
  subscribeCloudStudyRooms,
  subscribeCloudRoomMessages,
  createCloudStudyRoom,
  updateCloudStudyRoom,
  deleteCloudStudyRoom,
  postCloudStudyRoomMessage,
} from './firebase';
import { DailyOverviewView } from './components/DailyOverviewView';
import { CalendarScheduleView } from './components/CalendarScheduleView';
import { ExamsManagerView } from './components/ExamsManagerView';
import { TopicNotesView } from './components/TopicNotesView';
import { StudyLogChartsView } from './components/StudyLogChartsView';
import { StudyTogetherView } from './components/StudyTogetherView';
import { AccountManagerView } from './components/AccountManagerView';
import { NewExamModal } from './components/NewExamModal';
import { FriendStudyPlanModal } from './components/FriendStudyPlanModal';

type ActiveTab = 'oggi' | 'calendario' | 'esami' | 'quaderno' | 'registro' | 'aula' | 'account';

const LEGACY_EXAMS_KEY = 'medplan_studio_exams_v1';
const ACCOUNTS_STORAGE_KEY = 'medplan_studio_accounts_v2';
const ACTIVE_ACCOUNT_KEY = 'medplan_studio_active_account_v2';
const FRIENDSHIPS_STORAGE_KEY = 'medplan_studio_friendships_v1';
const STUDY_ROOMS_STORAGE_KEY = 'medplan_studio_rooms_v1';
const STUDY_ROOM_MESSAGES_STORAGE_KEY = 'medplan_studio_room_messages_v1';

function loadInitialLocalStudyRooms(): StudyRoom[] {
  try {
    const saved = window.localStorage.getItem(STUDY_ROOMS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback
  }
  return [];
}

function loadInitialLocalRoomMessages(): Record<string, StudyRoomMessage[]> {
  try {
    const saved = window.localStorage.getItem(STUDY_ROOM_MESSAGES_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, StudyRoomMessage[]>;
      }
    }
  } catch {
    // Fallback
  }
  return {};
}

function normalizeAccount(acc: StudentAccount): StudentAccount {
  return {
    ...acc,
    friendCode: acc.friendCode || generateFriendCode(acc.firstName, acc.id),
    weeklyCapacity: acc.weeklyCapacity || { ...DEFAULT_WEEKLY_CAPACITY },
  };
}

function loadInitialAccounts(todayDate: string): StudentAccount[] {
  try {
    const saved = window.localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map(normalizeAccount);
      }
    }
  } catch {
    // Fallback below
  }

  let migratedExams: Exam[] | null = null;
  try {
    const legacy = window.localStorage.getItem(LEGACY_EXAMS_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy);
      if (Array.isArray(parsed) && parsed.length > 0) {
        migratedExams = parsed;
      }
    }
  } catch {
    // Ignore legacy parse error
  }

  const defaultExams = migratedExams || createInitialExams(todayDate);
  const defaultSessions = createInitialSessions(todayDate);

  return [
    normalizeAccount({
      id: 'acc-default-1',
      firstName: 'Elisa',
      lastName: 'Niosi',
      degreeCourse: 'Medicina e Chirurgia',
      createdAt: todayDate,
      source: 'local',
      weeklyCapacity: { ...DEFAULT_WEEKLY_CAPACITY },
      exams: defaultExams,
      sessions: defaultSessions,
    }),
    normalizeAccount({
      id: 'acc-partner-2',
      firstName: 'Marco',
      lastName: 'Conti',
      degreeCourse: 'Medicina e Chirurgia',
      createdAt: todayDate,
      source: 'local',
      weeklyCapacity: { ...DEFAULT_WEEKLY_CAPACITY, 0: 0, 3: 0.5 },
      exams: createPartnerDemoExams(todayDate),
      sessions: [],
    }),
    normalizeAccount({
      id: 'acc-eng-3',
      firstName: 'Luca',
      lastName: 'Ferrari',
      degreeCourse: 'Ingegneria Meccanica',
      createdAt: todayDate,
      source: 'local',
      weeklyCapacity: { ...DEFAULT_WEEKLY_CAPACITY, 0: 0 },
      exams: createEngineeringDemoExams(todayDate),
      sessions: createEngineeringInitialSessions(todayDate),
    }),
    normalizeAccount({
      id: 'acc-eng-partner-4',
      firstName: 'Chiara',
      lastName: 'Lombardi',
      degreeCourse: 'Ingegneria Meccanica',
      createdAt: todayDate,
      source: 'local',
      weeklyCapacity: { ...DEFAULT_WEEKLY_CAPACITY, 0: 0 },
      exams: createEngineeringPartnerDemoExams(todayDate),
      sessions: [],
    }),
  ];
}

function loadInitialLocalFriendships(): FriendshipRecord[] {
  try {
    const saved = window.localStorage.getItem(FRIENDSHIPS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore
  }
  return [];
}

export default function App() {
  const todayDate = useMemo(() => formatISODate(new Date()), []);

  const [accounts, setAccounts] = useState<StudentAccount[]>(() =>
    loadInitialAccounts(todayDate)
  );
  const [activeAccountId, setActiveAccountId] = useState<string>(() => {
    try {
      const savedId = window.localStorage.getItem(ACTIVE_ACCOUNT_KEY);
      if (savedId) return savedId;
    } catch {
      // Ignore
    }
    return 'acc-default-1';
  });

  const [localFriendships, setLocalFriendships] = useState<FriendshipRecord[]>(() =>
    loadInitialLocalFriendships()
  );
  const [cloudFriendships, setCloudFriendships] = useState<FriendshipRecord[]>([]);

  // Stato Aula Studio Insieme (Locale multi-scheda + Cloud real-time onSnapshot)
  const [localStudyRooms, setLocalStudyRooms] = useState<StudyRoom[]>(() =>
    loadInitialLocalStudyRooms()
  );
  const [localRoomMessages, setLocalRoomMessages] = useState<
    Record<string, StudyRoomMessage[]>
  >(() => loadInitialLocalRoomMessages());
  const [cloudStudyRooms, setCloudStudyRooms] = useState<StudyRoom[]>([]);
  const [cloudRoomMessages, setCloudRoomMessages] = useState<StudyRoomMessage[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [preselectedRoomFriendId, setPreselectedRoomFriendId] = useState<string | null>(null);
  const [accountInitialSubTab, setAccountInitialSubTab] = useState<'profiles' | 'friends'>(
    'profiles'
  );

  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === activeAccountId) || accounts[0],
    [accounts, activeAccountId]
  );

  const exams = activeAccount?.exams || [];
  const sessions = activeAccount?.sessions || [];
  const weeklyCapacity = activeAccount?.weeklyCapacity || DEFAULT_WEEKLY_CAPACITY;

  const [activeTab, setActiveTab] = useState<ActiveTab>('oggi');
  const [selectedTimerExamId, setSelectedTimerExamId] = useState<string>(
    () => exams[0]?.id || ''
  );
  const [selectedNotesExamId, setSelectedNotesExamId] = useState<string>(
    () => exams[0]?.id || ''
  );
  const [notesInitialMode, setNotesInitialMode] = useState<'notes' | 'simulator'>(
    'notes'
  );
  const [isNewExamModalOpen, setIsNewExamModalOpen] = useState<boolean>(false);
  const [prefilledExamDate, setPrefilledExamDate] = useState<string | undefined>(
    undefined
  );

  // Stato Amicizie & Visualizzazione Piano Amico
  const [friendActionMessage, setFriendActionMessage] = useState<string | null>(null);
  const [friendActionError, setFriendActionError] = useState<string | null>(null);
  const [isFriendActionLoading, setIsFriendActionLoading] = useState<boolean>(false);
  const [viewingFriendPlan, setViewingFriendPlan] = useState<{
    isOpen: boolean;
    friendName: string;
    friendDegree: string;
    exams: Exam[];
    weeklyCapacity?: WeeklyCapacityMap;
    isLoading: boolean;
    errorMessage: string | null;
  }>({
    isOpen: false,
    friendName: '',
    friendDegree: '',
    exams: [],
    isLoading: false,
    errorMessage: null,
  });

  // Stato Firebase Auth & Cloud Sync Multi-Dispositivo
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isCloudSyncing, setIsCloudSyncing] = useState<boolean>(false);
  const [cloudStatusMessage, setCloudStatusMessage] = useState<string | null>(null);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const knownCloudExamIdsRef = useRef<Set<string>>(new Set());
  const knownCloudSessionIdsRef = useRef<Set<string>>(new Set());
  const cloudProfileExistsRef = useRef<boolean>(false);
  const debounceExamTimersRef = useRef<Record<string, number>>({});
  const pendingCloudExamsRef = useRef<Record<string, Exam>>({});
  const activeAccountRef = useRef<StudentAccount | undefined>(activeAccount);
  activeAccountRef.current = activeAccount;

  // Persistenza locale account e amicizie locali
  useEffect(() => {
    try {
      const localAccounts = accounts.filter((a) => a.source === 'local');
      if (localAccounts.length > 0) {
        window.localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(localAccounts));
      }
      if (activeAccount?.id) {
        window.localStorage.setItem(ACTIVE_ACCOUNT_KEY, activeAccount.id);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [accounts, activeAccount?.id]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        FRIENDSHIPS_STORAGE_KEY,
        JSON.stringify(localFriendships)
      );
    } catch {
      // Ignore
    }
  }, [localFriendships]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STUDY_ROOMS_STORAGE_KEY,
        JSON.stringify(localStudyRooms)
      );
    } catch {
      // Ignore
    }
  }, [localStudyRooms]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STUDY_ROOM_MESSAGES_STORAGE_KEY,
        JSON.stringify(localRoomMessages)
      );
    } catch {
      // Ignore
    }
  }, [localRoomMessages]);

  // Sincronizzazione real-time cross-tab per sessioni Studio Insieme e amicizie locali
  useEffect(() => {
    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === STUDY_ROOMS_STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setLocalStudyRooms(parsed);
        } catch {
          // Ignore malformed storage payload
        }
      } else if (e.key === STUDY_ROOM_MESSAGES_STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            setLocalRoomMessages(parsed as Record<string, StudyRoomMessage[]>);
          }
        } catch {
          // Ignore
        }
      } else if (e.key === FRIENDSHIPS_STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setLocalFriendships(parsed);
        } catch {
          // Ignore
        }
      }
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, []);

  // Aggiorna esame selezionato per Timer e Quaderno quando cambia l'account attivo
  useEffect(() => {
    const firstId = exams[0]?.id || '';
    if (!exams.some((e) => e.id === selectedTimerExamId)) {
      setSelectedTimerExamId(firstId);
    }
    if (!exams.some((e) => e.id === selectedNotesExamId)) {
      setSelectedNotesExamId(firstId);
    }
  }, [activeAccount?.id, exams, selectedTimerExamId, selectedNotesExamId]);

  // Sottoscrizione Firebase Auth (Gate pronto prima di interrogare Firestore)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setCloudSyncError(null);
      if (!user) {
        Object.values(debounceExamTimersRef.current).forEach((id) => window.clearTimeout(id));
        debounceExamTimersRef.current = {};
        pendingCloudExamsRef.current = {};
        cloudProfileExistsRef.current = false;
        knownCloudExamIdsRef.current.clear();
        knownCloudSessionIdsRef.current.clear();
        setCloudFriendships([]);
        setAccounts((prev) => prev.filter((a) => a.source !== 'cloud'));
        return;
      }

      setIsCloudSyncing(true);
      try {
        const cloudData = await loadCloudAccountData(user.uid);
        const cloudAccId = `cloud-${user.uid}`;
        const displayNameParts = (user.displayName || '').trim().split(/\s+/);
        const fallbackFirst = displayNameParts[0] || 'Studente';
        const fallbackLast = displayNameParts.slice(1).join(' ') || 'Cloud';

        if (cloudData.profile) {
          cloudProfileExistsRef.current = true;
          knownCloudExamIdsRef.current = new Set(cloudData.exams.map((e) => e.id));
          knownCloudSessionIdsRef.current = new Set(cloudData.sessions.map((s) => s.id));
          const code =
            cloudData.profile.friendCode ||
            generateFriendCode(cloudData.profile.firstName || fallbackFirst, user.uid);
          // Assicura sincronizzazione profilo pubblico & codice amico
          await saveCloudProfile(
            user.uid,
            {
              firstName: cloudData.profile.firstName || fallbackFirst,
              lastName: cloudData.profile.lastName || fallbackLast,
              degreeCourse: cloudData.profile.degreeCourse || 'Medicina e Chirurgia',
              email: user.email || cloudData.profile.email || '',
              friendCode: code,
              weeklyCapacity: cloudData.profile.weeklyCapacity,
            },
            true
          ).catch(() => {});

          const cloudAccount: StudentAccount = normalizeAccount({
            id: cloudAccId,
            firstName: cloudData.profile.firstName || fallbackFirst,
            lastName: cloudData.profile.lastName || fallbackLast,
            degreeCourse: cloudData.profile.degreeCourse || 'Medicina e Chirurgia',
            createdAt: todayDate,
            source: 'cloud',
            email: user.email || cloudData.profile.email || '',
            friendCode: code,
            weeklyCapacity: cloudData.profile.weeklyCapacity,
            exams: cloudData.exams,
            sessions: cloudData.sessions,
          });

          setAccounts((prev) => [
            cloudAccount,
            ...prev.filter((a) => a.id !== cloudAccId),
          ]);
          setActiveAccountId(cloudAccId);
          setCloudStatusMessage(
            `Account Cloud sincronizzato in tempo reale su tutti i dispositivi (${cloudData.exams.length} esami e ${cloudData.sessions.length} sessioni).`
          );
        } else {
          // Primo accesso Cloud: importa automaticamente profilo, esami e sessioni locali attivi!
          const seedLocal =
            activeAccountRef.current?.source === 'local'
              ? activeAccountRef.current
              : null;
          const seedFirst = seedLocal?.firstName?.trim() || fallbackFirst;
          const seedLast = seedLocal?.lastName?.trim() || fallbackLast;
          const seedDegree = seedLocal?.degreeCourse?.trim() || 'Medicina e Chirurgia';
          const seedCapacity = seedLocal?.weeklyCapacity || { ...DEFAULT_WEEKLY_CAPACITY };
          const code = generateFriendCode(seedFirst, user.uid);

          const newProfile = {
            firstName: seedFirst,
            lastName: seedLast,
            degreeCourse: seedDegree,
            email: user.email || '',
            friendCode: code,
            weeklyCapacity: seedCapacity,
          };
          await saveCloudProfile(user.uid, newProfile, false);
          cloudProfileExistsRef.current = true;
          knownCloudExamIdsRef.current = new Set();
          knownCloudSessionIdsRef.current = new Set();

          const migratedExams: Exam[] = [];
          const migratedSessions: StudySessionRecord[] = [];
          if (seedLocal) {
            for (const ex of seedLocal.exams) {
              try {
                const safeId = sanitizeFirestoreDocId(ex.id);
                await saveCloudExam(user.uid, ex, false);
                knownCloudExamIdsRef.current.add(safeId);
                knownCloudExamIdsRef.current.add(ex.id);
                migratedExams.push({ ...ex, id: safeId });
              } catch {
                // Continua la migrazione degli altri esami
              }
            }
            for (const s of seedLocal.sessions.slice(0, 100)) {
              try {
                const safeId = sanitizeFirestoreDocId(s.id);
                await saveCloudSession(user.uid, s, false);
                knownCloudSessionIdsRef.current.add(safeId);
                knownCloudSessionIdsRef.current.add(s.id);
                migratedSessions.push({ ...s, id: safeId });
              } catch {
                // Continua la migrazione delle altre sessioni
              }
            }
          }

          const cloudAccount: StudentAccount = normalizeAccount({
            id: cloudAccId,
            firstName: newProfile.firstName,
            lastName: newProfile.lastName,
            degreeCourse: newProfile.degreeCourse,
            createdAt: todayDate,
            source: 'cloud',
            email: newProfile.email,
            friendCode: code,
            weeklyCapacity: newProfile.weeklyCapacity,
            exams: migratedExams,
            sessions: migratedSessions,
          });

          setAccounts((prev) => [
            cloudAccount,
            ...prev.filter((a) => a.id !== cloudAccId),
          ]);
          setActiveAccountId(cloudAccId);
          setCloudStatusMessage(
            migratedExams.length > 0
              ? `Account Cloud attivato su tutti i tuoi dispositivi! Importati automaticamente ${migratedExams.length} esami e ${migratedSessions.length} sessioni dal profilo locale.`
              : 'Account Cloud attivato! Tutto ciò che salvi qui sarà disponibile automaticamente su tutti i tuoi dispositivi.'
          );
        }

        const loadedFriends = await loadCloudFriendships(user.uid).catch(() => []);
        setCloudFriendships(loadedFriends);
      } catch {
        setCloudSyncError(
          'Impossibile completare la sincronizzazione iniziale con il Cloud. Riprova tra qualche secondo.'
        );
      } finally {
        setIsCloudSyncing(false);
      }
    });

    return () => unsubscribe();
  }, [todayDate]);

  // Sincronizzazione real-time cross-device (onSnapshot) su profilo, esami, sessioni e amicizie
  useEffect(() => {
    if (!firebaseUser) return;
    const uid = firebaseUser.uid;
    const cloudAccId = `cloud-${uid}`;

    const unsubProfile = subscribeCloudUserProfile(
      uid,
      (profile) => {
        if (!profile) return;
        cloudProfileExistsRef.current = true;
        setAccounts((prev) =>
          prev.map((acc) => {
            if (acc.id !== cloudAccId) return acc;
            return normalizeAccount({
              ...acc,
              firstName: profile.firstName || acc.firstName,
              lastName: profile.lastName || acc.lastName,
              degreeCourse: profile.degreeCourse || acc.degreeCourse,
              email: profile.email || acc.email,
              friendCode: profile.friendCode || acc.friendCode,
              weeklyCapacity: profile.weeklyCapacity || acc.weeklyCapacity,
            });
          })
        );
      },
      () => {}
    );

    const unsubExams = subscribeCloudExams(
      uid,
      (remoteExams) => {
        knownCloudExamIdsRef.current = new Set(remoteExams.map((e) => e.id));
        const pendingMap = pendingCloudExamsRef.current;
        const mergedExams = remoteExams.map((remote) => pendingMap[remote.id] || remote);
        // Mantieni eventuali nuovi esami ancora in attesa di conferma scrittura
        Object.values(pendingMap).forEach((pendingExam) => {
          const safeId = sanitizeFirestoreDocId(pendingExam.id);
          if (!mergedExams.some((e) => e.id === pendingExam.id || e.id === safeId)) {
            mergedExams.push(pendingExam);
          }
        });
        setAccounts((prev) =>
          prev.map((acc) => (acc.id === cloudAccId ? { ...acc, exams: mergedExams } : acc))
        );
      },
      () => {}
    );

    const unsubSessions = subscribeCloudSessions(
      uid,
      (remoteSessions) => {
        knownCloudSessionIdsRef.current = new Set(remoteSessions.map((s) => s.id));
        setAccounts((prev) =>
          prev.map((acc) =>
            acc.id === cloudAccId ? { ...acc, sessions: remoteSessions } : acc
          )
        );
      },
      () => {}
    );

    const unsubFriendships = subscribeCloudFriendships(
      uid,
      (remoteFriendships) => setCloudFriendships(remoteFriendships),
      () => {}
    );

    return () => {
      unsubProfile();
      unsubExams();
      unsubSessions();
      unsubFriendships();
    };
  }, [firebaseUser]);

  // Helper per aggiornare l'account attualmente attivo
  const updateActiveAccount = (updater: (acc: StudentAccount) => StudentAccount) => {
    const targetId = activeAccount?.id;
    if (!targetId) return;
    setAccounts((prev) =>
      prev.map((acc) => (acc.id === targetId ? updater(acc) : acc))
    );
  };

  // Flush immediato di eventuali salvataggi esami in coda (su chiusura scheda / cambio app mobile)
  const flushPendingCloudExamSyncs = useCallback(async () => {
    if (!firebaseUser) return;
    const uid = firebaseUser.uid;
    const pendingEntries = Object.entries(pendingCloudExamsRef.current);
    if (pendingEntries.length === 0) return;

    await Promise.all(
      pendingEntries.map(async ([examId, exam]) => {
        const timerId = debounceExamTimersRef.current[examId];
        if (timerId) {
          window.clearTimeout(timerId);
          delete debounceExamTimersRef.current[examId];
        }
        const safeId = sanitizeFirestoreDocId(exam.id);
        const existsAlready =
          knownCloudExamIdsRef.current.has(exam.id) ||
          knownCloudExamIdsRef.current.has(safeId);
        try {
          await saveCloudExam(uid, exam, existsAlready);
          knownCloudExamIdsRef.current.add(safeId);
          knownCloudExamIdsRef.current.add(exam.id);
          if (pendingCloudExamsRef.current[examId] === exam) {
            delete pendingCloudExamsRef.current[examId];
          }
          setCloudSyncError(null);
        } catch {
          setCloudSyncError(
            'Alcune modifiche non sono state ancora salvate nel Cloud. Controlla la connessione e premi "Riprova salvataggio".'
          );
        }
      })
    );
  }, [firebaseUser]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void flushPendingCloudExamSyncs();
      }
    };
    const handlePageHide = () => {
      void flushPendingCloudExamSyncs();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [flushPendingCloudExamSyncs]);

  // Debounced cloud sync per modifiche agli esami (con tracciamento pending + gestione errori)
  const scheduleCloudExamSync = (exam: Exam) => {
    if (!firebaseUser || activeAccountRef.current?.source !== 'cloud') return;
    const uid = firebaseUser.uid;
    pendingCloudExamsRef.current[exam.id] = exam;
    const prevTimer = debounceExamTimersRef.current[exam.id];
    if (prevTimer) window.clearTimeout(prevTimer);

    debounceExamTimersRef.current[exam.id] = window.setTimeout(() => {
      delete debounceExamTimersRef.current[exam.id];
      const safeId = sanitizeFirestoreDocId(exam.id);
      const existsAlready =
        knownCloudExamIdsRef.current.has(exam.id) ||
        knownCloudExamIdsRef.current.has(safeId);
      void saveCloudExam(uid, exam, existsAlready)
        .then(() => {
          knownCloudExamIdsRef.current.add(safeId);
          knownCloudExamIdsRef.current.add(exam.id);
          if (pendingCloudExamsRef.current[exam.id] === exam) {
            delete pendingCloudExamsRef.current[exam.id];
          }
          setCloudSyncError(null);
        })
        .catch(() => {
          setCloudSyncError(
            `Errore nel salvataggio nel Cloud per "${exam.title}". Premi "Sincronizza Ora nel Cloud" per riprovare.`
          );
        });
    }, 1000);
  };

  // Calcolo in tempo reale dei piani di studio per tutti gli esami dell'account attivo (con ritmo settimanale)
  const plans = useMemo(() => {
    const map: Record<string, ExamPlanSummary> = {};
    exams.forEach((exam) => {
      map[exam.id] = computeExamPlan(exam, todayDate, weeklyCapacity);
    });
    return map;
  }, [exams, todayDate, weeklyCapacity]);

  // Calcolo ritmo reale (pagine/ora), ore stimate oggi e sovrapposizioni nei prossimi 14 gg
  const paceForecast = useMemo(
    () => computeRealPaceForecast(exams, plans, sessions, todayDate),
    [exams, plans, sessions, todayDate]
  );

  // Argomenti in scadenza di Ripasso Spaziato oggi
  const dueReviewItems = useMemo(
    () => getDueReviewItems(exams, todayDate),
    [exams, todayDate]
  );

  // Amicizie attive per l'account corrente (mappate all'ID coerente)
  const activeUserIdentityId =
    activeAccount?.source === 'cloud' && firebaseUser
      ? firebaseUser.uid
      : activeAccount?.id || '';

  const activeFriendships = useMemo(() => {
    if (activeAccount?.source === 'cloud' && firebaseUser) {
      return cloudFriendships;
    }
    return localFriendships;
  }, [activeAccount?.source, firebaseUser, cloudFriendships, localFriendships]);

  const incomingFriendRequestCount = useMemo(
    () =>
      partitionFriendshipsForUser(activeFriendships, activeUserIdentityId)
        .incomingPending.length,
    [activeFriendships, activeUserIdentityId]
  );

  // Stanze di studio condivise (Cloud real-time onSnapshot vs Locale multi-scheda)
  const isCloudModeActive = activeAccount?.source === 'cloud' && Boolean(firebaseUser);

  useEffect(() => {
    if (!isCloudModeActive || !firebaseUser) {
      setCloudStudyRooms([]);
      return;
    }
    const unsubscribe = subscribeCloudStudyRooms(
      firebaseUser.uid,
      (rooms) => setCloudStudyRooms(rooms),
      () => {}
    );
    return () => unsubscribe();
  }, [isCloudModeActive, firebaseUser]);

  const activeRooms = useMemo(() => {
    const raw = isCloudModeActive ? cloudStudyRooms : localStudyRooms;
    return raw.filter((r) => r.participantIds.includes(activeUserIdentityId));
  }, [isCloudModeActive, cloudStudyRooms, localStudyRooms, activeUserIdentityId]);

  const resolvedActiveRoomId = useMemo(() => {
    if (activeRoomId && activeRooms.some((r) => r.id === activeRoomId)) {
      return activeRoomId;
    }
    return (
      activeRooms.find((r) => r.roomStatus === 'active')?.id ||
      activeRooms[0]?.id ||
      null
    );
  }, [activeRoomId, activeRooms]);

  useEffect(() => {
    if (!isCloudModeActive || !firebaseUser || !resolvedActiveRoomId) {
      setCloudRoomMessages([]);
      return;
    }
    const unsubscribe = subscribeCloudRoomMessages(
      resolvedActiveRoomId,
      (msgs) => setCloudRoomMessages(msgs),
      () => {}
    );
    return () => unsubscribe();
  }, [isCloudModeActive, firebaseUser, resolvedActiveRoomId]);

  const activeRoomMessages = useMemo(() => {
    if (!resolvedActiveRoomId) return [];
    if (isCloudModeActive) return cloudRoomMessages;
    return localRoomMessages[resolvedActiveRoomId] || [];
  }, [isCloudModeActive, cloudRoomMessages, localRoomMessages, resolvedActiveRoomId]);

  const hasLiveStudyRoom = useMemo(
    () => activeRooms.some((r) => r.roomStatus === 'active' && r.timerStatus === 'running'),
    [activeRooms]
  );

  // Aggiorna ritmo settimanale (giorni fissi di riposo/reparto/tirocinio)
  const handleChangeDayCapacity = (weekday: number, nextCapacity: number) => {
    const nextMap: WeeklyCapacityMap = {
      ...DEFAULT_WEEKLY_CAPACITY,
      ...weeklyCapacity,
      [weekday]: nextCapacity,
    };
    updateActiveAccount((acc) => ({
      ...acc,
      weeklyCapacity: nextMap,
    }));

    if (firebaseUser && activeAccount?.source === 'cloud') {
      void saveCloudProfile(
        firebaseUser.uid,
        {
          firstName: activeAccount.firstName,
          lastName: activeAccount.lastName,
          degreeCourse: activeAccount.degreeCourse,
          email: firebaseUser.email || activeAccount.email || '',
          friendCode: activeAccount.friendCode,
          weeklyCapacity: nextMap,
        },
        cloudProfileExistsRef.current
      ).catch(() => {});
    }
  };

  const handleResetWeeklyCapacity = () => {
    const nextMap: WeeklyCapacityMap = { ...DEFAULT_WEEKLY_CAPACITY };
    updateActiveAccount((acc) => ({
      ...acc,
      weeklyCapacity: nextMap,
    }));
    if (firebaseUser && activeAccount?.source === 'cloud') {
      void saveCloudProfile(
        firebaseUser.uid,
        {
          firstName: activeAccount.firstName,
          lastName: activeAccount.lastName,
          degreeCourse: activeAccount.degreeCourse,
          email: firebaseUser.email || activeAccount.email || '',
          friendCode: activeAccount.friendCode,
          weeklyCapacity: nextMap,
        },
        cloudProfileExistsRef.current
      ).catch(() => {});
    }
  };

  // Gestione Capitoli pesati per difficoltà
  const handleAddChapter = (
    examId: string,
    chapterData: Omit<ExamChapter, 'id' | 'completedPages'>
  ) => {
    const newChapter: ExamChapter = {
      ...chapterData,
      id: `ch-${Date.now()}`,
      completedPages: 0,
    };

    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (exam.id !== examId) return exam;
        const updated: Exam = {
          ...exam,
          chapters: [...(exam.chapters || []), newChapter],
        };
        scheduleCloudExamSync(updated);
        return updated;
      }),
    }));
  };

  const handleUpdateChapter = (
    examId: string,
    chapterId: string,
    updates: Partial<ExamChapter>
  ) => {
    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (exam.id !== examId) return exam;
        const updated: Exam = {
          ...exam,
          chapters: (exam.chapters || []).map((ch) =>
            ch.id === chapterId ? { ...ch, ...updates } : ch
          ),
        };
        scheduleCloudExamSync(updated);
        return updated;
      }),
    }));
  };

  const handleDeleteChapter = (examId: string, chapterId: string) => {
    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (exam.id !== examId) return exam;
        const updated: Exam = {
          ...exam,
          chapters: (exam.chapters || []).filter((ch) => ch.id !== chapterId),
        };
        scheduleCloudExamSync(updated);
        return updated;
      }),
    }));
  };

  // Aggiorna pagine effettivamente studiate in un dato giorno
  const handleUpdateDailyPages = (
    examId: string,
    date: string,
    pagesCompleted: number,
    confirmed = true
  ) => {
    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (exam.id !== examId) return exam;
        const existingLog = exam.dailyLogs[date];
        const updated: Exam = {
          ...exam,
          dailyLogs: {
            ...exam.dailyLogs,
            [date]: {
              date,
              pagesCompleted: Math.max(0, pagesCompleted),
              exercisesCompleted: existingLog?.exercisesCompleted ?? 0,
              pastPapersCompleted: existingLog?.pastPapersCompleted ?? 0,
              skipped: false,
              confirmed,
              studyMinutes: existingLog?.studyMinutes ?? 0,
              ...(existingLog?.note ? { note: existingLog.note } : {}),
            },
          },
        };
        scheduleCloudExamSync(updated);
        return updated;
      }),
    }));
  };

  // Aggiorna esercizi e temi d'esame svolti in un dato giorno (Modalità Ingegneria)
  const handleUpdateDailyEngineeringProgress = (
    examId: string,
    date: string,
    updates: { exercisesCompleted?: number; pastPapersCompleted?: number }
  ) => {
    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (exam.id !== examId) return exam;
        const existingLog = exam.dailyLogs[date];
        const nextExercises =
          updates.exercisesCompleted !== undefined
            ? Math.max(0, updates.exercisesCompleted)
            : existingLog?.exercisesCompleted ?? 0;
        const nextPastPapers =
          updates.pastPapersCompleted !== undefined
            ? Math.max(0, updates.pastPapersCompleted)
            : existingLog?.pastPapersCompleted ?? 0;
        const updated: Exam = {
          ...exam,
          dailyLogs: {
            ...exam.dailyLogs,
            [date]: {
              date,
              pagesCompleted: existingLog?.skipped ? 0 : existingLog?.pagesCompleted ?? 0,
              exercisesCompleted: nextExercises,
              pastPapersCompleted: nextPastPapers,
              skipped: false,
              confirmed: true,
              studyMinutes: existingLog?.studyMinutes ?? 0,
              ...(existingLog?.note ? { note: existingLog.note } : {}),
            },
          },
        };
        scheduleCloudExamSync(updated);
        return updated;
      }),
    }));
  };

  // Gestione Milestone di Progetto / Laboratorio / Esonero (Modalità Ingegneria)
  const handleAddMilestone = (
    examId: string,
    milestoneData: Omit<ExamMilestone, 'id' | 'completed'>
  ) => {
    const newMilestone: ExamMilestone = {
      ...milestoneData,
      id: `ms-${Date.now()}`,
      completed: false,
    };
    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (exam.id !== examId) return exam;
        const updated: Exam = {
          ...exam,
          milestones: [...(exam.milestones || []), newMilestone],
        };
        scheduleCloudExamSync(updated);
        return updated;
      }),
    }));
  };

  const handleToggleMilestone = (examId: string, milestoneId: string) => {
    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (exam.id !== examId) return exam;
        const updated: Exam = {
          ...exam,
          milestones: (exam.milestones || []).map((m) =>
            m.id === milestoneId ? { ...m, completed: !m.completed } : m
          ),
        };
        scheduleCloudExamSync(updated);
        return updated;
      }),
    }));
  };

  const handleDeleteMilestone = (examId: string, milestoneId: string) => {
    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (exam.id !== examId) return exam;
        const updated: Exam = {
          ...exam,
          milestones: (exam.milestones || []).filter((m) => m.id !== milestoneId),
        };
        scheduleCloudExamSync(updated);
        return updated;
      }),
    }));
  };

  // Registra Simulazione Prova Scritta Cronometrata (/30) e incrementa temi d'esame svolti oggi
  const handleLogMockWrittenExam = (
    examId: string,
    mockData: Omit<MockWrittenExam, 'id'>
  ) => {
    const newMock: MockWrittenExam = {
      ...mockData,
      id: `mock-${Date.now()}`,
    };
    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (exam.id !== examId) return exam;
        const existingLog = exam.dailyLogs[mockData.date];
        const currentPapers = existingLog?.skipped
          ? 0
          : existingLog?.pastPapersCompleted ?? 0;
        const updated: Exam = {
          ...exam,
          mockExams: [...(exam.mockExams || []), newMock],
          dailyLogs: {
            ...exam.dailyLogs,
            [mockData.date]: {
              date: mockData.date,
              pagesCompleted: existingLog?.skipped ? 0 : existingLog?.pagesCompleted ?? 0,
              exercisesCompleted: existingLog?.skipped
                ? 0
                : existingLog?.exercisesCompleted ?? 0,
              pastPapersCompleted: currentPapers + 1,
              skipped: false,
              confirmed: true,
              studyMinutes: existingLog?.studyMinutes ?? 0,
              ...(existingLog?.note ? { note: existingLog.note } : {}),
            },
          },
        };
        scheduleCloudExamSync(updated);
        return updated;
      }),
    }));
  };

  // Segna o ripristina un giorno come "Non ho studiato" (skipped)
  const handleToggleSkipDay = (examId: string, date: string) => {
    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (exam.id !== examId) return exam;
        const existing = exam.dailyLogs[date];
        const nextSkipped = !existing?.skipped;
        const updated: Exam = {
          ...exam,
          dailyLogs: {
            ...exam.dailyLogs,
            [date]: {
              date,
              pagesCompleted: nextSkipped ? 0 : existing?.pagesCompleted ?? 0,
              skipped: nextSkipped,
              confirmed: true,
              studyMinutes: existing?.studyMinutes ?? 0,
              ...(existing?.note ? { note: existing.note } : {}),
            },
          },
        };
        scheduleCloudExamSync(updated);
        return updated;
      }),
    }));
  };

  // Segna o ripristina un'intera data nel calendario su tutti gli esami attivi
  const handleToggleSkipAllExamsOnDate = (date: string, skip: boolean) => {
    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (date < exam.startDate || date >= exam.examDate) return exam;
        const existing = exam.dailyLogs[date];
        const updated: Exam = {
          ...exam,
          dailyLogs: {
            ...exam.dailyLogs,
            [date]: {
              date,
              pagesCompleted: skip ? 0 : existing?.pagesCompleted ?? 0,
              skipped: skip,
              confirmed: true,
              studyMinutes: existing?.studyMinutes ?? 0,
              ...(existing?.note ? { note: existing.note } : {}),
            },
          },
        };
        scheduleCloudExamSync(updated);
        return updated;
      }),
    }));
  };

  // Aggiungi o togli pagine al totale di un esame
  const handleAdjustExamPages = (examId: string, delta: number) => {
    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (exam.id !== examId) return exam;
        const updated: Exam = {
          ...exam,
          totalPages: Math.max(10, exam.totalPages + delta),
        };
        scheduleCloudExamSync(updated);
        return updated;
      }),
    }));
  };

  // Aggiungi o togli ripetizioni a un esame
  const handleAdjustExamRepetitions = (examId: string, delta: number) => {
    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (exam.id !== examId) return exam;
        const updated: Exam = {
          ...exam,
          repetitions: Math.min(10, Math.max(1, exam.repetitions + delta)),
        };
        scheduleCloudExamSync(updated);
        return updated;
      }),
    }));
  };

  // Modifica generica campo esame
  const handleUpdateExamField = <K extends keyof Exam>(
    examId: string,
    field: K,
    value: Exam[K]
  ) => {
    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (exam.id !== examId) return exam;
        const updated: Exam = { ...exam, [field]: value };
        scheduleCloudExamSync(updated);
        return updated;
      }),
    }));
  };

  // Registra sessione del Timer di Studio (supporta anche esercizi e voto simulazione scritto)
  const handleLogStudySession = (
    examId: string,
    minutes: number,
    pagesRead: number,
    topicsStudied: string,
    modeLabel: string,
    extra?: { exercisesCompleted?: number; mockScore?: number }
  ) => {
    const targetExam = exams.find((e) => e.id === examId);
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    const exercisesDone = Math.max(0, extra?.exercisesCompleted ?? 0);

    const newSession: StudySessionRecord = {
      id: `sess-${Date.now()}`,
      examId,
      examTitle: targetExam?.title || 'Esame',
      date: todayDate,
      startedAt: hhmm,
      durationMinutes: Math.max(1, minutes),
      pagesCompleted: Math.max(0, pagesRead),
      exercisesCompleted: exercisesDone > 0 ? exercisesDone : undefined,
      mockScore: extra?.mockScore,
      topicsStudied:
        topicsStudied.trim() || 'Sessione di studio registrata dal timer',
      mode: modeLabel || 'Timer',
    };

    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (exam.id !== examId) return exam;
        const existing = exam.dailyLogs[todayDate];
        const currentPages = existing?.skipped ? 0 : existing?.pagesCompleted ?? 0;
        const currentExercises = existing?.skipped
          ? 0
          : existing?.exercisesCompleted ?? 0;
        const currentPapers = existing?.skipped
          ? 0
          : existing?.pastPapersCompleted ?? 0;
        const currentMinutes = existing?.studyMinutes ?? 0;
        const updated: Exam = {
          ...exam,
          dailyLogs: {
            ...exam.dailyLogs,
            [todayDate]: {
              date: todayDate,
              pagesCompleted: currentPages + Math.max(0, pagesRead),
              exercisesCompleted: currentExercises + exercisesDone,
              pastPapersCompleted: currentPapers,
              skipped: false,
              confirmed: true,
              studyMinutes: currentMinutes + Math.max(0, minutes),
              ...(existing?.note ? { note: existing.note } : {}),
            },
          },
        };
        scheduleCloudExamSync(updated);
        return updated;
      }),
      sessions: [newSession, ...acc.sessions],
    }));

    if (firebaseUser && activeAccount?.source === 'cloud') {
      const safeSessId = sanitizeFirestoreDocId(newSession.id);
      void saveCloudSession(firebaseUser.uid, newSession, false)
        .then(() => {
          knownCloudSessionIdsRef.current.add(safeSessId);
          knownCloudSessionIdsRef.current.add(newSession.id);
          setCloudSyncError(null);
        })
        .catch(() => {
          setCloudSyncError(
            'Errore nel salvataggio della sessione nel Cloud. Apri Account e premi "Sincronizza Ora nel Cloud".'
          );
        });
    }
  };

  // Registra una sessione manuale
  const handleAddManualSession = (sessionData: Omit<StudySessionRecord, 'id'>) => {
    const newSession: StudySessionRecord = {
      ...sessionData,
      id: `sess-${Date.now()}`,
    };

    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (exam.id !== newSession.examId) return exam;
        const existing = exam.dailyLogs[newSession.date];
        const currentPages = existing?.skipped ? 0 : existing?.pagesCompleted ?? 0;
        const currentMinutes = existing?.studyMinutes ?? 0;
        const updated: Exam = {
          ...exam,
          dailyLogs: {
            ...exam.dailyLogs,
            [newSession.date]: {
              date: newSession.date,
              pagesCompleted: currentPages + Math.max(0, newSession.pagesCompleted),
              skipped: false,
              confirmed: true,
              studyMinutes: currentMinutes + Math.max(0, newSession.durationMinutes),
              ...(existing?.note ? { note: existing.note } : {}),
            },
          },
        };
        scheduleCloudExamSync(updated);
        return updated;
      }),
      sessions: [newSession, ...acc.sessions],
    }));

    if (firebaseUser && activeAccount?.source === 'cloud') {
      const safeSessId = sanitizeFirestoreDocId(newSession.id);
      void saveCloudSession(firebaseUser.uid, newSession, false)
        .then(() => {
          knownCloudSessionIdsRef.current.add(safeSessId);
          knownCloudSessionIdsRef.current.add(newSession.id);
          setCloudSyncError(null);
        })
        .catch(() => {
          setCloudSyncError(
            'Errore nel salvataggio della sessione manuale nel Cloud. Riprova dalla sezione Account.'
          );
        });
    }
  };

  const handleUpdateSessionTopics = (sessionId: string, topicsStudied: string) => {
    updateActiveAccount((acc) => ({
      ...acc,
      sessions: acc.sessions.map((s) =>
        s.id === sessionId ? { ...s, topicsStudied } : s
      ),
    }));
    if (firebaseUser && activeAccount?.source === 'cloud') {
      void updateCloudSessionTopics(firebaseUser.uid, sessionId, topicsStudied)
        .then(() => setCloudSyncError(null))
        .catch(() => {
          setCloudSyncError('Errore durante l’aggiornamento degli argomenti nel Cloud.');
        });
    }
  };

  const handleDeleteSession = (sessionId: string) => {
    updateActiveAccount((acc) => ({
      ...acc,
      sessions: acc.sessions.filter((s) => s.id !== sessionId),
    }));
    if (firebaseUser && activeAccount?.source === 'cloud') {
      const safeSessId = sanitizeFirestoreDocId(sessionId);
      knownCloudSessionIdsRef.current.delete(sessionId);
      knownCloudSessionIdsRef.current.delete(safeSessId);
      void deleteCloudSession(firebaseUser.uid, sessionId).catch(() => {
        setCloudSyncError('Errore durante l’eliminazione della sessione dal Cloud.');
      });
    }
  };

  const handleCreateExam = (newExam: Exam) => {
    updateActiveAccount((acc) => ({
      ...acc,
      exams: [...acc.exams, newExam],
    }));
    setSelectedTimerExamId(newExam.id);
    setSelectedNotesExamId(newExam.id);
    if (firebaseUser && activeAccount?.source === 'cloud') {
      const safeId = sanitizeFirestoreDocId(newExam.id);
      pendingCloudExamsRef.current[newExam.id] = newExam;
      void saveCloudExam(firebaseUser.uid, newExam, false)
        .then(() => {
          knownCloudExamIdsRef.current.add(safeId);
          knownCloudExamIdsRef.current.add(newExam.id);
          if (pendingCloudExamsRef.current[newExam.id] === newExam) {
            delete pendingCloudExamsRef.current[newExam.id];
          }
          setCloudSyncError(null);
        })
        .catch(() => {
          setCloudSyncError(
            `Errore nel salvataggio nel Cloud dell’esame "${newExam.title}". Apri Account e premi "Sincronizza Ora nel Cloud".`
          );
        });
    }
  };

  const handleDeleteExam = (examId: string) => {
    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.filter((e) => e.id !== examId),
    }));
    if (firebaseUser && activeAccount?.source === 'cloud') {
      const safeId = sanitizeFirestoreDocId(examId);
      const timerId = debounceExamTimersRef.current[examId];
      if (timerId) {
        window.clearTimeout(timerId);
        delete debounceExamTimersRef.current[examId];
      }
      delete pendingCloudExamsRef.current[examId];
      knownCloudExamIdsRef.current.delete(examId);
      knownCloudExamIdsRef.current.delete(safeId);
      void deleteCloudExam(firebaseUser.uid, examId).catch(() => {
        setCloudSyncError('Errore durante l’eliminazione dell’esame dal Cloud.');
      });
    }
  };

  const handleAddNote = (
    examId: string,
    noteData: Omit<ExamTopicNote, 'id' | 'createdAt' | 'mastered'>
  ) => {
    const newNote: ExamTopicNote = {
      ...noteData,
      id: `note-${Date.now()}`,
      createdAt: todayDate,
      mastered: false,
    };

    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (exam.id !== examId) return exam;
        const updated: Exam = { ...exam, notes: [newNote, ...exam.notes] };
        scheduleCloudExamSync(updated);
        return updated;
      }),
    }));
  };

  const handleToggleMastered = (examId: string, noteId: string) => {
    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (exam.id !== examId) return exam;
        const updated: Exam = {
          ...exam,
          notes: exam.notes.map((n) =>
            n.id === noteId ? { ...n, mastered: !n.mastered } : n
          ),
        };
        scheduleCloudExamSync(updated);
        return updated;
      }),
    }));
  };

  const handleRateNote = (examId: string, noteId: string, rating: RecallRating) => {
    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (exam.id !== examId) return exam;
        const updated: Exam = {
          ...exam,
          notes: exam.notes.map((n) =>
            n.id === noteId ? computeNextReviewUpdate(n, todayDate, rating) : n
          ),
        };
        scheduleCloudExamSync(updated);
        return updated;
      }),
    }));
  };

  const handleDeleteNote = (examId: string, noteId: string) => {
    updateActiveAccount((acc) => ({
      ...acc,
      exams: acc.exams.map((exam) => {
        if (exam.id !== examId) return exam;
        const updated: Exam = {
          ...exam,
          notes: exam.notes.filter((n) => n.id !== noteId),
        };
        scheduleCloudExamSync(updated);
        return updated;
      }),
    }));
  };

  // --- Gestione Amicizie (Cloud Firestore + Locale) ---
  const handleSendFriendRequestByCode = async (rawCode: string) => {
    if (!activeAccount) return;
    const cleanCode = rawCode.trim().toUpperCase();
    setFriendActionError(null);
    setFriendActionMessage(null);

    if (cleanCode === (activeAccount.friendCode || '').toUpperCase()) {
      setFriendActionError('Non puoi inviare una richiesta di amicizia al tuo stesso account.');
      return;
    }

    setIsFriendActionLoading(true);
    try {
      if (activeAccount.source === 'cloud' && firebaseUser) {
        const target = await lookupCloudFriendByCode(cleanCode);
        if (!target) {
          setFriendActionError(
            `Nessun account Cloud trovato con Codice Amico "${cleanCode}".`
          );
          return;
        }
        if (target.ownerId === firebaseUser.uid) {
          setFriendActionError('Non puoi inviare una richiesta di amicizia a te stesso.');
          return;
        }
        const fid = buildDeterministicFriendshipId(firebaseUser.uid, target.ownerId);
        if (cloudFriendships.some((f) => f.id === fid && f.status !== 'declined')) {
          setFriendActionError('Esiste già una richiesta o un’amicizia attiva con questo account.');
          return;
        }

        const created = await sendCloudFriendRequest(
          firebaseUser.uid,
          `${activeAccount.firstName} ${activeAccount.lastName}`,
          activeAccount.degreeCourse,
          target
        );
        setCloudFriendships((prev) => [
          created,
          ...prev.filter((f) => f.id !== created.id),
        ]);
        setFriendActionMessage(
          `Richiesta di amicizia inviata a ${target.firstName} ${target.lastName}. Appena l’accetterà, potrete vedere reciprocamente i vostri piani di studio.`
        );
      } else {
        // Modalità Account Locali sul dispositivo
        const targetAcc = accounts.find(
          (a) =>
            a.source === 'local' &&
            (a.friendCode || '').toUpperCase() === cleanCode
        );
        if (!targetAcc) {
          setFriendActionError(
            `Nessun account locale trovato con codice "${cleanCode}". Per aggiungere colleghi su altri dispositivi, accedi con Google (Cloud).`
          );
          return;
        }
        const fid = buildDeterministicFriendshipId(activeAccount.id, targetAcc.id);
        if (localFriendships.some((f) => f.id === fid && f.status !== 'declined')) {
          setFriendActionError('Esiste già una richiesta o un’amicizia attiva con questo account.');
          return;
        }

        const userIds: [string, string] =
          activeAccount.id < targetAcc.id
            ? [activeAccount.id, targetAcc.id]
            : [targetAcc.id, activeAccount.id];

        const newRecord: FriendshipRecord = {
          id: fid,
          userIds,
          requesterId: activeAccount.id,
          recipientId: targetAcc.id,
          requesterName: `${activeAccount.firstName} ${activeAccount.lastName}`,
          requesterDegree: activeAccount.degreeCourse,
          recipientName: `${targetAcc.firstName} ${targetAcc.lastName}`,
          recipientDegree: targetAcc.degreeCourse,
          status: 'pending',
          createdAt: todayDate,
          source: 'local',
        };
        setLocalFriendships((prev) => [
          newRecord,
          ...prev.filter((f) => f.id !== fid),
        ]);
        setFriendActionMessage(
          `Richiesta inviata a ${targetAcc.firstName} ${targetAcc.lastName}. Passa al suo account per accettarla e attivare la vista reciproca.`
        );
      }
    } catch {
      setFriendActionError(
        'Impossibile inviare la richiesta in questo momento. Riprova tra poco.'
      );
    } finally {
      setIsFriendActionLoading(false);
    }
  };

  const handleRespondFriendRequest = async (
    friendship: FriendshipRecord,
    decision: 'accepted' | 'declined'
  ) => {
    setFriendActionError(null);
    setFriendActionMessage(null);
    setIsFriendActionLoading(true);
    try {
      if (friendship.source === 'cloud' && firebaseUser) {
        await respondToCloudFriendRequest(friendship.id, decision);
        setCloudFriendships((prev) =>
          prev.map((f) => (f.id === friendship.id ? { ...f, status: decision } : f))
        );
      } else {
        setLocalFriendships((prev) =>
          prev.map((f) => (f.id === friendship.id ? { ...f, status: decision } : f))
        );
      }
      setFriendActionMessage(
        decision === 'accepted'
          ? `Amicizia accettata con ${friendship.requesterName}! Ora potete vedere reciprocamente il piano di studio.`
          : `Richiesta di ${friendship.requesterName} rifiutata.`
      );
    } catch {
      setFriendActionError('Errore durante l’aggiornamento della richiesta.');
    } finally {
      setIsFriendActionLoading(false);
    }
  };

  const handleRemoveFriendship = async (friendship: FriendshipRecord) => {
    setFriendActionError(null);
    setFriendActionMessage(null);
    setIsFriendActionLoading(true);
    try {
      if (friendship.source === 'cloud' && firebaseUser) {
        await removeCloudFriendship(friendship.id);
        setCloudFriendships((prev) => prev.filter((f) => f.id !== friendship.id));
      } else {
        setLocalFriendships((prev) => prev.filter((f) => f.id !== friendship.id));
      }
      setFriendActionMessage('Collegamento rimosso: la condivisione del piano è stata revocata.');
    } catch {
      setFriendActionError('Errore durante la rimozione dell’amicizia.');
    } finally {
      setIsFriendActionLoading(false);
    }
  };

  const handleViewFriendStudyPlan = async (friendship: FriendshipRecord) => {
    const other = getOtherParty(friendship, activeUserIdentityId);
    if (!canViewStudyPlan(activeFriendships, activeUserIdentityId, other.id)) {
      setFriendActionError('L’amicizia deve essere accettata per vedere il piano di studio.');
      return;
    }

    if (friendship.source === 'cloud' && firebaseUser) {
      setViewingFriendPlan({
        isOpen: true,
        friendName: other.name,
        friendDegree: other.degree,
        exams: [],
        isLoading: true,
        errorMessage: null,
      });
      try {
        const shared = await loadFriendSharedStudyPlan(other.id);
        if (!shared) {
          setViewingFriendPlan((prev) => ({
            ...prev,
            isLoading: false,
            errorMessage: 'Piano di studio non disponibile o amicizia revocata.',
          }));
          return;
        }
        setViewingFriendPlan({
          isOpen: true,
          friendName: `${shared.firstName} ${shared.lastName}`.trim() || other.name,
          friendDegree: shared.degreeCourse || other.degree,
          exams: shared.exams,
          weeklyCapacity: shared.weeklyCapacity,
          isLoading: false,
          errorMessage: null,
        });
      } catch {
        setViewingFriendPlan((prev) => ({
          ...prev,
          isLoading: false,
          errorMessage:
            'Impossibile leggere il piano dal Cloud. Verifica che l’amicizia sia attiva.',
        }));
      }
    } else {
      const targetAcc = accounts.find((a) => a.id === other.id);
      setViewingFriendPlan({
        isOpen: true,
        friendName: targetAcc
          ? `${targetAcc.firstName} ${targetAcc.lastName}`
          : other.name,
        friendDegree: targetAcc?.degreeCourse || other.degree,
        exams: targetAcc?.exams || [],
        weeklyCapacity: targetAcc?.weeklyCapacity,
        isLoading: false,
        errorMessage: targetAcc ? null : 'Account non trovato sul dispositivo.',
      });
    }
  };

  // Gestione Account Studente
  const handleSelectAccount = (accountId: string, navigateToDashboard = false) => {
    setActiveAccountId(accountId);
    setFriendActionError(null);
    setFriendActionMessage(null);
    if (navigateToDashboard) {
      setActiveTab('oggi');
    }
  };

  const handleCreateLocalAccount = (data: {
    firstName: string;
    lastName: string;
    degreeCourse: string;
    starterPreset: 'none' | 'medicina' | 'ingegneria';
  }) => {
    const newAccId = `acc-${Date.now()}`;
    const starterExams =
      data.starterPreset === 'medicina'
        ? createInitialExams(todayDate)
        : data.starterPreset === 'ingegneria'
        ? createEngineeringDemoExams(todayDate)
        : [];
    const starterSessions =
      data.starterPreset === 'medicina'
        ? createInitialSessions(todayDate)
        : data.starterPreset === 'ingegneria'
        ? createEngineeringInitialSessions(todayDate)
        : [];

    const newAccount: StudentAccount = normalizeAccount({
      id: newAccId,
      firstName: data.firstName,
      lastName: data.lastName,
      degreeCourse: data.degreeCourse,
      createdAt: todayDate,
      source: 'local',
      exams: starterExams,
      sessions: starterSessions,
    });

    setAccounts((prev) => [...prev, newAccount]);
    setActiveAccountId(newAccId);
  };

  const handleUpdateActiveAccountProfile = (data: {
    firstName: string;
    lastName: string;
    degreeCourse: string;
  }) => {
    updateActiveAccount((acc) => ({
      ...acc,
      firstName: data.firstName,
      lastName: data.lastName,
      degreeCourse: data.degreeCourse,
    }));

    if (firebaseUser && activeAccount?.source === 'cloud') {
      void saveCloudProfile(
        firebaseUser.uid,
        {
          firstName: data.firstName,
          lastName: data.lastName,
          degreeCourse: data.degreeCourse,
          email: firebaseUser.email || activeAccount.email || '',
          friendCode: activeAccount.friendCode,
          weeklyCapacity: activeAccount.weeklyCapacity,
        },
        cloudProfileExistsRef.current
      )
        .then(() => {
          cloudProfileExistsRef.current = true;
          setCloudSyncError(null);
          setCloudStatusMessage('Profilo aggiornato nel Cloud Firebase.');
        })
        .catch(() => {
          setCloudSyncError(
            'Errore durante il salvataggio delle modifiche al profilo nel Cloud. Premi "Riprova salvataggio".'
          );
        });
    }
  };

  const handleDeleteLocalAccount = (accountId: string) => {
    setAccounts((prev) => {
      const remaining = prev.filter((a) => a.id !== accountId);
      if (remaining.length === 0) return prev;
      if (activeAccountId === accountId) {
        setActiveAccountId(remaining[0].id);
      }
      return remaining;
    });
    setLocalFriendships((prev) => prev.filter((f) => !f.userIds.includes(accountId)));
  };

  const handleSignInGoogle = async () => {
    setIsCloudSyncing(true);
    setCloudStatusMessage(null);
    setCloudSyncError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setCloudSyncError(formatFirebaseAuthErrorItalian(err));
      setIsCloudSyncing(false);
    }
  };

  const handleSignOutGoogle = async () => {
    try {
      await flushPendingCloudExamSyncs();
      await signOut(auth);
      setCloudStatusMessage('Disconnesso da Google Cloud.');
      setCloudSyncError(null);
    } catch {
      // Ignore
    }
  };

  const syncAccountPayloadToCloud = async (sourceAccount: StudentAccount, switchToCloudAfter: boolean) => {
    if (!firebaseUser) return;
    setIsCloudSyncing(true);
    setCloudSyncError(null);
    try {
      await flushPendingCloudExamSyncs();
      const existingCloudAcc = accounts.find((a) => a.id === `cloud-${firebaseUser.uid}`);
      const stableFriendCode =
        existingCloudAcc?.friendCode ||
        (sourceAccount.source === 'cloud' ? sourceAccount.friendCode : undefined) ||
        generateFriendCode(sourceAccount.firstName, firebaseUser.uid);

      await saveCloudProfile(
        firebaseUser.uid,
        {
          firstName: sourceAccount.firstName,
          lastName: sourceAccount.lastName,
          degreeCourse: sourceAccount.degreeCourse,
          email: firebaseUser.email || '',
          friendCode: stableFriendCode,
          weeklyCapacity: sourceAccount.weeklyCapacity,
        },
        cloudProfileExistsRef.current
      );
      cloudProfileExistsRef.current = true;

      const plan = computeLocalToCloudMigrationPlan({
        localExams: sourceAccount.exams,
        localSessions: sourceAccount.sessions,
        existingCloudExamIds: knownCloudExamIdsRef.current,
        existingCloudSessionIds: knownCloudSessionIdsRef.current,
      });

      for (const ex of plan.examsToCreate) {
        const safeId = sanitizeFirestoreDocId(ex.id);
        await saveCloudExam(firebaseUser.uid, ex, false);
        knownCloudExamIdsRef.current.add(safeId);
        knownCloudExamIdsRef.current.add(ex.id);
        delete pendingCloudExamsRef.current[ex.id];
      }
      for (const ex of plan.examsToUpdate) {
        const safeId = sanitizeFirestoreDocId(ex.id);
        await saveCloudExam(firebaseUser.uid, ex, true);
        knownCloudExamIdsRef.current.add(safeId);
        knownCloudExamIdsRef.current.add(ex.id);
        delete pendingCloudExamsRef.current[ex.id];
      }
      for (const s of plan.sessionsToCreate) {
        const safeId = sanitizeFirestoreDocId(s.id);
        await saveCloudSession(firebaseUser.uid, s, false);
        knownCloudSessionIdsRef.current.add(safeId);
        knownCloudSessionIdsRef.current.add(s.id);
      }

      if (switchToCloudAfter) {
        setActiveAccountId(`cloud-${firebaseUser.uid}`);
      }

      setCloudStatusMessage(
        `Sincronizzati nel Cloud ${sourceAccount.exams.length} esami e ${plan.sessionsToCreate.length} nuove sessioni (${plan.skippedSessionCount} già presenti). I dati sono ora disponibili su tutti i tuoi dispositivi.`
      );
    } catch {
      setCloudSyncError(
        'Errore durante il salvataggio nel Cloud. Verifica la connessione e premi "Riprova salvataggio".'
      );
    } finally {
      setIsCloudSyncing(false);
    }
  };

  const handlePushCurrentToCloud = async () => {
    if (!firebaseUser || !activeAccount) return;
    await syncAccountPayloadToCloud(activeAccount, activeAccount.source === 'local');
  };

  const handleImportLocalAccountToCloud = async (localAccountId: string) => {
    if (!firebaseUser) return;
    const localAcc = accounts.find((a) => a.id === localAccountId);
    if (!localAcc) return;
    await syncAccountPayloadToCloud(localAcc, true);
  };

  const handleOpenExamNotes = (examId: string) => {
    setSelectedNotesExamId(examId);
    setNotesInitialMode('notes');
    setActiveTab('quaderno');
  };

  const handleOpenOralSimulator = () => {
    setNotesInitialMode('simulator');
    setActiveTab('quaderno');
  };

  const handleOpenNewExamOnDate = (dateStr: string) => {
    setPrefilledExamDate(dateStr);
    setIsNewExamModalOpen(true);
  };

  // --- Handler Aula Studio Insieme ---

  const formatCurrentHHMM = () => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
  };

  const handleCreateStudyRoom = async (params: {
    title: string;
    invitedFriends: Array<{ userId: string; name: string; degreeCourse: string }>;
    modeLabel: string;
    durationMinutes: number;
  }) => {
    if (!activeAccount || !activeUserIdentityId) return;
    const nowTimeLabel = formatCurrentHHMM();
    const roomId = `room-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const hostFullName = `${activeAccount.firstName} ${activeAccount.lastName}`.trim();

    const newRoom = createStudyRoomObject({
      id: roomId,
      host: {
        userId: activeUserIdentityId,
        name: hostFullName,
        degreeCourse: activeAccount.degreeCourse,
        examTitle: exams[0]?.title || 'Sessione di studio',
      },
      invitedFriends: params.invitedFriends,
      title: params.title,
      modeLabel: params.modeLabel,
      durationMinutes: params.durationMinutes,
      todayDate,
      nowTimeLabel,
      source: isCloudModeActive ? 'cloud' : 'local',
    });

    const welcomeMsg: StudyRoomMessage = {
      id: `msg-${Date.now()}-open`,
      roomId,
      senderId: activeUserIdentityId,
      senderName: hostFullName,
      text: `Ha aperto la sessione "${newRoom.title}" (${newRoom.timerMode}).`,
      kind: 'checkin',
      createdAtMs: Date.now(),
      timeLabel: nowTimeLabel,
    };

    if (isCloudModeActive) {
      await createCloudStudyRoom(newRoom);
      await postCloudStudyRoomMessage(roomId, {
        id: welcomeMsg.id,
        senderId: welcomeMsg.senderId,
        senderName: welcomeMsg.senderName,
        text: welcomeMsg.text,
        kind: welcomeMsg.kind,
      }).catch(() => {});
    } else {
      setLocalStudyRooms((prev) => [newRoom, ...prev]);
      setLocalRoomMessages((prev) => ({
        ...prev,
        [roomId]: [welcomeMsg],
      }));
    }

    setActiveRoomId(roomId);
    setPreselectedRoomFriendId(null);
  };

  const handleRoomTimerAction = async (
    roomId: string,
    action:
      | { type: 'start'; nowMs: number }
      | { type: 'pause'; nowMs: number }
      | { type: 'reset' }
      | { type: 'preset'; modeLabel: string; minutes: number }
  ) => {
    const target = activeRooms.find((r) => r.id === roomId);
    if (!target) return;

    const updated = applyRoomTimerTransition(target, action);
    if (action.type === 'start' && updated.participants[activeUserIdentityId]) {
      updated.participants = {
        ...updated.participants,
        [activeUserIdentityId]: {
          ...updated.participants[activeUserIdentityId],
          status: 'studying',
          lastActiveAt: formatCurrentHHMM(),
        },
      };
    }

    if (isCloudModeActive) {
      await updateCloudStudyRoom(roomId, updated);
    } else {
      setLocalStudyRooms((prev) =>
        prev.map((r) => (r.id === roomId ? updated : r))
      );
    }
  };

  const handleUpdateMyParticipantState = async (
    roomId: string,
    patch: {
      examTitle: string;
      goalText: string;
      status: ParticipantStudyStatus;
      pagesDone: number;
      exercisesDone: number;
    }
  ) => {
    if (!activeAccount || !activeUserIdentityId) return;
    const target = activeRooms.find((r) => r.id === roomId);
    if (!target) return;

    const hostFullName = `${activeAccount.firstName} ${activeAccount.lastName}`.trim();
    const existingMe = target.participants[activeUserIdentityId];
    const updated: StudyRoom = {
      ...target,
      participants: {
        ...target.participants,
        [activeUserIdentityId]: {
          userId: activeUserIdentityId,
          name: existingMe?.name || hostFullName,
          degreeCourse: existingMe?.degreeCourse || activeAccount.degreeCourse,
          examTitle: patch.examTitle,
          goalText: patch.goalText,
          status: patch.status,
          pagesDone: Math.max(0, patch.pagesDone),
          exercisesDone: Math.max(0, patch.exercisesDone),
          lastActiveAt: formatCurrentHHMM(),
        },
      },
    };

    if (isCloudModeActive) {
      await updateCloudStudyRoom(roomId, updated);
    } else {
      setLocalStudyRooms((prev) =>
        prev.map((r) => (r.id === roomId ? updated : r))
      );
    }
  };

  const handleSendRoomMessage = async (
    roomId: string,
    text: string,
    kind: 'chat' | 'checkin'
  ) => {
    if (!activeAccount || !activeUserIdentityId) return;
    const trimmed = text.trim();
    if (!trimmed) return;

    const senderName = `${activeAccount.firstName} ${activeAccount.lastName}`.trim();
    const msg: StudyRoomMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      roomId,
      senderId: activeUserIdentityId,
      senderName,
      text: trimmed.slice(0, 400),
      kind,
      createdAtMs: Date.now(),
      timeLabel: formatCurrentHHMM(),
    };

    if (isCloudModeActive) {
      await postCloudStudyRoomMessage(roomId, {
        id: msg.id,
        senderId: msg.senderId,
        senderName: msg.senderName,
        text: msg.text,
        kind: msg.kind,
      });
    } else {
      setLocalRoomMessages((prev) => ({
        ...prev,
        [roomId]: appendRoomMessageIdempotent(prev[roomId] || [], msg),
      }));
    }
  };

  const handleEndOrDeleteRoom = async (
    roomId: string,
    action: 'end' | 'delete'
  ) => {
    const target = activeRooms.find((r) => r.id === roomId);
    if (!target) return;

    if (action === 'end') {
      const paused =
        target.timerStatus === 'running'
          ? applyRoomTimerTransition(target, { type: 'pause', nowMs: Date.now() })
          : target;
      const ended: StudyRoom = {
        ...paused,
        roomStatus: 'ended',
      };
      if (isCloudModeActive) {
        await updateCloudStudyRoom(roomId, ended);
      } else {
        setLocalStudyRooms((prev) =>
          prev.map((r) => (r.id === roomId ? ended : r))
        );
      }
      return;
    }

    if (isCloudModeActive) {
      await deleteCloudStudyRoom(roomId);
    } else {
      setLocalStudyRooms((prev) => prev.filter((r) => r.id !== roomId));
      setLocalRoomMessages((prev) => {
        const next = { ...prev };
        delete next[roomId];
        return next;
      });
    }
    if (activeRoomId === roomId) {
      setActiveRoomId(null);
    }
  };

  const handleStartStudyTogetherWithFriend = (friendId: string) => {
    setPreselectedRoomFriendId(friendId);
    setActiveTab('aula');
  };

  const activeFullName = activeAccount
    ? `${activeAccount.firstName} ${activeAccount.lastName}`
    : 'Account';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: Brand | 6 single-line nav links | Account + Cloud/Nuovo Esame */}
      <header className="no-print flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-4 gap-y-2 px-4 sm:px-6 py-3.5 bg-white border-b border-slate-200 sticky top-0 z-30">
        <a
          href="#oggi"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('oggi');
          }}
          className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          MedPlan Studio
        </a>

        <nav
          aria-label="Navigazione principale"
          className="order-3 lg:order-2 w-full lg:w-auto flex items-center gap-4 text-sm font-medium text-slate-600 overflow-x-auto pb-0.5 lg:pb-0"
        >
          <button
            type="button"
            onClick={() => setActiveTab('oggi')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'oggi'
                ? 'border-blue-600 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Piano Oggi
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('calendario')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'calendario'
                ? 'border-blue-600 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Calendario Esami
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('esami')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'esami'
                ? 'border-blue-600 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Programma & Pagine
          </button>
          <button
            type="button"
            onClick={() => {
              setNotesInitialMode('notes');
              setActiveTab('quaderno');
            }}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'quaderno'
                ? 'border-blue-600 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Quaderno & Note
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('registro')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'registro'
                ? 'border-blue-600 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Registro & Grafici
          </button>
          <button
            type="button"
            data-testid="topbar-aula-btn"
            onClick={() => setActiveTab('aula')}
            className={`inline-flex items-center gap-1.5 py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'aula'
                ? 'border-blue-600 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            <span>Aula Studio</span>
            {hasLiveStudyRoom && (
              <span
                aria-label="Sessione di studio attiva"
                className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"
              />
            )}
          </button>
        </nav>

        <div className="order-2 lg:order-3 flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            data-testid="topbar-account-btn"
            onClick={() => {
              setAccountInitialSubTab('profiles');
              setActiveTab('account');
            }}
            aria-label={`Apri gestione account e amici (${activeFullName})`}
            className={`inline-flex items-center gap-1.5 px-2 sm:px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 max-w-[100px] sm:max-w-[200px] ${
              activeTab === 'account'
                ? 'bg-blue-50 text-blue-800 border-blue-200'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {activeAccount?.source === 'cloud' ? (
              <Cloud className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            ) : (
              <User className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">{activeFullName}</span>
            {incomingFriendRequestCount > 0 && (
              <span className="font-mono text-[11px] font-bold text-blue-700 shrink-0">
                ({incomingFriendRequestCount})
              </span>
            )}
          </button>

          {!firebaseUser && (
            <button
              type="button"
              data-testid="topbar-cloud-signin-btn"
              disabled={isCloudSyncing}
              onClick={handleSignInGoogle}
              aria-label="Accedi con Google per sincronizzare su più dispositivi"
              className="inline-flex items-center gap-1.5 px-2 sm:px-3 py-2 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Cloud className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Accedi Cloud</span>
              <span className="sm:hidden">Cloud</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setPrefilledExamDate(undefined);
              setIsNewExamModalOpen(true);
            }}
            className="px-2.5 sm:px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <span className="hidden sm:inline">Nuovo Esame</span>
            <span className="sm:hidden">+ Esame</span>
          </button>
        </div>
      </header>

      {/* Contenuto Principale */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {cloudSyncError && activeTab !== 'account' && (
          <div
            role="alert"
            data-testid="global-cloud-sync-error"
            className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex flex-wrap items-center justify-between gap-3"
          >
            <span>{cloudSyncError}</span>
            <div className="flex items-center gap-2 shrink-0">
              {firebaseUser && (
                <button
                  type="button"
                  disabled={isCloudSyncing}
                  onClick={handlePushCurrentToCloud}
                  className="px-3 py-1.5 text-xs font-semibold bg-white border border-rose-300 text-rose-800 rounded-lg hover:bg-rose-100 disabled:opacity-50 whitespace-nowrap"
                >
                  {isCloudSyncing ? 'Salvataggio...' : 'Riprova salvataggio'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setCloudSyncError(null)}
                className="px-2 py-1.5 text-xs font-medium text-rose-700 hover:text-rose-950"
              >
                Chiudi
              </button>
            </div>
          </div>
        )}
        {activeTab === 'oggi' && (
          <DailyOverviewView
            todayDate={todayDate}
            exams={exams}
            plans={plans}
            paceForecast={paceForecast}
            dueReviewCount={dueReviewItems.length}
            selectedTimerExamId={selectedTimerExamId || exams[0]?.id || ''}
            onSelectTimerExam={setSelectedTimerExamId}
            onUpdateDailyPages={handleUpdateDailyPages}
            onUpdateDailyEngineeringProgress={handleUpdateDailyEngineeringProgress}
            onToggleSkipDay={handleToggleSkipDay}
            onAdjustExamPages={handleAdjustExamPages}
            onAdjustExamRepetitions={handleAdjustExamRepetitions}
            onLogStudySession={handleLogStudySession}
            onLogMockWrittenExam={handleLogMockWrittenExam}
            onOpenExamNotes={handleOpenExamNotes}
            onOpenOralSimulator={handleOpenOralSimulator}
            onOpenNewExamModal={() => {
              setPrefilledExamDate(undefined);
              setIsNewExamModalOpen(true);
            }}
          />
        )}

        {activeTab === 'calendario' && (
          <CalendarScheduleView
            todayDate={todayDate}
            exams={exams}
            plans={plans}
            weeklyCapacity={weeklyCapacity}
            onChangeDayCapacity={handleChangeDayCapacity}
            onResetWeeklyCapacity={handleResetWeeklyCapacity}
            onUpdateDailyPages={handleUpdateDailyPages}
            onUpdateDailyEngineeringProgress={handleUpdateDailyEngineeringProgress}
            onToggleMilestone={handleToggleMilestone}
            onToggleSkipDay={handleToggleSkipDay}
            onToggleSkipAllExamsOnDate={handleToggleSkipAllExamsOnDate}
            onOpenNewExamOnDate={handleOpenNewExamOnDate}
            onUpdateExamDate={(examId, newDate) =>
              handleUpdateExamField(examId, 'examDate', newDate)
            }
          />
        )}

        {activeTab === 'esami' && (
          <ExamsManagerView
            todayDate={todayDate}
            exams={exams}
            plans={plans}
            weeklyCapacity={weeklyCapacity}
            onChangeDayCapacity={handleChangeDayCapacity}
            onResetWeeklyCapacity={handleResetWeeklyCapacity}
            onOpenNewExamModal={() => {
              setPrefilledExamDate(undefined);
              setIsNewExamModalOpen(true);
            }}
            onUpdateExamField={handleUpdateExamField}
            onAdjustExamPages={handleAdjustExamPages}
            onAddChapter={handleAddChapter}
            onUpdateChapter={handleUpdateChapter}
            onDeleteChapter={handleDeleteChapter}
            onAddMilestone={handleAddMilestone}
            onToggleMilestone={handleToggleMilestone}
            onDeleteMilestone={handleDeleteMilestone}
            onDeleteExam={handleDeleteExam}
            onOpenExamNotes={handleOpenExamNotes}
          />
        )}

        {activeTab === 'quaderno' && (
          <TopicNotesView
            todayDate={todayDate}
            exams={exams}
            plans={plans}
            selectedExamId={selectedNotesExamId || exams[0]?.id || ''}
            studentLabel={`${activeFullName} (${activeAccount?.degreeCourse || ''})`}
            initialMode={notesInitialMode}
            onSelectExam={setSelectedNotesExamId}
            onAddNote={handleAddNote}
            onToggleMastered={handleToggleMastered}
            onRateNote={handleRateNote}
            onDeleteNote={handleDeleteNote}
          />
        )}

        {activeTab === 'registro' && (
          <StudyLogChartsView
            todayDate={todayDate}
            exams={exams}
            sessions={sessions}
            onAddManualSession={handleAddManualSession}
            onUpdateSessionTopics={handleUpdateSessionTopics}
            onDeleteSession={handleDeleteSession}
          />
        )}

        {activeTab === 'aula' && (
          <StudyTogetherView
            todayDate={todayDate}
            currentUserId={activeUserIdentityId}
            currentUserName={activeFullName}
            currentUserDegree={activeAccount?.degreeCourse || ''}
            accountSource={isCloudModeActive ? 'cloud' : 'local'}
            exams={exams}
            friendships={activeFriendships}
            rooms={activeRooms}
            activeRoomId={resolvedActiveRoomId}
            activeRoomMessages={activeRoomMessages}
            preselectedFriendId={preselectedRoomFriendId}
            onSelectRoom={setActiveRoomId}
            onCreateRoom={handleCreateStudyRoom}
            onRoomTimerAction={handleRoomTimerAction}
            onUpdateMyParticipantState={handleUpdateMyParticipantState}
            onSendMessage={handleSendRoomMessage}
            onEndOrDeleteRoom={handleEndOrDeleteRoom}
            onLogStudySession={handleLogStudySession}
            onOpenFriendsTab={() => {
              setAccountInitialSubTab('friends');
              setActiveTab('account');
            }}
          />
        )}

        {activeTab === 'account' && (
          <AccountManagerView
            accounts={accounts}
            activeAccountId={activeAccount?.id || ''}
            currentUserIdentityId={activeUserIdentityId}
            cloudUserEmail={firebaseUser?.email || null}
            isCloudSyncing={isCloudSyncing}
            cloudStatusMessage={cloudStatusMessage}
            cloudSyncError={cloudSyncError}
            friendships={activeFriendships}
            friendActionMessage={friendActionMessage}
            friendActionError={friendActionError}
            isFriendActionLoading={isFriendActionLoading}
            initialSubTab={accountInitialSubTab}
            onSelectAccount={handleSelectAccount}
            onCreateLocalAccount={handleCreateLocalAccount}
            onUpdateActiveAccountProfile={handleUpdateActiveAccountProfile}
            onDeleteLocalAccount={handleDeleteLocalAccount}
            onSignInGoogle={handleSignInGoogle}
            onSignOutGoogle={handleSignOutGoogle}
            onPushCurrentToCloud={handlePushCurrentToCloud}
            onImportLocalAccountToCloud={handleImportLocalAccountToCloud}
            onSendFriendRequestByCode={handleSendFriendRequestByCode}
            onRespondFriendRequest={handleRespondFriendRequest}
            onRemoveFriendship={handleRemoveFriendship}
            onViewFriendStudyPlan={handleViewFriendStudyPlan}
            onStartStudyTogetherWithFriend={handleStartStudyTogetherWithFriend}
          />
        )}
      </main>

      {/* Footer sobrio con riepilogo account attivo e ripristino esami demo */}
      <footer className="no-print border-t border-slate-200 bg-white px-6 py-4 mt-12">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>
            MedPlan Studio · Account attivo:{' '}
            <strong className="text-slate-700">{activeFullName}</strong> (
            {activeAccount?.degreeCourse})
          </span>
          <button
            type="button"
            onClick={() => {
              const resetExams = createInitialExams(todayDate);
              const resetSessions = createInitialSessions(todayDate);
              updateActiveAccount((acc) => ({
                ...acc,
                exams: resetExams,
                sessions: resetSessions,
              }));
              setSelectedTimerExamId(resetExams[0]?.id || '');
              setSelectedNotesExamId(resetExams[0]?.id || '');
            }}
            className="text-slate-600 hover:text-slate-900 underline"
          >
            Ripristina Esami Dimostrativi
          </button>
        </div>
      </footer>

      <NewExamModal
        isOpen={isNewExamModalOpen}
        todayDate={todayDate}
        prefilledExamDate={prefilledExamDate}
        onClose={() => setIsNewExamModalOpen(false)}
        onCreateExam={handleCreateExam}
      />

      <FriendStudyPlanModal
        isOpen={viewingFriendPlan.isOpen}
        todayDate={todayDate}
        friendName={viewingFriendPlan.friendName}
        friendDegree={viewingFriendPlan.friendDegree}
        exams={viewingFriendPlan.exams}
        myExams={exams}
        weeklyCapacity={viewingFriendPlan.weeklyCapacity}
        isLoading={viewingFriendPlan.isLoading}
        errorMessage={viewingFriendPlan.errorMessage}
        onClose={() =>
          setViewingFriendPlan((prev) => ({ ...prev, isOpen: false }))
        }
      />
    </div>
  );
}
