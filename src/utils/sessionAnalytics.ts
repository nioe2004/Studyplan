import { Exam, WeeklyCapacityMap, addDays, parseISODate } from './studyPlanner';

export interface StudySessionRecord {
  id: string;
  examId: string;
  examTitle: string;
  date: string; // YYYY-MM-DD
  startedAt: string; // HH:mm
  durationMinutes: number;
  pagesCompleted: number;
  exercisesCompleted?: number;
  mockScore?: number; // Voto simulazione scritto /30
  topicsStudied: string;
  mode: string;
}

export interface StudentAccount {
  id: string;
  firstName: string;
  lastName: string;
  degreeCourse: string;
  createdAt: string; // YYYY-MM-DD
  source: 'local' | 'cloud';
  email?: string;
  friendCode?: string;
  weeklyCapacity?: WeeklyCapacityMap;
  exams: Exam[];
  sessions: StudySessionRecord[];
}

export function generateFriendCode(firstName: string, seed: string): string {
  const prefix = (firstName || 'STUD')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4)
    .padEnd(4, 'X');
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = String(Math.abs(hash) % 9000 + 1000);
  return `${prefix}-${suffix}`;
}

export interface DailyChartPoint {
  date: string;
  label: string;
  minutes: number;
  hours: number;
  pages: number;
  sessionCount: number;
}

export interface ExamTimeBreakdownItem {
  examId: string;
  examTitle: string;
  totalMinutes: number;
  totalHours: number;
  totalPages: number;
  sessionCount: number;
  pagesPerHour: number;
  sharePercentage: number;
}

export interface WorkLogSummary {
  totalMinutes: number;
  totalHoursFormatted: string;
  totalSessions: number;
  last7DaysMinutes: number;
  last7DaysAvgMinutes: number;
  totalPagesInSessions: number;
  avgPagesPerHour: number;
}

export function formatDurationItalian(totalMinutes: number): string {
  const clean = Math.max(0, Math.round(totalMinutes));
  if (clean < 60) return `${clean} min`;
  const h = Math.floor(clean / 60);
  const m = clean % 60;
  return m === 0 ? `${h}h` : `${h}h ${String(m).padStart(2, '0')}m`;
}

export function formatShortDayLabel(dateStr: string): string {
  const dt = parseISODate(dateStr);
  return dt.toLocaleDateString('it-IT', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
  });
}

export function buildDailyStudyChartData(
  sessions: StudySessionRecord[],
  todayDate: string,
  daysCount = 7,
  filterExamId = 'all'
): DailyChartPoint[] {
  const safeDays = Math.max(1, daysCount);
  const startDate = addDays(todayDate, -(safeDays - 1));
  const mapByDate: Record<string, { minutes: number; pages: number; sessionCount: number }> = {};

  for (let i = 0; i < safeDays; i++) {
    const d = addDays(startDate, i);
    mapByDate[d] = { minutes: 0, pages: 0, sessionCount: 0 };
  }

  for (const s of sessions) {
    if (filterExamId !== 'all' && s.examId !== filterExamId) continue;
    if (mapByDate[s.date]) {
      mapByDate[s.date].minutes += Math.max(0, s.durationMinutes || 0);
      mapByDate[s.date].pages += Math.max(0, s.pagesCompleted || 0);
      mapByDate[s.date].sessionCount += 1;
    }
  }

  const points: DailyChartPoint[] = [];
  for (let i = 0; i < safeDays; i++) {
    const d = addDays(startDate, i);
    const agg = mapByDate[d];
    points.push({
      date: d,
      label: formatShortDayLabel(d),
      minutes: agg.minutes,
      hours: Number((agg.minutes / 60).toFixed(2)),
      pages: agg.pages,
      sessionCount: agg.sessionCount,
    });
  }

  return points;
}

