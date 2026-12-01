import React, { useState, useEffect } from 'react';
import { X, Plus, Calculator } from 'lucide-react';
import {
  Exam,
  addDays,
  diffDays,
  formatItalianDate,
} from '../utils/studyPlanner';

interface NewExamModalProps {
  isOpen: boolean;
  todayDate: string;
  prefilledExamDate?: string;
  onClose: () => void;
  onCreateExam: (newExam: Exam) => void;
}

export const NewExamModal: React.FC<NewExamModalProps> = ({
  isOpen,
  todayDate,
  prefilledExamDate,
  onClose,
  onCreateExam,
}) => {
  const defaultExamDate = prefilledExamDate && prefilledExamDate > todayDate
    ? prefilledExamDate
    : addDays(todayDate, 20);

  const [title, setTitle] = useState<string>('');
  const [professor, setProfessor] = useState<string>('');
  const [cfu, setCfu] = useState<string>('6');
  const [startDate, setStartDate] = useState<string>(todayDate);
  const [examDate, setExamDate] = useState<string>(defaultExamDate);
  const [totalPages, setTotalPages] = useState<string>('250');
  const [repetitions, setRepetitions] = useState<number>(2);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (prefilledExamDate && prefilledExamDate > todayDate) {
      setExamDate(prefilledExamDate);
    }
  }, [prefilledExamDate, todayDate]);

  if (!isOpen) return null;

  const parsedPages = Math.max(1, parseInt(totalPages, 10) || 0);
  const totalVolume = parsedPages * repetitions;
  const availableDays = Math.max(0, diffDays(startDate, examDate));
  const estimatedDailyPages =
    availableDays > 0 ? Math.ceil(totalVolume / availableDays) : totalVolume;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Inserisci il nome dell’esame (es. Medicina Interna, Neurologia).');
      return;
    }
    if (availableDays <= 0) {
      setError(
        'La data dell’esame deve essere successiva alla data di inizio studio (il giorno d’esame è escluso dallo studio).'
      );
      return;
    }

    const newExam: Exam = {
      id: `exam-${Date.now()}`,
      title: title.trim(),
      professor: professor.trim() || 'Docente Titolare',
      cfu: Math.max(1, parseInt(cfu, 10) || 6),
      color: 'blue',
      startDate,
      examDate,
      totalPages: parsedPages,
      repetitions,
      dailyLogs: {},
      notes: [],
    };

    onCreateExam(newExam);
    setTitle('');
    setProfessor('');
    setError(null);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-new-exam-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 shadow-xl space-y-5">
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
              placeholder="Es. Semeiotica Medica e Metodologia Clinica"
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
                placeholder="Es. Prof. G. Martini"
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                Data dell’Esame (Esclusa dallo studio)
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="new-exam-pages"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Numero di Pagine dell’Esame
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
                Quante Ripetizioni vuoi fare?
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

          {/* Box Anteprima Calcolo Automatico */}
          <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-blue-900">
              <Calculator className="w-3.5 h-3.5 text-blue-700" />
              <span>Anteprima Suddivisione Automatica</span>
            </div>
            <div className="text-xs text-blue-900 font-mono tabular-nums">
              Volume totale: <strong>{parsedPages} pag. × {repetitions} ripetizioni = {totalVolume} pag.-studio</strong>
            </div>
            <div className="text-xs text-blue-800 font-mono tabular-nums">
              Giorni utili prima dell’appello ({formatItalianDate(examDate)} escluso):{' '}
              <strong>{availableDays} giorni</strong> → Quota automatica:{' '}
              <strong className="underline">~{estimatedDailyPages} pagine/giorno</strong>
            </div>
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
