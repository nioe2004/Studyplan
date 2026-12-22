import React, { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, CheckCircle2, Clock, FileSpreadsheet } from 'lucide-react';
import { Exam, MockWrittenExam } from '../utils/studyPlanner';

interface StudyTimerPanelProps {
  todayDate: string;
  exams: Exam[];
  selectedExamId: string;
  onSelectExam: (examId: string) => void;
  onLogStudySession: (
    examId: string,
    minutes: number,
    pagesRead: number,
    topicsStudied: string,
    modeLabel: string,
    extra?: { exercisesCompleted?: number; mockScore?: number }
  ) => void;
  onLogMockWrittenExam?: (examId: string, mock: Omit<MockWrittenExam, 'id'>) => void;
}

const BASE_PRESETS = [
  { label: 'Pomodoro 25m', minutes: 25, isMock: false },
  { label: 'Deep Work 50m', minutes: 50, isMock: false },
  { label: 'Ripasso 15m', minutes: 15, isMock: false },
  { label: 'Pausa 5m', minutes: 5, isMock: false },
];

const ENGINEERING_PRESETS = [
  { label: 'Scritto 120m', minutes: 120, isMock: true },
  { label: 'Scritto 180m', minutes: 180, isMock: true },
];

export const StudyTimerPanel: React.FC<StudyTimerPanelProps> = ({
  todayDate,
  exams,
  selectedExamId,
  onSelectExam,
  onLogStudySession,
  onLogMockWrittenExam,
}) => {
  const [targetMinutes, setTargetMinutes] = useState<number>(25);
  const [activeModeLabel, setActiveModeLabel] = useState<string>('Pomodoro 25m');
  const [isMockMode, setIsMockMode] = useState<boolean>(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [pagesDuringSession, setPagesDuringSession] = useState<string>('0');
  const [exercisesDuringSession, setExercisesDuringSession] = useState<string>('0');
  const [topicsStudied, setTopicsStudied] = useState<string>('');
  const [mockPaperTitle, setMockPaperTitle] = useState<string>('');
  const [mockScoreInput, setMockScoreInput] = useState<string>('24');
  const [mockUnsolvedNotes, setMockUnsolvedNotes] = useState<string>('');
  const [sessionSavedMessage, setSessionSavedMessage] = useState<string | null>(null);

  const selectedExam = exams.find((e) => e.id === (selectedExamId || exams[0]?.id));
  const isEngineeringExam =
    selectedExam?.studyMode === 'ingegneria' ||
    (selectedExam?.totalExercises ?? 0) > 0 ||
    (selectedExam?.totalPastPapers ?? 0) > 0;

  const visiblePresets = isEngineeringExam
    ? [...BASE_PRESETS, ...ENGINEERING_PRESETS]
    : BASE_PRESETS;

  useEffect(() => {
    if (!isEngineeringExam && isMockMode) {
      setIsMockMode(false);
    }
  }, [isEngineeringExam, isMockMode]);

  useEffect(() => {
    if (!isRunning) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isRunning]);

  const handleSelectPreset = (minutes: number, label?: string, isMock = false) => {
    setIsRunning(false);
    setTargetMinutes(minutes);
    setActiveModeLabel(label || `Personalizzato ${minutes}m`);
    setIsMockMode(isMock);
    setSecondsLeft(minutes * 60);
    setElapsedSeconds(0);
    setSessionSavedMessage(null);
  };

  const handleReset = () => {
    setIsRunning(false);
    setSecondsLeft(targetMinutes * 60);
    setElapsedSeconds(0);
    setSessionSavedMessage(null);
  };

  const handleSaveSession = () => {
    const activeExamId = selectedExamId || exams[0]?.id;
    if (!activeExamId) return;

    const computedMinutes =
      elapsedSeconds >= 60 ? Math.round(elapsedSeconds / 60) : targetMinutes;
    const pages = Math.max(0, parseInt(pagesDuringSession, 10) || 0);
    const exercises = isEngineeringExam
      ? Math.max(0, parseInt(exercisesDuringSession, 10) || 0)
      : 0;
    const parsedScore = isMockMode
      ? Math.min(31, Math.max(0, parseInt(mockScoreInput, 10) || 0))
      : undefined;

    const cleanedTopics =
      topicsStudied.trim() ||
      (isMockMode && mockPaperTitle.trim()
        ? `Simulazione scritto: ${mockPaperTitle.trim()}${
            mockUnsolvedNotes.trim() ? ` · Non finiti: ${mockUnsolvedNotes.trim()}` : ''
          }`
        : '');

    onLogStudySession(
      activeExamId,
      computedMinutes,
      pages,
      cleanedTopics,
      isMockMode ? `Simulazione ${activeModeLabel}` : activeModeLabel,
      isEngineeringExam
        ? {
            exercisesCompleted: exercises > 0 ? exercises : undefined,
            mockScore: parsedScore,
          }
        : undefined
    );

    if (isMockMode && isEngineeringExam && onLogMockWrittenExam) {
      onLogMockWrittenExam(activeExamId, {
        date: todayDate,
        paperTitle: mockPaperTitle.trim() || `Simulazione Scritto (${computedMinutes}m)`,
        durationMinutes: computedMinutes,
        score: parsedScore ?? 18,
        unsolvedNotes: mockUnsolvedNotes.trim(),
      });
    }

    setIsRunning(false);
    setElapsedSeconds(0);
    setSecondsLeft(targetMinutes * 60);
    setPagesDuringSession('0');
    setExercisesDuringSession('0');
    setTopicsStudied('');
    setMockPaperTitle('');
    setMockUnsolvedNotes('');

    const parts = [`${computedMinutes} min`];
    if (pages > 0) parts.push(`+${pages} pag.`);
    if (exercises > 0) parts.push(`+${exercises} esercizi`);
    if (parsedScore !== undefined) {
      parts.push(`voto ${parsedScore === 31 ? '30L' : `${parsedScore}/30`}`);
    }
    setSessionSavedMessage(
      `Registrati ${parts.join(' · ')}${
        cleanedTopics ? ` · "${cleanedTopics}"` : ''
      } nel registro e nel piano di oggi`
    );
  };

  const quickTopicSuggestions = selectedExam?.notes.slice(0, 3) || [];

  const handleAppendQuickTopic = (topicTitle: string) => {
    setTopicsStudied((prev) => {
      if (!prev.trim()) return topicTitle;
      if (prev.toLowerCase().includes(topicTitle.toLowerCase())) return prev;
      return `${prev.trim()}; ${topicTitle}`.slice(0, 500);
    });
  };

  const displayMinutes = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const displaySeconds = String(secondsLeft % 60).padStart(2, '0');
  const totalSeconds = Math.max(1, targetMinutes * 60);
  const progressPct = Math.min(100, Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100));

  return (
    <section
      aria-label="Timer di Studio Concentrato"
      className="bg-white border border-slate-200 rounded-xl p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-blue-600 shrink-0" />
          <h2 className="text-sm font-semibold text-slate-900">
            Timer di Studio & Registrazione Rapida
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg">
            {visiblePresets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                data-testid={
                  preset.isMock ? `timer-preset-mock-${preset.minutes}` : undefined
                }
                onClick={() =>
                  handleSelectPreset(preset.minutes, preset.label, preset.isMock)
                }
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  targetMinutes === preset.minutes && activeModeLabel === preset.label
                    ? preset.isMock
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-white text-slate-900 shadow-xs'
                    : preset.isMock
                    ? 'text-indigo-700 hover:bg-indigo-50'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <label htmlFor="custom-timer-minutes" className="text-xs text-slate-500">
              Durata (min):
            </label>
            <input
              id="custom-timer-minutes"
              type="number"
              min={1}
              max={240}
              value={targetMinutes}
              onChange={(e) => {
                const val = Math.min(240, Math.max(1, parseInt(e.target.value, 10) || 1));
                handleSelectPreset(val, undefined, isMockMode);
              }}
              className="w-16 px-2 py-1 text-xs font-mono font-bold tabular-nums text-center bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-4 items-start">
        {/* Display Orologio Monospace */}
        <div className="lg:col-span-4 flex items-center gap-4 pt-1">
          <div className="bg-slate-900 text-white px-4 py-3 rounded-lg border border-slate-800 min-w-[140px] text-center">
            <div
              data-testid="timer-display"
              className="text-3xl font-mono font-bold tracking-tight tabular-nums"
            >
              {displayMinutes}:{displaySeconds}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
              {progressPct}% completato
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSessionSavedMessage(null);
                setIsRunning((prev) => !prev);
              }}
              aria-label={isRunning ? 'Metti in pausa il timer' : 'Avvia il timer'}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isRunning
                  ? 'bg-amber-600 hover:bg-amber-700 text-white'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              {isRunning ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pausa</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Avvia</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Resetta timer"
              className="p-2.5 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Selezione Esame + Pagine/Esercizi + Simulazione Scritto Ingegneria */}
        <div className="lg:col-span-8 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className={isEngineeringExam ? 'sm:col-span-4' : 'sm:col-span-5'}>
              <label
                htmlFor="timer-exam-select"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Esame in studio
              </label>
              <select
                id="timer-exam-select"
                value={selectedExamId}
                disabled={exams.length === 0}
                onChange={(e) => onSelectExam(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-50"
              >
                {exams.length === 0 ? (
                  <option value="">Crea prima un esame</option>
                ) : (
                  exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.title}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className={isEngineeringExam ? 'sm:col-span-2' : 'sm:col-span-3'}>
              <label
                htmlFor="timer-pages-input"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Pagine fatte
              </label>
              <input
                id="timer-pages-input"
                type="number"
                min={0}
                max={500}
                value={pagesDuringSession}
                onChange={(e) => setPagesDuringSession(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {isEngineeringExam && (
              <div className="sm:col-span-2">
                <label
                  htmlFor="timer-exercises-input"
                  className="block text-xs font-medium text-indigo-800 mb-1"
                >
                  Esercizi fatti
                </label>
                <input
                  id="timer-exercises-input"
                  type="number"
                  min={0}
                  max={500}
                  value={exercisesDuringSession}
                  onChange={(e) => setExercisesDuringSession(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-indigo-50/50 border border-indigo-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
            )}

            <div className="sm:col-span-4">
              <button
                type="button"
                data-testid="timer-save-session-btn"
                disabled={exams.length === 0}
                onClick={handleSaveSession}
                className={`w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                  isMockMode
                    ? 'text-white bg-indigo-600 hover:bg-indigo-700'
                    : 'text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200'
                }`}
              >
                <CheckCircle2
                  className={`w-3.5 h-3.5 ${isMockMode ? 'text-white' : 'text-emerald-600'}`}
                />
                <span>
                  {isMockMode ? 'Registra Simulazione Scritto' : 'Registra Sessione Oggi'}
                </span>
              </button>
            </div>
          </div>

          {/* Pannello Simulazione Prova Scritta Cronometrata (Ingegneria) */}
          {isEngineeringExam && isMockMode && (
            <div
              data-testid="mock-written-exam-panel"
              className="p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-200 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-indigo-950 inline-flex items-center gap-1.5">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span>Simulazione Prova Scritta Cronometrata (salvata nel grafico voti /30)</span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsMockMode(false)}
                  className="text-[11px] font-medium text-indigo-700 hover:underline"
                >
                  Torna a sessione standard
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-5">
                  <label
                    htmlFor="mock-paper-title"
                    className="block text-[11px] font-semibold text-indigo-900 mb-1"
                  >
                    Tema d’esame svolto
                  </label>
                  <input
                    id="mock-paper-title"
                    type="text"
                    maxLength={120}
                    value={mockPaperTitle}
                    onChange={(e) => setMockPaperTitle(e.target.value)}
                    placeholder="Es. Appello Luglio 2025 (Compito A)"
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-indigo-200 rounded-lg text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="mock-score-input"
                    className="block text-[11px] font-semibold text-indigo-900 mb-1"
                  >
                    Voto (/30)
                  </label>
                  <input
                    id="mock-score-input"
                    type="number"
                    min={0}
                    max={31}
                    value={mockScoreInput}
                    onChange={(e) => setMockScoreInput(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono font-bold tabular-nums bg-white border border-indigo-200 rounded-lg text-indigo-950"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label
                    htmlFor="mock-unsolved-notes"
                    className="block text-[11px] font-semibold text-indigo-900 mb-1"
                  >
                    Esercizi non finiti / errori nel tempo limite
                  </label>
                  <input
                    id="mock-unsolved-notes"
                    type="text"
                    maxLength={240}
                    value={mockUnsolvedNotes}
                    onChange={(e) => setMockUnsolvedNotes(e.target.value)}
                    placeholder="Es. Es. 3 instabilità a carico di punta incompleto"
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-indigo-200 rounded-lg text-slate-900"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Campo Argomenti studiati nella sessione */}
          <div>
            <label
              htmlFor="timer-topics-input"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Argomenti studiati in questa sessione (salvati nel Registro & Grafici)
            </label>
            <input
              id="timer-topics-input"
              type="text"
              maxLength={500}
              value={topicsStudied}
              onChange={(e) => setTopicsStudied(e.target.value)}
              placeholder={
                isEngineeringExam
                  ? 'Es. PLV su telaio iperstatico, formula di Jourawski, diagrammi di Bode...'
                  : 'Es. Glomerulonefriti primarie, depositi subepiteliali e microscopia elettronica...'
              }
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            {quickTopicSuggestions.length > 0 && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                <span>Inserisci dal Quaderno:</span>
                {quickTopicSuggestions.map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => handleAppendQuickTopic(note.title)}
                    className="text-blue-700 hover:underline max-w-[220px] truncate text-left"
                    title={`Aggiungi "${note.title}" agli argomenti della sessione`}
                  >
                    + {note.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {sessionSavedMessage && (
        <div
          role="status"
          className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-emerald-700 font-medium"
        >
          <span>{sessionSavedMessage}</span>
          <button
            type="button"
            onClick={() => setSessionSavedMessage(null)}
            className="text-slate-400 hover:text-slate-600 text-xs"
          >
            Chiudi
          </button>
        </div>
      )}
    </section>
  );
};

