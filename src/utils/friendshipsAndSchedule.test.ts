import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Exam,
  WeeklyCapacityMap,
  computeExamPlan,
  computeChapterAllocations,
  computeExamDifficultyMultiplier,
  distributePagesWeighted,
  parseISODate,
} from './studyPlanner';
import {
  FriendshipRecord,
  buildDeterministicFriendshipId,
  partitionFriendshipsForUser,
  canViewStudyPlan,
  getOtherParty,
} from './friendships';

test('distributePagesWeighted allocates exact integer sum respecting 1.0, 0.5, and 0 weights', () => {
  const weights = [1, 0.5, 0, 1, 0.5]; // total weight = 3.0
  const dist = distributePagesWeighted(90, weights);
  assert.deepEqual(dist, [30, 15, 0, 30, 15]);
  assert.equal(dist.reduce((a, b) => a + b, 0), 90);

  // Odd total with remainder
  const distOdd = distributePagesWeighted(100, [1, 0.5, 0, 1]);
  assert.equal(distOdd.reduce((a, b) => a + b, 0), 100);
  assert.equal(distOdd[2], 0);
  assert.ok(distOdd[0] > distOdd[1]);
});

test('computeExamPlan respects fixed rest days (0%) and hospital rotation days (50%)', () => {
  const todayDate = '2026-12-21'; // Monday (UTC getUTCDay() = 1)
  assert.equal(parseISODate(todayDate).getUTCDay(), 1);

  const exam: Exam = {
    id: 'ex-rot',
    title: 'Anatomia Patologica',
    professor: 'Prof. Ferri',
    cfu: 10,
    color: 'blue',
    startDate: '2026-12-21',
    examDate: '2026-12-28', // 7 calendar days: Mon 21..Sun 27 (Exam Mon 28 excluded)
    totalPages: 110,
    repetitions: 1,
    bufferDays: 0,
    dailyLogs: {},
    notes: [],
  };

  // Sunday (0) = 0% Rest, Wednesday (3) = 50% Tirocinio, all others 100%
  // Mon(1)=1, Tue(2)=1, Wed(3)=0.5, Thu(4)=1, Fri(5)=1, Sat(6)=1, Sun(0)=0 -> total weight = 5.5
  // 110 / 5.5 = 20 pages per 1.0 day, 10 pages on Wednesday, 0 pages on Sunday!
  const weeklyCapacity: WeeklyCapacityMap = {
    0: 0,
    1: 1,
    2: 1,
    3: 0.5,
    4: 1,
    5: 1,
    6: 1,
  };

  const plan = computeExamPlan(exam, todayDate, weeklyCapacity);

  const monSlot = plan.schedule.find((s) => s.date === '2026-12-21')!;
  const wedSlot = plan.schedule.find((s) => s.date === '2026-12-23')!;
  const sunSlot = plan.schedule.find((s) => s.date === '2026-12-27')!;
  const examSlot = plan.schedule.find((s) => s.date === '2026-12-28')!;

  assert.equal(monSlot.plannedPages, 20);
  assert.equal(monSlot.dayCapacityFactor, 1);

  assert.equal(wedSlot.plannedPages, 10);
  assert.equal(wedSlot.dayCapacityFactor, 0.5);

  assert.equal(sunSlot.plannedPages, 0);
  assert.equal(sunSlot.isRestDay, true);
  assert.equal(sunSlot.status, 'rest_day');

  assert.equal(examSlot.plannedPages, 0);
  assert.equal(examSlot.isExamDay, true);

  assert.equal(plan.restDaysCount, 1);
  assert.equal(plan.reducedDaysCount, 1);

  const sumPlanned = plan.schedule.reduce((s, slot) => s + slot.plannedPages, 0);
  assert.equal(sumPlanned, 110);
});

test('computeChapterAllocations gives more recommended days to high-difficulty chapters than low-difficulty chapters of equal pages', () => {
  const exam: Exam = {
    id: 'ex-ch',
    title: 'Cardiologia',
    professor: 'Prof. De Santis',
    cfu: 8,
    color: 'indigo',
    startDate: '2026-12-20',
    examDate: '2026-12-30',
    totalPages: 100,
    repetitions: 1,
    bufferDays: 0,
    chapters: [
      { id: 'c1', title: 'Semeiotica introduttiva', pages: 50, difficulty: 'bassa', completedPages: 0 },
      { id: 'c2', title: 'Scompenso cardiaco complesso', pages: 50, difficulty: 'alta', completedPages: 0 },
    ],
    dailyLogs: {},
    notes: [],
  };

  const plan = computeExamPlan(exam, '2026-12-20');
  const allocs = computeChapterAllocations(exam, plan);
  assert.equal(allocs.length, 2);
  assert.ok(allocs[1].recommendedDays > allocs[0].recommendedDays);
  assert.ok(allocs[1].recommendedPagesPerDay < allocs[0].recommendedPagesPerDay);

  const mult = computeExamDifficultyMultiplier(exam.chapters);
  assert.equal(mult, 1.1); // (50*0.75 + 50*1.45) / 100 = 1.1
});

test('friendships helpers enforce deterministic IDs, partitioning, and mutual accepted access only', () => {
  assert.equal(
    buildDeterministicFriendshipId('userB', 'userA'),
    buildDeterministicFriendshipId('userA', 'userB')
  );

  const friendships: FriendshipRecord[] = [
    {
      id: buildDeterministicFriendshipId('u1', 'u2'),
      userIds: ['u1', 'u2'],
      requesterId: 'u1',
      recipientId: 'u2',
      requesterName: 'Elisa Niosi',
      requesterDegree: 'Medicina e Chirurgia',
      recipientName: 'Marco Conti',
      recipientDegree: 'Medicina e Chirurgia',
      status: 'accepted',
      createdAt: '2026-12-21',
      source: 'local',
    },
    {
      id: buildDeterministicFriendshipId('u1', 'u3'),
      userIds: ['u1', 'u3'],
      requesterId: 'u3',
      recipientId: 'u1',
      requesterName: 'Sara Rossi',
      requesterDegree: 'Medicina e Chirurgia',
      recipientName: 'Elisa Niosi',
      recipientDegree: 'Medicina e Chirurgia',
      status: 'pending',
      createdAt: '2026-12-21',
      source: 'local',
    },
  ];

  // Accepted friendship grants mutual access
  assert.equal(canViewStudyPlan(friendships, 'u1', 'u2'), true);
  assert.equal(canViewStudyPlan(friendships, 'u2', 'u1'), true);

  // Pending friendship does NOT grant access yet
  assert.equal(canViewStudyPlan(friendships, 'u1', 'u3'), false);
  assert.equal(canViewStudyPlan(friendships, 'u3', 'u1'), false);

  const parts = partitionFriendshipsForUser(friendships, 'u1');
  assert.equal(parts.accepted.length, 1);
  assert.equal(parts.incomingPending.length, 1);
  assert.equal(parts.outgoingPending.length, 0);

  const other = getOtherParty(parts.accepted[0], 'u1');
  assert.equal(other.id, 'u2');
  assert.equal(other.name, 'Marco Conti');
});
