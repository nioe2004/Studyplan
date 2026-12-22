import React, { useState, useEffect } from 'react';
import { X, Plus, Calculator, Cpu, Stethoscope } from 'lucide-react';
import {
  Exam,
  StudyMode,
  addDays,
  diffDays,
  formatItalianDate,
} from '../utils/studyPlanner';

interface NewExamModalProps {
  isOpen: boolean;
  todayDate: string;
  prefilledExamDate?: string;
  defaultStudyMode?: StudyMode;
  onClose: () => void;
  onCreateExam: (newExam: Exam) => void;
}

export const NewExamModal: React.FC<NewExamModalProps> = ({
  isOpen,
  todayDate,
  prefilledExamDate,
  defaultStudyMode = 'medicina',
  onClose,
  onCreateExam,
}) => {
  const defaultExamDate =
    prefilledExamDate && prefilledExamDate > todayDate
      ? prefilledExamDate
      : addDays(todayDate, 20);

  const [studyMode, setStudyMode] = useState<StudyMode>(defaultStudyMode);
  const [title, setTitle] = useState<string>('');
  const [professor, setProfessor] = useState<string>('');
  const [cfu, setCfu] = useState<string>('6');
  const [startDate, setStartDate] = useState<string>(todayDate);
  const [examDate, setExamDate] = useState<string>(defaultExamDate);
  const [oralExamDate, setOralExamDate] = useState<string>('');
  const [totalPages, setTotalPages] = useState<string>('250');
  const [repetitions, setRepetitions] = useState<number>(2);
  const [totalExercises, setTotalExercises] = useState<string>('60');
  const [totalPastPapers, setTotalPastPapers] = useState<string>('6');
  const [bufferDays, setBufferDays] = useState<number>(2);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (prefilledExamDate && prefilledExamDate > todayDate) {
      setExamDate(prefilledExamDate);
    }
  }, [prefilledExamDate, todayDate]);

  useEffect(() => {
    if (isOpen) {
      setStudyMode(defaultStudyMode);
      if (defaultStudyMode === 'ingegneria') {
        setTotalPages('160');
        setRepetitions(1);
      } else {
        setTotalPages('250');
        setRepetitions(2);
      }
    }
  }, [isOpen, defaultStudyMode]);

  if (!isOpen) return null;

  const isEngineering = studyMode === 'ingegneria';
  const parsedPages = Math.max(1, parseInt(totalPages, 10) || 0);
  const parsedExercises = isEngineering ? Math.max(0, parseInt(totalExercises, 10) || 0) : 0;
  const parsedPastPapers = isEngineering ? Math.max(0, parseInt(totalPastPapers, 10) || 0) : 0;
  const totalVolume = parsedPages * repetitions;
  const availableDays = Math.max(0, diffDays(startDate, examDate));
  const effectiveBuffer = availableDays > 1 ? Math.min(bufferDays, availableDays - 1) : 0;
  const activeStudyDays = Math.max(0, availableDays - effectiveBuffer);
  const estimatedDailyPages =
    activeStudyDays > 0 ? Math.ceil(totalVolume / activeStudyDays) : totalVolume;
  const estimatedDailyExercises =
    activeStudyDays > 0 && parsedExercises > 0
      ? Number((parsedExercises / activeStudyDays).toFixed(1))
      : 0;
  const oralGapDays =
    isEngineering && oralExamDate && oralExamDate > examDate
      ? diffDays(examDate, oralExamDate)
      : 0;

  const handleSwitchMode = (nextMode: StudyMode) => {
    setStudyMode(nextMode);
    if (nextMode === 'ingegneria' && repetitions > 1 && totalPages === '250') {
      setTotalPages('160');
      setRepetitions(1);
    }
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError(
        isEngineering
          ? 'Inserisci il nome dell’esame (es. Scienza delle Costruzioni, Analisi II).'
          : 'Inserisci il nome dell’esame (es. Medicina Interna, Neurologia).'
      );
      return;
    }
    if (availableDays <= 0) {
      setError(
        'La data dell’esame deve essere successiva alla data di inizio studio (il giorno d’esame è escluso dallo studio).'
      );
      return;
    }
    if (isEngineering && oralExamDate && oralExamDate <= examDate) {
      setError('La data della prova orale deve essere successiva alla data dello scritto.');
      return;
    }

    const newExam: Exam = {
      id: `exam-${Date.now()}`,
      title: title.trim(),
      professor: professor.trim() || 'Docente Titolare',
      cfu: Math.max(1, parseInt(cfu, 10) || 6),
      color: isEngineering ? 'indigo' : 'blue',
      studyMode,
      startDate,
      examDate,
      oralExamDate: isEngineering && oralExamDate ? oralExamDate : undefined,
      totalPages: parsedPages,
      repetitions,
      totalExercises: isEngineering ? parsedExercises : undefined,
      totalPastPapers: isEngineering ? parsedPastPapers : undefined,
      bufferDays,
      milestones: isEngineering ? [] : undefined,
      mockExams: isEngineering ? [] : undefined,
      dailyLogs: {},
      notes: [],
    };

    onCreateExam(newExam);
    setTitle('');
    setProfessor('');
    setOralExamDate('');
    setError(null);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-new-exam-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 shadow-xl space-y-5 my-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h2 id="modal-new-exam-title" className="text-base font-bold text-slate-900">
              Pianifica Nuovo Esame in Calendario
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Il materiale verrà suddiviso automaticamente nei giorni utili escluso il giorno dell’esame.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi finestra nuovo esame"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Selettore Metodo di Studio: Medicina vs Ingegneria */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Metodo di Studio dell’Esame
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="modal-mode-medicina"
                onClick={() => handleSwitchMode('medicina')}
                className={`p-2.5 rounded-lg border text-left transition-colors flex items-start gap-2.5 ${
                  !isEngineering
                    ? 'bg-blue-50/70 border-blue-600 text-slate-900'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Stethoscope className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold">Medicina / Teorico</div>
                  <div className="text-[11px] text-slate-500">
                    Pagine, cicli di ripetizione e richiamo orale
                  </div>
                </div>
              </button>

              <button
                type="button"
                data-testid="modal-mode-ingegneria"
                onClick={() => handleSwitchMode('ingegneria')}
                className={`p-2.5 rounded-lg border text-left transition-colors flex items-start gap-2.5 ${
                  isEngineering
                    ? 'bg-indigo-50/70 border-indigo-600 text-slate-900'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Cpu className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold">Ingegneria · Scritto/Orale</div>
                  <div className="text-[11px] text-slate-500">
                    Teoria + Esercizi + Temi d’esame + Doppia data
                  </div>
                </div>
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="new-exam-title"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Insegnamento / Nome Esame
            </label>
            <input
              id="new-exam-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                isEngineering
                  ? 'Es. Scienza delle Costruzioni, Elettrotecnica, Analisi II'
                  : 'Es. Semeiotica Medica e Metodologia Clinica'
              }
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="new-exam-prof"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Professore / Commissione
              </label>
              <input
                id="new-exam-prof"
                type="text"
                value={professor}
                onChange={(e) => setProfessor(e.target.value)}
                placeholder={isEngineering ? 'Es. Prof. Ing. R. Bellini' : 'Es. Prof. G. Martini'}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="new-exam-cfu"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Crediti (CFU)
              </label>
              <input
                id="new-exam-cfu"
                type="number"
                min={1}
                max={30}
                value={cfu}
                onChange={(e) => setCfu(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              />
            </div>
          </div>

          <div
            className={`grid grid-cols-1 gap-3 ${
              isEngineering ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
            }`}
          >
            <div>
              <label
                htmlFor="new-exam-start-date"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Data Inizio Studio
              </label>
              <input
                id="new-exam-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="new-exam-date"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {isEngineering ? 'Data Prova Scritta (Esclusa)' : 'Data dell’Esame (Esclusa)'}
              </label>
              <input
                id="new-exam-date"
                type="date"
                min={addDays(startDate, 1)}
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono font-semibold bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
              />
            </div>

            {isEngineering && (
              <div>
                <label
                  htmlFor="new-exam-oral-date"
                  className="block text-xs font-semibold text-indigo-800 mb-1"
                >
                  Data Prova Orale (Opz.)
                </label>
                <input
                  id="new-exam-oral-date"
                  type="date"
                  min={addDays(examDate, 1)}
                  value={oralExamDate}
                  onChange={(e) => setOralExamDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-indigo-50/50 border border-indigo-200 rounded-lg text-slate-900"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="new-exam-pages"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {isEngineering ? 'Pagine di Teoria / Dispense' : 'Numero di Pagine dell’Esame'}
              </label>
              <input
                id="new-exam-pages"
                type="number"
                min={1}
                max={10000}
                value={totalPages}
                onChange={(e) => setTotalPages(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isEngineering ? 'Cicli di Ripasso Teoria' : 'Quante Ripetizioni vuoi fare?'}
              </label>
              <div className="grid grid-cols-5 gap-1">
                {[1, 2, 3, 4, 5].map((rep) => (
                  <button
                    key={rep}
                    type="button"
                    onClick={() => setRepetitions(rep)}
                    className={`py-2 text-xs font-mono font-bold rounded-lg border transition-colors ${
                      repetitions === rep
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {rep}×
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Unità di misura Ingegneria: Esercizi & Temi d'esame */}
          {isEngineering && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-indigo-50/40 border border-indigo-200">
              <div>
                <label
                  htmlFor="new-exam-exercises"
                  className="block text-xs font-semibold text-indigo-950 mb-1"
                >
                  Esercizi Numerici da Svolgere
                </label>
                <input
                  id="new-exam-exercises"
                  type="number"
                  min={0}
                  max={5000}
                  value={totalExercises}
                  onChange={(e) => setTotalExercises(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono font-bold bg-white border border-indigo-200 rounded-lg text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="new-exam-past-papers"
                  className="block text-xs font-semibold text-indigo-950 mb-1"
                >
                  Temi d’Esame Completi (Simulazioni)
                </label>
                <input
                  id="new-exam-past-papers"
                  type="number"
                  min={0}
                  max={200}
                  value={totalPastPapers}
                  onChange={(e) => setTotalPastPapers(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono font-bold bg-white border border-indigo-200 rounded-lg text-slate-900"
                />
              </div>
            </div>
          )}

          {/* Selettore Giorni Cuscinetto Pre-Esame */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">
                {isEngineering
                  ? 'Giorni cuscinetto pre-scritto (solo formulario & simulazioni)'
                  : 'Giorni cuscinetto pre-esame (solo ripasso orale & schemi)'}
              </label>
              <span className="text-xs font-mono font-bold text-indigo-700">
                {bufferDays} gg
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[0, 1, 2, 3, 4].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setBufferDays(d)}
                  className={`py-1.5 text-xs font-mono font-bold rounded-lg border transition-colors ${
                    bufferDays === d
                      ? 'bg-indigo-700 text-white border-indigo-700'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {d} gg
                </button>
              ))}
            </div>
          </div>

          {/* Box Anteprima Calcolo Automatico */}
          <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-blue-900">
              <Calculator className="w-3.5 h-3.5 text-blue-700" />
              <span>Anteprima Suddivisione Automatica</span>
            </div>
            <div className="text-xs text-blue-900 font-mono tabular-nums">
              Teoria: <strong>{parsedPages} pag. × {repetitions} = {totalVolume} pag.-studio</strong>
              {isEngineering && (
                <>
                  {' '}· Esercizi: <strong>{parsedExercises}</strong> · Temi:{' '}
                  <strong>{parsedPastPapers}</strong>
                </>
              )}
            </div>
            <div className="text-xs text-blue-800 font-mono tabular-nums">
              Giorni attivi ({formatItalianDate(examDate)} escluso
              {effectiveBuffer > 0 ? ` + ${effectiveBuffer} gg cuscinetto` : ''}):{' '}
              <strong>{activeStudyDays} giorni</strong> →{' '}
              <strong className="underline">~{estimatedDailyPages} pag./g</strong>
              {isEngineering && estimatedDailyExercises > 0 && (
                <>
                  {' '}
                  + <strong className="underline">~{estimatedDailyExercises} ex./g</strong>
                </>
              )}
            </div>
            {oralGapDays > 0 && (
              <div className="text-[11px] text-indigo-800 font-mono tabular-nums">
                Finestra Scritto → Orale ({formatItalianDate(oralExamDate)}):{' '}
                <strong>{Math.max(0, oralGapDays - 1)} giorni</strong> dedicati a teoremi e dimostrazioni.
              </div>
            )}
          </div>

          {error && (
            <p role="alert" className="text-xs text-rose-600 font-medium">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              Annulla
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Salva e Calcola Piano</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
