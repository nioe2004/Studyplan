import {
  Exam,
  ExerciseTypeEntry,
  PartialAssessment,
  TheoremProofItem,
  diffDays,
} from './studyPlanner';

export interface WrittenTimeBudgetSummary {
  officialDurationMinutes: number;
  estimatedTotalMinutes: number;
  deltaMinutes: number; // > 0 significa fuori tempo
  isOverBudget: boolean;
  totalSolvedAlone: number;
  totalSolvedWithHelp: number;
  totalTarget: number;
  autonomyRatePct: number; // % risolti da solo sul totale tentati
  weakestType: ExerciseTypeEntry | null;
  slowestBottleneck: ExerciseTypeEntry | null;
}

export interface WeightedGradeForecast {
  totalWeightPercent: number;
  completedWeightPercent: number;
  remainingWeightPercent: number;
  completedCount: number;
  totalCount: number;
  currentWeightedAverage: number | null;
  hasFailedPartial: boolean;
  targetGrade: number;
  requiredGradeOnRemaining: number | null; // null se tutti completati o peso rimanente = 0
  status: 'completato' | 'raggiungibile' | 'impossibile' | 'insufficiente_parziale' | 'nessun_parziale';
  statusMessage: string;
}

export interface ProofsOralPlanSummary {
  totalProofs: number;
  enunciatoCount: number;
  guidataCount: number;
  foglioBiancoCount: number;
  remainingToMaster: number;
  masteryPct: number;
  daysAvailableForOral: number;
  proofsPerDayNeeded: number;
}

export interface SharedMockComparisonRow {
  paperKey: string;
  paperTitle: string;
  examTitle: string;
  myScore: number | null;
  myDurationMinutes: number | null;
  myUnsolvedNotes: string;
  friendScore: number | null;
  friendDurationMinutes: number | null;
  friendUnsolvedNotes: string;
  isBothCompleted: boolean;
}

/**
 * Calcola il budget tempo dello scritto confrontando il tempo medio per tipologia di esercizio
 * con la durata ufficiale della prova (es. 120 o 180 min) e individua punti deboli e colli di bottiglia.
 */
export function computeWrittenTimeBudget(
  exerciseTypes: ExerciseTypeEntry[] = [],
  officialDurationMinutes = 120
): WrittenTimeBudgetSummary {
  const safeDuration = Math.max(30, Math.round(officialDurationMinutes || 120));
  let estimatedTotalMinutes = 0;
  let totalSolvedAlone = 0;
  let totalSolvedWithHelp = 0;
  let totalTarget = 0;

  let weakestType: ExerciseTypeEntry | null = null;
  let weakestRatio = Infinity;
  let slowestBottleneck: ExerciseTypeEntry | null = null;
  let maxImpactMinutes = -1;

  exerciseTypes.forEach((entry) => {
    const impact = Math.max(0, entry.avgMinutes) * Math.max(0, entry.inWrittenExamCount);
    estimatedTotalMinutes += impact;
    totalSolvedAlone += Math.max(0, entry.solvedAlone);
    totalSolvedWithHelp += Math.max(0, entry.solvedWithHelp);
    totalTarget += Math.max(1, entry.targetCount);

    const ratio = entry.solvedAlone / Math.max(1, entry.targetCount);
    if (ratio < weakestRatio) {
      weakestRatio = ratio;
      weakestType = entry;
    }

    if (impact > maxImpactMinutes) {
      maxImpactMinutes = impact;
      slowestBottleneck = entry;
    }
  });

  const attempted = totalSolvedAlone + totalSolvedWithHelp;
  const autonomyRatePct =
    attempted > 0 ? Math.round((totalSolvedAlone / attempted) * 100) : 0;
  const deltaMinutes = Math.round(estimatedTotalMinutes - safeDuration);

  return {
    officialDurationMinutes: safeDuration,
    estimatedTotalMinutes: Math.round(estimatedTotalMinutes),
    deltaMinutes,
    isOverBudget: exerciseTypes.length > 0 && deltaMinutes > 0,
    totalSolvedAlone,
    totalSolvedWithHelp,
    totalTarget,
    autonomyRatePct,
    weakestType,
    slowestBottleneck,
  };
}

/**
 * Calcola la media ponderata dei parziali/esoneri/progetti sostenuti e il voto minimo
 * necessario nelle prove rimanenti per raggiungere il targetGrade (es. 27/30).
 */
