import {
  Exam,
  ExamPlanSummary,
  ExamTopicNote,
  addDays,
  formatItalianDate,
} from './studyPlanner';
import { StudySessionRecord, formatDurationItalian } from './sessionAnalytics';

export type RecallRating = 'again' | 'partial' | 'mastered';

export interface DueReviewItem {
  examId: string;
  examTitle: string;
  professor: string;
  examDate: string;
  note: ExamTopicNote;
  isOverdue: boolean;
}

export interface ExamVelocityForecast {
  examId: string;
  examTitle: string;
  pagesPerHour: number;
  isMeasured: boolean;
  todayPlannedPages: number;
  estimatedTodayHours: number;
  estimatedRemainingHours: number;
}

export interface OverloadDayWarning {
  date: string;
  totalPages: number;
  estimatedHours: number;
  involvedExams: string[];
}

export interface RealPaceForecastSummary {
  byExam: Record<string, ExamVelocityForecast>;
  totalEstimatedHoursToday: number;
  totalEstimatedRemainingHours: number;
  overloadDays: OverloadDayWarning[];
  defaultPagesPerHour: number;
}

const DEFAULT_PAGES_PER_HOUR = 15;
const DAILY_OVERLOAD_HOURS_THRESHOLD = 6;

/**
 * Algoritmo di Ripasso Spaziato (Spaced Repetition):
 * - 'again' ("Da rivedere"): riprogramma a +1 giorno (domani), confidence 'bassa', mastered false
 * - 'partial' ("Parziale"): riprogramma a +3 giorni, confidence 'media', mastered false
 * - 'mastered' ("Padroneggiato"): riprogramma a +7 giorni (o +14 giorni dal 2° ripasso positivo), confidence 'alta', mastered true
 */
export function computeNextReviewUpdate(
  note: ExamTopicNote,
  todayDate: string,
  rating: RecallRating
): ExamTopicNote {
  const prevCount = note.reviewCount ?? 0;
  const nextCount = prevCount + 1;

  if (rating === 'again') {
    return {
      ...note,
      mastered: false,
      confidence: 'bassa',
      reviewCount: nextCount,
      lastReviewedAt: todayDate,
      nextReviewDate: addDays(todayDate, 1),
    };
  }

  if (rating === 'partial') {
    return {
      ...note,
      mastered: false,
      confidence: 'media',
      reviewCount: nextCount,
      lastReviewedAt: todayDate,
      nextReviewDate: addDays(todayDate, 3),
    };
  }

  const intervalDays = prevCount >= 1 && note.confidence === 'alta' ? 14 : 7;
  return {
    ...note,
    mastered: true,
    confidence: 'alta',
    reviewCount: nextCount,
    lastReviewedAt: todayDate,
    nextReviewDate: addDays(todayDate, intervalDays),
  };
}

/**
 * Restituisce tutti gli argomenti in scadenza di ripasso oggi (o mai ancora ripassati e non padroneggiati),
 * ordinati per priorità (alta > media > bassa) e vicinanza dell'appello.
 */
export function getDueReviewItems(
  exams: Exam[],
  todayDate: string,
  examIdFilter?: string
): DueReviewItem[] {
  const priorityRank: Record<ExamTopicNote['priority'], number> = {
    alta: 0,
    media: 1,
    bassa: 2,
  };

  const items: DueReviewItem[] = [];

  for (const exam of exams) {
    if (examIdFilter && exam.id !== examIdFilter) continue;
    for (const note of exam.notes) {
      const dueDate = note.nextReviewDate;
      const isDue = dueDate
        ? dueDate <= todayDate
        : !note.mastered; // Se mai schedulata, è in scadenza se non ancora padroneggiata

      if (isDue) {
        items.push({
          examId: exam.id,
          examTitle: exam.title,
          professor: exam.professor,
          examDate: exam.examDate,
          note,
          isOverdue: Boolean(dueDate && dueDate < todayDate),
        });
      }
    }
  }

  return items.sort((a, b) => {
    const pDiff = priorityRank[a.note.priority] - priorityRank[b.note.priority];
    if (pDiff !== 0) return pDiff;
    return a.examDate.localeCompare(b.examDate);
  });
}

/**
 * Calcola il ritmo reale (pagine/ora) per ciascun esame dal registro delle sessioni,
 * stima le ore necessarie oggi e totali, e rileva i giorni nei prossimi 14 gg in cui
 * la sovrapposizione di più esami supera la soglia sostenibile (6 ore/giorno).
 */
