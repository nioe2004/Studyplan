import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeExamForCloud,
  sanitizeSessionForCloud,
  computeLocalToCloudMigrationPlan,
  formatFirebaseAuthErrorItalian,
} from './cloudSync';
import { createInitialExams, createEngineeringDemoExams } from './studyPlanner';
import { createInitialSessions } from './sessionAnalytics';

test('sanitizeExamForCloud enforces all firestore.rules limits including Engineering bounds', () => {
  const engExams = createEngineeringDemoExams('2026-12-22');
  const raw = {
    ...engExams[0],
    title: 'A'.repeat(220),
    professor: 'B'.repeat(180),
    cfu: 99,
    totalPages: 0,
    repetitions: 99,
    writtenExamDurationMinutes: 480, // firestore.rules cap is 360
    unlocksExams: 'X'.repeat(250), // firestore.rules cap is 200
    theoremProofs: Array.from({ length: 130 }, (_, i) => ({
      id: `tp-${i}`,
      title: `Teorema ${i}`,
      state: 'enunciato' as const,
      probability: 'alta' as const,
    })),
    startDate: 'invalid-date',
    examDate: '2027-01-20',
    oralExamDate: 'bad',
  };

  const clean = sanitizeExamForCloud(raw, '2026-12-22');
  assert.equal(clean.title.length, 160);
  assert.equal(clean.professor.length, 120);
  assert.equal(clean.cfu, 30);
  assert.equal(clean.totalPages, 1);
  assert.equal(clean.repetitions, 20);
  assert.equal(clean.writtenExamDurationMinutes, 360);
  assert.equal(clean.unlocksExams.length, 200);
  assert.equal(clean.theoremProofs.length, 100);
  assert.equal(clean.startDate, '2026-12-22');
  assert.equal(clean.examDate, '2027-01-20');
  assert.equal(clean.oralExamDate, '');
});

test('sanitizeSessionForCloud clamps numeric bounds and preserves valid fields', () => {
  const sessions = createInitialSessions('2026-12-22');
  const clean = sanitizeSessionForCloud(
    {
      ...sessions[0],
      durationMinutes: 0,
      pagesCompleted: 9999,
      exercisesCompleted: 800,
      mockScore: 35,
      topicsStudied: 'T'.repeat(700),
      date: 'not-a-date',
    },
    '2026-12-22'
  );

  assert.equal(clean.durationMinutes, 1);
  assert.equal(clean.pagesCompleted, 2000);
  assert.equal(clean.exercisesCompleted, 500);
  assert.equal(clean.mockScore, 31);
  assert.equal(clean.topicsStudied.length, 500);
  assert.equal(clean.date, '2026-12-22');
});

test('computeLocalToCloudMigrationPlan separates new vs existing exams and skips existing sessions to prevent createdAt update violations', () => {
  const localExams = createInitialExams('2026-12-22');
  const localSessions = createInitialSessions('2026-12-22');

  const plan = computeLocalToCloudMigrationPlan({
    localExams,
    localSessions,
    existingCloudExamIds: new Set([localExams[0].id]),
    existingCloudSessionIds: new Set([localSessions[0].id, localSessions[1].id]),
  });

  assert.equal(plan.examsToUpdate.length, 1);
  assert.equal(plan.examsToUpdate[0].id, localExams[0].id);
  assert.equal(plan.examsToCreate.length, localExams.length - 1);
  assert.equal(plan.skippedSessionCount, 2);
  assert.equal(plan.sessionsToCreate.length, localSessions.length - 2);
});

test('formatFirebaseAuthErrorItalian maps popup and network errors cleanly', () => {
  assert.match(
    formatFirebaseAuthErrorItalian({ code: 'auth/popup-blocked' }),
    /bloccato la finestra/i
  );
  assert.match(
    formatFirebaseAuthErrorItalian({ code: 'auth/popup-closed-by-user' }),
    /annullato/i
  );
  assert.match(
    formatFirebaseAuthErrorItalian({ code: 'auth/network-request-failed' }),
    /rete/i
  );
  assert.match(
    formatFirebaseAuthErrorItalian(
      { code: 'auth/unauthorized-domain' },
      'example.run.app'
    ),
    /example\.run\.app.*Domini autorizzati/i
  );
});

test('sanitizeExamForCloud strips all nested undefined fields (e.g. dailyLogs[date].note) so Firestore never rejects updates', () => {
  const baseExams = createInitialExams('2026-12-22');
  const dirtyExam = {
    ...baseExams[0],
    dailyLogs: {
      ...baseExams[0].dailyLogs,
      '2026-12-22': {
        date: '2026-12-22',
        pagesCompleted: 20,
        exercisesCompleted: 0,
        pastPapersCompleted: 0,
        skipped: false,
        confirmed: true,
        studyMinutes: 45,
        note: undefined,
      },
    },
    notes: [
      {
        ...baseExams[0].notes[0],
        nextReviewDate: undefined,
        lastReviewedDate: undefined,
      },
    ],
  };

  const clean = sanitizeExamForCloud(dirtyExam, '2026-12-22');
  assert.equal('note' in clean.dailyLogs['2026-12-22'], false);
  assert.equal('nextReviewDate' in clean.notes[0], false);
  assert.equal('lastReviewedDate' in clean.notes[0], false);
});
