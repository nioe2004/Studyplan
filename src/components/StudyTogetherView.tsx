import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Play,
  Pause,
  RotateCcw,
  Plus,
  Send,
  CheckCircle2,
  Clock,
  BookOpen,
  UserCheck,
  LogOut,
  Trash2,
  ArrowRight,
  MessageSquare,
} from 'lucide-react';
import { Exam } from '../utils/studyPlanner';
import {
  FriendshipRecord,
  partitionFriendshipsForUser,
  getOtherParty,
} from '../utils/friendships';
import {
  StudyRoom,
  StudyRoomMessage,
  ParticipantStudyStatus,
  ROOM_TIMER_PRESETS,
  computeSynchronizedRemainingSeconds,
  computeElapsedSessionMinutes,
  formatRoomClock,
} from '../utils/studyRooms';

interface StudyTogetherViewProps {
  todayDate: string;
  currentUserId: string;
  currentUserName: string;
  currentUserDegree: string;
  accountSource: 'local' | 'cloud';
  exams: Exam[];
  friendships: FriendshipRecord[];
  rooms: StudyRoom[];
  activeRoomId: string | null;
  activeRoomMessages: StudyRoomMessage[];
  preselectedFriendId?: string | null;
  onSelectRoom: (roomId: string | null) => void;
  onCreateRoom: (params: {
    title: string;
    invitedFriends: Array<{ userId: string; name: string; degreeCourse: string }>;
    modeLabel: string;
    durationMinutes: number;
  }) => Promise<void>;
  onRoomTimerAction: (
    roomId: string,
    action:
      | { type: 'start'; nowMs: number }
      | { type: 'pause'; nowMs: number }
      | { type: 'reset' }
      | { type: 'preset'; modeLabel: string; minutes: number }
  ) => Promise<void>;
  onUpdateMyParticipantState: (
    roomId: string,
    patch: {
      examTitle: string;
      goalText: string;
      status: ParticipantStudyStatus;
      pagesDone: number;
      exercisesDone: number;
    }
  ) => Promise<void>;
  onSendMessage: (
    roomId: string,
    text: string,
    kind: 'chat' | 'checkin'
  ) => Promise<void>;
  onEndOrDeleteRoom: (roomId: string, action: 'end' | 'delete') => Promise<void>;
  onLogStudySession: (
    examId: string,
    minutes: number,
    pagesRead: number,
    topicsStudied: string,
    modeLabel: string,
    extra?: { exercisesCompleted?: number }
  ) => void;
  onOpenFriendsTab: () => void;
}

const STATUS_META: Record<
  ParticipantStudyStatus,
  { label: string; dotClass: string; textClass: string }
> = {
  studying: {
    label: 'In studio',
    dotClass: 'bg-emerald-500',
    textClass: 'text-emerald-700',
  },
  ready: {
    label: 'Pronto',
    dotClass: 'bg-blue-500',
    textClass: 'text-blue-700',
  },
  break: {
    label: 'In pausa',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-700',
  },
  done: {
    label: 'Sessione conclusa',
    dotClass: 'bg-slate-400',
    textClass: 'text-slate-600',
  },
};