export function computeRealPaceForecast(
  exams: Exam[],
  plans: Record<string, ExamPlanSummary>,
  sessions: StudySessionRecord[],
  todayDate: string
): RealPaceForecastSummary {
  const byExam: Record<string, ExamVelocityForecast> = {};

  // Aggrega minuti e pagine dalle sessioni per esame
  const sessionAgg: Record<string, { minutes: number; pages: number }> = {};
  for (const s of sessions) {
    if (!sessionAgg[s.examId]) {
      sessionAgg[s.examId] = { minutes: 0, pages: 0 };
    }
    sessionAgg[s.examId].minutes += Math.max(0, s.durationMinutes || 0);
    sessionAgg[s.examId].pages += Math.max(0, s.pagesCompleted || 0);
  }

  let totalEstimatedHoursToday = 0;
  let totalEstimatedRemainingHours = 0;

  for (const exam of exams) {
    const plan = plans[exam.id];
    const agg = sessionAgg[exam.id];
    const hasMeasuredVelocity = Boolean(agg && agg.minutes >= 15 && agg.pages > 0);
    const basePagesPerHour = hasMeasuredVelocity
      ? Math.max(3, Number(((agg.pages / agg.minutes) * 60).toFixed(1)))
      : DEFAULT_PAGES_PER_HOUR;
    const difficultyMultiplier = plan?.difficultyMultiplier ?? 1;
    const pagesPerHour = Math.max(
      3,
      Number((basePagesPerHour / difficultyMultiplier).toFixed(1))
    );

    const todayPlannedPages =
      plan?.todaySlot &&
      !plan.todaySlot.isExamDay &&
      !plan.todaySlot.isBufferDay &&
      !plan.todaySlot.isRestDay &&
      !plan.todaySlot.skipped
        ? Math.max(0, plan.todaySlot.plannedPages - plan.todaySlot.pagesCompleted)
        : 0;

    const todayRemainingExercises =
      plan?.todaySlot &&
      !plan.todaySlot.isExamDay &&
      !plan.todaySlot.isBufferDay &&
      !plan.todaySlot.isRestDay &&
      !plan.todaySlot.skipped
        ? Math.max(0, plan.todaySlot.plannedExercises - plan.todaySlot.exercisesCompleted)
        : 0;
    const todayRemainingPapers =
      plan?.todaySlot &&
      !plan.todaySlot.isExamDay &&
      !plan.todaySlot.isBufferDay &&
      !plan.todaySlot.isRestDay &&
      !plan.todaySlot.skipped
        ? Math.max(0, plan.todaySlot.plannedPastPapers - plan.todaySlot.pastPapersCompleted)
        : 0;

    // Stima realistica: ~12 min per esercizio numerico e ~1.5h per tema d'esame completo
    const extraEngineeringHoursToday =
      todayRemainingExercises * 0.2 + todayRemainingPapers * 1.5;
    const extraEngineeringRemainingHours =
      (plan?.engineeringSummary?.remainingExercises ?? 0) * 0.2 +
      (plan?.engineeringSummary?.remainingPastPapers ?? 0) * 1.5;

    const estimatedTodayHours = Number(
      (todayPlannedPages / pagesPerHour + extraEngineeringHoursToday).toFixed(1)
    );
    const estimatedRemainingHours = Number(
      ((plan?.remainingVolume ?? 0) / pagesPerHour + extraEngineeringRemainingHours).toFixed(1)
    );

    totalEstimatedHoursToday += estimatedTodayHours;
    totalEstimatedRemainingHours += estimatedRemainingHours;

    byExam[exam.id] = {
      examId: exam.id,
      examTitle: exam.title,
      pagesPerHour,
      isMeasured: hasMeasuredVelocity,
      todayPlannedPages,
      estimatedTodayHours,
      estimatedRemainingHours,
    };
  }

  // Rilevamento sovrapposizioni nei prossimi 14 giorni
  const overloadDays: OverloadDayWarning[] = [];
  for (let offset = 0; offset < 14; offset++) {
    const targetDate = addDays(todayDate, offset);
    let dayPages = 0;
    let dayHours = 0;
    const involvedExams: string[] = [];

    for (const exam of exams) {
      const plan = plans[exam.id];
      const slot = plan?.schedule.find((s) => s.date === targetDate);
      if (!slot || slot.isExamDay || slot.isBufferDay || slot.skipped || slot.plannedPages <= 0) {
        continue;
      }
      const velocity = byExam[exam.id]?.pagesPerHour || DEFAULT_PAGES_PER_HOUR;
      dayPages += slot.plannedPages;
      dayHours += slot.plannedPages / velocity;
      involvedExams.push(exam.title);
    }

    const roundedHours = Number(dayHours.toFixed(1));
    if (roundedHours >= DAILY_OVERLOAD_HOURS_THRESHOLD && involvedExams.length >= 1) {
      overloadDays.push({
        date: targetDate,
        totalPages: dayPages,
        estimatedHours: roundedHours,
        involvedExams,
      });
    }
  }

  return {
    byExam,
    totalEstimatedHoursToday: Number(totalEstimatedHoursToday.toFixed(1)),
    totalEstimatedRemainingHours: Number(totalEstimatedRemainingHours.toFixed(1)),
    overloadDays,
    defaultPagesPerHour: DEFAULT_PAGES_PER_HOUR,
  };
}

