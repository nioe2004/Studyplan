import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  Exam,
  DEFAULT_WEEKLY_CAPACITY,
  computeExamPlan,
  createEngineeringDemoExams,
  addDays,
} from './studyPlanner';

describe('Modalità Ingegneria — Motore di pianificazione e rimodulazione', () => {
  const today = '2026-12-10';

  it('distribuisce e rimodula simultaneamente pagine, esercizi e temi d’esame escludendo giorno scritto e giorni saltati', () => {
    const exam: Exam = {
      id: 'eng-test-1',
      title: 'Analisi Matematica II',
      professor: 'Prof. Ing. Rossi',
      cfu: 9,
      color: 'indigo',
      studyMode: 'ingegneria',
      startDate: '2026-12-10',
      examDate: '2026-12-16', // 6 giorni utili prima dello scritto (10,11,12,13,14,15)
      totalPages: 120,
      repetitions: 1,
      totalExercises: 60,
      totalPastPapers: 6,
      bufferDays: 0,
      dailyLogs: {},
      notes: [],
    };

    const planInitial = computeExamPlan(exam, today);
    assert.ok(planInitial.engineeringSummary, 'Deve generare engineeringSummary');
    assert.equal(planInitial.engineeringSummary.todayPlannedExercises, 10);
    assert.equal(planInitial.engineeringSummary.todayPlannedPastPapers, 1);
    assert.equal(planInitial.todaySlot?.plannedPages, 20);
    assert.equal(planInitial.todaySlot?.plannedExercises, 10);
    assert.equal(planInitial.todaySlot?.plannedPastPapers, 1);

    // Somma esatta su tutta la finestra prima dello scritto
    const preWrittenSlots = planInitial.schedule.filter((s) => s.date < exam.examDate);
    assert.equal(
      preWrittenSlots.reduce((acc, s) => acc + s.plannedExercises, 0),
      60
    );
    assert.equal(
      preWrittenSlots.reduce((acc, s) => acc + s.plannedPastPapers, 0),
      6
    );
    const writtenSlot = planInitial.schedule.find((s) => s.date === exam.examDate);
    assert.equal(writtenSlot?.isExamDay, true);
    assert.equal(writtenSlot?.plannedExercises, 0);
    assert.equal(writtenSlot?.plannedPastPapers, 0);

    // Segna oggi come "Non studiato" -> carico rimodulato sui 5 giorni rimanenti (60/5 = 12 ex/g)
    const skippedExam: Exam = {
      ...exam,
      dailyLogs: {
        [today]: {
          date: today,
          pagesCompleted: 0,
          exercisesCompleted: 0,
          pastPapersCompleted: 0,
          skipped: true,
          confirmed: true,
          studyMinutes: 0,
        },
      },
    };
    const planAfterSkip = computeExamPlan(skippedExam, today);
    assert.equal(planAfterSkip.engineeringSummary?.todayPlannedExercises, 0);
    assert.equal(planAfterSkip.engineeringSummary?.futureDailyExercisesAvg, 12);
    const futureSlots = planAfterSkip.schedule.filter(
      (s) => s.date > today && s.date < exam.examDate
    );
    assert.equal(
      futureSlots.reduce((acc, s) => acc + s.plannedExercises, 0),
      60
    );
    assert.equal(
      futureSlots.reduce((acc, s) => acc + s.plannedPastPapers, 0),
      6
    );
  });

  it('rispetta i giorni di riposo (0%) e tirocinio/lezioni (50%) nella distribuzione degli esercizi', () => {
    const exam: Exam = {
      id: 'eng-test-2',
      title: 'Elettrotecnica',
      professor: 'Prof. Ing. Bianchi',
      cfu: 6,
      color: 'teal',
      studyMode: 'ingegneria',
      startDate: '2026-12-10', // Giovedì (4)
      examDate: '2026-12-14', // Lunedì (1) -> giorni studio: Gio(4), Ven(5), Sab(6), Dom(0)
      totalPages: 40,
      repetitions: 1,
      totalExercises: 25,
      totalPastPapers: 2,
      bufferDays: 0,
      dailyLogs: {},
      notes: [],
    };

    // Domenica (0) riposo 0%, Sabato (6) 50%, Gio/Ven 100% -> pesi [1, 1, 0.5, 0] = 2.5
    const weeklyCapacity = {
      ...DEFAULT_WEEKLY_CAPACITY,
      0: 0,
      6: 0.5,
    };

    const plan = computeExamPlan(exam, today, weeklyCapacity);
    const sundaySlot = plan.schedule.find((s) => s.date === '2026-12-13');
    const saturdaySlot = plan.schedule.find((s) => s.date === '2026-12-12');
    const thursdaySlot = plan.schedule.find((s) => s.date === '2026-12-10');

    assert.equal(sundaySlot?.isRestDay, true);
    assert.equal(sundaySlot?.plannedExercises, 0);
    assert.equal(thursdaySlot?.plannedExercises, 10);
    assert.equal(saturdaySlot?.plannedExercises, 5);
  });

  it('gestisce le transizioni di fase per doppia data Scritto + Orale', () => {
    const exam: Exam = {
      id: 'eng-test-dual',
      title: 'Scienza delle Costruzioni',
      professor: 'Prof. Bellini',
      cfu: 9,
      color: 'indigo',
      studyMode: 'ingegneria',
      startDate: '2026-12-01',
      examDate: '2026-12-10', // Scritto
      oralExamDate: '2026-12-14', // Orale
      totalPages: 100,
      repetitions: 1,
      totalExercises: 40,
      totalPastPapers: 4,
      dailyLogs: {},
      notes: [],
    };

    const planPreWritten = computeExamPlan(exam, '2026-12-08');
    assert.equal(planPreWritten.engineeringSummary?.phase, 'preparazione_scritto');
    assert.equal(planPreWritten.engineeringSummary?.daysUntilWritten, 2);
    assert.equal(planPreWritten.engineeringSummary?.daysUntilOral, 6);

    const planWrittenDay = computeExamPlan(exam, '2026-12-10');
    assert.equal(planWrittenDay.engineeringSummary?.phase, 'giorno_scritto');
    assert.equal(planWrittenDay.todaySlot?.isExamDay, true);

    const planOralPrep = computeExamPlan(exam, '2026-12-12');
    assert.equal(planOralPrep.engineeringSummary?.phase, 'preparazione_orale');
    assert.equal(planOralPrep.todaySlot?.isOralPrepDay, true);
    assert.equal(planOralPrep.todaySlot?.status, 'oral_prep');

    const planOralDay = computeExamPlan(exam, '2026-12-14');
    assert.equal(planOralDay.engineeringSummary?.phase, 'giorno_orale');
    assert.equal(planOralDay.todaySlot?.isOralExamDay, true);
    assert.equal(planOralDay.todaySlot?.status, 'oral_day');
  });

  it('calcola correttamente statistiche simulazioni scritto (/30), milestone e dataset demo Ingegneria', () => {
    const demoExams = createEngineeringDemoExams(today);
    assert.equal(demoExams.length, 2);
    assert.equal(demoExams[0].studyMode, 'ingegneria');
    assert.ok(demoExams[0].oralExamDate && demoExams[0].oralExamDate > demoExams[0].examDate);

    const plan0 = computeExamPlan(demoExams[0], today);
    assert.ok(plan0.engineeringSummary);
    // Demo Scienza delle Costruzioni ha voti 19, 23, 26 -> media 22.7, ultimo 26
    assert.equal(plan0.engineeringSummary.mockExamsCount, 3);
    assert.equal(plan0.engineeringSummary.averageMockScore, 22.7);
    assert.equal(plan0.engineeringSummary.latestMockScore, 26);
    assert.equal(plan0.engineeringSummary.milestonesTotal, 2);
    assert.equal(plan0.engineeringSummary.milestonesCompleted, 1);
    assert.ok(plan0.engineeringSummary.nextMilestone);
    assert.equal(plan0.engineeringSummary.nextMilestone?.completed, false);

    // Verifica note di formulario e registro errori presenti nel demo
    const hasFormula = demoExams[0].notes.some((n) => n.category === 'formula_theorem');
    const hasErrorLog = demoExams[0].notes.some((n) => n.category === 'error_log');
    assert.equal(hasFormula, true);
    assert.equal(hasErrorLog, true);

    // Verifica esclusione giorno scritto nello schedule demo
    const writtenSlot = plan0.schedule.find((s) => s.date === demoExams[0].examDate);
    assert.equal(writtenSlot?.plannedPages, 0);
    assert.equal(writtenSlot?.plannedExercises, 0);
    assert.ok(
      plan0.schedule.some((s) => s.date === addDays(demoExams[0].examDate, 1) && s.isOralPrepDay)
    );
  });
});
