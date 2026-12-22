import React, { useState } from 'react';
import {
  Eye,
  RotateCcw,
  CheckCircle2,
  Clock,
  Brain,
  Quote,
} from 'lucide-react';
import {
  Exam,
  ExamTopicNote,
  formatItalianDate,
} from '../utils/studyPlanner';
import {
  RecallRating,
  getDueReviewItems,
} from '../utils/studyInsights';

interface OralRecallSimulatorProps {
  todayDate: string;
  exam: Exam;
  allExams: Exam[];
  onRateNote: (examId: string, noteId: string, rating: RecallRating) => void;
}

const CATEGORY_LABEL: Record<ExamTopicNote['category'], string> = {
  review: 'Argomento da Rivedere di Più',
  new_topic: 'Argomento Nuovo',
  professor_note: 'Indicazione Verbatim del Professore',
  formula_theorem: 'Formulario, Teorema & Ipotesi di Validità',
  error_log: 'Registro Errori Ricorrenti negli Esercizi',
};

export const OralRecallSimulator: React.FC<OralRecallSimulatorProps> = ({
  todayDate,
  exam,
  allExams,
  onRateNote,
}) => {
  const [scope, setScope] = useState<'exam_due' | 'exam_all' | 'all_due'>('exam_due');
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isAnswerRevealed, setIsAnswerRevealed] = useState<boolean>(false);
  const [sessionReviewedCount, setSessionReviewedCount] = useState<number>(0);

  const dueThisExam = getDueReviewItems([exam], todayDate);
  const dueAllExams = getDueReviewItems(allExams, todayDate);
  const allNotesThisExam = exam.notes.map((note) => ({
    examId: exam.id,
    examTitle: exam.title,
    professor: exam.professor,
    examDate: exam.examDate,
    note,
    isOverdue: Boolean(note.nextReviewDate && note.nextReviewDate < todayDate),
  }));

  const activeDeck =
    scope === 'exam_due'
      ? dueThisExam
      : scope === 'all_due'
      ? dueAllExams
      : allNotesThisExam;

  const safeIndex = activeDeck.length > 0 ? currentIndex % activeDeck.length : 0;
  const activeItem = activeDeck[safeIndex] || null;

  const handleRate = (rating: RecallRating) => {
    if (!activeItem) return;
    onRateNote(activeItem.examId, activeItem.note.id, rating);
    setSessionReviewedCount((c) => c + 1);
    setIsAnswerRevealed(false);
    if (scope === 'exam_all') {
      setCurrentIndex((idx) => (idx + 1) % Math.max(1, activeDeck.length));
    } else {
      setCurrentIndex(0);
    }
  };

  return (
    <section
      aria-label="Simulatore Esame Orale e Ripasso Spaziato"
      className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
    >
      {/* Intestazione e Selettore Mazzo */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Brain className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Simulatore Esame Orale (Active Recall & Ripasso Spaziato)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Esponi l’argomento a voce alta prima di rivelare i dettagli clinici e le citazioni del professore, poi valuta la tua sicurezza per programmare il prossimo richiamo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setScope('exam_due');
              setCurrentIndex(0);
              setIsAnswerRevealed(false);
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              scope === 'exam_due'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            In scadenza qui ({dueThisExam.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('all_due');
              setCurrentIndex(0);
              setIsAnswerRevealed(false);
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              scope === 'all_due'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tutti gli esami ({dueAllExams.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('exam_all');
              setCurrentIndex(0);
              setIsAnswerRevealed(false);
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              scope === 'exam_all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Ripasso libero ({allNotesThisExam.length})
          </button>
        </div>
      </div>

      {/* Carta Interrogazione Orale */}
      {!activeItem ? (
        <div className="py-10 text-center space-y-3">
          <CheckCircle2 className="w-9 h-9 text-emerald-600 mx-auto" />
          <h4 className="text-base font-bold text-slate-900">
            Nessun argomento in scadenza per oggi!
          </h4>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            {sessionReviewedCount > 0
              ? `Ottimo lavoro: hai completato ${sessionReviewedCount} richiami in questa sessione. I prossimi ripassi sono stati programmati automaticamente.`
              : 'Tutti gli argomenti di questo esame sono già ripassati o programmati nei prossimi giorni.'}
          </p>
          {allNotesThisExam.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setScope('exam_all');
                setCurrentIndex(0);
                setIsAnswerRevealed(false);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Esercitati comunque su tutto il Quaderno</span>
            </button>
          )}
        </div>
      ) : (
        <div className="max-w-3xl mx-auto space-y-5">
          {/* Barra Stato Mazzo */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 font-mono tabular-nums">
            <span>
              Scheda {safeIndex + 1} di {activeDeck.length} · Esame:{' '}
              <strong className="font-sans text-slate-800">{activeItem.examTitle}</strong>
            </span>
            <span>
              Ripassati in questa sessione: <strong className="text-blue-700">{sessionReviewedCount}</strong>
            </span>
          </div>

          {/* Domanda / Argomento da Esporre */}
          <div
            data-testid="oral-recall-card"
            className="p-6 rounded-xl bg-slate-50 border border-slate-200 space-y-4"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-blue-700">
                {CATEGORY_LABEL[activeItem.note.category]}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Priorità: <strong className="text-slate-800 capitalize">{activeItem.note.priority}</strong>
              </span>
              {activeItem.note.pageReference && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-700">
                    {activeItem.note.pageReference}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{activeItem.professor}</span>
              {activeItem.note.reviewCount ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {activeItem.note.reviewCount} ripassi svolti
                  </span>
                </>
              ) : null}
            </div>

            <h4 className="text-lg font-bold text-slate-900 leading-snug">
              {activeItem.note.title}
            </h4>

            {!isAnswerRevealed ? (
              <div className="pt-3 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-500">
                  Prova a formulare oralmente la risposta completa con terminologia medica esatta, poi verifica i tuoi appunti.
                </p>
                <button
                  type="button"
                  onClick={() => setIsAnswerRevealed(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Eye className="w-4 h-4" />
                  <span>Mostra Dettagli & Note Verbatim</span>
                </button>
              </div>
            ) : (
              <div className="pt-4 border-t border-slate-200 space-y-5">
                <div className="p-4 rounded-lg bg-white border border-slate-200 space-y-2">
                  {activeItem.note.category === 'professor_note' && (
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <Quote className="w-3.5 h-3.5 shrink-0" />
                      <span>Citazione Fedele del Docente</span>
                    </div>
                  )}
                  <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                    {activeItem.note.content}
                  </p>
                  {activeItem.note.nextReviewDate && (
                    <div className="pt-2 text-[11px] text-slate-500 font-mono tabular-nums flex items-center gap-1.5">
                      <Clock className="w-3 h-3" />
                      <span>
                        Scadenza ripasso attuale: {formatItalianDate(activeItem.note.nextReviewDate)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-700">
                    Come è andata l’esposizione orale? (Aggiorna il calendario di Ripasso Spaziato)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleRate('again')}
                      className="px-4 py-2.5 text-xs font-semibold text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors text-center"
                    >
                      Da rivedere (Domani · +1g)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRate('partial')}
                      className="px-4 py-2.5 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors text-center"
                    >
                      Parziale (Tra 3 giorni · +3g)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRate('mastered')}
                      className="px-4 py-2.5 text-xs font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors text-center"
                    >
                      Padroneggiato (+
                      {activeItem.note.reviewCount &&
                      activeItem.note.reviewCount >= 1 &&
                      activeItem.note.confidence === 'alta'
                        ? '14'
                        : '7'}{' '}
                      giorni)
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
