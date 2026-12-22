export type NoteCategory =
  | 'review'
  | 'new_topic'
  | 'professor_note'
  | 'formula_theorem'
  | 'error_log';

export type StudyMode = 'medicina' | 'ingegneria';

export type MilestoneCategory = 'progetto' | 'laboratorio' | 'esonero' | 'consegna';

export interface ExamMilestone {
  id: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  category: MilestoneCategory;
  completed: boolean;
}

export interface MockWrittenExam {
  id: string;
  date: string; // YYYY-MM-DD
  paperTitle: string;
  durationMinutes: number;
  score: number; // 0..30 (31 = 30 e lode)
  unsolvedNotes: string;
}

export interface ExerciseTypeEntry {
  id: string;
  name: string;
  targetCount: number;
  solvedAlone: number;
  solvedWithHelp: number;
  avgMinutes: number;
  inWrittenExamCount: number;
}

export interface PartialAssessment {
  id: string;
  title: string;
  weightPercent: number;
  dueDate: string; // YYYY-MM-DD
  minPassGrade: number;
  achievedGrade: number | null;
}

export type ProofMasteryState = 'enunciato' | 'guidata' | 'foglio_bianco';

export interface TheoremProofItem {
  id: string;
  title: string;
  state: ProofMasteryState;
  probability: 'alta' | 'media' | 'bassa';
}

export type EngineeringPhase =
  | 'preparazione_scritto'
  | 'giorno_scritto'
  | 'preparazione_orale'
  | 'giorno_orale'
  | 'completato';

export interface EngineeringPlanSummary {
  totalExercises: number;
  completedExercises: number;
  remainingExercises: number;
  todayPlannedExercises: number;
  todayCompletedExercises: number;
  futureDailyExercisesAvg: number;
  totalPastPapers: number;
  completedPastPapers: number;
  remainingPastPapers: number;
  todayPlannedPastPapers: number;
  todayCompletedPastPapers: number;
  oralExamDate?: string;
  daysUntilWritten: number;
  daysUntilOral: number | null;
  phase: EngineeringPhase;
  phaseFocusLabel: string;
  milestonesTotal: number;
  milestonesCompleted: number;
  nextMilestone: ExamMilestone | null;
  mockExamsCount: number;
  averageMockScore: number | null;
  latestMockScore: number | null;
}

export type ChapterDifficulty = 'bassa' | 'media' | 'alta';

export const CHAPTER_DIFFICULTY_WEIGHT: Record<ChapterDifficulty, number> = {
  bassa: 0.75,
  media: 1.0,
  alta: 1.45,
};

export interface ExamChapter {
  id: string;
  title: string;
  pages: number;
  difficulty: ChapterDifficulty;
  completedPages: number;
}

export interface ChapterAllocation {
  chapter: ExamChapter;
  weight: number;
  weightedPages: number;
  recommendedDays: number;
  recommendedPagesPerDay: number;
  completionPercentage: number;
}

/**
 * Mappa giorno settimana (0=Dom, 1=Lun .. 6=Sab) -> fattore carico studio:
 * 1 = Giorno pieno (100%), 0.5 = Tirocinio / Lezioni (50%), 0 = Riposo / Reparto (0%)
 */
export type WeeklyCapacityMap = Record<number, number>;

export const DEFAULT_WEEKLY_CAPACITY: WeeklyCapacityMap = {
  0: 1,
  1: 1,
  2: 1,
  3: 1,
  4: 1,
  5: 1,
  6: 1,
};

export interface ExamTopicNote {
  id: string;
  category: NoteCategory;
  title: string;
  content: string;
  pageReference?: string;
  priority: 'alta' | 'media' | 'bassa';
  mastered: boolean;
  createdAt: string;
  reviewCount?: number;
  lastReviewedAt?: string;
  nextReviewDate?: string;
  confidence?: 'bassa' | 'media' | 'alta';
}

export interface DailyStudyLog {
  date: string; // YYYY-MM-DD
  pagesCompleted: number;
  exercisesCompleted?: number; // Esercizi svolti (modalità Ingegneria)
  pastPapersCompleted?: number; // Temi d'esame completati (modalità Ingegneria)
  skipped: boolean; // "Oggi non ho studiato"
  confirmed: boolean; // Giornata confermata anche se parziale o 0
  studyMinutes: number;
  note?: string;
}

export interface Exam {
  id: string;
  title: string;
  professor: string;
  cfu: number;
  color: 'blue' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'teal';
  studyMode?: StudyMode; // Default 'medicina'
  startDate: string; // YYYY-MM-DD
  examDate: string; // YYYY-MM-DD (Data Appello / Prova Scritta, esclusa dallo studio)
  oralExamDate?: string; // YYYY-MM-DD opzionale (Doppia data Scritto + Orale)
  totalPages: number; // Pagine fisiche di teoria / dispense
  repetitions: number; // Numero di cicli completi (studio + ripetizioni)
  totalExercises?: number; // Esercizi numerici da svolgere prima dello scritto
  totalPastPapers?: number; // Temi d'esame completi da svolgere prima dello scritto
  bufferDays?: number; // Giorni cuscinetto pre-esame riservati al ripasso rapido
  chapters?: ExamChapter[]; // Suddivisione opzionale per capitoli/moduli con difficoltà
  milestones?: ExamMilestone[]; // Consegne intermedie progetto / laboratorio / esonero
  mockExams?: MockWrittenExam[]; // Simulazioni cronometrate di prove scritte con voto /30
  writtenExamDurationMinutes?: number; // Durata ufficiale della prova scritta in minuti (es. 120/180)
  exerciseTypes?: ExerciseTypeEntry[]; // Matrice tipologie di esercizi (da solo vs con soluzione + tempo medio)
  partials?: PartialAssessment[]; // Parziali/esoneri/progetti con peso % per calcolo voto finale
  targetGrade?: number; // Voto obiettivo /30 per il calcolatore ponderato
  theoremProofs?: TheoremProofItem[]; // Dimostrazioni obbligatorie per l'orale (3 stati)
  isBlockingPrerequisite?: boolean; // Esame propedeutico / bloccante
  unlocksExams?: string; // Esami sbloccati da questa propedeuticità
  dailyLogs: Record<string, DailyStudyLog>;
  notes: ExamTopicNote[];
}

export interface DayScheduleSlot {
  date: string; // YYYY-MM-DD
  isPast: boolean;
  isToday: boolean;
  isFuture: boolean;
  isExamDay: boolean;
  isOralExamDay?: boolean;
  isOralPrepDay?: boolean;
  isBufferDay: boolean;
  isRestDay: boolean;
  dayCapacityFactor: number; // 0, 0.5, 1
  skipped: boolean;
  confirmed: boolean;
  plannedPages: number;
  pagesCompleted: number;
  plannedExercises: number;
  exercisesCompleted: number;
  plannedPastPapers: number;
  pastPapersCompleted: number;
  studyMinutes: number;
  status:
    | 'exam_day'
    | 'oral_day'
    | 'oral_prep'
    | 'buffer_day'
    | 'rest_day'
    | 'skipped'
    | 'completed'
    | 'ahead'
    | 'partial'
    | 'pending'
    | 'missed';
}

export interface RepetitionBreakdown {
  currentPass: number; // 1..repetitions (o repetitions se completato)
  pagesInCurrentPass: number;
  passPercentage: number;
  completedFullPasses: number;
}

export interface ExamPlanSummary {
  examId: string;
  totalPhysicalPages: number;
  repetitions: number;
  totalTargetVolume: number; // totalPages * repetitions
  totalCompletedVolume: number;
  remainingVolume: number;
  completionPercentage: number;
  totalStudyMinutes: number;
  daysUntilExam: number; // Giorni di calendario tra todayDate (incluso) ed examDate (escluso)
  bufferDaysCount: number; // Giorni cuscinetto pre-esame attivi
  restDaysCount: number; // Giorni fissi di riposo/reparto (0%) nella finestra residua
  reducedDaysCount: number; // Giorni a carico ridotto tirocinio/lezioni (50%) nella finestra residua
  difficultyMultiplier: number; // Fattore medio difficoltà capitoli (1.0 se assenti)
  availableActiveDaysRemaining: number; // Giorni attivi (non saltati, non buffer, non riposo 0%)
  skippedDaysCount: number;
  todaySlot: DayScheduleSlot | null;
  currentDailyTarget: number; // Pagine da fare oggi (o primo giorno attivo)
  futureDailyAverage: number; // Media pagine/giorno sui giorni futuri attivi dopo oggi
  initialDailyAverage: number; // Media originale su tutta la finestra senza giorni saltati
  rescheduleDelta: number; // Differenza pag/giorno dovuta a rimodulazione
  repetitionBreakdown: RepetitionBreakdown;
  engineeringSummary?: EngineeringPlanSummary;
  schedule: DayScheduleSlot[];
  isUrgent: boolean;
  isOverloaded: boolean;
}

/**
 * Converte una stringa YYYY-MM-DD in oggetto Date UTC a mezzanotte
 */
export function parseISODate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/**
 * Formatta un oggetto Date UTC in YYYY-MM-DD
 */
export function formatISODate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Aggiunge N giorni a una data YYYY-MM-DD
 */
