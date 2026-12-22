import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  BookOpen,
  Repeat,
  Calendar,
  ArrowRight,
  ShieldCheck,
  Layers,
  CheckCircle2,
  Circle,
  Cpu,
  Flag,
} from 'lucide-react';
import {
  Exam,
  ExamChapter,
  ExamMilestone,
  MilestoneCategory,
  StudyMode,
  ChapterDifficulty,
  ExamPlanSummary,
  WeeklyCapacityMap,
  computeChapterAllocations,
  formatItalianDate,
  addDays,
} from '../utils/studyPlanner';
import { sortExamsByPriorityAndDate } from '../utils/engineeringAdvanced';
import { WeeklyCapacityBar } from './WeeklyCapacityBar';
import { EngineeringToolkitPanel } from './EngineeringToolkitPanel';

interface ExamsManagerViewProps {
  todayDate: string;
  exams: Exam[];
  plans: Record<string, ExamPlanSummary>;
  weeklyCapacity: WeeklyCapacityMap;
  onChangeDayCapacity: (weekday: number, nextCapacity: number) => void;
  onResetWeeklyCapacity: () => void;
  onOpenNewExamModal: () => void;
  onUpdateExamField: <K extends keyof Exam>(examId: string, field: K, value: Exam[K]) => void;
  onAdjustExamPages: (examId: string, delta: number) => void;
  onAddChapter: (
    examId: string,
    chapter: Omit<ExamChapter, 'id' | 'completedPages'>
  ) => void;
  onUpdateChapter: (
    examId: string,
    chapterId: string,
    updates: Partial<ExamChapter>
  ) => void;
  onDeleteChapter: (examId: string, chapterId: string) => void;
  onAddMilestone: (
    examId: string,
    milestone: Omit<ExamMilestone, 'id' | 'completed'>
  ) => void;
  onToggleMilestone: (examId: string, milestoneId: string) => void;
  onDeleteMilestone: (examId: string, milestoneId: string) => void;
  onDeleteExam: (examId: string) => void;
  onOpenExamNotes: (examId: string) => void;
}

const DIFFICULTY_META: Record<
  ChapterDifficulty,
  { label: string; weightLabel: string; textClass: string }
> = {
  bassa: { label: 'Bassa', weightLabel: '0.75×', textClass: 'text-emerald-700' },
  media: { label: 'Media', weightLabel: '1.0×', textClass: 'text-slate-700' },
  alta: { label: 'Alta', weightLabel: '1.45×', textClass: 'text-rose-700' },
};

const MILESTONE_LABELS: Record<MilestoneCategory, string> = {
  progetto: 'Progetto',
  laboratorio: 'Laboratorio',
  esonero: 'Esonero',
  consegna: 'Consegna',
};