export const StudyTogetherView: React.FC<StudyTogetherViewProps> = ({
  currentUserId,
  accountSource,
  exams,
  friendships,
  rooms,
  activeRoomId,
  activeRoomMessages,
  preselectedFriendId,
  onSelectRoom,
  onCreateRoom,
  onRoomTimerAction,
  onUpdateMyParticipantState,
  onSendMessage,
  onEndOrDeleteRoom,
  onLogStudySession,
  onOpenFriendsTab,
}) => {
  const { accepted } = useMemo(
    () => partitionFriendshipsForUser(friendships, currentUserId),
    [friendships, currentUserId]
  );

  const acceptedFriends = useMemo(
    () =>
      accepted.map((f) => {
        const other = getOtherParty(f, currentUserId);
        return {
          userId: other.id,
          name: other.name,
          degreeCourse: other.degree,
        };
      }),
    [accepted, currentUserId]
  );

  // Stato creazione nuova stanza
  const [roomTitle, setRoomTitle] = useState('');
  const [selectedFriendIds, setSelectedFriendIds] = useState<string[]>(() =>
    preselectedFriendId ? [preselectedFriendId] : []
  );
  const [selectedPresetId, setSelectedPresetId] = useState<string>('pomodoro_25');
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    if (
      preselectedFriendId &&
      acceptedFriends.some((f) => f.userId === preselectedFriendId)
    ) {
      setSelectedFriendIds((prev) =>
        prev.includes(preselectedFriendId) ? prev : [...prev, preselectedFriendId]
      );
    }
  }, [preselectedFriendId, acceptedFriends]);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) || rooms.find((r) => r.roomStatus === 'active') || rooms[0] || null,
    [rooms, activeRoomId]
  );

  // Tick locale ogni secondo solo per visualizzare il countdown calcolato dal timestamp della stanza
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    if (!activeRoom || activeRoom.timerStatus !== 'running') return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeRoom?.id, activeRoom?.timerStatus, activeRoom?.timerStartedAtMs]);

  const remainingSeconds = activeRoom
    ? computeSynchronizedRemainingSeconds(activeRoom, nowMs)
    : 0;
  const totalSeconds = activeRoom ? Math.max(60, activeRoom.durationMinutes * 60) : 1500;
  const progressRatio = Math.min(
    1,
    Math.max(0, (totalSeconds - remainingSeconds) / totalSeconds)
  );

  // Stato del proprio obiettivo nella stanza attiva
  const myParticipant = activeRoom?.participants[currentUserId];
  const [myExamId, setMyExamId] = useState<string>(() => exams[0]?.id || '');
  const [myGoalText, setMyGoalText] = useState<string>('');
  const [myStatus, setMyStatus] = useState<ParticipantStudyStatus>('studying');
  const [myPagesDone, setMyPagesDone] = useState<number>(0);
  const [myExercisesDone, setMyExercisesDone] = useState<number>(0);
  const [statusSavedMsg, setStatusSavedMsg] = useState<string | null>(null);
  const [sessionLoggedMsg, setSessionLoggedMsg] = useState<string | null>(null);

  // Chat / check-in
  const [chatInput, setChatInput] = useState<string>('');

  // Sincronizza i campi locali quando cambia stanza o partecipante
  useEffect(() => {
    if (!activeRoom) return;
    const mine = activeRoom.participants[currentUserId];
    if (mine) {
      const matchedExam = exams.find((e) => e.title === mine.examTitle);
      if (matchedExam) setMyExamId(matchedExam.id);
      else if (exams[0]?.id) setMyExamId(exams[0].id);
      setMyGoalText(mine.goalText || '');
      setMyStatus(mine.status || 'ready');
      setMyPagesDone(mine.pagesDone || 0);
      setMyExercisesDone(mine.exercisesDone || 0);
    } else if (exams[0]?.id) {
      setMyExamId(exams[0].id);
    }
    setStatusSavedMsg(null);
    setSessionLoggedMsg(null);
  }, [activeRoom?.id, currentUserId, exams]);

  useEffect(() => {
    if (
      activeRoom?.timerStatus === 'running' &&
      myParticipant?.status === 'studying'
    ) {
      setMyStatus('studying');
    }
  }, [activeRoom?.timerStatus, myParticipant?.status]);

  const selectedExamObj = exams.find((e) => e.id === myExamId) || exams[0];
  const isEngineeringExam = Boolean(
    selectedExamObj &&
      (selectedExamObj.studyMode === 'ingegneria' ||
        (selectedExamObj.totalExercises ?? 0) > 0)
  );

  const toggleFriendSelection = (uid: string) => {
    setSelectedFriendIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFriendIds.length === 0) return;
    const invited = acceptedFriends.filter((f) => selectedFriendIds.includes(f.userId));
    if (invited.length === 0) return;

    const preset =
      ROOM_TIMER_PRESETS.find((p) => p.id === selectedPresetId) || ROOM_TIMER_PRESETS[0];
    setIsCreating(true);
    try {
      await onCreateRoom({
        title:
          roomTitle.trim() ||
          `Sessione con ${invited.map((f) => f.name.split(' ')[0]).join(', ')}`,
        invitedFriends: invited,
        modeLabel: preset.label,
        durationMinutes: preset.minutes,
      });
      setRoomTitle('');
      setSelectedFriendIds([]);
    } finally {
      setIsCreating(false);
    }
  };

  const handleSaveMyStatus = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeRoom) return;
    const examTitle = selectedExamObj?.title || 'Sessione di studio';
    await onUpdateMyParticipantState(activeRoom.id, {
      examTitle,
      goalText: myGoalText.trim(),
      status: myStatus,
      pagesDone: Math.max(0, myPagesDone),
      exercisesDone: Math.max(0, myExercisesDone),
    });
    setStatusSavedMsg('Obiettivo e avanzamento aggiornati per tutti i partecipanti.');
    window.setTimeout(() => setStatusSavedMsg(null), 3000);
  };

  const handleSendChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom || !chatInput.trim()) return;
    const text = chatInput.trim();
    setChatInput('');
    await onSendMessage(activeRoom.id, text, 'chat');
  };

  const handleQuickCheckIn = async () => {
    if (!activeRoom) return;
    const examTitle = selectedExamObj?.title || 'studio';
    const progressParts: string[] = [];
    if (myPagesDone > 0) progressParts.push(`${myPagesDone} pag.`);
    if (myExercisesDone > 0) progressParts.push(`${myExercisesDone} esercizi`);
    const summary =
      progressParts.length > 0
        ? `Check-in su ${examTitle}: completati ${progressParts.join(' e ')}${
            myGoalText.trim() ? ` (${myGoalText.trim()})` : ''
          }.`
        : `Check-in su ${examTitle}: ${myGoalText.trim() || 'sto lavorando al blocco corrente!'}`;

    await handleSaveMyStatus();
    await onSendMessage(activeRoom.id, summary, 'checkin');
  };

  const handleRegisterIntoMyPlan = async () => {
    if (!activeRoom || !selectedExamObj) return;
    const minutes = computeElapsedSessionMinutes(activeRoom, Date.now());
    const topicText =
      myGoalText.trim() || `Sessione in Aula Studio: ${activeRoom.title}`;
    onLogStudySession(
      selectedExamObj.id,
      minutes,
      Math.max(0, myPagesDone),
      topicText,
      `Aula Studio (${activeRoom.timerMode})`,
      isEngineeringExam && myExercisesDone > 0
        ? { exercisesCompleted: myExercisesDone }
        : undefined
    );
    await onUpdateMyParticipantState(activeRoom.id, {
      examTitle: selectedExamObj.title,
      goalText: myGoalText.trim(),
      status: 'done',
      pagesDone: Math.max(0, myPagesDone),
      exercisesDone: Math.max(0, myExercisesDone),
    });
    await onSendMessage(
      activeRoom.id,
      `Registrata sessione di ${minutes} min su ${selectedExamObj.title} (${myPagesDone} pag.${
        myExercisesDone > 0 ? `, ${myExercisesDone} ex.` : ''
      }) nel piano personale.`,
      'checkin'
    );
    setMyStatus('done');
    setSessionLoggedMsg(
      `Registrati ${minutes} min (${myPagesDone} pag.${
        myExercisesDone > 0 ? `, ${myExercisesDone} ex.` : ''
      }) su ${selectedExamObj.title} nel tuo Registro & Piano Oggi!`
    );
  };

  const visibleMessages =
    activeRoomMessages.length > 0
      ? activeRoomMessages
      : activeRoom?.messages || [];

  const participantList = activeRoom
    ? activeRoom.participantIds
        .map((pid) => activeRoom.participants[pid])
        .filter(Boolean)
    : [];

  return (
    <div className="space-y-6">
      {/* Intestazione sezione */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-blue-700 inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              <span>Aula Studio Condivisa</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {accountSource === 'cloud'
                ? 'Sincronizzazione in tempo reale su Firebase Cloud'
                : 'Sincronizzazione locale tra account e schede del browser'}
            </span>
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            Studia Insieme ai Tuoi Amici
          </h2>
          <p className="text-xs text-slate-600">
            Avvia una sessione condivisa con gli amici accettati: timer sincronizzato per tutti, obiettivi live sul tavolo di studio, check-in rapidi e salvataggio in 1 clic nel proprio Registro & Piano Oggi.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenFriendsTab}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <UserCheck className="w-3.5 h-3.5" />
          <span>Gestisci Amici ({acceptedFriends.length})</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Colonna Sinistra (4 col): Crea Stanza + Elenco Stanze */}
        <div className="lg:col-span-4 space-y-5">
          {/* Form Nuova Sessione Insieme */}
          <section
            aria-label="Crea nuova sessione di studio con amici"
            className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5"
          >
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-blue-600" />
              <span>Nuova Sessione con Amici</span>
            </h3>

            {acceptedFriends.length === 0 ? (
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-2.5">
                <p>
                  Per avviare una sessione di studio condivisa devi prima avere almeno un amico con richiesta accettata.
                </p>
                <button
                  type="button"
                  onClick={onOpenFriendsTab}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                >
                  <span>Vai ad Amici & Piani Condivisi</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <form onSubmit={handleCreateSubmit} className="space-y-3">
                <div>
                  <label
                    htmlFor="new-room-title"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Titolo sessione
                  </label>
                  <input
                    id="new-room-title"
                    type="text"
                    value={roomTitle}
                    onChange={(e) => setRoomTitle(e.target.value)}
                    placeholder="Es. Pomodoro Anatomia o Simulazione PLV"
                    className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Invita amici accettati ({selectedFriendIds.length} selezionati)
                  </span>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {acceptedFriends.map((friend) => {
                      const isChecked = selectedFriendIds.includes(friend.userId);
                      return (
                        <label
                          key={friend.userId}
                          data-testid={`invite-friend-option-${friend.userId}`}
                          className={`flex items-center gap-2.5 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                            isChecked
                              ? 'bg-blue-50/70 border-blue-300 text-slate-900'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleFriendSelection(friend.userId)}
                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold truncate">{friend.name}</div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {friend.degreeCourse}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Blocco Timer Condiviso
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ROOM_TIMER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setSelectedPresetId(preset.id)}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                          selectedPresetId === preset.id
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  data-testid="create-study-room-btn"
                  disabled={isCreating || selectedFriendIds.length === 0}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg transition-colors"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Apri Aula Studio Insieme</span>
                </button>
              </form>
            )}
          </section>

          {/* Elenco delle tue Stanze di Studio */}
          <section
            aria-label="Stanze di studio condivise"
            className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Le Tue Sessioni ({rooms.length})
              </h3>
            </div>

            {rooms.length === 0 ? (
              <p className="text-xs text-slate-500">
                Nessuna sessione condivisa aperta. Creane una qui sopra o attendi l’invito di un amico.
              </p>
            ) : (
              <div className="space-y-2">
                {rooms.map((r) => {
                  const isSelected = activeRoom?.id === r.id;
                  const isRunning = r.timerStatus === 'running';
                  return (
                    <button
                      key={r.id}
                      type="button"
                      data-testid={`study-room-item-${r.id}`}
                      onClick={() => onSelectRoom(r.id)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors space-y-1 ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/50'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {r.title}
                        </span>
                        <span
                          className={`text-[10px] font-mono font-semibold shrink-0 ${
                            r.roomStatus === 'ended'
                              ? 'text-slate-400'
                              : isRunning
                              ? 'text-emerald-700'
                              : 'text-blue-700'
                          }`}
                        >
                          {r.roomStatus === 'ended'
                            ? 'Conclusa'
                            : isRunning
                            ? 'Live'
                            : 'Aperta'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {r.participantIds.length} partecipanti · {r.timerMode}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Colonna Destra (8 col): Sala Studio Live */}
        <div className="lg:col-span-8">
          {!activeRoom ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
              <Users className="w-8 h-8 text-slate-400 mx-auto" />
              <h3 className="text-sm font-bold text-slate-900">
                Nessuna Aula Studio selezionata
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Crea una nuova sessione invitando uno o più amici accettati per avviare il timer sincronizzato e condividere obiettivi e check-in di studio.
              </p>
            </div>
          ) : (
            <div
              data-testid="active-study-room-panel"
              className="bg-white border border-slate-200 rounded-xl overflow-hidden"
            >
              {/* Header Stanza */}
              <div className="p-5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          activeRoom.timerStatus === 'running'
                            ? 'bg-emerald-500 animate-pulse'
                            : activeRoom.roomStatus === 'ended'
                            ? 'bg-slate-400'
                            : 'bg-blue-500'
                        }`}
                      />
                      <span>
                        {activeRoom.roomStatus === 'ended'
                          ? 'Sessione archiviata'
                          : activeRoom.timerStatus === 'running'
                          ? 'Timer sincronizzato in corso'
                          : 'Aula pronta'}
                      </span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {participantList.length} studenti al tavolo
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeRoom.timerMode}</span>
                  </div>
                  <h3
                    data-testid="active-room-title"
                    className="text-base font-bold text-slate-900"
                  >
                    {activeRoom.title}
                  </h3>
                </div>

                {activeRoom.hostId === currentUserId && (
                  <div className="flex items-center gap-1.5">
                    {activeRoom.roomStatus === 'active' && (
                      <button
                        type="button"
                        onClick={() => void onEndOrDeleteRoom(activeRoom.id, 'end')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Chiudi Sessione</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void onEndOrDeleteRoom(activeRoom.id, 'delete')}
                      aria-label="Elimina stanza di studio"
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="p-5 space-y-6">
                {/* 1. Timer Condiviso Sincronizzato */}
                <div className="p-4 rounded-xl bg-slate-900 text-white space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-[11px] text-slate-300 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-blue-400" />
                        <span>Timer Condiviso · {activeRoom.timerMode}</span>
                      </div>
                      <div
                        data-testid="shared-room-clock"
                        className="text-4xl font-bold font-mono tabular-nums tracking-tight"
                      >
                        {formatRoomClock(remainingSeconds)}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {activeRoom.timerStatus === 'running' ? (
                        <button
                          type="button"
                          data-testid="room-timer-pause-btn"
                          onClick={() =>
                            void onRoomTimerAction(activeRoom.id, {
                              type: 'pause',
                              nowMs: Date.now(),
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-900 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors"
                        >
                          <Pause className="w-4 h-4" />
                          <span>Pausa per Tutti</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-testid="room-timer-start-btn"
                          disabled={activeRoom.roomStatus === 'ended'}
                          onClick={() =>
                            void onRoomTimerAction(activeRoom.id, {
                              type: 'start',
                              nowMs: Date.now(),
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-40 rounded-lg transition-colors"
                        >
                          <Play className="w-4 h-4" />
                          <span>
                            {activeRoom.timerStatus === 'paused'
                              ? 'Riprendi per Tutti'
                              : 'Avvia per Tutti'}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        data-testid="room-timer-reset-btn"
                        disabled={activeRoom.roomStatus === 'ended'}
                        onClick={() =>
                          void onRoomTimerAction(activeRoom.id, { type: 'reset' })
                        }
                        className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 rounded-lg transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>

                  {/* Barra progresso timer */}
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 origin-left transition-transform duration-300"
                      style={{ transform: `scaleX(${progressRatio})` }}
                    />
                  </div>

                  {/* Cambio rapido preset per tutta la stanza */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] text-slate-400 mr-1">Cambia blocco:</span>
                    {ROOM_TIMER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={activeRoom.roomStatus === 'ended'}
                        onClick={() =>
                          void onRoomTimerAction(activeRoom.id, {
                            type: 'preset',
                            modeLabel: preset.label,
                            minutes: preset.minutes,
                          })
                        }
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                          activeRoom.timerMode === preset.label
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Tavolo di Studio: Partecipanti & Stato Live */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Tavolo di Studio ({participantList.length} partecipanti)
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {participantList.map((p) => {
                      const isMe = p.userId === currentUserId;
                      const st = STATUS_META[p.status] || STATUS_META.ready;
                      return (
                        <div
                          key={p.userId}
                          data-testid={`room-participant-${p.userId}`}
                          className={`p-3.5 rounded-xl border space-y-1.5 ${
                            isMe
                              ? 'border-blue-300 bg-blue-50/30'
                              : 'border-slate-200 bg-slate-50/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="font-bold text-xs text-slate-900 truncate">
                              {p.name} {isMe ? '(Tu)' : ''}
                            </div>
                            <span
                              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold shrink-0 ${st.textClass}`}
                            >
                              <span className={`w-2 h-2 rounded-full ${st.dotClass}`} />
                              <span>{st.label}</span>
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {p.degreeCourse} ·{' '}
                            <strong className="text-slate-800">{p.examTitle}</strong>
                          </div>
                          {p.goalText && (
                            <div className="text-xs text-slate-700 bg-white border border-slate-200/80 rounded-md px-2.5 py-1.5">
                              Obiettivo: {p.goalText}
                            </div>
                          )}
                          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-600 pt-0.5">
                            <span>
                              Fatto in sessione:{' '}
                              <strong className="text-slate-900">{p.pagesDone} pag.</strong>
                              {p.exercisesDone > 0 ? ` · ${p.exercisesDone} ex.` : ''}
                            </span>
                            <span className="text-slate-400">Agg. {p.lastActiveAt}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Il Mio Obiettivo & Salvataggio nel Piano Personale */}
                {myParticipant && (
                  <form
                    onSubmit={handleSaveMyStatus}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                        <span>Il Tuo Obiettivo & Avanzamento in Questa Sessione</span>
                      </span>
                      <div className="inline-flex items-center gap-1">
                        {(['studying', 'break', 'ready', 'done'] as ParticipantStudyStatus[]).map(
                          (stKey) => (
                            <button
                              key={stKey}
                              type="button"
                              onClick={() => setMyStatus(stKey)}
                              className={`px-2 py-1 text-[11px] font-semibold rounded-md border transition-colors ${
                                myStatus === stKey
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {STATUS_META[stKey].label}
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                      <div className="sm:col-span-4">
                        <label
                          htmlFor="room-my-exam"
                          className="block text-[11px] font-semibold text-slate-600 mb-1"
                        >
                          Esame su cui stai studiando
                        </label>
                        <select
                          id="room-my-exam"
                          value={myExamId}
                          onChange={(e) => setMyExamId(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-900"
                        >
                          {exams.map((ex) => (
                            <option key={ex.id} value={ex.id}>
                              {ex.title}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-4">
                        <label
                          htmlFor="room-my-goal"
                          className="block text-[11px] font-semibold text-slate-600 mb-1"
                        >
                          Argomento / Obiettivo blocco
                        </label>
                        <input
                          id="room-my-goal"
                          type="text"
                          value={myGoalText}
                          onChange={(e) => setMyGoalText(e.target.value)}
                          placeholder="Es. Glomerulonefriti pp. 112-130"
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="room-my-pages"
                          className="block text-[11px] font-semibold text-slate-600 mb-1"
                        >
                          Pagine fatte
                        </label>
                        <input
                          id="room-my-pages"
                          type="number"
                          min={0}
                          max={500}
                          value={myPagesDone}
                          onChange={(e) =>
                            setMyPagesDone(Math.max(0, parseInt(e.target.value, 10) || 0))
                          }
                          className="w-full px-2 py-1.5 text-xs font-mono font-bold text-center bg-white border border-slate-300 rounded-lg text-slate-900"
                        />
                      </div>

                      {isEngineeringExam && (
                        <div className="sm:col-span-2">
                          <label
                            htmlFor="room-my-exercises"
                            className="block text-[11px] font-semibold text-indigo-700 mb-1"
                          >
                            Esercizi fatti
                          </label>
                          <input
                            id="room-my-exercises"
                            type="number"
                            min={0}
                            max={200}
                            value={myExercisesDone}
                            onChange={(e) =>
                              setMyExercisesDone(
                                Math.max(0, parseInt(e.target.value, 10) || 0)
                              )
                            }
                            className="w-full px-2 py-1.5 text-xs font-mono font-bold text-center bg-white border border-indigo-300 rounded-lg text-slate-900"
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="submit"
                          data-testid="room-update-my-status-btn"
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
                        >
                          Aggiorna Stato sul Tavolo
                        </button>
                        <button
                          type="button"
                          data-testid="room-quick-checkin-btn"
                          onClick={() => void handleQuickCheckIn()}
                          className="px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors"
                        >
                          Pubblica Check-in Rapido
                        </button>
                      </div>

                      <button
                        type="button"
                        data-testid="room-log-to-plan-btn"
                        disabled={!selectedExamObj}
                        onClick={() => void handleRegisterIntoMyPlan()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Registra nel Mio Piano & Registro</span>
                      </button>
                    </div>

                    {statusSavedMsg && (
                      <p role="status" className="text-xs font-medium text-blue-700">
                        {statusSavedMsg}
                      </p>
                    )}
                    {sessionLoggedMsg && (
                      <p
                        role="status"
                        data-testid="room-session-logged-msg"
                        className="text-xs font-semibold text-emerald-700"
                      >
                        {sessionLoggedMsg}
                      </p>
                    )}
                  </form>
                )}

                {/* 4. Bacheca Check-in & Messaggi Rapidi di Sessione */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900 flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
                      <span>Bacheca Check-in & Chat di Sessione ({visibleMessages.length})</span>
                    </span>
                  </div>

                  <div
                    data-testid="room-messages-list"
                    className="max-h-56 overflow-y-auto space-y-2 p-3 rounded-lg bg-slate-50 border border-slate-200"
                  >
                    {visibleMessages.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-4">
                        Nessun messaggio ancora. Condividi il tuo obiettivo di studio o un check-in al termine del blocco!
                      </p>
                    ) : (
                      visibleMessages.map((msg) => {
                        const isMine = msg.senderId === currentUserId;
                        return (
                          <div
                            key={msg.id}
                            className={`p-2.5 rounded-lg text-xs border ${
                              msg.kind === 'checkin'
                                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                                : isMine
                                ? 'bg-blue-50/70 border-blue-200 text-slate-900'
                                : 'bg-white border-slate-200 text-slate-800'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 mb-0.5">
                              <strong className="text-slate-900">{msg.senderName}</strong>
                              <span className="font-mono tabular-nums">{msg.timeLabel}</span>
                            </div>
                            <p className="leading-relaxed">{msg.text}</p>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <form onSubmit={handleSendChatSubmit} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Scrivi un messaggio rapido o coordina la prossima pausa..."
                      aria-label="Messaggio nella stanza di studio"
                      className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <button
                      type="submit"
                      data-testid="room-send-message-btn"
                      disabled={!chatInput.trim()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Invia</span>
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
