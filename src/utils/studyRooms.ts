export type RoomTimerStatus = 'idle' | 'running' | 'paused' | 'completed';
export type ParticipantStudyStatus = 'studying' | 'ready' | 'break' | 'done';

export interface StudyRoomParticipant {
  userId: string;
  name: string;
  degreeCourse: string;
  examTitle: string;
  goalText: string;
  status: ParticipantStudyStatus;
  pagesDone: number;
  exercisesDone: number;
  lastActiveAt: string; // HH:mm
}

export interface StudyRoomMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  text: string;
  kind: 'chat' | 'checkin';
  createdAtMs: number;
  timeLabel: string; // HH:mm
}

export interface StudyRoom {
  id: string;
  hostId: string;
  title: string;
  participantIds: string[];
  participants: Record<string, StudyRoomParticipant>;
  timerStatus: RoomTimerStatus;
  timerMode: string;
  durationMinutes: number;
  timerRemainingSeconds: number;
  timerStartedAtMs: number; // 0 when idle/paused/completed
  roomStatus: 'active' | 'ended';
  createdAt: string; // YYYY-MM-DD
  source: 'local' | 'cloud';
  messages?: StudyRoomMessage[];
}

export interface TimerPresetOption {
  id: string;
  label: string;
  minutes: number;
}

export const ROOM_TIMER_PRESETS: TimerPresetOption[] = [
  { id: 'pomodoro_25', label: 'Pomodoro 25m', minutes: 25 },
  { id: 'deep_50', label: 'Deep Work 50m', minutes: 50 },
  { id: 'pausa_10', label: 'Pausa 10m', minutes: 10 },
  { id: 'scritto_120', label: 'Simulazione 120m', minutes: 120 },
];

/**
 * Calcola i secondi rimanenti sincronizzati tra tutti i partecipanti
 * a partire dal timestamp di avvio autorevole della stanza (zero scritture ogni secondo).
 */
export function computeSynchronizedRemainingSeconds(
  room: Pick<
    StudyRoom,
    'timerStatus' | 'timerRemainingSeconds' | 'timerStartedAtMs' | 'durationMinutes'
  >,
  nowMs: number
): number {
  const baseRemaining = Math.max(0, Math.round(room.timerRemainingSeconds));
  if (room.timerStatus === 'completed') return 0;
  if (room.timerStatus !== 'running' || !room.timerStartedAtMs || room.timerStartedAtMs <= 0) {
    return baseRemaining;
  }
  const elapsedSeconds = Math.max(0, Math.floor((nowMs - room.timerStartedAtMs) / 1000));
  return Math.max(0, baseRemaining - elapsedSeconds);
}

/**
 * Calcola i minuti effettivamente trascorsi nel blocco corrente per la registrazione nel Registro & Grafici.
 */
export function computeElapsedSessionMinutes(
  room: Pick<
    StudyRoom,
    'timerStatus' | 'timerRemainingSeconds' | 'timerStartedAtMs' | 'durationMinutes'
  >,
  nowMs: number
): number {
  const totalSeconds = Math.max(60, Math.round(room.durationMinutes * 60));
  const remaining = computeSynchronizedRemainingSeconds(room, nowMs);
  const elapsedSeconds = Math.max(0, totalSeconds - remaining);
  if (elapsedSeconds < 60) {
    return Math.max(1, Math.round(room.durationMinutes));
  }
  return Math.max(1, Math.round(elapsedSeconds / 60));
}

/**
 * Applica in modo puro e deterministico una transizione del timer condiviso (start, pause, reset, switchPreset).
 */
