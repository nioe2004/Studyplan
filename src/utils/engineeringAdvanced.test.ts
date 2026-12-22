import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeWrittenTimeBudget,
  computeWeightedGradeForecast,
  computeProofsOralPlan,
  compareMockExamsWithFriend,
  sortExamsByPriorityAndDate,
} from './engineeringAdvanced';
import {
  createEngineeringDemoExams,
  createEngineeringPartnerDemoExams,
  type Exam,
  type ExerciseTypeEntry,
  type PartialAssessment,
  type TheoremProofItem,
} from './studyPlanner';

test('computeWrittenTimeBudget detects over-budget written exams, autonomy rate, weakest type, and bottleneck', () => {
  const entries: ExerciseTypeEntry[] = [
    {
      id: '1',
      name: 'Isostatiche',
      targetCount: 20,
      solvedAlone: 14,
      solvedWithHelp: 2,
      avgMinutes: 28,
      inWrittenExamCount: 1,
    },
    {
      id: '2',
      name: 'Iperstatiche PLV',
      targetCount: 25,
      solvedAlone: 5,
      solvedWithHelp: 10,
      avgMinutes: 55,
      inWrittenExamCount: 1,
    },
    {
      id: '3',
      name: 'De Saint-Venant',
      targetCount: 20,
      solvedAlone: 6,
      solvedWithHelp: 3,
      avgMinutes: 50,
      inWrittenExamCount: 1,
    },
  ];

  const summary = computeWrittenTimeBudget(entries, 120);
  assert.equal(summary.officialDurationMinutes, 120);
  assert.equal(summary.estimatedTotalMinutes, 133);
  assert.equal(summary.deltaMinutes, 13);
  assert.equal(summary.isOverBudget, true);
  assert.equal(summary.totalSolvedAlone, 25);
  assert.equal(summary.totalSolvedWithHelp, 15);
  assert.equal(summary.autonomyRatePct, 63); // 25 / 40 = 62.5 -> 63%
  assert.equal(summary.weakestType?.id, '2'); // 5/25 = 0.20
  assert.equal(summary.slowestBottleneck?.id, '2'); // 55 * 1 = 55m
});

test('computeWeightedGradeForecast calculates exact required grade on remaining partials and handles impossible targets', () => {
  const partials: PartialAssessment[] = [
    {
      id: 'p1',
      title: '1° Parziale',
      weightPercent: 40,
      dueDate: '2026-05-01',
      minPassGrade: 18,
      achievedGrade: 25,
    },
    {
      id: 'p2',
      title: '2° Parziale',
      weightPercent: 60,
      dueDate: '2026-06-15',
      minPassGrade: 18,
      achievedGrade: null,
    },
  ];

  // Target 27: (27*100 - 25*40) / 60 = 1700 / 60 = 28.333 -> ceil to 0.1 = 28.4
  const forecast27 = computeWeightedGradeForecast(partials, 27);
  assert.equal(forecast27.status, 'raggiungibile');
  assert.equal(forecast27.currentWeightedAverage, 25);
  assert.equal(forecast27.requiredGradeOnRemaining, 28.4);

  // Target 29: (29*100 - 1000) / 60 = 1900 / 60 = 31.7 -> impossibile
  const forecast29 = computeWeightedGradeForecast(partials, 29);
  assert.equal(forecast29.status, 'impossibile');

  // Failed partial (< minPassGrade)
  const failedPartials: PartialAssessment[] = [
    { ...partials[0], achievedGrade: 15 },
    partials[1],
  ];
  const forecastFailed = computeWeightedGradeForecast(failedPartials, 24);
  assert.equal(forecastFailed.status, 'insufficiente_parziale');
  assert.equal(forecastFailed.hasFailedPartial, true);
});

test('computeProofsOralPlan computes mastery percentage and daily proofs quota for written->oral window', () => {
  const proofs: TheoremProofItem[] = [
    { id: 't1', title: 'Clapeyron', state: 'foglio_bianco', probability: 'alta' },
    { id: 't2', title: 'Betti', state: 'guidata', probability: 'alta' },
    { id: 't3', title: 'Jourawski', state: 'enunciato', probability: 'alta' },
    { id: 't4', title: 'Eulero', state: 'enunciato', probability: 'media' },
  ];

  // Written on 2026-06-10, oral on 2026-06-16 (6 days window), today before written (2026-06-01)
  const plan = computeProofsOralPlan(proofs, '2026-06-01', '2026-06-10', '2026-06-16');
  assert.equal(plan.totalProofs, 4);
  assert.equal(plan.foglioBiancoCount, 1);
  assert.equal(plan.guidataCount, 1);
  assert.equal(plan.enunciatoCount, 2);
  assert.equal(plan.remainingToMaster, 3);
  assert.equal(plan.masteryPct, 25);
  assert.equal(plan.daysAvailableForOral, 6);
  assert.equal(plan.proofsPerDayNeeded, 0.5);
});

test('compareMockExamsWithFriend matches normalized paper titles across Luca and Chiara demo exams', () => {
  const today = '2026-06-01';
  const lucaExams = createEngineeringDemoExams(today);
  const chiaraExams = createEngineeringPartnerDemoExams(today);

  const rows = compareMockExamsWithFriend(lucaExams, chiaraExams);
  const matched = rows.filter((r) => r.isBothCompleted);

  assert.equal(matched.length, 2);
  const giugno = matched.find((r) => r.paperKey === 'appello giugno 2025');
  assert.ok(giugno);
  assert.equal(giugno.myScore, 23);
  assert.equal(giugno.friendScore, 27);

  const settembre = matched.find((r) => r.paperKey === 'appello settembre 2025');
  assert.ok(settembre);
  assert.equal(settembre.myScore, 26);
  assert.equal(settembre.friendScore, 24);
});

test('sortExamsByPriorityAndDate puts blocking prerequisite exams first when prioritized', () => {
  const base = createEngineeringDemoExams('2026-06-01');
  const exams: Exam[] = [
    { ...base[1], examDate: '2026-06-05', isBlockingPrerequisite: false },
    { ...base[0], examDate: '2026-06-20', isBlockingPrerequisite: true },
  ];

  const sorted = sortExamsByPriorityAndDate(exams, true);
  assert.equal(sorted[0].isBlockingPrerequisite, true);
  assert.equal(sorted[1].isBlockingPrerequisite, false);
});
