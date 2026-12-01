export type NoteCategory = 'review' | 'new_topic' | 'professor_note';

export interface ExamTopicNote {
  id: string;
  category: NoteCategory;
  title: string;
  content: string;
  pageReference?: string;
  priority: 'alta' | 'media' | 'bassa';
  mastered: boolean;
  createdAt: string;
}

export interface DailyStudyLog {
  date: string; // YYYY-MM-DD
  pagesCompleted: number;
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
  startDate: string; // YYYY-MM-DD
  examDate: string; // YYYY-MM-DD (Escluso dai giorni di studio)
  totalPages: number; // Pagine fisiche del materiale
  repetitions: number; // Numero di cicli completi (studio + ripetizioni)
  dailyLogs: Record<string, DailyStudyLog>;
  notes: ExamTopicNote[];
}

export interface DayScheduleSlot {
  date: string; // YYYY-MM-DD
  isPast: boolean;
  isToday: boolean;
  isFuture: boolean;
  isExamDay: boolean;
  skipped: boolean;
  confirmed: boolean;
  plannedPages: number;
  pagesCompleted: number;
  studyMinutes: number;
  status: 'exam_day' | 'skipped' | 'completed' | 'ahead' | 'partial' | 'pending' | 'missed';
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
  availableActiveDaysRemaining: number; // Giorni non saltati da oggi (o domani se oggi chiuso) a examDate - 1
  skippedDaysCount: number;
  todaySlot: DayScheduleSlot | null;
  currentDailyTarget: number; // Pagine da fare oggi (o media giorni attivi rimanenti)
  futureDailyAverage: number; // Media pagine/giorno sui giorni futuri dopo oggi
  initialDailyAverage: number; // Media originale su tutta la finestra senza giorni saltati
  rescheduleDelta: number; // Differenza pag/giorno dovuta a rimodulazione
  repetitionBreakdown: RepetitionBreakdown;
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
 * Calcola in quale ripetizione/ciclo di studio si trova lo studente
 */
export function calculateRepetitionBreakdown(
  totalPages: number,
  repetitions: number,
  totalCompletedVolume: number
): RepetitionBreakdown {
  if (totalPages <= 0 || repetitions <= 0) {
    return { currentPass: 1, pagesInCurrentPass: 0, passPercentage: 0, completedFullPasses: 0 };
  }
  const totalTarget = totalPages * repetitions;
  const clampedCompleted = Math.min(Math.max(0, totalCompletedVolume), totalTarget);
  const completedFullPasses = Math.min(repetitions, Math.floor(clampedCompleted / totalPages));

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
export function distributePagesAcrossDays(totalPagesToDistribute: number, activeDayCount: number): number[] {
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
 * Motore principale di calcolo e rimodulazione dinamica del piano di studio.
 * Esclude SEMPRE il giorno dell'esame (examDate) dall'assegnazione delle pagine.
 */
export function computeExamPlan(exam: Exam, todayDate: string): ExamPlanSummary {
  const totalPhysicalPages = Math.max(1, exam.totalPages);
  const repetitions = Math.max(1, exam.repetitions);
  const totalTargetVolume = totalPhysicalPages * repetitions;

  // Finestra completa dal giorno di inizio fino al giorno dell'esame incluso
  const effectiveStart = exam.startDate <= todayDate ? exam.startDate : todayDate;
  const allDates = getDateRange(effectiveStart, exam.examDate);

  // Giorni di studio = tutti i giorni PRIMA di examDate (escluso examDate)
  const studyWindowDates = allDates.filter((d) => d < exam.examDate);

  // Calcolo media iniziale teorica (senza giorni saltati)
  const initialTotalStudyDays = Math.max(1, diffDays(exam.startDate, exam.examDate));
  const initialDailyAverage = Number((totalTargetVolume / initialTotalStudyDays).toFixed(1));

  // Somma pagine completate e minuti totali
  let totalCompletedVolume = 0;
  let totalStudyMinutes = 0;
  let skippedDaysCount = 0;

  // Pagine completate prima di todayDate
  let completedBeforeToday = 0;
  // Pagine completate in giorni futuri (se l'utente ha inserito log anticipati)
  let completedInFuture = 0;

  for (const [dateKey, log] of Object.entries(exam.dailyLogs)) {
    if (dateKey >= exam.examDate) continue; // Il giorno d'esame è escluso
    const done = log.skipped ? 0 : Math.max(0, log.pagesCompleted || 0);
    totalCompletedVolume += done;
    totalStudyMinutes += Math.max(0, log.studyMinutes || 0);
    if (log.skipped) {
      skippedDaysCount += 1;
    }
    if (dateKey < todayDate) {
      completedBeforeToday += done;
    } else if (dateKey > todayDate) {
      completedInFuture += done;
    }
  }

  const todayLog = exam.dailyLogs[todayDate];
  const todaySkipped = Boolean(todayLog?.skipped);
  const todayConfirmed = Boolean(todayLog?.confirmed);
  const todayPagesCompleted = todaySkipped ? 0 : Math.max(0, todayLog?.pagesCompleted || 0);

  // Giorni da todayDate (incluso) a examDate (escluso)
  const remainingCalendarDates = studyWindowDates.filter((d) => d >= todayDate);
  const futureDatesAfterToday = studyWindowDates.filter((d) => d > todayDate);

  // Giorni attivi da todayDate in poi (non saltati)
  const activeDatesFromToday = remainingCalendarDates.filter((d) => !exam.dailyLogs[d]?.skipped);
  const activeFutureDates = futureDatesAfterToday.filter((d) => !exam.dailyLogs[d]?.skipped);

  // 1) Calcoliamo la quota prevista per OGGI (prima della chiusura della giornata di oggi):
  // Volume residuo all'inizio di oggi = totalTargetVolume - completedBeforeToday - completedInFuture
  const volumeRemainingAtStartOfToday = Math.max(
    0,
    totalTargetVolume - completedBeforeToday - completedInFuture
  );

  let todayPlannedPages = 0;
  if (todayDate < exam.examDate && !todaySkipped) {
    const distFromToday = distributePagesAcrossDays(
      volumeRemainingAtStartOfToday,
      activeDatesFromToday.length
    );
    todayPlannedPages = distFromToday[0] ?? 0;
  }

  // 2) Rimodulazione sui giorni futuri (d > todayDate):
  // Se oggi è stato saltato, confermato, oppure l'utente ha già registrato pagine oggi (> 0),
  // i giorni futuri si rimodulano immediatamente sul volume realmente rimasto dopo oggi!
  // Se invece oggi non è ancora iniziato (0 pagine, non confermato, non saltato),
  // i giorni futuri mostrano la distribuzione standard dopo la quota di oggi.
  const todayHasProgressOrClosed = todaySkipped || todayConfirmed || todayPagesCompleted > 0;

  const volumeForFutureDays = todayHasProgressOrClosed
    ? Math.max(0, volumeRemainingAtStartOfToday - todayPagesCompleted)
    : Math.max(0, volumeRemainingAtStartOfToday - todayPlannedPages);

  const futureDistribution = distributePagesAcrossDays(
    volumeForFutureDays,
    activeFutureDates.length
  );
  const futurePlanByDate: Record<string, number> = {};
  activeFutureDates.forEach((d, idx) => {
    futurePlanByDate[d] = futureDistribution[idx] ?? 0;
  });

  // Costruzione dello schedule completo giorno per giorno
  const schedule: DayScheduleSlot[] = allDates.map((dateStr) => {
    const isExamDay = dateStr === exam.examDate;
    const isPast = dateStr < todayDate;
    const isToday = dateStr === todayDate;
    const isFuture = dateStr > todayDate && !isExamDay;

    const log = exam.dailyLogs[dateStr];
    const skipped = Boolean(log?.skipped);
    const confirmed = Boolean(log?.confirmed);
    const pagesCompleted = skipped ? 0 : Math.max(0, log?.pagesCompleted || 0);
    const studyMinutes = Math.max(0, log?.studyMinutes || 0);

    if (isExamDay) {
      return {
        date: dateStr,
        isPast,
        isToday,
        isFuture: false,
        isExamDay: true,
        skipped: false,
        confirmed: false,
        plannedPages: 0,
        pagesCompleted: 0,
        studyMinutes,
        status: 'exam_day',
      };
    }

    let plannedPages = 0;
    if (isPast) {
      plannedPages = skipped ? 0 : Math.max(pagesCompleted, Math.round(initialDailyAverage));
    } else if (isToday) {
      plannedPages = skipped ? 0 : todayPlannedPages;
    } else if (isFuture) {
      plannedPages = skipped ? 0 : (futurePlanByDate[dateStr] ?? 0);
    }

    let status: DayScheduleSlot['status'] = 'pending';
    if (skipped) {
      status = 'skipped';
    } else if (isPast) {
      if (pagesCompleted === 0) status = 'missed';
      else if (pagesCompleted >= plannedPages) status = 'completed';
      else status = 'partial';
    } else if (isToday) {
      if (pagesCompleted > plannedPages && plannedPages > 0) status = 'ahead';
      else if (pagesCompleted >= plannedPages && plannedPages > 0) status = 'completed';
      else if (pagesCompleted > 0) status = 'partial';
      else if (confirmed && pagesCompleted === 0) status = 'missed';
      else status = 'pending';
    } else {
      status = pagesCompleted > 0 ? 'partial' : 'pending';
    }

    return {
      date: dateStr,
      isPast,
      isToday,
      isFuture,
      isExamDay: false,
      skipped,
      confirmed,
      plannedPages,
      pagesCompleted,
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
    todayDate < exam.examDate && !todaySkipped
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
    availableActiveDaysRemaining,
    skippedDaysCount,
    todaySlot,
    currentDailyTarget,
    futureDailyAverage,
    initialDailyAverage,
    rescheduleDelta,
    repetitionBreakdown,
    schedule,
    isUrgent: daysUntilExam <= 7 && remainingVolume > 0,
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
 * Dati iniziali dimostrativi con terminologia medica rigorosa e note del professore verbatim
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