export function applyRoomTimerTransition(
  room: StudyRoom,
  action:
    | { type: 'start'; nowMs: number }
    | { type: 'pause'; nowMs: number }
    | { type: 'reset' }
    | { type: 'preset'; modeLabel: string; minutes: number }
): StudyRoom {
  if (action.type === 'start') {
    const currentRem =
      room.timerStatus === 'completed' || room.timerRemainingSeconds <= 0
        ? Math.round(room.durationMinutes * 60)
        : computeSynchronizedRemainingSeconds(room, action.nowMs);
    return {
      ...room,
      timerStatus: 'running',
      timerRemainingSeconds: Math.max(1, currentRem),
      timerStartedAtMs: action.nowMs,
    };
  }

  if (action.type === 'pause') {
    const currentRem = computeSynchronizedRemainingSeconds(room, action.nowMs);
    return {
      ...room,
      timerStatus: currentRem <= 0 ? 'completed' : 'paused',
      timerRemainingSeconds: currentRem,
      timerStartedAtMs: 0,
    };
  }

  if (action.type === 'reset') {
    return {
      ...room,
      timerStatus: 'idle',
      timerRemainingSeconds: Math.max(60, Math.round(room.durationMinutes * 60)),
      timerStartedAtMs: 0,
    };
  }

  const safeMinutes = Math.min(240, Math.max(1, Math.round(action.minutes)));
  return {
    ...room,
    timerStatus: 'idle',
    timerMode: action.modeLabel,
    durationMinutes: safeMinutes,
    timerRemainingSeconds: safeMinutes * 60,
    timerStartedAtMs: 0,
  };
}

/**
 * Formatta un conteggio in secondi come MM:SS (o HH:MM:SS se >= 60 minuti).
 */
export function formatRoomClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Aggiorna in modo idempotente la lista messaggi evitando duplicati in caso di riconnessione.
 */
export function appendRoomMessageIdempotent(
  existing: StudyRoomMessage[],
  incoming: StudyRoomMessage
): StudyRoomMessage[] {
  if (existing.some((m) => m.id === incoming.id)) {
    return existing;
  }
  return [...existing, incoming].sort((a, b) => a.createdAtMs - b.createdAtMs).slice(-80);
}

/**
 * Costruisce una nuova stanza di studio condivisa tra host e amici accettati.
 */
export function createStudyRoomObject(params: {
  id: string;
  host: { userId: string; name: string; degreeCourse: string; examTitle: string };
  invitedFriends: Array<{ userId: string; name: string; degreeCourse: string }>;
  title: string;
  modeLabel: string;
  durationMinutes: number;
  todayDate: string;
  nowTimeLabel: string;
  source: 'local' | 'cloud';
}): StudyRoom {
  const safeMinutes = Math.min(240, Math.max(1, Math.round(params.durationMinutes || 25)));
  const uniqueIds = Array.from(
    new Set([params.host.userId, ...params.invitedFriends.map((f) => f.userId)])
  ).slice(0, 10);

  const participants: Record<string, StudyRoomParticipant> = {
    [params.host.userId]: {
      userId: params.host.userId,
      name: params.host.name,
      degreeCourse: params.host.degreeCourse,
      examTitle: params.host.examTitle || 'Sessione di studio',
      goalText: '',
      status: 'ready',
      pagesDone: 0,
      exercisesDone: 0,
      lastActiveAt: params.nowTimeLabel,
    },
  };

  params.invitedFriends.forEach((f) => {
    if (!participants[f.userId]) {
      participants[f.userId] = {
        userId: f.userId,
        name: f.name,
        degreeCourse: f.degreeCourse,
        examTitle: 'In attesa di collegamento',
        goalText: '',
        status: 'ready',
        pagesDone: 0,
        exercisesDone: 0,
        lastActiveAt: params.nowTimeLabel,
      };
    }
  });

  return {
    id: params.id,
    hostId: params.host.userId,
    title: params.title.trim().slice(0, 120) || 'Sessione di Studio Insieme',
    participantIds: uniqueIds,
    participants,
    timerStatus: 'idle',
    timerMode: params.modeLabel || 'Pomodoro 25m',
    durationMinutes: safeMinutes,
    timerRemainingSeconds: safeMinutes * 60,
    timerStartedAtMs: 0,
    roomStatus: 'active',
    createdAt: params.todayDate,
    source: params.source,
    messages: [],
  };
}
