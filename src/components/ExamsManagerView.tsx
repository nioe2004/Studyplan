import React from 'react';
import {
  Plus,
  Trash2,
  BookOpen,
  Repeat,
  Calendar,
  ArrowRight,
} from 'lucide-react';
import {
  Exam,
  ExamPlanSummary,
  formatItalianDate,
} from '../utils/studyPlanner';

interface ExamsManagerViewProps {
  todayDate: string;
  exams: Exam[];
  plans: Record<string, ExamPlanSummary>;
  onOpenNewExamModal: () => void;
  onUpdateExamField: <K extends keyof Exam>(examId: string, field: K, value: Exam[K]) => void;
  onAdjustExamPages: (examId: string, delta: number) => void;
  onDeleteExam: (examId: string) => void;
  onOpenExamNotes: (examId: string) => void;
}

export const ExamsManagerView: React.FC<ExamsManagerViewProps> = ({
  todayDate,
  exams,
  plans,
  onOpenNewExamModal,
  onUpdateExamField,
  onAdjustExamPages,
  onDeleteExam,
  onOpenExamNotes,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Configurazione Esami, Volume Pagine & Ripetizioni
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Modifica liberamente la data dell’esame, aggiungi o togli pagine al materiale di studio e imposta il numero di ripetizioni desiderate. Il piano si ricalcola istantaneamente escludendo sempre il giorno dell’appello.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewExamModal}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Nuovo Esame</span>
        </button>
      </div>

      <div className="space-y-4">
        {exams.map((exam) => {
          const plan = plans[exam.id];
          if (!plan) return null;

          return (
            <section
              key={exam.id}
              aria-label={`Configurazione esame ${exam.title}`}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-5"
            >
              {/* Header Esame */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="space-y-1 flex-1 min-w-[260px]">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{exam.professor}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{exam.cfu} CFU</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Inizio studio: <strong className="font-mono tabular-nums text-slate-800">{formatItalianDate(exam.startDate)}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Appello: <strong className="font-mono tabular-nums text-slate-900">{formatItalianDate(exam.examDate)}</strong>
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    {exam.title}
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenExamNotes(exam.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Quaderno & Note ({exam.notes.length})</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteExam(exam.id)}
                    aria-label={`Elimina esame ${exam.title}`}
                    className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Griglia Controlli Modifica Pagine, Ripetizioni, Data Esame */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* 1. Quantità di Pagine (Aggiungi / Togli Pagine) */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                      <span>Pagine del Materiale</span>
                    </span>
                    <span className="text-xs font-mono font-bold tabular-nums text-slate-900">
                      {exam.totalPages} pagine
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onAdjustExamPages(exam.id, -20)}
                      className="px-2 py-1.5 text-xs font-mono font-medium bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-700"
                    >
                      -20
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdjustExamPages(exam.id, -5)}
                      className="px-2 py-1.5 text-xs font-mono font-medium bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-700"
                    >
                      -5
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      aria-label={`Numero totale pagine per ${exam.title}`}
                      value={exam.totalPages}
                      onChange={(e) => {
                        const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                        onUpdateExamField(exam.id, 'totalPages', val);
                      }}
                      className="w-full px-2.5 py-1.5 text-center text-sm font-mono font-bold tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => onAdjustExamPages(exam.id, 5)}
                      className="px-2 py-1.5 text-xs font-mono font-medium bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-700"
                    >
                      +5
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdjustExamPages(exam.id, 20)}
                      className="px-2 py-1.5 text-xs font-mono font-medium bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-700"
                    >
                      +20
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-500">
                    Aggiungi o rimuovi dispense, sbobine o capitoli extra in qualsiasi momento.
                  </p>
                </div>

                {/* 2. Numero di Ripetizioni */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <Repeat className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Ripetizioni Programmate</span>
                    </span>
                    <span className="text-xs font-mono font-bold tabular-nums text-emerald-800">
                      Tot: {plan.totalTargetVolume} pag.-studio
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((repCount) => (
                      <button
                        key={repCount}
                        type="button"
                        onClick={() => onUpdateExamField(exam.id, 'repetitions', repCount)}
                        className={`py-1.5 text-xs font-mono font-bold rounded-lg border transition-colors ${
                          exam.repetitions === repCount
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {repCount}×
                      </button>
                    ))}
                  </div>

                  <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                    Ciclo in corso: {plan.repetitionBreakdown.currentPass}ª lettura ({plan.repetitionBreakdown.pagesInCurrentPass}/{exam.totalPages} pag.)
                  </p>
                </div>

                {/* 3. Data Esame & Finestra Giorni Utili */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-blue-600" />
                      <span>Data Esame (Esclusa dallo studio)</span>
                    </span>
                    <span className="text-xs font-mono font-bold tabular-nums text-blue-700">
                      {plan.availableActiveDaysRemaining} gg attivi
                    </span>
                  </div>

                  <input
                    type="date"
                    min={todayDate}
                    aria-label={`Data esame per ${exam.title}`}
                    value={exam.examDate}
                    onChange={(e) => {
                      if (e.target.value) {
                        onUpdateExamField(exam.id, 'examDate', e.target.value);
                      }
                    }}
                    className="w-full px-3 py-1.5 text-xs font-mono font-semibold bg-white border border-slate-300 rounded-lg text-slate-900"
                  />

                  <div className="flex items-center justify-between text-[11px] text-slate-600 font-mono tabular-nums">
                    <span>Quota oggi: <strong>{plan.currentDailyTarget} pag.</strong></span>
                    <span>Media succ.: <strong>{plan.futureDailyAverage} pag./g</strong></span>
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