export function computeWeightedGradeForecast(
  partials: PartialAssessment[] = [],
  targetGrade = 26
): WeightedGradeForecast {
  const clampedTarget = Math.min(30, Math.max(18, Math.round(targetGrade || 26)));

  if (partials.length === 0) {
    return {
      totalWeightPercent: 0,
      completedWeightPercent: 0,
      remainingWeightPercent: 0,
      completedCount: 0,
      totalCount: 0,
      currentWeightedAverage: null,
      hasFailedPartial: false,
      targetGrade: clampedTarget,
      requiredGradeOnRemaining: null,
      status: 'nessun_parziale',
      statusMessage:
        'Aggiungi i parziali/esoneri o il peso del progetto per calcolare il voto finale ponderato.',
    };
  }

  let totalWeightPercent = 0;
  let completedWeightPercent = 0;
  let weightedPointsSum = 0;
  let completedCount = 0;
  let hasFailedPartial = false;

  partials.forEach((p) => {
    const w = Math.max(0, Number(p.weightPercent) || 0);
    totalWeightPercent += w;
    if (typeof p.achievedGrade === 'number' && !Number.isNaN(p.achievedGrade)) {
      completedCount += 1;
      completedWeightPercent += w;
      const effectiveGrade = Math.min(30, Math.max(0, p.achievedGrade));
      weightedPointsSum += effectiveGrade * w;
      if (effectiveGrade < (p.minPassGrade || 18)) {
        hasFailedPartial = true;
      }
    }
  });

  const remainingWeightPercent = Math.max(0, totalWeightPercent - completedWeightPercent);
  const currentWeightedAverage =
    completedWeightPercent > 0
      ? Math.round((weightedPointsSum / completedWeightPercent) * 10) / 10
      : null;

  if (hasFailedPartial) {
    return {
      totalWeightPercent,
      completedWeightPercent,
      remainingWeightPercent,
      completedCount,
      totalCount: partials.length,
      currentWeightedAverage,
      hasFailedPartial: true,
      targetGrade: clampedTarget,
      requiredGradeOnRemaining: null,
      status: 'insufficiente_parziale',
      statusMessage:
        'Un parziale risulta sotto la soglia minima: verifica se è necessario sostenere l’appello intero.',
    };
  }

  if (remainingWeightPercent <= 0) {
    return {
      totalWeightPercent,
      completedWeightPercent,
      remainingWeightPercent: 0,
      completedCount,
      totalCount: partials.length,
      currentWeightedAverage,
      hasFailedPartial: false,
      targetGrade: clampedTarget,
      requiredGradeOnRemaining: null,
      status: 'completato',
      statusMessage: `Tutte le prove parziali concluse: voto finale ponderato stimato ${currentWeightedAverage ?? 0}/30.`,
    };
  }

  const targetTotalPoints = clampedTarget * totalWeightPercent;
  const neededPoints = targetTotalPoints - weightedPointsSum;
  const rawRequired = neededPoints / remainingWeightPercent;
  const requiredGradeOnRemaining = Math.ceil(rawRequired * 10) / 10;

  if (requiredGradeOnRemaining > 30) {
    const maxPossible =
      Math.round(
        ((weightedPointsSum + 30 * remainingWeightPercent) / Math.max(1, totalWeightPercent)) *
          10
      ) / 10;
    return {
      totalWeightPercent,
      completedWeightPercent,
      remainingWeightPercent,
      completedCount,
      totalCount: partials.length,
      currentWeightedAverage,
      hasFailedPartial: false,
      targetGrade: clampedTarget,
      requiredGradeOnRemaining,
      status: 'impossibile',
      statusMessage: `Per ${clampedTarget}/30 servirebbe ${requiredGradeOnRemaining}/30 (massimo raggiungibile ora: ${maxPossible}/30).`,
    };
  }

  const effectiveMinNeeded = Math.max(18, requiredGradeOnRemaining);
  return {
    totalWeightPercent,
    completedWeightPercent,
    remainingWeightPercent,
    completedCount,
    totalCount: partials.length,
    currentWeightedAverage,
    hasFailedPartial: false,
    targetGrade: clampedTarget,
    requiredGradeOnRemaining: effectiveMinNeeded,
    status: 'raggiungibile',
    statusMessage: `Serve almeno ${effectiveMinNeeded}/30 sul restante ${remainingWeightPercent}% del voto per chiudere a ${clampedTarget}/30.`,
  };
}

/**
 * Calcola la ripartizione delle dimostrazioni obbligatorie per l'orale
 * (Solo enunciato -> Dimostrazione guidata -> Dimostrata su foglio bianco).
 */