export const ExamsManagerView: React.FC<ExamsManagerViewProps> = ({
  todayDate,
  exams,
  plans,
  weeklyCapacity,
  onChangeDayCapacity,
  onResetWeeklyCapacity,
  onOpenNewExamModal,
  onUpdateExamField,
  onAdjustExamPages,
  onAddChapter,
  onUpdateChapter,
  onDeleteChapter,
  onAddMilestone,
  onToggleMilestone,
  onDeleteMilestone,
  onDeleteExam,
  onOpenExamNotes,
}) => {
  const [chapterDrafts, setChapterDrafts] = useState<
    Record<string, { title: string; pages: string; difficulty: ChapterDifficulty }>
  >({});
  const [milestoneDrafts, setMilestoneDrafts] = useState<
    Record<string, { title: string; dueDate: string; category: MilestoneCategory }>
  >({});

  const getDraft = (examId: string) =>
    chapterDrafts[examId] || { title: '', pages: '40', difficulty: 'media' as ChapterDifficulty };

  const setDraft = (
    examId: string,
    patch: Partial<{ title: string; pages: string; difficulty: ChapterDifficulty }>
  ) => {
    setChapterDrafts((prev) => ({
      ...prev,
      [examId]: { ...getDraft(examId), ...patch },
    }));
  };

  const getMilestoneDraft = (examId: string, fallbackDate: string) =>
    milestoneDrafts[examId] || {
      title: '',
      dueDate: fallbackDate,
      category: 'progetto' as MilestoneCategory,
    };

  const setMilestoneDraft = (
    examId: string,
    fallbackDate: string,
    patch: Partial<{ title: string; dueDate: string; category: MilestoneCategory }>
  ) => {
    setMilestoneDrafts((prev) => ({
      ...prev,
      [examId]: { ...getMilestoneDraft(examId, fallbackDate), ...patch },
    }));
  };

  const handleAddChapterSubmit = (e: React.FormEvent, examId: string) => {
    e.preventDefault();
    const draft = getDraft(examId);
    const parsedPages = Math.max(1, parseInt(draft.pages, 10) || 1);
    if (!draft.title.trim()) return;

    onAddChapter(examId, {
      title: draft.title.trim(),
      pages: parsedPages,
      difficulty: draft.difficulty,
    });

    setDraft(examId, { title: '', pages: '40', difficulty: 'media' });
  };

  const handleAddMilestoneSubmit = (
    e: React.FormEvent,
    examId: string,
    fallbackDate: string
  ) => {
    e.preventDefault();
    const draft = getMilestoneDraft(examId, fallbackDate);
    if (!draft.title.trim() || !draft.dueDate) return;

    onAddMilestone(examId, {
      title: draft.title.trim(),
      dueDate: draft.dueDate,
      category: draft.category,
    });

    setMilestoneDraft(examId, fallbackDate, { title: '' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Configurazione Esami, Capitoli Pesati & Ritmo Settimanale
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Modifica pagine, ripetizioni, giorni cuscinetto e suddividi ogni esame in capitoli con peso di difficoltà (bassa/media/alta) per distribuire più tempo alle parti clinicamente dense.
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

      {/* Ritmo Settimanale: Tirocinio / Lezioni / Giorni Fissi di Riposo */}
      <WeeklyCapacityBar
        weeklyCapacity={weeklyCapacity}
        onChangeDayCapacity={onChangeDayCapacity}
        onResetAll={onResetWeeklyCapacity}
      />

      <div className="space-y-5">
        {sortExamsByPriorityAndDate(exams, true).map((exam) => {
          const plan = plans[exam.id];
          if (!plan) return null;

          const chapters = exam.chapters || [];
          const allocations = computeChapterAllocations(exam, plan);
          const chaptersTotalPages = chapters.reduce((s, c) => s + (c.pages || 0), 0);
          const draft = getDraft(exam.id);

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
                      Inizio studio:{' '}
                      <strong className="font-mono tabular-nums text-slate-800">
                        {formatItalianDate(exam.startDate)}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Appello:{' '}
                      <strong className="font-mono tabular-nums text-slate-900">
                        {formatItalianDate(exam.examDate)}
                      </strong>
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{exam.title}</h3>
                  {exam.isBlockingPrerequisite && (
                    <div className="text-xs font-semibold text-amber-800">
                      Esame Propedeutico Bloccante
                      {exam.unlocksExams ? ` · Sblocca: ${exam.unlocksExams}` : ''}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Switcher Metodo di Studio */}
                  <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                    {(['medicina', 'ingegneria'] as StudyMode[]).map((mode) => {
                      const activeMode: StudyMode =
                        exam.studyMode || (plan.engineeringSummary ? 'ingegneria' : 'medicina');
                      const isSelected = activeMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => onUpdateExamField(exam.id, 'studyMode', mode)}
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                            isSelected
                              ? mode === 'ingegneria'
                                ? 'bg-indigo-700 text-white'
                                : 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {mode === 'ingegneria' ? 'Ingegneria' : 'Medicina / Teoria'}
                        </button>
                      );
                    })}
                  </div>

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

              {/* Griglia Controlli Modifica Pagine, Ripetizioni, Cuscinetto e Data Esame */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1. Quantità di Pagine */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                      <span>Pagine del Materiale</span>
                    </span>
                    <span className="text-xs font-mono font-bold tabular-nums text-slate-900">
                      {exam.totalPages} pag.
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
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
                      className="w-full px-2 py-1.5 text-center text-sm font-mono font-bold tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900"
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
                      <span>Ripetizioni</span>
                    </span>
                    <span className="text-xs font-mono font-bold tabular-nums text-emerald-800">
                      Tot: {plan.totalTargetVolume}p
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-1">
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
                    Ciclo in corso: {plan.repetitionBreakdown.currentPass}ª lettura (
                    {plan.repetitionBreakdown.pagesInCurrentPass}/{exam.totalPages}p)
                  </p>
                </div>

                {/* 3. Giorni Cuscinetto Pre-Esame */}
                <div className="p-4 rounded-xl bg-indigo-50/50 border border-indigo-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-indigo-950 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-indigo-700" />
                      <span>Cuscinetto Ripasso</span>
                    </span>
                    <span className="text-xs font-mono font-bold tabular-nums text-indigo-800">
                      {exam.bufferDays ?? 0} gg
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-1">
                    {[0, 1, 2, 3, 4].map((days) => (
                      <button
                        key={days}
                        type="button"
                        aria-label={`Imposta ${days} giorni cuscinetto pre-esame per ${exam.title}`}
                        onClick={() => onUpdateExamField(exam.id, 'bufferDays', days)}
                        className={`py-1.5 text-xs font-mono font-bold rounded-lg border transition-colors ${
                          (exam.bufferDays ?? 0) === days
                            ? 'bg-indigo-700 text-white border-indigo-700'
                            : 'bg-white text-slate-700 border-indigo-200 hover:bg-indigo-50'
                        }`}
                      >
                        {days}g
                      </button>
                    ))}
                  </div>

                  <p className="text-[11px] text-indigo-900/80">
                    Ultimi giorni prima dell’appello dedicati solo a ripasso orale e schemi (0 pag. nuove).
                  </p>
                </div>

                {/* 4. Data Esame & Finestra Giorni Utili */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-blue-600" />
                      <span>Data Esame</span>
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
                    <span>
                      Oggi: <strong>{plan.currentDailyTarget}p</strong>
                    </span>
                    <span>
                      Media: <strong>{plan.futureDailyAverage}p/g</strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* Impostazioni Ingegneria: Esercizi, Temi d'Esame, Doppia Data Orale & Milestone */}
              {(exam.studyMode === 'ingegneria' || plan.engineeringSummary) && (() => {
                const milestones = [...(exam.milestones || [])].sort((a, b) =>
                  a.dueDate.localeCompare(b.dueDate)
                );
                const defaultMsDate = addDays(todayDate, 7);
                const msDraft = getMilestoneDraft(exam.id, defaultMsDate);

                return (
                  <div
                    data-testid={`exam-engineering-config-${exam.id}`}
                    className="pt-4 border-t border-indigo-100 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                        <Cpu className="w-3.5 h-3.5 text-indigo-600" />
                        <span>
                          Configurazione Ingegneria · Esercizi, Temi d’Esame & Doppia Data Scritto/Orale
                        </span>
                      </span>
                      {plan.engineeringSummary && (
                        <span className="text-[11px] font-mono tabular-nums text-indigo-700">
                          {plan.engineeringSummary.phaseFocusLabel}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Esercizi totali */}
                      <div className="p-3.5 rounded-xl bg-indigo-50/40 border border-indigo-200 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <label
                            htmlFor={`eng-ex-total-${exam.id}`}
                            className="font-semibold text-indigo-950"
                          >
                            Esercizi Numerici Totali
                          </label>
                          <span className="font-mono tabular-nums text-indigo-800">
                            Fatti: {plan.engineeringSummary?.completedExercises ?? 0}
                          </span>
                        </div>
                        <input
                          id={`eng-ex-total-${exam.id}`}
                          type="number"
                          min={0}
                          max={5000}
                          value={exam.totalExercises ?? 0}
                          onChange={(e) =>
                            onUpdateExamField(
                              exam.id,
                              'totalExercises',
                              Math.max(0, parseInt(e.target.value, 10) || 0)
                            )
                          }
                          className="w-full px-3 py-1.5 text-xs font-mono font-bold bg-white border border-indigo-200 rounded-lg text-slate-900"
                        />
                      </div>

                      {/* Temi d'esame totali */}
                      <div className="p-3.5 rounded-xl bg-indigo-50/40 border border-indigo-200 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <label
                            htmlFor={`eng-papers-total-${exam.id}`}
                            className="font-semibold text-indigo-950"
                          >
                            Temi d’Esame Completi
                          </label>
                          <span className="font-mono tabular-nums text-indigo-800">
                            Svolti: {plan.engineeringSummary?.completedPastPapers ?? 0}
                          </span>
                        </div>
                        <input
                          id={`eng-papers-total-${exam.id}`}
                          type="number"
                          min={0}
                          max={200}
                          value={exam.totalPastPapers ?? 0}
                          onChange={(e) =>
                            onUpdateExamField(
                              exam.id,
                              'totalPastPapers',
                              Math.max(0, parseInt(e.target.value, 10) || 0)
                            )
                          }
                          className="w-full px-3 py-1.5 text-xs font-mono font-bold bg-white border border-indigo-200 rounded-lg text-slate-900"
                        />
                      </div>

                      {/* Doppia Data: Prova Orale */}
                      <div className="p-3.5 rounded-xl bg-indigo-50/40 border border-indigo-200 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <label
                            htmlFor={`eng-oral-date-${exam.id}`}
                            className="font-semibold text-indigo-950"
                          >
                            Data Prova Orale (Opz.)
                          </label>
                          {exam.oralExamDate && (
                            <button
                              type="button"
                              onClick={() => onUpdateExamField(exam.id, 'oralExamDate', undefined)}
                              className="text-[11px] text-slate-500 hover:text-rose-600"
                            >
                              Rimuovi
                            </button>
                          )}
                        </div>
                        <input
                          id={`eng-oral-date-${exam.id}`}
                          type="date"
                          min={addDays(exam.examDate, 1)}
                          value={exam.oralExamDate || ''}
                          onChange={(e) =>
                            onUpdateExamField(
                              exam.id,
                              'oralExamDate',
                              e.target.value || undefined
                            )
                          }
                          className="w-full px-3 py-1.5 text-xs font-mono font-semibold bg-white border border-indigo-200 rounded-lg text-slate-900"
                        />
                      </div>
                    </div>

                    {/* Propedeuticità & Priorità Bloccante */}
                    <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-200 flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-950 cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={Boolean(exam.isBlockingPrerequisite)}
                          onChange={(e) =>
                            onUpdateExamField(
                              exam.id,
                              'isBlockingPrerequisite',
                              e.target.checked
                            )
                          }
                          className="rounded border-amber-400 text-amber-700 focus:ring-amber-600"
                        />
                        <span>Esame Propedeutico / Bloccante</span>
                      </label>
                      <input
                        type="text"
                        value={exam.unlocksExams || ''}
                        onChange={(e) =>
                          onUpdateExamField(exam.id, 'unlocksExams', e.target.value)
                        }
                        placeholder="Esami sbloccati (es. Tecnica delle Costruzioni, Progettazione...)"
                        aria-label={`Esami sbloccati da ${exam.title}`}
                        className="flex-1 min-w-[220px] px-3 py-1.5 text-xs bg-white border border-amber-200 rounded-lg text-slate-900"
                      />
                    </div>

                    {/* Strumenti Avanzati Ingegneria: Matrice Tipologie & Budget Tempo, Parziali & Media Target, Dimostrazioni Orale */}
                    <EngineeringToolkitPanel
                      exam={exam}
                      todayDate={todayDate}
                      onUpdateExamField={onUpdateExamField}
                    />

                    {/* Milestone di Progetto, Laboratorio & Consegne */}
                    <div
                      data-testid={`exam-milestones-section-${exam.id}`}
                      className="p-4 rounded-xl bg-teal-50/40 border border-teal-200 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-teal-950 flex items-center gap-1.5">
                          <Flag className="w-3.5 h-3.5 text-teal-700" />
                          <span>
                            Milestone di Progetto, Laboratorio & Consegne ({milestones.length})
                          </span>
                        </span>
                        <span className="font-mono tabular-nums text-teal-800">
                          Completate: {milestones.filter((m) => m.completed).length}/
                          {milestones.length}
                        </span>
                      </div>

                      {milestones.length > 0 && (
                        <div className="space-y-1.5">
                          {milestones.map((ms) => (
                            <div
                              key={ms.id}
                              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-white border border-teal-100 rounded-lg text-xs"
                            >
                              <button
                                type="button"
                                onClick={() => onToggleMilestone(exam.id, ms.id)}
                                className="flex items-center gap-2 text-left flex-1 min-w-[200px]"
                              >
                                {ms.completed ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                ) : (
                                  <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                                )}
                                <span
                                  className={
                                    ms.completed
                                      ? 'line-through text-slate-400 font-medium'
                                      : 'text-slate-900 font-semibold'
                                  }
                                >
                                  {ms.title}
                                </span>
                              </button>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-[11px] font-semibold text-teal-800">
                                  {MILESTONE_LABELS[ms.category]}
                                </span>
                                <span aria-hidden="true" className="text-slate-300">·</span>
                                <span className="font-mono tabular-nums text-[11px] text-slate-600">
                                  {formatItalianDate(ms.dueDate)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onDeleteMilestone(exam.id, ms.id)}
                                  aria-label={`Elimina milestone ${ms.title}`}
                                  className="p-1 text-slate-400 hover:text-rose-600 rounded"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <form
                        onSubmit={(e) => handleAddMilestoneSubmit(e, exam.id, defaultMsDate)}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center pt-1"
                      >
                        <input
                          type="text"
                          value={msDraft.title}
                          onChange={(e) =>
                            setMilestoneDraft(exam.id, defaultMsDate, {
                              title: e.target.value,
                            })
                          }
                          placeholder="Nuova milestone (es. Consegna Relazione FEM, Lab Simulink...)"
                          aria-label={`Titolo nuova milestone per ${exam.title}`}
                          className="sm:col-span-5 px-3 py-1.5 text-xs bg-white border border-teal-200 rounded-lg text-slate-900"
                        />
                        <input
                          type="date"
                          value={msDraft.dueDate}
                          onChange={(e) =>
                            setMilestoneDraft(exam.id, defaultMsDate, {
                              dueDate: e.target.value,
                            })
                          }
                          aria-label={`Data scadenza milestone per ${exam.title}`}
                          className="sm:col-span-3 px-2.5 py-1.5 text-xs font-mono bg-white border border-teal-200 rounded-lg text-slate-900"
                        />
                        <select
                          value={msDraft.category}
                          onChange={(e) =>
                            setMilestoneDraft(exam.id, defaultMsDate, {
                              category: e.target.value as MilestoneCategory,
                            })
                          }
                          aria-label={`Categoria milestone per ${exam.title}`}
                          className="sm:col-span-2 px-2 py-1.5 text-xs font-medium bg-white border border-teal-200 rounded-lg text-slate-900"
                        >
                          <option value="progetto">Progetto</option>
                          <option value="laboratorio">Laboratorio</option>
                          <option value="esonero">Esonero</option>
                          <option value="consegna">Consegna</option>
                        </select>
                        <button
                          type="submit"
                          data-testid={`add-milestone-btn-${exam.id}`}
                          className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Milestone</span>
                        </button>
                      </form>
                    </div>
                  </div>
                );
              })()}

              {/* Suddivisione per Capitoli / Moduli con Peso di Difficoltà */}
              <div
                data-testid={`exam-chapters-section-${exam.id}`}
                className="pt-4 border-t border-slate-100 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-blue-600" />
                      <span>Capitoli / Moduli con Peso di Difficoltà ({chapters.length})</span>
                    </span>
                    {chapters.length > 0 && (
                      <>
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        <span className="font-mono tabular-nums text-slate-600">
                          Somma capitoli: <strong>{chaptersTotalPages} pag.</strong>
                        </span>
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        <span className="font-mono tabular-nums text-slate-700">
                          Densità media residua: <strong>{plan.difficultyMultiplier}×</strong>
                        </span>
                      </>
                    )}
                  </div>

                  {chapters.length > 0 && chaptersTotalPages !== exam.totalPages && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateExamField(exam.id, 'totalPages', chaptersTotalPages)
                      }
                      className="px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      Allinea pagine esame a {chaptersTotalPages}p
                    </button>
                  )}
                </div>

                {allocations.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 bg-slate-50">
                          <th className="py-2 px-3 font-semibold">Capitolo / Modulo</th>
                          <th className="py-2 px-3 font-semibold text-right">Pagine</th>
                          <th className="py-2 px-3 font-semibold">Difficoltà (Peso)</th>
                          <th className="py-2 px-3 font-semibold text-right">
                            Tempo Consigliato
                          </th>
                          <th className="py-2 px-3 font-semibold text-right">Stato</th>
                          <th className="py-2 px-2 font-semibold text-right"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {allocations.map((alloc) => {
                          const ch = alloc.chapter;
                          const isDone = ch.completedPages >= ch.pages;
                          const diffMeta = DIFFICULTY_META[ch.difficulty];

                          return (
                            <tr key={ch.id} className="hover:bg-slate-50/70">
                              <td className="py-2 px-3 font-medium text-slate-900">
                                {ch.title}
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                                {ch.pages} pag.
                              </td>
                              <td className="py-2 px-3">
                                <select
                                  aria-label={`Difficoltà capitolo ${ch.title}`}
                                  value={ch.difficulty}
                                  onChange={(e) =>
                                    onUpdateChapter(exam.id, ch.id, {
                                      difficulty: e.target.value as ChapterDifficulty,
                                    })
                                  }
                                  className={`px-2 py-1 text-xs font-semibold bg-white border border-slate-200 rounded-md ${diffMeta.textClass}`}
                                >
                                  <option value="bassa">Bassa (0.75×)</option>
                                  <option value="media">Media (1.0×)</option>
                                  <option value="alta">Alta (1.45×)</option>
                                </select>
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                                <strong>~{alloc.recommendedDays} gg</strong> ·{' '}
                                {alloc.recommendedPagesPerDay} pag./g
                              </td>
                              <td className="py-2 px-3 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateChapter(exam.id, ch.id, {
                                      completedPages: isDone ? 0 : ch.pages,
                                    })
                                  }
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold transition-colors ${
                                    isDone
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                  }`}
                                >
                                  {isDone ? (
                                    <>
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                      <span>Completato</span>
                                    </>
                                  ) : (
                                    <>
                                      <Circle className="w-3 h-3 text-slate-400" />
                                      <span>
                                        {ch.completedPages}/{ch.pages}p
                                      </span>
                                    </>
                                  )}
                                </button>
                              </td>
                              <td className="py-2 px-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => onDeleteChapter(exam.id, ch.id)}
                                  aria-label={`Elimina capitolo ${ch.title}`}
                                  className="p-1 text-slate-400 hover:text-rose-600 rounded"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Form rapido Aggiungi Capitolo */}
                <form
                  onSubmit={(e) => handleAddChapterSubmit(e, exam.id)}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1 items-center"
                >
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => setDraft(exam.id, { title: e.target.value })}
                    placeholder="Nuovo capitolo (es. Nefrologia clinica e insufficienza renale acuta)"
                    aria-label={`Titolo nuovo capitolo per ${exam.title}`}
                    className="sm:col-span-6 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={draft.pages}
                    onChange={(e) => setDraft(exam.id, { pages: e.target.value })}
                    aria-label={`Pagine nuovo capitolo per ${exam.title}`}
                    className="sm:col-span-2 px-2.5 py-1.5 text-xs font-mono text-center bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                  />
                  <select
                    value={draft.difficulty}
                    onChange={(e) =>
                      setDraft(exam.id, {
                        difficulty: e.target.value as ChapterDifficulty,
                      })
                    }
                    aria-label={`Difficoltà nuovo capitolo per ${exam.title}`}
                    className="sm:col-span-2 px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                  >
                    <option value="bassa">Bassa (0.75×)</option>
                    <option value="media">Media (1.0×)</option>
                    <option value="alta">Alta (1.45×)</option>
                  </select>
                  <button
                    type="submit"
                    className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Capitolo</span>
                  </button>
                </form>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
