import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSynchronizedRemainingSeconds,
  computeElapsedSessionMinutes,
  applyRoomTimerTransition,
  formatRoomClock,
  appendRoomMessageIdempotent,
  createStudyRoomObject,
  type StudyRoomMessage,
} from './studyRooms';

test('computeSynchronizedRemainingSeconds computes exact synced countdown from authoritative start timestamp', () => {
  const room = createStudyRoomObject({
    id: 'room-1',
    host: {
      userId: 'u1',
      name: 'Elisa Niosi',
      degreeCourse: 'Medicina e Chirurgia',
      examTitle: 'Anatomia Patologica Sistematica',
    },
    invitedFriends: [
      { userId: 'u2', name: 'Marco Conti', degreeCourse: 'Medicina e Chirurgia' },
    ],
    title: 'Sessione Anatomia',
    modeLabel: 'Pomodoro 25m',
    durationMinutes: 25,
    todayDate: '2026-12-22',
    nowTimeLabel: '10:00',
    source: 'local',
  });

  const t0 = 1_700_000_000_000;
  assert.equal(computeSynchronizedRemainingSeconds(room, t0), 1500);

  const started = applyRoomTimerTransition(room, { type: 'start', nowMs: t0 });
  assert.equal(started.timerStatus, 'running');
  // 5 minutes (300s) later -> 1200s remaining
  assert.equal(computeSynchronizedRemainingSeconds(started, t0 + 300_000), 1200);

  // Pause at +5m -> locks 1200s
  const paused = applyRoomTimerTransition(started, { type: 'pause', nowMs: t0 + 300_000 });
  assert.equal(paused.timerStatus, 'paused');
  assert.equal(paused.timerRemainingSeconds, 1200);
  // 10 minutes later while paused -> still 1200s
  assert.equal(computeSynchronizedRemainingSeconds(paused, t0 + 900_000), 1200);

  // Elapsed minutes after 10 minutes running from 25m block
  assert.equal(computeElapsedSessionMinutes(started, t0 + 600_000), 10);

  // Past end time clamps cleanly to 0
  assert.equal(computeSynchronizedRemainingSeconds(started, t0 + 2_000_000), 0);
});

test('applyRoomTimerTransition handles preset switch and reset deterministically', () => {
  const room = createStudyRoomObject({
    id: 'room-2',
    host: {
      userId: 'u1',
      name: 'Luca Ferrari',
      degreeCourse: 'Ingegneria Meccanica',
      examTitle: 'Scienza delle Costruzioni',
    },
    invitedFriends: [
      { userId: 'u2', name: 'Chiara Lombardi', degreeCourse: 'Ingegneria Meccanica' },
    ],
    title: 'Simulazione PLV',
    modeLabel: 'Pomodoro 25m',
    durationMinutes: 25,
    todayDate: '2026-12-22',
    nowTimeLabel: '14:00',
    source: 'local',
  });

  const switched = applyRoomTimerTransition(room, {
    type: 'preset',
    modeLabel: 'Simulazione 120m',
    minutes: 120,
  });
  assert.equal(switched.durationMinutes, 120);
  assert.equal(switched.timerRemainingSeconds, 7200);
  assert.equal(formatRoomClock(switched.timerRemainingSeconds), '02:00:00');
  assert.equal(formatRoomClock(1500), '25:00');

  const running = applyRoomTimerTransition(switched, { type: 'start', nowMs: 100_000 });
  const reset = applyRoomTimerTransition(running, { type: 'reset' });
  assert.equal(reset.timerStatus, 'idle');
  assert.equal(reset.timerRemainingSeconds, 7200);
  assert.equal(reset.timerStartedAtMs, 0);
});

test('appendRoomMessageIdempotent avoids duplicates on reconnect and sorts chronologically', () => {
  const m1: StudyRoomMessage = {
    id: 'msg-1',
    roomId: 'room-1',
    senderId: 'u1',
    senderName: 'Elisa',
    text: 'Pronta per iniziare!',
    kind: 'chat',
    createdAtMs: 2000,
    timeLabel: '10:02',
  };
  const m2: StudyRoomMessage = {
    id: 'msg-2',
    roomId: 'room-1',
    senderId: 'u2',
    senderName: 'Marco',
    text: 'Fatto primo blocco!',
    kind: 'checkin',
    createdAtMs: 1000,
    timeLabel: '10:01',
  };

  let list = appendRoomMessageIdempotent([], m1);
  list = appendRoomMessageIdempotent(list, m1); // duplicate ignored
  list = appendRoomMessageIdempotent(list, m2);

  assert.equal(list.length, 2);
  assert.equal(list[0].id, 'msg-2');
  assert.equal(list[1].id, 'msg-1');
});