export function computeProofsOralPlan(
  proofs: TheoremProofItem[] = [],
  todayDate: string,
  examDate: string,
  oralExamDate?: string
): ProofsOralPlanSummary {
  let enunciatoCount = 0;
  let guidataCount = 0;
  let foglioBiancoCount = 0;

  proofs.forEach((p) => {
    if (p.state === 'foglio_bianco') foglioBiancoCount += 1;
    else if (p.state === 'guidata') guidataCount += 1;
    else enunciatoCount += 1;
  });

  const totalProofs = proofs.length;
  const remainingToMaster = totalProofs - foglioBiancoCount;
  const masteryPct =
    totalProofs > 0 ? Math.round((foglioBiancoCount / totalProofs) * 100) : 0;

  // Finestra per le dimostrazioni: se c'è data orale, giorni utili tra oggi (o scritto) e orale
  const targetOralDate =
    oralExamDate && oralExamDate > examDate ? oralExamDate : examDate;
  const windowStart =
    oralExamDate && oralExamDate > examDate && todayDate < examDate
      ? examDate
      : todayDate;
  const daysAvailableForOral = Math.max(1, diffDays(windowStart, targetOralDate));

  const proofsPerDayNeeded =
    remainingToMaster > 0
      ? Math.round((remainingToMaster / daysAvailableForOral) * 10) / 10
      : 0;

  return {
    totalProofs,
    enunciatoCount,
    guidataCount,
    foglioBiancoCount,
    remainingToMaster,
    masteryPct,
    daysAvailableForOral,
    proofsPerDayNeeded,
  };
}

function normalizePaperKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Confronta le simulazioni di prove scritte tra l'utente e un amico confermato,
 * evidenziando i temi d'esame svolti da entrambi (stesso appello/traccia).
 */
export function compareMockExamsWithFriend(
  myExams: Exam[],
  friendExams: Exam[]
): SharedMockComparisonRow[] {
  const map = new Map<string, SharedMockComparisonRow>();

  myExams.forEach((ex) => {
    (ex.mockExams || []).forEach((m) => {
      const key = normalizePaperKey(m.paperTitle);
      if (!key) return;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          paperKey: key,
          paperTitle: m.paperTitle,
          examTitle: ex.title,
          myScore: m.score,
          myDurationMinutes: m.durationMinutes,
          myUnsolvedNotes: m.unsolvedNotes || '',
          friendScore: null,
          friendDurationMinutes: null,
          friendUnsolvedNotes: '',
          isBothCompleted: false,
        });
      } else if (existing.myScore === null || m.score > existing.myScore) {
        existing.myScore = m.score;
        existing.myDurationMinutes = m.durationMinutes;
        existing.myUnsolvedNotes = m.unsolvedNotes || existing.myUnsolvedNotes;
        existing.isBothCompleted = existing.friendScore !== null;
      }
    });
  });

  friendExams.forEach((ex) => {
    (ex.mockExams || []).forEach((m) => {
      const key = normalizePaperKey(m.paperTitle);
      if (!key) return;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          paperKey: key,
          paperTitle: m.paperTitle,
          examTitle: ex.title,
          myScore: null,
          myDurationMinutes: null,
          myUnsolvedNotes: '',
          friendScore: m.score,
          friendDurationMinutes: m.durationMinutes,
          friendUnsolvedNotes: m.unsolvedNotes || '',
          isBothCompleted: false,
        });
      } else if (existing.friendScore === null || m.score > existing.friendScore) {
        existing.friendScore = m.score;
        existing.friendDurationMinutes = m.durationMinutes;
        existing.friendUnsolvedNotes = m.unsolvedNotes || existing.friendUnsolvedNotes;
        existing.isBothCompleted = existing.myScore !== null;
      }
    });
  });

  return Array.from(map.values()).sort((a, b) => {
    if (a.isBothCompleted !== b.isBothCompleted) {
      return a.isBothCompleted ? -1 : 1;
    }
    return a.paperTitle.localeCompare(b.paperTitle);
  });
}

/**
 * Ordina gli esami mettendo in evidenza gli esami bloccanti/propedeutici quando richiesto,
 * altrimenti per data d'appello crescente (con propedeutici prima a parità di data).
 */
export function sortExamsByPriorityAndDate(
  exams: Exam[],
  prioritizePrerequisites = true
): Exam[] {
  return [...exams].sort((a, b) => {
    if (prioritizePrerequisites) {
      const aBlock = Boolean(a.isBlockingPrerequisite);
      const bBlock = Boolean(b.isBlockingPrerequisite);
      if (aBlock !== bBlock) return aBlock ? -1 : 1;
    }
    return a.examDate.localeCompare(b.examDate);
  });
}
