import React, { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, CheckCircle2, Clock } from 'lucide-react';
import { Exam } from '../utils/studyPlanner';

interface StudyTimerPanelProps {
  exams: Exam[];
  selectedExamId: string;
  onSelectExam: (examId: string) => void;
  onLogStudySession: (examId: string, minutes: number, pagesRead: number) => void;
}

const PRESETS = [
  { label: 'Pomodoro 25m', minutes: 25 },
  { label: 'Deep Work 50m', minutes: 50 },
  { label: 'Ripasso 15m', minutes: 15 },
  { label: 'Pausa 5m', minutes: 5 },
];

export const StudyTimerPanel: React.FC<StudyTimerPanelProps> = ({
  exams,
  selectedExamId,
  onSelectExam,
  onLogStudySession,
}) => {
  const [targetMinutes, setTargetMinutes] = useState<number>(25);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [pagesDuringSession, setPagesDuringSession] = useState<string>('0');
  const [sessionSavedMessage, setSessionSavedMessage] = useState<string | null>(null);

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

  const handleSelectPreset = (minutes: number) => {
    setIsRunning(false);
    setTargetMinutes(minutes);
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

    onLogStudySession(activeExamId, computedMinutes, pages);
    setIsRunning(false);
    setElapsedSeconds(0);
    setSecondsLeft(targetMinutes * 60);
    setPagesDuringSession('0');
    setSessionSavedMessage(
      `Registrati ${computedMinutes} min${pages > 0 ? ` e +${pages} pag.` : ''} nel piano di oggi`
    );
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
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => handleSelectPreset(preset.minutes)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  targetMinutes === preset.minutes
                    ? 'bg-white text-slate-900 shadow-xs'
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
                handleSelectPreset(val);
              }}
              className="w-16 px-2 py-1 text-xs font-mono font-bold tabular-nums text-center bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-4 items-center">
        {/* Display Orologio Monospace */}
        <div className="lg:col-span-4 flex items-center gap-4">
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

        {/* Selezione Esame + Pagine lette nella sessione */}
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label
              htmlFor="timer-exam-select"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Esame in studio
            </label>
            <select
              id="timer-exam-select"
              value={selectedExamId}
              onChange={(e) => onSelectExam(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="timer-pages-input"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Pagine fatte in sessione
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

          <div className="sm:col-span-4">
            <button
              type="button"
              onClick={handleSaveSession}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Registra Sessione Oggi</span>
            </button>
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
