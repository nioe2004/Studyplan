import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDailyStudyChartData,
  buildExamTimeBreakdown,
  computeWorkLogSummary,
  formatDurationItalian,
  StudySessionRecord,
} from './sessionAnalytics';
import { createInitialExams } from './studyPlanner';

test('formatDurationItalian formats minutes and hours cleanly', () => {
  assert.equal(formatDurationItalian(45), '45 min');
  assert.equal(formatDurationItalian(60), '1h');
  assert.equal(formatDurationItalian(125), '2h 05m');
});

test('buildDailyStudyChartData fills missing days with zero and filters by exam', () => {
  const sessions: StudySessionRecord[] = [
    {
      id: 's1',
      examId: 'exam-a',
      examTitle: 'Anatomia',
      date: '2026-12-21',
      startedAt: '10:00',
      durationMinutes: 50,
      pagesCompleted: 15,
      topicsStudied: 'Glomerulonefriti',
      mode: 'Deep Work 50m',
    },
    {
      id: 's2',
      examId: 'exam-b',
      examTitle: 'Farmacologia',
      date: '2026-12-21',
      startedAt: '14:00',
      durationMinutes: 25,
      pagesCompleted: 8,
      topicsStudied: 'DOAC',
      mode: 'Pomodoro 25m',
    },
    {
      id: 's3',
      examId: 'exam-a',
      examTitle: 'Anatomia',
      date: '2026-12-19',
      startedAt: '09:00',
      durationMinutes: 60,
      pagesCompleted: 20,
      topicsStudied: 'Linfoma di Hodgkin',
      mode: 'Personalizzato',
    },
  ];

  const all7 = buildDailyStudyChartData(sessions, '2026-12-21', 7, 'all');
  assert.equal(all7.length, 7);
  assert.equal(all7[6].date, '2026-12-21');
  assert.equal(all7[6].minutes, 75);
  assert.equal(all7[6].pages, 23);
  assert.equal(all7[5].minutes, 0); // Dec 20 has 0
  assert.equal(all7[4].minutes, 60); // Dec 19 has 60

  const onlyA = buildDailyStudyChartData(sessions, '2026-12-21', 7, 'exam-a');
  assert.equal(onlyA[6].minutes, 50);
  assert.equal(onlyA[4].minutes, 60);
});

test('buildExamTimeBreakdown calculates hours, pages/hour, and share percentage', () => {
  const exams = createInitialExams('2026-12-21');
  const sessions: StudySessionRecord[] = [
    {
      id: 's1',
      examId: 'exam-anat-pat',
      examTitle: 'Anatomia Patologica Sistematica',
      date: '2026-12-21',
      startedAt: '10:00',
      durationMinutes: 120,
      pagesCompleted: 30,
      topicsStudied: 'Glomerulonefriti',
      mode: 'Deep Work 50m',
    },
    {
      id: 's2',
      examId: 'exam-farmacologia',
      examTitle: 'Farmacologia Clinica e Chemioterapia',
      date: '2026-12-21',
      startedAt: '15:00',
      durationMinutes: 60,
      pagesCompleted: 20,
      topicsStudied: 'Aminoglicosidi',
      mode: 'Deep Work 50m',
    },
  ];

  const breakdown = buildExamTimeBreakdown(sessions, exams);
  assert.equal(breakdown.length, 2);
  assert.equal(breakdown[0].examId, 'exam-anat-pat');
  assert.equal(breakdown[0].totalHours, 2);
  assert.equal(breakdown[0].pagesPerHour, 15);
  assert.equal(breakdown[0].sharePercentage, 67);
  assert.equal(breakdown[1].pagesPerHour, 20);
  assert.equal(breakdown[1].sharePercentage, 33);
});

test('computeWorkLogSummary computes totals and 7-day average accurately', () => {
  const sessions: StudySessionRecord[] = [
    {
      id: 's1',
      examId: 'exam-a',
      examTitle: 'Anatomia',
      date: '2026-12-21',
      startedAt: '10:00',
      durationMinutes: 70,
      pagesCompleted: 21,
      topicsStudied: 'Test 1',
      mode: 'Pomodoro 25m',
    },
    {
      id: 's2',
      examId: 'exam-a',
      examTitle: 'Anatomia',
      date: '2026-12-10', // Outside 7-day window
      startedAt: '10:00',
      durationMinutes: 50,
      pagesCompleted: 15,
      topicsStudied: 'Test 2',
      mode: 'Deep Work 50m',
    },
  ];

  const summary = computeWorkLogSummary(sessions, '2026-12-21');
  assert.equal(summary.totalMinutes, 120);
  assert.equal(summary.totalHoursFormatted, '2h');
  assert.equal(summary.totalSessions, 2);
  assert.equal(summary.last7DaysMinutes, 70);
  assert.equal(summary.last7DaysAvgMinutes, 10);
  assert.equal(summary.avgPagesPerHour, 18);
});
