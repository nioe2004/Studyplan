import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeExamPlan,
  distributePagesAcrossDays,
  calculateRepetitionBreakdown,
  Exam,
} from './studyPlanner';

test('distributePagesAcrossDays distributes exact total without rounding loss', () => {
  const dist = distributePagesAcrossDays(100, 3);
  assert.deepEqual(dist, [34, 33, 33]);
  assert.equal(dist.reduce((a, b) => a + b, 0), 100);
});

test('computeExamPlan excludes the exam day from study allocation', () => {
  const exam: Exam = {
    id: 'test-1',
    title: 'Fisiopatologia Medica',
    professor: 'Prof. Bianchi',
    cfu: 6,
    color: 'blue',
    startDate: '2026-12-01',
    examDate: '2026-12-06', // 5 study days: Dec 1, 2, 3, 4, 5. Dec 6 is Exam Day.
    totalPages: 100,
    repetitions: 2, // 200 pages total
    dailyLogs: {},
    notes: [],
  };

  const plan = computeExamPlan(exam, '2026-12-01');
  assert.equal(plan.totalTargetVolume, 200);
  assert.equal(plan.daysUntilExam, 5);
  assert.equal(plan.currentDailyTarget, 40); // 200 / 5 = 40 pages/day

  const examDaySlot = plan.schedule.find((s) => s.date === '2026-12-06');
  assert.ok(examDaySlot);
  assert.equal(examDaySlot.isExamDay, true);
  assert.equal(examDaySlot.plannedPages, 0);

  const studySlots = plan.schedule.filter((s) => !s.isExamDay);
  assert.equal(studySlots.length, 5);
  assert.equal(
    studySlots.reduce((sum, s) => sum + s.plannedPages, 0),
    200
  );
});

test('computeExamPlan dynamically reschedules when a day is skipped ("Non ho studiato")', () => {
  const exam: Exam = {
    id: 'test-2',
    title: 'Anatomia Patologica',
    professor: 'Prof. Ferri',
    cfu: 10,
    color: 'blue',
    startDate: '2026-12-01',
    examDate: '2026-12-06', // 5 study days: Dec 1..5
    totalPages: 100,
    repetitions: 2, // 200 total volume
    dailyLogs: {
      '2026-12-01': {
        date: '2026-12-01',
        pagesCompleted: 0,
        skipped: true, // Today skipped!
        confirmed: true,
        studyMinutes: 0,
      },
    },
    notes: [],
  };

  const plan = computeExamPlan(exam, '2026-12-01');
  // 200 pages must now be redistributed across the remaining 4 days (Dec 2, 3, 4, 5) -> 50 pages/day
  assert.equal(plan.todaySlot?.plannedPages, 0);
  assert.equal(plan.todaySlot?.status, 'skipped');
  assert.equal(plan.availableActiveDaysRemaining, 4);
  assert.equal(plan.futureDailyAverage, 50);

  const futureStudySlots = plan.schedule.filter((s) => s.isFuture && !s.isExamDay);
  assert.equal(futureStudySlots.length, 4);
  for (const slot of futureStudySlots) {
    assert.equal(slot.plannedPages, 50);
  }
});

test('computeExamPlan adjusts future days when partial or extra pages are logged today', () => {
  const exam: Exam = {
    id: 'test-3',
    title: 'Farmacologia Clinica',
    professor: 'Prof.ssa Conti',
    cfu: 9,
    color: 'emerald',
    startDate: '2026-12-01',
    examDate: '2026-12-06', // 5 study days: Dec 1..5
    totalPages: 100,
    repetitions: 1, // 100 pages total -> initially 20/day
    dailyLogs: {
      '2026-12-01': {
        date: '2026-12-01',
        pagesCompleted: 8, // Only 8 pages done instead of 20
        skipped: false,
        confirmed: true,
        studyMinutes: 35,
      },
    },
    notes: [],
  };

  const plan = computeExamPlan(exam, '2026-12-01');
  // 100 - 8 = 92 pages remaining across 4 future days (Dec 2, 3, 4, 5) -> 23 pages/day
  assert.equal(plan.remainingVolume, 92);
  assert.equal(plan.futureDailyAverage, 23);
  const futureSlots = plan.schedule.filter((s) => s.isFuture && !s.isExamDay);
  assert.deepEqual(
    futureSlots.map((s) => s.plannedPages),
    [23, 23, 23, 23]
  );
});

test('calculateRepetitionBreakdown tracks current repetition pass accurately', () => {
  const b1 = calculateRepetitionBreakdown(200, 3, 250);
  assert.equal(b1.completedFullPasses, 1);
  assert.equal(b1.currentPass, 2);
  assert.equal(b1.pagesInCurrentPass, 50);
  assert.equal(b1.passPercentage, 25);
});