export function buildExamTimeBreakdown(
  sessions: StudySessionRecord[],
  exams: Exam[]
): ExamTimeBreakdownItem[] {
  const examTitleMap = new Map<string, string>();
  for (const ex of exams) {
    examTitleMap.set(ex.id, ex.title);
  }

  const acc = new Map<
    string,
    { examTitle: string; totalMinutes: number; totalPages: number; sessionCount: number }
  >();

  let grandTotalMinutes = 0;
  for (const s of sessions) {
    const mins = Math.max(0, s.durationMinutes || 0);
    const pages = Math.max(0, s.pagesCompleted || 0);
    grandTotalMinutes += mins;

    const current = acc.get(s.examId) || {
      examTitle: examTitleMap.get(s.examId) || s.examTitle || 'Esame',
      totalMinutes: 0,
      totalPages: 0,
      sessionCount: 0,
    };
    current.totalMinutes += mins;
    current.totalPages += pages;
    current.sessionCount += 1;
    acc.set(s.examId, current);
  }

  const items: ExamTimeBreakdownItem[] = [];
  acc.forEach((val, examId) => {
    const totalHours = Number((val.totalMinutes / 60).toFixed(1));
    const pagesPerHour =
      val.totalMinutes > 0
        ? Number(((val.totalPages / val.totalMinutes) * 60).toFixed(1))
        : 0;
    const sharePercentage =
      grandTotalMinutes > 0
        ? Math.round((val.totalMinutes / grandTotalMinutes) * 100)
        : 0;

    items.push({
      examId,
      examTitle: val.examTitle,
      totalMinutes: val.totalMinutes,
      totalHours,
      totalPages: val.totalPages,
      sessionCount: val.sessionCount,
      pagesPerHour,
      sharePercentage,
    });
  });

  return items.sort((a, b) => b.totalMinutes - a.totalMinutes);
}

export function computeWorkLogSummary(
  sessions: StudySessionRecord[],
  todayDate: string
): WorkLogSummary {
  let totalMinutes = 0;
  let totalPagesInSessions = 0;
  let last7DaysMinutes = 0;
  const sevenDaysAgo = addDays(todayDate, -6);

  for (const s of sessions) {
    const mins = Math.max(0, s.durationMinutes || 0);
    const pages = Math.max(0, s.pagesCompleted || 0);
    totalMinutes += mins;
    totalPagesInSessions += pages;
    if (s.date >= sevenDaysAgo && s.date <= todayDate) {
      last7DaysMinutes += mins;
    }
  }

  const last7DaysAvgMinutes = Math.round(last7DaysMinutes / 7);
  const avgPagesPerHour =
    totalMinutes > 0 ? Number(((totalPagesInSessions / totalMinutes) * 60).toFixed(1)) : 0;

  return {
    totalMinutes,
    totalHoursFormatted: formatDurationItalian(totalMinutes),
    totalSessions: sessions.length,
    last7DaysMinutes,
    last7DaysAvgMinutes,
    totalPagesInSessions,
    avgPagesPerHour,
  };
}