/**
 * Genera una scheda pre-esame esportabile in formato testo/Markdown pulito,
 * conservando fedelmente la terminologia medica e le citazioni del professore verbatim.
 */
export function generateExamSummaryText(
  exam: Exam,
  plan: ExamPlanSummary | undefined,
  studentLabel?: string
): string {
  const lines: string[] = [];
  lines.push(`SCHEDA PRE-ESAME — ${exam.title.toUpperCase()}`);
  lines.push('====================================================================');
  if (studentLabel) {
    lines.push(`Studente: ${studentLabel}`);
  }
  lines.push(`Docente: ${exam.professor} | CFU: ${exam.cfu}`);
  lines.push(`Data Appello: ${formatItalianDate(exam.examDate)} (giorno d'esame escluso dallo studio)`);
  if (plan) {
    lines.push(
      `Avanzamento: ${plan.totalCompletedVolume}/${plan.totalTargetVolume} pag.-studio (${plan.completionPercentage}%) | Ripetizioni: ${exam.repetitions}x | Giorni cuscinetto ripasso: ${exam.bufferDays ?? 0}`
    );
    lines.push(`Tempo totale registrato: ${formatDurationItalian(plan.totalStudyMinutes)}`);
  }
  if (exam.oralExamDate) {
    lines.push(
      `Data Prova Orale: ${formatItalianDate(exam.oralExamDate)}`
    );
  }
  if (plan?.engineeringSummary) {
    const eng = plan.engineeringSummary;
    lines.push(
      `Modalità Ingegneria: Esercizi ${eng.completedExercises}/${eng.totalExercises} | Temi d'esame ${eng.completedPastPapers}/${eng.totalPastPapers}${
        eng.averageMockScore !== null
          ? ` | Media simulazioni scritto: ${eng.averageMockScore}/30`
          : ''
      }`
    );
  }
  lines.push('');

  const profNotes = exam.notes.filter((n) => n.category === 'professor_note');
  const reviewNotes = exam.notes.filter((n) => n.category === 'review');
  const newTopics = exam.notes.filter((n) => n.category === 'new_topic');
  const formulaNotes = exam.notes.filter((n) => n.category === 'formula_theorem');
  const errorNotes = exam.notes.filter((n) => n.category === 'error_log');

  lines.push('1. INDICAZIONI E CITAZIONI DEL PROFESSORE (VERBATIM)');
  lines.push('--------------------------------------------------------------------');
  if (profNotes.length === 0) {
    lines.push('Nessuna indicazione del professore registrata.');
  } else {
    profNotes.forEach((n, idx) => {
      lines.push(
        `${idx + 1}. ${n.title}${n.pageReference ? ` [${n.pageReference}]` : ''} (Priorità: ${n.priority})`
      );
      lines.push(`   ${n.content}`);
      lines.push('');
    });
  }

  lines.push('2. ARGOMENTI DA RIVEDERE DI PIÙ');
  lines.push('--------------------------------------------------------------------');
  if (reviewNotes.length === 0) {
    lines.push('Nessun argomento da rivedere registrato.');
  } else {
    reviewNotes.forEach((n, idx) => {
      const status = n.mastered ? 'Padroneggiato' : 'Da ripassare';
      lines.push(
        `${idx + 1}. ${n.title}${n.pageReference ? ` [${n.pageReference}]` : ''} — ${status} (Priorità: ${n.priority})`
      );
      lines.push(`   ${n.content}`);
      lines.push('');
    });
  }

  lines.push('3. ARGOMENTI NUOVI / INTEGRAZIONI DI PROGRAMMA');
  lines.push('--------------------------------------------------------------------');
  if (newTopics.length === 0) {
    lines.push('Nessun argomento nuovo registrato.');
  } else {
    newTopics.forEach((n, idx) => {
      const status = n.mastered ? 'Completato' : 'Da studiare';
      lines.push(
        `${idx + 1}. ${n.title}${n.pageReference ? ` [${n.pageReference}]` : ''} — ${status}`
      );
      lines.push(`   ${n.content}`);
      lines.push('');
    });
  }

  if (formulaNotes.length > 0) {
    lines.push('4. FORMULARIO & TEOREMI (CON IPOTESI DI VALIDITÀ)');
    lines.push('--------------------------------------------------------------------');
    formulaNotes.forEach((n, idx) => {
      lines.push(
        `${idx + 1}. ${n.title}${n.pageReference ? ` [${n.pageReference}]` : ''}`
      );
      lines.push(`   ${n.content}`);
      lines.push('');
    });
  }

  if (errorNotes.length > 0) {
    lines.push('5. REGISTRO ERRORI RICORRENTI NEGLI ESERCIZI');
    lines.push('--------------------------------------------------------------------');
    errorNotes.forEach((n, idx) => {
      lines.push(
        `${idx + 1}. ${n.title}${n.pageReference ? ` [${n.pageReference}]` : ''}`
      );
      lines.push(`   ${n.content}`);
      lines.push('');
    });
  }

  return lines.join('\n');
}
