import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeNextReviewUpdate,
  getDueReviewItems,
  computeRealPaceForecast,
  generateExamSummaryText,
} from './studyInsights';
import { computeExamPlan, createInitialExams, Exam } from './studyPlanner';
import { StudySessionRecord } from './sessionAnalytics';

test('computeNextReviewUpdate schedules spaced repetition intervals accurately (+1d, +3d, +7d, +14d)', () => {
  const baseNote = {
    id: 'n1',
    category: 'review' as const,
    title: 'Glomerulonefrite membranosa',
    content: 'Depositi subepiteliali a spike',
    priority: 'alta' as const,
    mastered: false,
    createdAt: '2026-12-20',
  };

  const again = computeNextReviewUpdate(baseNote, '2026-12-21', 'again');
  assert.equal(again.nextReviewDate, '2026-12-22');
  assert.equal(again.mastered, false);
  assert.equal(again.confidence, 'bassa');
  assert.equal(again.reviewCount, 1);

  const partial = computeNextReviewUpdate(baseNote, '2026-12-21', 'partial');
  assert.equal(partial.nextReviewDate, '2026-12-24');
  assert.equal(partial.confidence, 'media');

  const mastered1 = computeNextReviewUpdate(baseNote, '2026-12-21', 'mastered');
  assert.equal(mastered1.nextReviewDate, '2026-12-28');
  assert.equal(mastered1.mastered, true);
  assert.equal(mastered1.confidence, 'alta');

  const mastered2 = computeNextReviewUpdate(mastered1, '2026-12-28', 'mastered');
  assert.equal(mastered2.nextReviewDate, '2027-01-11'); // +14 days on consecutive mastered
  assert.equal(mastered2.reviewCount, 2);
});

test('getDueReviewItems returns unmastered or due notes prioritized by priority', () => {
  const exams = createInitialExams('2026-12-21');
  const due = getDueReviewItems(exams, '2026-12-21');
  assert.ok(due.length >= 4);
  assert.equal(due[0].note.priority, 'alta');
});

test('computeRealPaceForecast calculates measured hours and detects overload days', () => {
  const exam: Exam = {
    id: 'ex-heavy',
    title: 'Medicina Interna',
    professor: 'Prof. Rossi',
    cfu: 12,
    color: 'blue',
    startDate: '2026-12-21',
    examDate: '2026-12-25', // 4 days, 400 pages -> 100 pag/day
    totalPages: 400,
    repetitions: 1,
    bufferDays: 0,
    dailyLogs: {},
    notes: [],
  };

  const plan = computeExamPlan(exam, '2026-12-21');
  const sessions: StudySessionRecord[] = [
    {
      id: 's1',
      examId: 'ex-heavy',
      examTitle: 'Medicina Interna',
      date: '2026-12-20',
      startedAt: '10:00',
      durationMinutes: 60,
      pagesCompleted: 10, // Real pace = 10 pag/hour -> 100 pag/day = 10 hours/day!
      topicsStudied: 'Endocardite infettiva',
      mode: 'Deep Work 50m',
    },
  ];

  const forecast = computeRealPaceForecast(
    [exam],
    { 'ex-heavy': plan },
    sessions,
    '2026-12-21'
  );

  assert.equal(forecast.byExam['ex-heavy'].pagesPerHour, 10);
  assert.equal(forecast.byExam['ex-heavy'].isMeasured, true);
  assert.equal(forecast.byExam['ex-heavy'].estimatedTodayHours, 10);
  assert.ok(forecast.overloadDays.length >= 1);
  assert.equal(forecast.overloadDays[0].estimatedHours, 10);
});

test('generateExamSummaryText preserves verbatim professor notes and medical terms', () => {
  const exams = createInitialExams('2026-12-21');
  const plan = computeExamPlan(exams[0], '2026-12-21');
  const text = generateExamSummaryText(exams[0], plan, 'Elisa Niosi — Medicina e Chirurgia');
  assert.ok(text.includes('SCHEDA PRE-ESAME — ANATOMIA PATOLOGICA SISTEMATICA'));
  assert.ok(text.includes('CD15+, CD30+, CD20-, CD45-'));
  assert.ok(text.includes('glomerulonefrite membranosa'));
});

test('computeExamPlan reserves bufferDays before examDate with 0 planned new pages', () => {
  const exam: Exam = {
    id: 'ex-buf',
    title: 'Neurologia Clinica',
    professor: 'Prof. Verdi',
    cfu: 7,
    color: 'indigo',
    startDate: '2026-12-01',
    examDate: '2026-12-07', // 6 days before exam: Dec 1, 2, 3, 4 (active) + Dec 5, 6 (buffer) + Dec 7 (exam)
    totalPages: 120,
    repetitions: 1,
    bufferDays: 2,
    dailyLogs: {},
    notes: [],
  };

  const plan = computeExamPlan(exam, '2026-12-01');
  assert.equal(plan.bufferDaysCount, 2);
  assert.equal(plan.availableActiveDaysRemaining, 4);
  assert.equal(plan.currentDailyTarget, 30); // 120 / 4 active days = 30 pag/day

  const dec5 = plan.schedule.find((s) => s.date === '2026-12-05');
  const dec6 = plan.schedule.find((s) => s.date === '2026-12-06');
  assert.equal(dec5?.isBufferDay, true);
  assert.equal(dec5?.plannedPages, 0);
  assert.equal(dec6?.isBufferDay, true);
  assert.equal(dec6?.plannedPages, 0);
});