export function createInitialSessions(todayDate: string): StudySessionRecord[] {
  return [
    {
      id: 'sess-init-1',
      examId: 'exam-anat-pat',
      examTitle: 'Anatomia Patologica Sistematica',
      date: todayDate,
      startedAt: '09:30',
      durationMinutes: 45,
      pagesCompleted: 12,
      topicsStudied:
        'Glomerulonefriti primarie: lesioni elementari alla microscopia ottica e depositi subepiteliali',
      mode: 'Deep Work 50m',
    },
    {
      id: 'sess-init-2',
      examId: 'exam-anat-pat',
      examTitle: 'Anatomia Patologica Sistematica',
      date: addDays(todayDate, -1),
      startedAt: '15:15',
      durationMinutes: 135,
      pagesCompleted: 32,
      topicsStudied:
        'Linfoma di Hodgkin classico (fenotipo CD15+, CD30+) vs variante a predominanza linfocitaria nodulare',
      mode: 'Deep Work 50m',
    },
    {
      id: 'sess-init-3',
      examId: 'exam-farmacologia',
      examTitle: 'Farmacologia Clinica e Chemioterapia',
      date: addDays(todayDate, -1),
      startedAt: '10:00',
      durationMinutes: 90,
      pagesCompleted: 25,
      topicsStudied:
        'Farmacocinetica clinica degli aminoglicosidi, effetto post-antibiotico e nefrotossicità tubulare',
      mode: 'Pomodoro 25m',
    },
    {
      id: 'sess-init-4',
      examId: 'exam-cardio',
      examTitle: 'Fisiopatologia e Clinica Cardiovascolare',
      date: addDays(todayDate, -1),
      startedAt: '18:00',
      durationMinutes: 75,
      pagesCompleted: 18,
      topicsStudied:
        'Rimodellamento ventricolare nello scompenso cardiaco a frazione d’eiezione ridotta (HFrEF) vs preservata (HFpEF)',
      mode: 'Pomodoro 25m',
    },
    {
      id: 'sess-init-5',
      examId: 'exam-farmacologia',
      examTitle: 'Farmacologia Clinica e Chemioterapia',
      date: addDays(todayDate, -2),
      startedAt: '14:20',
      durationMinutes: 95,
      pagesCompleted: 26,
      topicsStudied:
        'Anticoagulanti orali diretti (dabigatran, inibitori del fattore Xa) e agenti di reversione idarucizumab / andexanet alfa',
      mode: 'Deep Work 50m',
    },
    {
      id: 'sess-init-6',
      examId: 'exam-cardio',
      examTitle: 'Fisiopatologia e Clinica Cardiovascolare',
      date: addDays(todayDate, -2),
      startedAt: '10:10',
      durationMinutes: 60,
      pagesCompleted: 15,
      topicsStudied:
        'Criteri elettrocardiografici ESC per STEMI e stratificazione del rischio GRACE nello NSTEMI',
      mode: 'Pomodoro 25m',
    },
    {
      id: 'sess-init-7',
      examId: 'exam-anat-pat',
      examTitle: 'Anatomia Patologica Sistematica',
      date: addDays(todayDate, -3),
      startedAt: '09:00',
      durationMinutes: 120,
      pagesCompleted: 30,
      topicsStudied:
        'Carcinoma polmonare non a piccole cellule: adenocarcinoma, mutazioni EGFR e riarrangiamenti ALK',
      mode: 'Deep Work 50m',
    },
    {
      id: 'sess-init-8',
      examId: 'exam-farmacologia',
      examTitle: 'Farmacologia Clinica e Chemioterapia',
      date: addDays(todayDate, -3),
      startedAt: '16:00',
      durationMinutes: 90,
      pagesCompleted: 24,
      topicsStudied:
        'Induzione e inibizione enzimatica del citocromo P450 (rifampicina, macrolidi, azoli antifungini)',
      mode: 'Pomodoro 25m',
    },
    {
      id: 'sess-init-9',
      examId: 'exam-anat-pat',
      examTitle: 'Anatomia Patologica Sistematica',
      date: addDays(todayDate, -4),
      startedAt: '11:00',
      durationMinutes: 110,
      pagesCompleted: 28,
      topicsStudied:
        'Patologia ischemica del miocardio: evoluzione istopatologica dell’infarto miocardico acuto',
      mode: 'Deep Work 50m',
    },
  ];
}

export function createEngineeringInitialSessions(
  todayDate: string
): StudySessionRecord[] {
  return [
    {
      id: 'sess-ing-1',
      examId: 'exam-ing-scienza',
      examTitle: 'Scienza delle Costruzioni',
      date: addDays(todayDate, -1),
      startedAt: '15:00',
      durationMinutes: 120,
      pagesCompleted: 12,
      exercisesCompleted: 8,
      mockScore: 26,
      topicsStudied:
        'Simulazione scritto Appello Settembre 2025: iperstatica con PLV e verifica di resistenza Von Mises',
      mode: 'Simulazione Scritto 120m',
    },
    {
      id: 'sess-ing-2',
      examId: 'exam-ing-controlli',
      examTitle: 'Controlli Automatici & Modellazione Sistemi',
      date: addDays(todayDate, -1),
      startedAt: '09:30',
      durationMinutes: 120,
      pagesCompleted: 14,
      exercisesCompleted: 5,
      mockScore: 22,
      topicsStudied:
        'Simulazione scritto Febbraio 2025: diagrammi di Bode, criterio di Nyquist e margine di fase',
      mode: 'Simulazione Scritto 120m',
    },
    {
      id: 'sess-ing-3',
      examId: 'exam-ing-scienza',
      examTitle: 'Scienza delle Costruzioni',
      date: addDays(todayDate, -2),
      startedAt: '14:30',
      durationMinutes: 120,
      pagesCompleted: 14,
      exercisesCompleted: 9,
      mockScore: 23,
      topicsStudied:
        'Simulazione scritto Giugno 2025: formula di Jourawski su sezione a T e flessione deviata',
      mode: 'Simulazione Scritto 120m',
    },
    {
      id: 'sess-ing-4',
      examId: 'exam-ing-scienza',
      examTitle: 'Scienza delle Costruzioni',
      date: addDays(todayDate, -3),
      startedAt: '10:00',
      durationMinutes: 120,
      pagesCompleted: 16,
      exercisesCompleted: 7,
      mockScore: 19,
      topicsStudied:
        'Simulazione scritto Gennaio 2025: telaio iperstatico, PLV e cerchio di Mohr',
      mode: 'Simulazione Scritto 120m',
    },
  ];
}