export function addDays(dateStr: string, days: number): string {
  const dt = parseISODate(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatISODate(dt);
}

/**
 * Differenza in giorni interi (dateB - dateA)
 */
export function diffDays(dateA: string, dateB: string): number {
  const a = parseISODate(dateA).getTime();
  const b = parseISODate(dateB).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

/**
 * Elenco di tutte le date YYYY-MM-DD da startDate a endDate (inclusi)
 */
export function getDateRange(startDate: string, endDate: string): string[] {
  const total = diffDays(startDate, endDate);
  if (total < 0) return [];
  const dates: string[] = [];
  for (let i = 0; i <= total; i++) {
    dates.push(addDays(startDate, i));
  }
  return dates;
}

/**
 * Restituisce il fattore di capacità studio (0, 0.5, 1) per una data secondo il ritmo settimanale
 */
export function getDayCapacity(
  dateStr: string,
  weeklyCapacity?: WeeklyCapacityMap
): number {
  if (!weeklyCapacity) return 1;
  const weekday = parseISODate(dateStr).getUTCDay(); // 0=Dom .. 6=Sab
  const raw = weeklyCapacity[weekday];
  if (raw === 0 || raw === 0.5 || raw === 1) return raw;
  return 1;
}

/**
 * Calcola il moltiplicatore medio di difficoltà dei capitoli dell'esame
 * (pesato sulle pagine residue dei capitoli, o su tutti i capitoli se tutti completati)
 */
export function computeExamDifficultyMultiplier(chapters?: ExamChapter[]): number {
  if (!chapters || chapters.length === 0) return 1;

  let weightedSum = 0;
  let pagesSum = 0;

  for (const ch of chapters) {
    const remPages = Math.max(0, ch.pages - (ch.completedPages || 0));
    const w = CHAPTER_DIFFICULTY_WEIGHT[ch.difficulty] ?? 1.0;
    weightedSum += remPages * w;
    pagesSum += remPages;
  }

  if (pagesSum === 0) {
    for (const ch of chapters) {
      const p = Math.max(0, ch.pages || 0);
      const w = CHAPTER_DIFFICULTY_WEIGHT[ch.difficulty] ?? 1.0;
      weightedSum += p * w;
      pagesSum += p;
    }
  }

  if (pagesSum === 0) return 1;
  return Number((weightedSum / pagesSum).toFixed(2));
}

/**
 * Calcola la ripartizione consigliata dei giorni attivi tra i capitoli dell'esame
 * in base a pagine * peso difficoltà (bassa 0.75x, media 1.0x, alta 1.45x).
 */
export function computeChapterAllocations(
  exam: Exam,
  plan: ExamPlanSummary
): ChapterAllocation[] {
  const chapters = exam.chapters || [];
  if (chapters.length === 0) return [];

  const totalDaysBudget = Math.max(
    1,
    diffDays(exam.startDate, exam.examDate) - plan.bufferDaysCount
  );

  const weightedList = chapters.map((ch) => {
    const weight = CHAPTER_DIFFICULTY_WEIGHT[ch.difficulty] ?? 1.0;
    const pages = Math.max(1, ch.pages || 1);
    return {
      chapter: ch,
      weight,
      weightedPages: Number((pages * weight).toFixed(1)),
    };
  });

  const totalWeighted = weightedList.reduce((acc, item) => acc + item.weightedPages, 0);

  return weightedList.map((item) => {
    const share = totalWeighted > 0 ? item.weightedPages / totalWeighted : 1 / chapters.length;
    const recommendedDays = Math.max(0.5, Number((totalDaysBudget * share).toFixed(1)));
    const totalPassPages = item.chapter.pages * exam.repetitions;
    const recommendedPagesPerDay = Math.max(
      1,
      Math.round(totalPassPages / recommendedDays)
    );
    const completionPercentage =
      item.chapter.pages > 0
        ? Math.min(
            100,
            Math.round(((item.chapter.completedPages || 0) / item.chapter.pages) * 100)
          )
        : 0;

    return {
      chapter: item.chapter,
      weight: item.weight,
      weightedPages: item.weightedPages,
      recommendedDays,
      recommendedPagesPerDay,
      completionPercentage,
    };
  });
}

/**
 * Calcola in quale ripetizione/ciclo di studio si trova lo studente
 */
export function calculateRepetitionBreakdown(
  totalPages: number,
  repetitions: number,
  totalCompletedVolume: number
): RepetitionBreakdown {
  if (totalPages <= 0 || repetitions <= 0) {
    return {
      currentPass: 1,
      pagesInCurrentPass: 0,
      passPercentage: 0,
      completedFullPasses: 0,
    };
  }
  const totalTarget = totalPages * repetitions;
  const clampedCompleted = Math.min(Math.max(0, totalCompletedVolume), totalTarget);
  const completedFullPasses = Math.min(
    repetitions,
    Math.floor(clampedCompleted / totalPages)
  );

  if (clampedCompleted >= totalTarget) {
    return {
      currentPass: repetitions,
      pagesInCurrentPass: totalPages,
      passPercentage: 100,
      completedFullPasses: repetitions,
    };
  }

  const currentPass = completedFullPasses + 1;
  const pagesInCurrentPass = clampedCompleted % totalPages;
  const passPercentage = Math.round((pagesInCurrentPass / totalPages) * 100);

  return {
    currentPass,
    pagesInCurrentPass,
    passPercentage,
    completedFullPasses,
  };
}

/**
 * Distribuisce un numero intero di pagine su N giorni attivi in modo esatto
 * (i primi `remainder` giorni ricevono `base + 1`, i restanti `base`).
 */
export function distributePagesAcrossDays(
  totalPagesToDistribute: number,
  activeDayCount: number
): number[] {
  if (activeDayCount <= 0) return [];
  const cleanTotal = Math.max(0, Math.round(totalPagesToDistribute));
  const base = Math.floor(cleanTotal / activeDayCount);
  const remainder = cleanTotal % activeDayCount;
  const result: number[] = [];
  for (let i = 0; i < activeDayCount; i++) {
    result.push(i < remainder ? base + 1 : base);
  }
  return result;
}

/**
 * Distribuisce un numero intero di pagine su N giorni pesati (es. 1.0 pieno, 0.5 tirocinio, 0 riposo)
 * garantendo che la somma esatta delle quote intere coincida sempre con `totalPagesToDistribute`.
 */
export function distributePagesWeighted(
  totalPagesToDistribute: number,
  weights: number[]
): number[] {
  if (weights.length === 0) return [];
  const cleanTotal = Math.max(0, Math.round(totalPagesToDistribute));
  const sanitizedWeights = weights.map((w) => (w > 0 ? w : 0));
  const totalWeight = sanitizedWeights.reduce((sum, w) => sum + w, 0);

  if (totalWeight <= 0) {
    return weights.map(() => 0);
  }

  const exactQuotas = sanitizedWeights.map((w) => (cleanTotal * w) / totalWeight);
  const floors = exactQuotas.map((q) => Math.floor(q));
  let remainder = cleanTotal - floors.reduce((sum, f) => sum + f, 0);

  // Largest Remainder Method (con tie-break deterministico a favore dei giorni con peso maggiore, poi primi giorni)
  const indicesByRemainder = exactQuotas
    .map((q, idx) => ({
      idx,
      frac: q - floors[idx],
      weight: sanitizedWeights[idx],
    }))
    .filter((item) => item.weight > 0)
    .sort((a, b) => {
      if (Math.abs(b.frac - a.frac) > 1e-9) return b.frac - a.frac;
      if (b.weight !== a.weight) return b.weight - a.weight;
      return a.idx - b.idx;
    });

  for (let i = 0; i < remainder && i < indicesByRemainder.length; i++) {
    floors[indicesByRemainder[i].idx] += 1;
  }

  return floors;
}

/**
 * Motore principale di calcolo e rimodulazione dinamica del piano di studio.
 * Esclude SEMPRE il giorno dell'esame (examDate) dall'assegnazione delle pagine,
 * rispetta i giorni cuscinetto pre-esame e il ritmo settimanale (tirocinio/riposo).
 */
export function computeExamPlan(
  exam: Exam,
  todayDate: string,
  weeklyCapacity?: WeeklyCapacityMap
): ExamPlanSummary {
  const totalPhysicalPages = Math.max(1, exam.totalPages);
  const repetitions = Math.max(1, exam.repetitions);
  const totalTargetVolume = totalPhysicalPages * repetitions;
  const difficultyMultiplier = computeExamDifficultyMultiplier(exam.chapters);

  const totalExercisesTarget = Math.max(0, Math.round(exam.totalExercises || 0));
  const totalPastPapersTarget = Math.max(0, Math.round(exam.totalPastPapers || 0));
  const hasOralDate = Boolean(exam.oralExamDate && exam.oralExamDate > exam.examDate);
  const isEngineering =
    exam.studyMode === 'ingegneria' ||
    totalExercisesTarget > 0 ||
    totalPastPapersTarget > 0 ||
    hasOralDate ||
    (exam.milestones?.length ?? 0) > 0 ||
    (exam.mockExams?.length ?? 0) > 0;

  // Finestra completa dal giorno di inizio fino all'ultimo appello (scritto o orale)
  const effectiveStart = exam.startDate <= todayDate ? exam.startDate : todayDate;
  const endHorizonDate = hasOralDate && exam.oralExamDate ? exam.oralExamDate : exam.examDate;
  const allDates = getDateRange(effectiveStart, endHorizonDate);

  // Giorni di studio = tutti i giorni PRIMA di examDate (escluso examDate)
  const studyWindowDates = allDates.filter((d) => d < exam.examDate);

  // Giorni Cuscinetto (Buffer) pre-esame: riservati al ripasso rapido (0 pagine nuove)
  const requestedBuffer = Math.min(14, Math.max(0, Math.round(exam.bufferDays ?? 0)));
  const remainingBeforeExamCount = studyWindowDates.filter((d) => d >= todayDate).length;
  const effectiveBufferCount =
    remainingBeforeExamCount > 1
      ? Math.min(requestedBuffer, remainingBeforeExamCount - 1)
      : 0;
  const bufferDatesSet = new Set<string>(
    effectiveBufferCount > 0 ? studyWindowDates.slice(-effectiveBufferCount) : []
  );

  // Calcolo capacità settimanale su tutta la finestra iniziale (per media teorica)
  const initialWindowDates = getDateRange(exam.startDate, exam.examDate).filter(
    (d) => d < exam.examDate && !bufferDatesSet.has(d)
  );
  const initialEffectiveWeightSum = initialWindowDates.reduce(
    (sum, d) => sum + getDayCapacity(d, weeklyCapacity),
    0
  );
  const initialTotalStudyDays = Math.max(
    1,
    initialEffectiveWeightSum > 0
      ? initialEffectiveWeightSum
      : diffDays(exam.startDate, exam.examDate) - effectiveBufferCount
  );
  const initialDailyAverage = Number(
    (totalTargetVolume / initialTotalStudyDays).toFixed(1)
  );

  // Somma pagine, esercizi, temi d'esame completati e minuti totali
  let totalCompletedVolume = 0;
  let totalCompletedExercises = 0;
  let totalCompletedPastPapers = 0;
  let totalStudyMinutes = 0;
  let skippedDaysCount = 0;

  let completedBeforeToday = 0;
  let completedInFuture = 0;
  let exercisesBeforeToday = 0;
  let exercisesInFuture = 0;
  let papersBeforeToday = 0;
  let papersInFuture = 0;

  for (const [dateKey, log] of Object.entries(exam.dailyLogs)) {
    if (dateKey >= exam.examDate) continue; // Il giorno d'esame scritto è escluso
    const done = log.skipped ? 0 : Math.max(0, log.pagesCompleted || 0);
    const doneEx = log.skipped ? 0 : Math.max(0, log.exercisesCompleted || 0);
    const donePapers = log.skipped ? 0 : Math.max(0, log.pastPapersCompleted || 0);
    totalCompletedVolume += done;
    totalCompletedExercises += doneEx;
    totalCompletedPastPapers += donePapers;
    totalStudyMinutes += Math.max(0, log.studyMinutes || 0);
    if (log.skipped) {
      skippedDaysCount += 1;
    }
    if (dateKey < todayDate) {
      completedBeforeToday += done;
      exercisesBeforeToday += doneEx;
      papersBeforeToday += donePapers;
    } else if (dateKey > todayDate) {
      completedInFuture += done;
      exercisesInFuture += doneEx;
      papersInFuture += donePapers;
    }
  }

  const todayLog = exam.dailyLogs[todayDate];
  const todaySkipped = Boolean(todayLog?.skipped);
  const todayIsBuffer = bufferDatesSet.has(todayDate);
  const todayConfirmed = Boolean(todayLog?.confirmed);
  const todayPagesCompleted = todaySkipped
    ? 0
    : Math.max(0, todayLog?.pagesCompleted || 0);
  const todayExercisesCompleted = todaySkipped
    ? 0
    : Math.max(0, todayLog?.exercisesCompleted || 0);
  const todayPastPapersCompleted = todaySkipped
    ? 0
    : Math.max(0, todayLog?.pastPapersCompleted || 0);

  // Giorni da todayDate (incluso) a examDate (escluso) che NON sono buffer
  const remainingCalendarDates = studyWindowDates.filter(
    (d) => d >= todayDate && !bufferDatesSet.has(d)
  );
  const futureDatesAfterToday = studyWindowDates.filter(
    (d) => d > todayDate && !bufferDatesSet.has(d)
  );

  // Giorni non saltati
  const nonSkippedFromToday = remainingCalendarDates.filter(
    (d) => !exam.dailyLogs[d]?.skipped
  );
  const nonSkippedFuture = futureDatesAfterToday.filter(
    (d) => !exam.dailyLogs[d]?.skipped
  );

  // Conteggio giorni di riposo (0%) e ridotti (50%) nella finestra residua
  let restDaysCount = 0;
  let reducedDaysCount = 0;
  for (const d of nonSkippedFromToday) {
    const cap = getDayCapacity(d, weeklyCapacity);
    if (cap === 0) restDaysCount += 1;
    else if (cap < 1) reducedDaysCount += 1;
  }

  const hasAnyPositiveFromToday = nonSkippedFromToday.some(
    (d) => getDayCapacity(d, weeklyCapacity) > 0
  );
  const effectiveWeight = (d: string): number => {
    const cap = getDayCapacity(d, weeklyCapacity);
    return hasAnyPositiveFromToday ? cap : 1;
  };

  const activeDatesFromToday = nonSkippedFromToday.filter(
    (d) => effectiveWeight(d) > 0
  );
  const hasAnyPositiveFuture = nonSkippedFuture.some(
    (d) => getDayCapacity(d, weeklyCapacity) > 0
  );
  const effectiveFutureWeight = (d: string): number => {
    const cap = getDayCapacity(d, weeklyCapacity);
    return hasAnyPositiveFuture ? cap : 1;
  };
  const activeFutureDates = nonSkippedFuture.filter(
    (d) => effectiveFutureWeight(d) > 0
  );

  const todayCapacity = effectiveWeight(todayDate);
  const todayIsRest =
    !todayIsBuffer && !todaySkipped && todayDate < exam.examDate && todayCapacity === 0;

  // 1) Calcolo quote previste per OGGI (pagine + esercizi + temi d'esame)
  const volumeRemainingAtStartOfToday = Math.max(
    0,
    totalTargetVolume - completedBeforeToday - completedInFuture
  );
  const exercisesRemainingAtStartOfToday = Math.max(
    0,
    totalExercisesTarget - exercisesBeforeToday - exercisesInFuture
  );
  const papersRemainingAtStartOfToday = Math.max(
    0,
    totalPastPapersTarget - papersBeforeToday - papersInFuture
  );

  let todayPlannedPages = 0;
  let todayPlannedExercises = 0;
  let todayPlannedPastPapers = 0;

  if (todayDate < exam.examDate && !todaySkipped && !todayIsBuffer && !todayIsRest) {
    const weightsFromToday = activeDatesFromToday.map((d) => effectiveWeight(d));
    const todayIdx = activeDatesFromToday.indexOf(todayDate);
    if (todayIdx >= 0) {
      const distFromToday = distributePagesWeighted(
        volumeRemainingAtStartOfToday,
        weightsFromToday
      );
      todayPlannedPages = distFromToday[todayIdx] ?? 0;

      if (totalExercisesTarget > 0) {
        const exDist = distributePagesWeighted(
          exercisesRemainingAtStartOfToday,
          weightsFromToday
        );
        todayPlannedExercises = exDist[todayIdx] ?? 0;
      }

      if (totalPastPapersTarget > 0) {
        const paperDist = distributePagesWeighted(
          papersRemainingAtStartOfToday,
          weightsFromToday
        );
        todayPlannedPastPapers = paperDist[todayIdx] ?? 0;
      }
    }
  }

  // 2) Rimodulazione sui giorni futuri (d > todayDate):
  const todayHasProgressOrClosed =
    todaySkipped ||
    todayIsBuffer ||
    todayIsRest ||
    todayConfirmed ||
    todayPagesCompleted > 0 ||
    todayExercisesCompleted > 0 ||
    todayPastPapersCompleted > 0;

  const volumeForFutureDays = todayHasProgressOrClosed
    ? Math.max(0, volumeRemainingAtStartOfToday - todayPagesCompleted)
    : Math.max(0, volumeRemainingAtStartOfToday - todayPlannedPages);

  const exercisesForFutureDays = todayHasProgressOrClosed
    ? Math.max(0, exercisesRemainingAtStartOfToday - todayExercisesCompleted)
    : Math.max(0, exercisesRemainingAtStartOfToday - todayPlannedExercises);

  const papersForFutureDays = todayHasProgressOrClosed
    ? Math.max(0, papersRemainingAtStartOfToday - todayPastPapersCompleted)
    : Math.max(0, papersRemainingAtStartOfToday - todayPlannedPastPapers);

  const futureWeights = activeFutureDates.map((d) => effectiveFutureWeight(d));
  const futureDistribution = distributePagesWeighted(volumeForFutureDays, futureWeights);
  const futureExDistribution = distributePagesWeighted(
    exercisesForFutureDays,
    futureWeights
  );
  const futurePaperDistribution = distributePagesWeighted(
    papersForFutureDays,
    futureWeights
  );

  const futurePlanByDate: Record<string, number> = {};
  const futureExByDate: Record<string, number> = {};
  const futurePaperByDate: Record<string, number> = {};
  activeFutureDates.forEach((d, idx) => {
    futurePlanByDate[d] = futureDistribution[idx] ?? 0;
    futureExByDate[d] = futureExDistribution[idx] ?? 0;
    futurePaperByDate[d] = futurePaperDistribution[idx] ?? 0;
  });

  // Costruzione dello schedule completo giorno per giorno (inclusa finestra Scritto -> Orale)
  const schedule: DayScheduleSlot[] = allDates.map((dateStr) => {
    const isExamDay = dateStr === exam.examDate;
    const isOralExamDay = Boolean(hasOralDate && dateStr === exam.oralExamDate);
    const isOralPrepDay = Boolean(
      hasOralDate && exam.oralExamDate && dateStr > exam.examDate && dateStr < exam.oralExamDate
    );
    const isBufferDay = !isExamDay && !isOralExamDay && !isOralPrepDay && bufferDatesSet.has(dateStr);
    const isPast = dateStr < todayDate;
    const isToday = dateStr === todayDate;
    const isFuture = dateStr > todayDate && !isExamDay && !isOralExamDay;

    const rawCapacity = getDayCapacity(dateStr, weeklyCapacity);
    const dayCapacityFactor =
      isExamDay || isOralExamDay || isBufferDay
        ? 0
        : isPast
        ? rawCapacity
        : isToday
        ? todayCapacity
        : effectiveFutureWeight(dateStr);
    const isRestDay = !isExamDay && !isOralExamDay && !isOralPrepDay && !isBufferDay && dayCapacityFactor === 0;

    const log = exam.dailyLogs[dateStr];
    const skipped = Boolean(log?.skipped);
    const confirmed = Boolean(log?.confirmed);
    const pagesCompleted = skipped ? 0 : Math.max(0, log?.pagesCompleted || 0);
    const exercisesCompleted = skipped ? 0 : Math.max(0, log?.exercisesCompleted || 0);
    const pastPapersCompleted = skipped ? 0 : Math.max(0, log?.pastPapersCompleted || 0);
    const studyMinutes = Math.max(0, log?.studyMinutes || 0);

    if (isExamDay) {
      return {
        date: dateStr,
        isPast,
        isToday,
        isFuture: false,
        isExamDay: true,
        isOralExamDay: false,
        isOralPrepDay: false,
        isBufferDay: false,
        isRestDay: false,
        dayCapacityFactor: 0,
        skipped: false,
        confirmed: false,
        plannedPages: 0,
        pagesCompleted: 0,
        plannedExercises: 0,
        exercisesCompleted: 0,
        plannedPastPapers: 0,
        pastPapersCompleted: 0,
        studyMinutes,
        status: 'exam_day',
      };
    }

    if (isOralExamDay) {
      return {
        date: dateStr,
        isPast,
        isToday,
        isFuture: false,
        isExamDay: false,
        isOralExamDay: true,
        isOralPrepDay: false,
        isBufferDay: false,
        isRestDay: false,
        dayCapacityFactor: 0,
        skipped: false,
        confirmed: false,
        plannedPages: 0,
        pagesCompleted: 0,
        plannedExercises: 0,
        exercisesCompleted: 0,
        plannedPastPapers: 0,
        pastPapersCompleted: 0,
        studyMinutes,
        status: 'oral_day',
      };
    }

    if (isOralPrepDay) {
      return {
        date: dateStr,
        isPast,
        isToday,
        isFuture,
        isExamDay: false,
        isOralExamDay: false,
        isOralPrepDay: true,
        isBufferDay: false,
        isRestDay: false,
        dayCapacityFactor: rawCapacity,
        skipped,
        confirmed,
        plannedPages: 0,
        pagesCompleted,
        plannedExercises: 0,
        exercisesCompleted,
        plannedPastPapers: 0,
        pastPapersCompleted,
        studyMinutes,
        status: 'oral_prep',
      };
    }

    if (isBufferDay) {
      return {
        date: dateStr,
        isPast,
        isToday,
        isFuture,
        isExamDay: false,
        isOralExamDay: false,
        isOralPrepDay: false,
        isBufferDay: true,
        isRestDay: false,
        dayCapacityFactor: 0,
        skipped: false,
        confirmed,
        plannedPages: 0,
        pagesCompleted,
        plannedExercises: 0,
        exercisesCompleted,
        plannedPastPapers: 0,
        pastPapersCompleted,
        studyMinutes,
        status: 'buffer_day',
      };
    }

    if (isRestDay) {
      return {
        date: dateStr,
        isPast,
        isToday,
        isFuture,
        isExamDay: false,
        isOralExamDay: false,
        isOralPrepDay: false,
        isBufferDay: false,
        isRestDay: true,
        dayCapacityFactor: 0,
        skipped: false,
        confirmed,
        plannedPages: 0,
        pagesCompleted,
        plannedExercises: 0,
        exercisesCompleted,
        plannedPastPapers: 0,
        pastPapersCompleted,
        studyMinutes,
        status: pagesCompleted > 0 || exercisesCompleted > 0 ? 'ahead' : 'rest_day',
      };
    }

    let plannedPages = 0;
    let plannedExercises = 0;
    let plannedPastPapers = 0;

    if (isPast) {
      plannedPages = skipped
        ? 0
        : Math.max(pagesCompleted, Math.round(initialDailyAverage * rawCapacity));
      plannedExercises = skipped ? 0 : exercisesCompleted;
      plannedPastPapers = skipped ? 0 : pastPapersCompleted;
    } else if (isToday) {
      plannedPages = skipped ? 0 : todayPlannedPages;
      plannedExercises = skipped ? 0 : todayPlannedExercises;
      plannedPastPapers = skipped ? 0 : todayPlannedPastPapers;
    } else if (isFuture) {
      plannedPages = skipped ? 0 : (futurePlanByDate[dateStr] ?? 0);
      plannedExercises = skipped ? 0 : (futureExByDate[dateStr] ?? 0);
      plannedPastPapers = skipped ? 0 : (futurePaperByDate[dateStr] ?? 0);
    }

    let status: DayScheduleSlot['status'] = 'pending';
    if (skipped) {
      status = 'skipped';
    } else if (isPast) {
      if (pagesCompleted === 0 && exercisesCompleted === 0) status = 'missed';
      else if (pagesCompleted >= plannedPages) status = 'completed';
      else status = 'partial';
    } else if (isToday) {
      if (pagesCompleted > plannedPages && plannedPages > 0) status = 'ahead';
      else if (pagesCompleted >= plannedPages && plannedPages > 0) status = 'completed';
      else if (pagesCompleted > 0 || exercisesCompleted > 0) status = 'partial';
      else if (confirmed && pagesCompleted === 0) status = 'missed';
      else status = 'pending';
    } else {
      status = pagesCompleted > 0 || exercisesCompleted > 0 ? 'partial' : 'pending';
    }

    return {
      date: dateStr,
      isPast,
      isToday,
      isFuture,
      isExamDay: false,
      isOralExamDay: false,
      isOralPrepDay: false,
      isBufferDay: false,
      isRestDay: false,
      dayCapacityFactor,
      skipped,
      confirmed,
      plannedPages,
      pagesCompleted,
      plannedExercises,
      exercisesCompleted,
      plannedPastPapers,
      pastPapersCompleted,
      studyMinutes,
      status,
    };
  });

  const remainingVolume = Math.max(0, totalTargetVolume - totalCompletedVolume);
  const completionPercentage = Math.min(
    100,
    Math.round((totalCompletedVolume / totalTargetVolume) * 100)
  );

  const daysUntilExam = Math.max(0, diffDays(todayDate, exam.examDate));
  const availableActiveDaysRemaining = todayHasProgressOrClosed
    ? activeFutureDates.length
    : activeDatesFromToday.length;

  const futureDailyAverage =
    activeFutureDates.length > 0
      ? Number((volumeForFutureDays / activeFutureDates.length).toFixed(1))
      : remainingVolume;

  const currentDailyTarget =
    todayDate < exam.examDate && !todaySkipped && !todayIsBuffer && !todayIsRest
      ? todayPlannedPages
      : futureDistribution[0] ?? 0;

  const effectiveActivePace =
    availableActiveDaysRemaining > 0
      ? Number((remainingVolume / availableActiveDaysRemaining).toFixed(1))
      : remainingVolume;

  const rescheduleDelta = Number((effectiveActivePace - initialDailyAverage).toFixed(1));

  const repetitionBreakdown = calculateRepetitionBreakdown(
    totalPhysicalPages,
    repetitions,
    totalCompletedVolume
  );

  const todaySlot = schedule.find((s) => s.date === todayDate) || null;

  // Costruzione riepilogo Ingegneria se l'esame usa il metodo Ingegneria
  let engineeringSummary: EngineeringPlanSummary | undefined;
  if (isEngineering) {
    const daysUntilOral =
      hasOralDate && exam.oralExamDate
        ? Math.max(0, diffDays(todayDate, exam.oralExamDate))
        : null;

    let phase: EngineeringPhase = 'preparazione_scritto';
    let phaseFocusLabel = 'Focus: Teoria, Esercizi Numerici & Temi d’Esame';

    if (todayDate < exam.examDate) {
      phase = 'preparazione_scritto';
      phaseFocusLabel = hasOralDate
        ? 'Fase Scritto · Focus: Esercizi & Temi d’esame'
        : 'Preparazione Prova · Teoria + Esercizi';
    } else if (todayDate === exam.examDate) {
      phase = 'giorno_scritto';
      phaseFocusLabel = 'Oggi Prova Scritta (0 carico assegnato)';
    } else if (hasOralDate && exam.oralExamDate && todayDate < exam.oralExamDate) {
      phase = 'preparazione_orale';
      phaseFocusLabel = 'Fase Orale · Focus: Teoremi, Dimostrazioni & Formulario';
    } else if (hasOralDate && exam.oralExamDate && todayDate === exam.oralExamDate) {
      phase = 'giorno_orale';
      phaseFocusLabel = 'Oggi Prova Orale';
    } else {
      phase = 'completato';
      phaseFocusLabel = 'Appello concluso';
    }

    const milestones = exam.milestones || [];
    const openMilestones = [...milestones]
      .filter((m) => !m.completed)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    const mockExams = exam.mockExams || [];
    const sortedMocks = [...mockExams].sort((a, b) => b.date.localeCompare(a.date));
    const avgScore =
      mockExams.length > 0
        ? Number(
            (
              mockExams.reduce((s, m) => s + Math.min(30, Math.max(0, m.score)), 0) /
              mockExams.length
            ).toFixed(1)
          )
        : null;

    const futureDailyExercisesAvg =
      activeFutureDates.length > 0
        ? Number((exercisesForFutureDays / activeFutureDates.length).toFixed(1))
        : Math.max(0, totalExercisesTarget - totalCompletedExercises);

    engineeringSummary = {
      totalExercises: totalExercisesTarget,
      completedExercises: totalCompletedExercises,
      remainingExercises: Math.max(0, totalExercisesTarget - totalCompletedExercises),
      todayPlannedExercises,
      todayCompletedExercises: todayExercisesCompleted,
      futureDailyExercisesAvg,
      totalPastPapers: totalPastPapersTarget,
      completedPastPapers: totalCompletedPastPapers,
      remainingPastPapers: Math.max(0, totalPastPapersTarget - totalCompletedPastPapers),
      todayPlannedPastPapers,
      todayCompletedPastPapers: todayPastPapersCompleted,
      oralExamDate: hasOralDate ? exam.oralExamDate : undefined,
      daysUntilWritten: daysUntilExam,
      daysUntilOral,
      phase,
      phaseFocusLabel,
      milestonesTotal: milestones.length,
      milestonesCompleted: milestones.filter((m) => m.completed).length,
      nextMilestone: openMilestones[0] || null,
      mockExamsCount: mockExams.length,
      averageMockScore: avgScore,
      latestMockScore: sortedMocks[0]?.score ?? null,
    };
  }

  return {
    examId: exam.id,
    totalPhysicalPages,
    repetitions,
    totalTargetVolume,
    totalCompletedVolume,
    remainingVolume,
    completionPercentage,
    totalStudyMinutes,
    daysUntilExam,
    bufferDaysCount: effectiveBufferCount,
    restDaysCount,
    reducedDaysCount,
    difficultyMultiplier,
    availableActiveDaysRemaining,
    skippedDaysCount,
    todaySlot,
    currentDailyTarget,
    futureDailyAverage,
    initialDailyAverage,
    rescheduleDelta,
    repetitionBreakdown,
    engineeringSummary,
    schedule,
    isUrgent: daysUntilExam <= 7 && (remainingVolume > 0 || (engineeringSummary?.remainingExercises ?? 0) > 0),
    isOverloaded: effectiveActivePace > 60,
  };
}

/**
 * Formatta una data YYYY-MM-DD in italiano leggibile (es. "14 Dic 2026")
 */
export function formatItalianDate(dateStr: string, includeWeekday = false): string {
  const dt = parseISODate(dateStr);
  return dt.toLocaleDateString('it-IT', {
    timeZone: 'UTC',
    weekday: includeWeekday ? 'short' : undefined,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Dati iniziali dimostrativi con terminologia medica rigorosa, capitoli pesati e note del professore verbatim
 */
export function createInitialExams(todayDate: string): Exam[] {
  const start1 = addDays(todayDate, -4);
  const exam1Date = addDays(todayDate, 14);

  const start2 = addDays(todayDate, -3);
  const exam2Date = addDays(todayDate, 24);

  const start3 = addDays(todayDate, -2);
  const exam3Date = addDays(todayDate, 35);

  return [
    {
      id: 'exam-anat-pat',
      title: 'Anatomia Patologica Sistematica',
      professor: 'Prof. Lorenzo Ferri',
      cfu: 10,
      color: 'blue',
      startDate: start1,
      examDate: exam1Date,
      totalPages: 240,
      repetitions: 2, // 480 pagine-studio totali
      bufferDays: 2,
      chapters: [
        {
          id: 'ch-ap-1',
          title: 'Patologia cardiovascolare ed evoluzione istopatologica dell’infarto miocardico',
          pages: 55,
          difficulty: 'media',
          completedPages: 55,
        },
        {
          id: 'ch-ap-2',
          title: 'Linfomi di Hodgkin e non-Hodgkin: profili immunofenotipici',
          pages: 65,
          difficulty: 'alta',
          completedPages: 47,
        },
        {
          id: 'ch-ap-3',
          title: 'Glomerulonefriti primarie e secondarie (immunofluorescenza e ME)',
          pages: 70,
          difficulty: 'alta',
          completedPages: 0,
        },
        {
          id: 'ch-ap-4',
          title: 'Patologia polmonare neoplastica e stadiazione TNM',
          pages: 50,
          difficulty: 'bassa',
          completedPages: 0,
        },
      ],
      dailyLogs: {
        [addDays(todayDate, -4)]: {
          date: addDays(todayDate, -4),
          pagesCompleted: 28,
          skipped: false,
          confirmed: true,
          studyMinutes: 110,
        },
        [addDays(todayDate, -3)]: {
          date: addDays(todayDate, -3),
          pagesCompleted: 30,
          skipped: false,
          confirmed: true,
          studyMinutes: 120,
        },
        [addDays(todayDate, -2)]: {
          date: addDays(todayDate, -2),
          pagesCompleted: 0,
          skipped: true,
          confirmed: true,
          studyMinutes: 0,
          note: 'Tirocinio in reparto di Chirurgia Toracica — giornata rimodulata',
        },
        [addDays(todayDate, -1)]: {
          date: addDays(todayDate, -1),
          pagesCompleted: 32,
          skipped: false,
          confirmed: true,
          studyMinutes: 135,
        },
        [todayDate]: {
          date: todayDate,
          pagesCompleted: 12,
          skipped: false,
          confirmed: false,
          studyMinutes: 45,
        },
      },
      notes: [
        {
          id: 'note-ap-1',
          category: 'review',
          title: 'Classificazione istopatologica delle glomerulonefriti primarie',
          content:
            'Ripassare la diagnosi differenziale all’immunofluorescenza e alla microscopia elettronica tra glomerulonefrite membranosa (depositi subepiteliali a "spike") e glomerulonefrite membranoproliferativa di tipo I e II (malattia a depositi densi nella lamina densa).',
          pageReference: 'pp. 112–134',
          priority: 'alta',
          mastered: false,
          createdAt: addDays(todayDate, -3),
        },
        {
          id: 'note-ap-2',
          category: 'new_topic',
          title: 'Stadiazione TNM e profilazione molecolare dell’adenocarcinoma polmonare',
          content:
            'Studiare le mutazioni driver EGFR, riarrangiamenti ALK/ROS1 e valutazione immunoistochimica dell’espressione di PD-L1 (Tumor Proportion Score) sulle biopsie broncoscopiche.',
          pageReference: 'pp. 168–192',
          priority: 'alta',
          mastered: false,
          createdAt: addDays(todayDate, -2),
        },
        {
          id: 'note-ap-3',
          category: 'professor_note',
          title: 'Indicazione del Prof. Ferri a lezione — Linfoma di Hodgkin',
          content:
            '«All’esame esigo la distinzione fenotipica esatta tra il Linfoma di Hodgkin classico (cellule di Reed-Sternberg CD15+, CD30+, CD20-, CD45-) e la variante a predominanza linfocitaria nodulare (cellule LP "popcorn" CD20+, CD45+, BCL6+, CD15-, CD30-). Non confondete mai i profili immunofenotipici.»',
          pageReference: 'Lezione 14 / pp. 84–91',
          priority: 'alta',
          mastered: true,
          createdAt: addDays(todayDate, -4),
        },
      ],
    },
    {
      id: 'exam-farmacologia',
      title: 'Farmacologia Clinica e Chemioterapia',
      professor: 'Prof.ssa Valeria Conti',
      cfu: 9,
      color: 'emerald',
      startDate: start2,
      examDate: exam2Date,
      totalPages: 310,
      repetitions: 2, // 620 pagine-studio totali
      bufferDays: 2,
      chapters: [
        {
          id: 'ch-fa-1',
          title: 'Farmacocinetica clinica, citocromo P450 e interazioni farmacometaboliche',
          pages: 80,
          difficulty: 'media',
          completedPages: 75,
        },
        {
          id: 'ch-fa-2',
          title: 'Chemioterapia antibatterica: aminoglicosidi, glicopeptidi e beta-lattamici',
          pages: 120,
          difficulty: 'alta',
          completedPages: 0,
        },
        {
          id: 'ch-fa-3',
          title: 'Farmacologia dell’emostasi: DOAC, eparine e agenti di reversione',
          pages: 110,
          difficulty: 'media',
          completedPages: 0,
        },
      ],
      dailyLogs: {
        [addDays(todayDate, -3)]: {
          date: addDays(todayDate, -3),
          pagesCompleted: 24,
          skipped: false,
          confirmed: true,
          studyMinutes: 90,
        },
        [addDays(todayDate, -2)]: {
          date: addDays(todayDate, -2),
          pagesCompleted: 26,
          skipped: false,
          confirmed: true,
          studyMinutes: 95,
        },
        [addDays(todayDate, -1)]: {
          date: addDays(todayDate, -1),
          pagesCompleted: 25,
          skipped: false,
          confirmed: true,
          studyMinutes: 90,
        },
      },
      notes: [
        {
          id: 'note-fa-1',
          category: 'review',
          title: 'Farmacocinetica e monitoraggio terapeutico (TDM) degli aminoglicosidi e glicopeptidi',
          content:
            'Rivedere l’effetto post-antibiotico concentrazione-dipendente degli aminoglicosidi rispetto all’attività tempo-dipendente (AUC/MIC) della vancomicina, più i meccanismi di nefrotossicità tubulare prossimale e ototossicità cocleo-vestibolare.',
          pageReference: 'pp. 210–228',
          priority: 'alta',
          mastered: false,
          createdAt: addDays(todayDate, -2),
        },
        {
          id: 'note-fa-2',
          category: 'new_topic',
          title: 'Anticoagulanti orali diretti (DOAC) e agenti di reversione specifica',
          content:
            'Meccanismo d’azione di dabigatran (inibitore diretto della trombina, antagonizzato da idarucizumab) e inibitori diretti del fattore Xa (apixaban, rivaroxaban, edoxaban, antagonizzati da andexanet alfa).',
          pageReference: 'pp. 142–158',
          priority: 'media',
          mastered: false,
          createdAt: addDays(todayDate, -1),
        },
        {
          id: 'note-fa-3',
          category: 'professor_note',
          title: 'Citazione Prof.ssa Conti — Interazioni farmacometaboliche CYP450',
          content:
            '«Ricordate fedelmente che l’induzione enzimatica mediata da rifampicina o carbamazepina richiede giorni per manifestarsi perché implica neosintesi proteica trascrizionale (recettori nucleari PXR/CAR), mentre l’inibizione competitiva o suicida da parte di macrolidi e azoli antifungini è immediata e può precipitare aritmie da prolungamento dell’intervallo QTc.»',
          pageReference: 'Lezione 4 / pp. 32–40',
          priority: 'alta',
          mastered: true,
          createdAt: addDays(todayDate, -3),
        },
      ],
    },
    {
      id: 'exam-cardio',
      title: 'Fisiopatologia e Clinica Cardiovascolare',
      professor: 'Prof. Marco De Santis',
      cfu: 8,
      color: 'indigo',
      startDate: start3,
      examDate: exam3Date,
      totalPages: 180,
      repetitions: 3, // 540 pagine-studio totali
      bufferDays: 2,
      chapters: [
        {
          id: 'ch-ca-1',
          title: 'Scompenso cardiaco cronico (HFrEF vs HFpEF) e rimodellamento ventricolare',
          pages: 70,
          difficulty: 'alta',
          completedPages: 33,
        },
        {
          id: 'ch-ca-2',
          title: 'Sindromi coronariche acute (STEMI / NSTEMI) e criteri ECG ESC',
          pages: 65,
          difficulty: 'alta',
          completedPages: 0,
        },
        {
          id: 'ch-ca-3',
          title: 'Semeiotica fisica cardiovascolare e valvulopatie acquisite',
          pages: 45,
          difficulty: 'bassa',
          completedPages: 0,
        },
      ],
      dailyLogs: {
        [addDays(todayDate, -2)]: {
          date: addDays(todayDate, -2),
          pagesCompleted: 15,
          skipped: false,
          confirmed: true,
          studyMinutes: 60,
        },
        [addDays(todayDate, -1)]: {
          date: addDays(todayDate, -1),
          pagesCompleted: 18,
          skipped: false,
          confirmed: true,
          studyMinutes: 75,
        },
      },
      notes: [
        {
          id: 'note-ca-1',
          category: 'review',
          title: 'Fisiopatologia dello scompenso cardiaco a frazione d’eiezione preservata (HFpEF) vs ridotta (HFrEF)',
          content:
            'Confrontare il rimodellamento concentrico da disfunzione diastolica e aumentata rigidità ventricolare sinistra (HFpEF, FE ≥ 50%) con il rimodellamento eccentrico post-ischemico o da cardiomiopatia dilatativa (HFrEF, FE ≤ 40%).',
          pageReference: 'pp. 55–78',
          priority: 'alta',
          mastered: false,
          createdAt: addDays(todayDate, -2),
        },
        {
          id: 'note-ca-2',
          category: 'professor_note',
          title: 'Indicazione del Prof. De Santis — Sindromi Coronariche Acute (STEMI / NSTEMI)',
          content:
            '«Non modificate i criteri elettrocardiografici ESC per il sopraslivellamento del tratto ST misurato al punto J in almeno due derivazioni contigue. Nello NSTEMI la rivascolarizzazione coronarica percutanea va stratificata in base al profilo di rischio GRACE e all’instabilità emodinamica o aritmica.»',
          pageReference: 'Seminario Clinico 2 / pp. 90–115',
          priority: 'alta',
          mastered: false,
          createdAt: addDays(todayDate, -1),
        },
      ],
    },
  ];
}

/**
 * Esami dimostrativi per un secondo account collega (per provare subito amicizie e piani condivisi)
 */
export function createPartnerDemoExams(todayDate: string): Exam[] {
  return [
    {
      id: 'exam-neuro-partner',
      title: 'Neurologia Clinica e Neurofisiopatologia',
      professor: 'Prof.ssa Giulia Marchetti',
      cfu: 7,
      color: 'teal',
      startDate: addDays(todayDate, -3),
      examDate: addDays(todayDate, 16),
      totalPages: 210,
      repetitions: 2,
      bufferDays: 2,
      chapters: [
        {
          id: 'ch-ne-1',
          title: 'Malattie cerebrovascolari acute: ictus ischemico e trombolisi sistemica',
          pages: 80,
          difficulty: 'alta',
          completedPages: 64,
        },
        {
          id: 'ch-ne-2',
          title: 'Epilessie focali e generalizzate, stato epilettico e terapia anticonvulsivante',
          pages: 70,
          difficulty: 'media',
          completedPages: 0,
        },
        {
          id: 'ch-ne-3',
          title: 'Malattie demielinizzanti del SNC e sclerosi multipla (criteri di McDonald)',
          pages: 60,
          difficulty: 'alta',
          completedPages: 0,
        },
      ],
      dailyLogs: {
        [addDays(todayDate, -3)]: {
          date: addDays(todayDate, -3),
          pagesCompleted: 24,
          skipped: false,
          confirmed: true,
          studyMinutes: 95,
        },
        [addDays(todayDate, -2)]: {
          date: addDays(todayDate, -2),
          pagesCompleted: 22,
          skipped: false,
          confirmed: true,
          studyMinutes: 90,
        },
        [addDays(todayDate, -1)]: {
          date: addDays(todayDate, -1),
          pagesCompleted: 18,
          skipped: false,
          confirmed: true,
          studyMinutes: 75,
        },
      },
      notes: [
        {
          id: 'note-ne-1',
          category: 'review',
          title: 'Finestra terapeutica della trombolisi endovenosa e trombectomia meccanica',
          content:
            'Verificare i criteri di inclusione/esclusione per alteplase/tenecteplase entro 4,5 ore dall’esordio e trombectomia meccanica su occlusione di grosso vaso fino a 24 ore con imaging di perfusione.',
          pageReference: 'pp. 34–52',
          priority: 'alta',
          mastered: false,
          createdAt: addDays(todayDate, -2),
        },
      ],
    },
    {
      id: 'exam-medint-partner',
      title: 'Medicina Interna ed Endocrinologia',
      professor: 'Prof. Andrea Rinaldi',
      cfu: 9,
      color: 'amber',
      startDate: addDays(todayDate, -2),
      examDate: addDays(todayDate, 28),
      totalPages: 280,
      repetitions: 2,
      bufferDays: 3,
      chapters: [
        {
          id: 'ch-mi-1',
          title: 'Diabete mellito di tipo 1 e 2: chetoacidosi diabetica e sindrome iperosmolare',
          pages: 100,
          difficulty: 'alta',
          completedPages: 35,
        },
        {
          id: 'ch-mi-2',
          title: 'Patologia tiroidea e surrenalica (morbo di Basedow, sindrome di Cushing)',
          pages: 100,
          difficulty: 'media',
          completedPages: 0,
        },
        {
          id: 'ch-mi-3',
          title: 'Equilibrio idro-elettrolitico e disturbi acido-base',
          pages: 80,
          difficulty: 'alta',
          completedPages: 0,
        },
      ],
      dailyLogs: {
        [addDays(todayDate, -1)]: {
          date: addDays(todayDate, -1),
          pagesCompleted: 35,
          skipped: false,
          confirmed: true,
          studyMinutes: 120,
        },
      },
      notes: [],
    },
  ];
}

/**
 * Esami dimostrativi per studenti di Ingegneria (teoria + esercizi + temi d'esame + scritto/orale + formulario/errori + milestone + simulazioni)
 */
export function createEngineeringDemoExams(todayDate: string): Exam[] {
  return [
    {
      id: 'exam-ing-scienza',
      title: 'Scienza delle Costruzioni',
      professor: 'Prof. Ing. Roberto Bellini',
      cfu: 10,
      color: 'indigo',
      studyMode: 'ingegneria',
      startDate: addDays(todayDate, -4),
      examDate: addDays(todayDate, 14),
      oralExamDate: addDays(todayDate, 21),
      totalPages: 140,
      repetitions: 1,
      totalExercises: 80,
      totalPastPapers: 10,
      bufferDays: 2,
      writtenExamDurationMinutes: 120,
      isBlockingPrerequisite: true,
      unlocksExams: 'Tecnica delle Costruzioni, Progettazione Strutturale',
      targetGrade: 27,
      exerciseTypes: [
        {
          id: 'et-sc-1',
          name: 'Strutture isostatiche & diagrammi N, T, M',
          targetCount: 20,
          solvedAlone: 14,
          solvedWithHelp: 3,
          avgMinutes: 28,
          inWrittenExamCount: 1,
        },
        {
          id: 'et-sc-2',
          name: 'Iperstatiche con Principio dei Lavori Virtuali (PLV)',
          targetCount: 25,
          solvedAlone: 7,
          solvedWithHelp: 8,
          avgMinutes: 54,
          inWrittenExamCount: 1,
        },
        {
          id: 'et-sc-3',
          name: 'Verifiche De Saint-Venant & Jourawski',
          targetCount: 20,
          solvedAlone: 6,
          solvedWithHelp: 5,
          avgMinutes: 36,
          inWrittenExamCount: 1,
        },
        {
          id: 'et-sc-4',
          name: 'Cerchio di Mohr & criteri di resistenza (Von Mises / Tresca)',
          targetCount: 15,
          solvedAlone: 5,
          solvedWithHelp: 2,
          avgMinutes: 20,
          inWrittenExamCount: 1,
        },
      ],
      partials: [
        {
          id: 'par-sc-1',
          title: '1° Parziale — Isostatiche & Geometria delle Aree',
          weightPercent: 40,
          dueDate: addDays(todayDate, -10),
          minPassGrade: 18,
          achievedGrade: 25,
        },
        {
          id: 'par-sc-2',
          title: '2° Parziale — Iperstatiche (PLV) & De Saint-Venant',
          weightPercent: 60,
          dueDate: addDays(todayDate, 14),
          minPassGrade: 18,
          achievedGrade: null,
        },
      ],
      theoremProofs: [
        {
          id: 'prf-sc-1',
          title: 'Teorema di Clapeyron (Energia Potenziale Elastica)',
          state: 'foglio_bianco',
          probability: 'alta',
        },
        {
          id: 'prf-sc-2',
          title: 'Teorema di reciprocità di Betti',
          state: 'guidata',
          probability: 'alta',
        },
        {
          id: 'prf-sc-3',
          title: 'Formula di Jourawski per il taglio in sezioni sottili',
          state: 'enunciato',
          probability: 'alta',
        },
        {
          id: 'prf-sc-4',
          title: 'Carico critico euleriano (Instabilità asta compressa)',
          state: 'guidata',
          probability: 'media',
        },
      ],
      chapters: [
        {
          id: 'ch-sc-1',
          title: 'Analisi cinematica e statica delle strutture isostatiche',
          pages: 35,
          difficulty: 'bassa',
          completedPages: 35,
        },
        {
          id: 'ch-sc-2',
          title: 'Problema di De Saint-Venant: sforzo normale, flessione e taglio di Jourawski',
          pages: 55,
          difficulty: 'alta',
          completedPages: 25,
        },
        {
          id: 'ch-sc-3',
          title: 'Strutture iperstatiche (Principio dei Lavori Virtuali) e instabilità di Eulero',
          pages: 50,
          difficulty: 'alta',
          completedPages: 0,
        },
      ],
      milestones: [
        {
          id: 'ms-sc-1',
          title: 'Consegna Tavola Iperstatica (Metodo delle Forze)',
          dueDate: addDays(todayDate, 4),
          category: 'consegna',
          completed: true,
        },
        {
          id: 'ms-sc-2',
          title: 'Esonero in itinere su De Saint-Venant & Verifiche di Resistenza',
          dueDate: addDays(todayDate, 8),
          category: 'esonero',
          completed: false,
        },
      ],
      mockExams: [
        {
          id: 'mock-sc-1',
          date: addDays(todayDate, -3),
          paperTitle: 'Appello Gennaio 2025',
          durationMinutes: 120,
          score: 19,
          unsolvedNotes: 'Errore di segno sull’incognita iperstatica X1 nel PLV; non finito il cerchio di Mohr.',
        },
        {
          id: 'mock-sc-2',
          date: addDays(todayDate, -2),
          paperTitle: 'Appello Giugno 2025',
          durationMinutes: 120,
          score: 23,
          unsolvedNotes: 'Tensione tangenziale di Jourawski corretta, perso tempo sul momento d’inerzia di sezione composta.',
        },
        {
          id: 'mock-sc-3',
          date: addDays(todayDate, -1),
          paperTitle: 'Appello Settembre 2025',
          durationMinutes: 120,
          score: 26,
          unsolvedNotes: 'Completati tutti i 3 esercizi in 112 min; verificare criterio di Von Mises in stato piano.',
        },
      ],
      dailyLogs: {
        [addDays(todayDate, -4)]: {
          date: addDays(todayDate, -4),
          pagesCompleted: 18,
          exercisesCompleted: 8,
          pastPapersCompleted: 0,
          skipped: false,
          confirmed: true,
          studyMinutes: 110,
        },
        [addDays(todayDate, -3)]: {
          date: addDays(todayDate, -3),
          pagesCompleted: 16,
          exercisesCompleted: 7,
          pastPapersCompleted: 1,
          skipped: false,
          confirmed: true,
          studyMinutes: 150,
        },
        [addDays(todayDate, -2)]: {
          date: addDays(todayDate, -2),
          pagesCompleted: 14,
          exercisesCompleted: 9,
          pastPapersCompleted: 1,
          skipped: false,
          confirmed: true,
          studyMinutes: 145,
        },
        [addDays(todayDate, -1)]: {
          date: addDays(todayDate, -1),
          pagesCompleted: 12,
          exercisesCompleted: 8,
          pastPapersCompleted: 1,
          skipped: false,
          confirmed: true,
          studyMinutes: 140,
        },
      },
      notes: [
        {
          id: 'note-sc-1',
          category: 'formula_theorem',
          title: 'Formula di Jourawski e ipotesi del solido di De Saint-Venant',
          content:
            'τ_zy = (T_y · S_x*) / (I_x · b). Ipotesi di validità: materiale omogeneo, isotropo, elastico lineare; piccoli spostamenti; trave prismatica caricata solo sulle basi estreme (carichi distanti almeno una dimensione trasversale dalla sezione di verifica).',
          pageReference: 'Formulario Cap. 4',
          priority: 'alta',
          mastered: false,
          createdAt: addDays(todayDate, -3),
        },
        {
          id: 'note-sc-2',
          category: 'error_log',
          title: 'Errore ricorrente: convenzione dei segni nei diagrammi di Momento e Taglio',
          content:
            'Ricontrollare sempre il verso positivo delle fibre tese prima di integrare con il Principio dei Lavori Virtuali (PLV): un errore di segno sul momento virtuale M1 inverte l’incognita iperstatica X1.',
          pageReference: 'Temi d’esame 2025',
          priority: 'alta',
          mastered: false,
          createdAt: addDays(todayDate, -2),
        },
        {
          id: 'note-sc-3',
          category: 'professor_note',
          title: 'Indicazione del Prof. Bellini — Dimostrazione all’orale del Teorema di Clapeyron',
          content:
            '«All’orale chiedo sempre la dimostrazione rigorosa dell’energia potenziale elastica e del Teorema di Betti con le ipotesi di linearità elastica.»',
          pageReference: 'Lezione 18',
          priority: 'alta',
          mastered: false,
          createdAt: addDays(todayDate, -1),
        },
      ],
    },
    {
      id: 'exam-ing-controlli',
      title: 'Controlli Automatici & Modellazione Sistemi',
      professor: 'Prof.ssa Ing. Chiara Lombardo',
      cfu: 9,
      color: 'teal',
      studyMode: 'ingegneria',
      startDate: addDays(todayDate, -2),
      examDate: addDays(todayDate, 24),
      oralExamDate: addDays(todayDate, 30),
      totalPages: 160,
      repetitions: 1,
      totalExercises: 60,
      totalPastPapers: 8,
      bufferDays: 2,
      writtenExamDurationMinutes: 120,
      isBlockingPrerequisite: false,
      unlocksExams: '',
      targetGrade: 26,
      exerciseTypes: [
        {
          id: 'et-ct-1',
          name: 'Criterio di Routh-Hurwitz & stabilità parametrica',
          targetCount: 18,
          solvedAlone: 9,
          solvedWithHelp: 2,
          avgMinutes: 24,
          inWrittenExamCount: 1,
        },
        {
          id: 'et-ct-2',
          name: 'Diagrammi di Bode & Nyquist (margini di fase/guadagno)',
          targetCount: 22,
          solvedAlone: 5,
          solvedWithHelp: 6,
          avgMinutes: 46,
          inWrittenExamCount: 1,
        },
        {
          id: 'et-ct-3',
          name: 'Sintesi regolatore PID / rete anticipatrice',
          targetCount: 20,
          solvedAlone: 3,
          solvedWithHelp: 4,
          avgMinutes: 42,
          inWrittenExamCount: 1,
        },
      ],
      partials: [
        {
          id: 'par-ct-1',
          title: 'Progetto MATLAB / Simulink (Controllore PID)',
          weightPercent: 30,
          dueDate: addDays(todayDate, 15),
          minPassGrade: 18,
          achievedGrade: null,
        },
        {
          id: 'par-ct-2',
          title: 'Prova Scritta & Orale Finale',
          weightPercent: 70,
          dueDate: addDays(todayDate, 24),
          minPassGrade: 18,
          achievedGrade: null,
        },
      ],
      theoremProofs: [
        {
          id: 'prf-ct-1',
          title: 'Criterio di Nyquist e principio dell’argomento di Cauchy',
          state: 'guidata',
          probability: 'alta',
        },
        {
          id: 'prf-ct-2',
          title: 'Teorema del valore finale e calcolo errore a regime',
          state: 'foglio_bianco',
          probability: 'media',
        },
      ],
      chapters: [
        {
          id: 'ch-ct-1',
          title: 'Trasformata di Laplace, funzione di trasferimento e stabilità BIBO / Routh-Hurwitz',
          pages: 50,
          difficulty: 'media',
          completedPages: 28,
        },
        {
          id: 'ch-ct-2',
          title: 'Diagrammi di Bode, Nyquist e margini di fase e guadagno',
          pages: 60,
          difficulty: 'alta',
          completedPages: 0,
        },
        {
          id: 'ch-ct-3',
          title: 'Sintesi di regolatori PID e reti anticipatrici / attenuatrici',
          pages: 50,
          difficulty: 'alta',
          completedPages: 0,
        },
      ],
      milestones: [
        {
          id: 'ms-ct-1',
          title: 'Modellazione & Linearizzazione in MATLAB/Simulink (Lab 1)',
          dueDate: addDays(todayDate, 5),
          category: 'laboratorio',
          completed: false,
        },
        {
          id: 'ms-ct-2',
          title: 'Consegna Progetto Controllore PID & Relazione Tecnica',
          dueDate: addDays(todayDate, 15),
          category: 'progetto',
          completed: false,
        },
      ],
      mockExams: [
        {
          id: 'mock-ct-1',
          date: addDays(todayDate, -1),
          paperTitle: 'Tema d’Esame Febbraio 2025',
          durationMinutes: 120,
          score: 22,
          unsolvedNotes: 'Tracciamento asintotico di Bode corretto, da velocizzare il criterio di Nyquist con poli nell’origine.',
        },
      ],
      dailyLogs: {
        [addDays(todayDate, -2)]: {
          date: addDays(todayDate, -2),
          pagesCompleted: 14,
          exercisesCompleted: 6,
          pastPapersCompleted: 0,
          skipped: false,
          confirmed: true,
          studyMinutes: 90,
        },
        [addDays(todayDate, -1)]: {
          date: addDays(todayDate, -1),
          pagesCompleted: 14,
          exercisesCompleted: 5,
          pastPapersCompleted: 1,
          skipped: false,
          confirmed: true,
          studyMinutes: 120,
        },
      },
      notes: [
        {
          id: 'note-ct-1',
          category: 'formula_theorem',
          title: 'Criterio di Nyquist e margine di fase φ_m',
          content:
            'N = Z - P (numero di giri antiorari attorno a -1 + j0 pari a poli instabili in anello aperto P per stabilità asintotica Z = 0). Margine di fase φ_m = 180° + ∠L(jω_c) > 45° per smorzamento adeguato.',
          pageReference: 'Cap. 6 — Risposta in frequenza',
          priority: 'alta',
          mastered: false,
          createdAt: addDays(todayDate, -1),
        },
        {
          id: 'note-ct-2',
          category: 'error_log',
          title: 'Errore ricorrente: conversione dB ↔ guadagno lineare K',
          content:
            'Attenzione a non confondere 20·log10(K) con 10·log10(K) nei diagrammi di Bode dell’ampiezza; raddoppiare il guadagno corrisponde a +6 dB, una decade con polo semplice scende a -20 dB/dec.',
          pageReference: 'Esercitazione Bode 3',
          priority: 'media',
          mastered: false,
          createdAt: addDays(todayDate, -1),
        },
      ],
    },
  ];
}

/**
 * Esami dimostrativi per un secondo account di Ingegneria (Chiara Lombardi)
 * con temi d'esame condivisi con Luca Ferrari per testare subito il confronto simulazioni.
 */
export function createEngineeringPartnerDemoExams(todayDate: string): Exam[] {
  return [
    {
      id: 'exam-ing-partner-scienza',
      title: 'Scienza delle Costruzioni',
      professor: 'Prof. Ing. Roberto Bellini',
      cfu: 10,
      color: 'indigo',
      studyMode: 'ingegneria',
      startDate: addDays(todayDate, -4),
      examDate: addDays(todayDate, 14),
      oralExamDate: addDays(todayDate, 21),
      totalPages: 140,
      repetitions: 1,
      totalExercises: 75,
      totalPastPapers: 10,
      bufferDays: 2,
      writtenExamDurationMinutes: 120,
      isBlockingPrerequisite: true,
      unlocksExams: 'Tecnica delle Costruzioni',
      targetGrade: 28,
      chapters: [
        {
          id: 'ch-psc-1',
          title: 'Strutture isostatiche & iperstatiche (PLV)',
          pages: 80,
          difficulty: 'alta',
          completedPages: 50,
        },
        {
          id: 'ch-psc-2',
          title: 'De Saint-Venant, taglio di Jourawski e criteri di resistenza',
          pages: 60,
          difficulty: 'alta',
          completedPages: 18,
        },
      ],
      milestones: [
        {
          id: 'ms-psc-1',
          title: 'Esonero in itinere De Saint-Venant',
          dueDate: addDays(todayDate, 8),
          category: 'esonero',
          completed: false,
        },
      ],
      mockExams: [
        {
          id: 'mock-psc-1',
          date: addDays(todayDate, -3),
          paperTitle: 'Appello Giugno 2025',
          durationMinutes: 118,
          score: 27,
          unsolvedNotes: 'Risolto bene Jourawski, piccolo errore algebrico nella verifica di Tresca.',
        },
        {
          id: 'mock-psc-2',
          date: addDays(todayDate, -1),
          paperTitle: 'Appello Settembre 2025',
          durationMinutes: 120,
          score: 24,
          unsolvedNotes: 'Bloccata 20 minuti sull’integrale del PLV del tratto inclinato.',
        },
        {
          id: 'mock-psc-3',
          date: addDays(todayDate, -2),
          paperTitle: 'Appello Febbraio 2025',
          durationMinutes: 120,
          score: 21,
          unsolvedNotes: 'Non completata la verifica a torsione su sezione aperta sottile.',
        },
      ],
      dailyLogs: {
        [addDays(todayDate, -3)]: {
          date: addDays(todayDate, -3),
          pagesCompleted: 20,
          exercisesCompleted: 10,
          pastPapersCompleted: 1,
          skipped: false,
          confirmed: true,
          studyMinutes: 140,
        },
        [addDays(todayDate, -2)]: {
          date: addDays(todayDate, -2),
          pagesCompleted: 24,
          exercisesCompleted: 9,
          pastPapersCompleted: 1,
          skipped: false,
          confirmed: true,
          studyMinutes: 130,
        },
        [addDays(todayDate, -1)]: {
          date: addDays(todayDate, -1),
          pagesCompleted: 24,
          exercisesCompleted: 11,
          pastPapersCompleted: 1,
          skipped: false,
          confirmed: true,
          studyMinutes: 150,
        },
      },
      notes: [],
    },
  ];
}


