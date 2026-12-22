import React from 'react';
import {
  CheckCircle2,
  SlidersHorizontal,
  BookOpen,
  RotateCcw,
  CalendarOff,
  ArrowRight,
  Plus,
  Minus,
  AlertTriangle,
  Brain,
  ShieldCheck,
  Cpu,
  FileSpreadsheet,
  Flag,
} from 'lucide-react';
import {
  Exam,
  ExamPlanSummary,
  MockWrittenExam,
  formatItalianDate,
} from '../utils/studyPlanner';
import { RealPaceForecastSummary } from '../utils/studyInsights';
import {
  computeWrittenTimeBudget,
  computeWeightedGradeForecast,
  computeProofsOralPlan,
  sortExamsByPriorityAndDate,
} from '../utils/engineeringAdvanced';
import { StudyTimerPanel } from './StudyTimerPanel';

interface DailyOverviewViewProps {
  todayDate: string;
  exams: Exam[];
  plans: Record<string, ExamPlanSummary>;
  paceForecast: RealPaceForecastSummary;
  dueReviewCount: number;
  selectedTimerExamId: string;
  onSelectTimerExam: (examId: string) => void;
  onUpdateDailyPages: (examId: string, date: string, pagesCompleted: number, confirmed?: boolean) => void;
  onUpdateDailyEngineeringProgress: (
    examId: string,
    date: string,
    updates: { exercisesCompleted?: number; pastPapersCompleted?: number }
  ) => void;
  onToggleSkipDay: (examId: string, date: string) => void;
  onAdjustExamPages: (examId: string, delta: number) => void;
  onAdjustExamRepetitions: (examId: string, delta: number) => void;
  onLogStudySession: (
    examId: string,
    minutes: number,
    pagesRead: number,
    topicsStudied: string,
    modeLabel: string,
    extra?: { exercisesCompleted?: number; mockScore?: number }
  ) => void;
  onLogMockWrittenExam: (examId: string, mock: Omit<MockWrittenExam, 'id'>) => void;
  onOpenExamNotes: (examId: string) => void;
  onOpenOralSimulator: () => void;
  onOpenNewExamModal: () => void;
}

export const DailyOverviewView: React.FC<DailyOverviewViewProps> = ({
  todayDate,
  exams,
  plans,
  paceForecast,
  dueReviewCount,
  selectedTimerExamId,
  onSelectTimerExam,
  onUpdateDailyPages,
  onUpdateDailyEngineeringProgress,
  onToggleSkipDay,
  onAdjustExamPages,
  onAdjustExamRepetitions,
  onLogStudySession,
  onLogMockWrittenExam,
  onOpenExamNotes,
  onOpenOralSimulator,
  onOpenNewExamModal,
}) => {
  // Calcoli aggregati per la giornata di oggi
  let totalPlannedToday = 0;
  let totalCompletedToday = 0;
  let totalPlannedExToday = 0;
  let totalCompletedExToday = 0;
  let totalMinutesToday = 0;
  let totalGlobalTarget = 0;
  let totalGlobalCompleted = 0;
  let totalSkippedDaysAllExams = 0;

  exams.forEach((exam) => {
    const plan = plans[exam.id];
    if (!plan) return;
    totalGlobalTarget += plan.totalTargetVolume;
    totalGlobalCompleted += plan.totalCompletedVolume;
    totalSkippedDaysAllExams += plan.skippedDaysCount;

    if (plan.todaySlot && !plan.todaySlot.isExamDay) {
      totalPlannedToday += plan.todaySlot.plannedPages;
      totalCompletedToday += plan.todaySlot.pagesCompleted;
      totalPlannedExToday += plan.todaySlot.plannedExercises;
      totalCompletedExToday += plan.todaySlot.exercisesCompleted;
      totalMinutesToday += plan.todaySlot.studyMinutes;
    }
  });

  const dailyPercentage =
    totalPlannedToday > 0
      ? Math.min(100, Math.round((totalCompletedToday / totalPlannedToday) * 100))
      : totalCompletedToday > 0
      ? 100
      : 0;

  const globalPercentage =
    totalGlobalTarget > 0
      ? Math.min(100, Math.round((totalGlobalCompleted / totalGlobalTarget) * 100))
      : 0;

  const sortedExams = sortExamsByPriorityAndDate(exams, true);
  const chronologicalExams = [...exams].sort((a, b) => a.examDate.localeCompare(b.examDate));
  const nextExam = chronologicalExams.find((e) => e.examDate >= todayDate) || chronologicalExams[0];
  const nextExamPlan = nextExam ? plans[nextExam.id] : null;

  return (
    <div className="space-y-6">
      {/* Fascia Metriche Sintetiche (KPI Strip) */}
      <section
        aria-label="Riepilogo progresso giornaliero e globale"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Progresso Giornaliero ({formatItalianDate(todayDate)})
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span
              data-testid="daily-total-progress"
              className="text-2xl font-bold font-mono tabular-nums text-slate-900"
            >
              {totalCompletedToday} / {totalPlannedToday} pag.
            </span>
            <span className="text-xs font-mono font-semibold tabular-nums text-blue-600">
              {dailyPercentage}%
            </span>
          </div>
          <div className="mt-2.5 w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div
              className="bg-blue-600 h-full transition-transform duration-150 origin-left"
              style={{ transform: `scaleX(${dailyPercentage / 100})` }}
            />
          </div>
          <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            {totalPlannedExToday > 0 || totalCompletedExToday > 0
              ? `Esercizi oggi: ${totalCompletedExToday}/${totalPlannedExToday} · ~${paceForecast.totalEstimatedHoursToday}h`
              : paceForecast.totalEstimatedHoursToday > 0
              ? `~${paceForecast.totalEstimatedHoursToday}h rimaste oggi al ritmo reale`
              : totalPlannedToday > 0
              ? 'Obiettivo pagine di oggi completato'
              : 'Nessuna pagina nuova pianificata oggi'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Volume Totale (Pagine × Ripetizioni)
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {totalGlobalCompleted} / {totalGlobalTarget}
            </span>
            <span className="text-xs font-mono font-semibold tabular-nums text-emerald-700">
              {globalPercentage}%
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Su {exams.length} esami in programma
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Prossimo Appello in Calendario
          </div>
          {nextExam && nextExamPlan ? (
            <>
              <div className="mt-1.5 text-base font-bold text-slate-900 truncate">
                {nextExam.title}
              </div>
              <div className="mt-1 text-xs text-slate-600 font-mono tabular-nums">
                {formatItalianDate(nextExam.examDate)} · {nextExamPlan.daysUntilExam} gg utili
              </div>
            </>
          ) : (
            <div className="mt-2 text-xs text-slate-400">Nessun esame pianificato</div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Tempo Studiato Oggi & Rimodulazioni
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {totalMinutesToday} min
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-600">
              {totalSkippedDaysAllExams} gg rimodulati
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Giorno d’esame sempre escluso dal carico
          </div>
        </div>
      </section>

      {/* Striscia Intelligente: Ripasso Spaziato di Oggi + Avviso Sovrapposizioni */}
      {(dueReviewCount > 0 || paceForecast.overloadDays.length > 0) && (
        <section
          aria-label="Suggerimenti operativi di studio"
          className={`grid grid-cols-1 gap-4 ${
            dueReviewCount > 0 && paceForecast.overloadDays.length > 0
              ? 'md:grid-cols-2'
              : ''
          }`}
        >
          {dueReviewCount > 0 && (
            <div
              data-testid="spaced-repetition-banner"
              className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="p-2 rounded-lg bg-blue-50 text-blue-700 shrink-0">
                  <Brain className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900">
                    Ripasso Spaziato di Oggi ·{' '}
                    <span className="font-mono tabular-nums text-blue-700">
                      {dueReviewCount} argomenti in scadenza
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Consolida i concetti critici e le indicazioni del docente con richiamo orale attivo.
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="open-oral-simulator-from-today"
                onClick={onOpenOralSimulator}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <span>Avvia Simulatore Orale</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {paceForecast.overloadDays.length > 0 && (
            <div
              data-testid="overload-warning-banner"
              className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 flex items-start gap-3"
            >
              <div className="p-2 rounded-lg bg-amber-100 text-amber-800 shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs font-bold text-amber-950">
                  Avviso Sovrapposizione Esami ·{' '}
                  <span className="font-mono tabular-nums">
                    {paceForecast.overloadDays.length} giorni &ge; 6h stimate
                  </span>
                </div>
                <p className="text-xs text-amber-900">
                  Picco previsto il{' '}
                  <strong className="font-mono tabular-nums">
                    {formatItalianDate(paceForecast.overloadDays[0].date)}
                  </strong>
                  : ~{paceForecast.overloadDays[0].estimatedHours}h (
                  {paceForecast.overloadDays[0].totalPages} pag. tra{' '}
                  {paceForecast.overloadDays[0].involvedExams.join(', ')}). Valuta di anticipare alcune pagine o regolare i giorni cuscinetto.
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Timer di studio */}
      <StudyTimerPanel
        todayDate={todayDate}
        exams={exams}
        selectedExamId={selectedTimerExamId}
        onSelectExam={onSelectTimerExam}
        onLogStudySession={onLogStudySession}
        onLogMockWrittenExam={onLogMockWrittenExam}
      />

      {/* Elenco Esami e Obiettivi di Oggi */}
      <section aria-label="Obiettivi di studio di oggi per esame" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Piano Operativo di Oggi & Rimodulazione Istantanea
            </h2>
            <p className="text-xs text-slate-600">
              Indica le pagine effettivamente studiate oggi, aggiungi o rimuovi pagine dal programma oppure segna se oggi non hai studiato per ricalcolare automaticamente i giorni successivi.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenNewExamModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Aggiungi Esame</span>
          </button>
        </div>

        {sortedExams.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
            <BookOpen className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <h3 className="text-sm font-semibold text-slate-900">
              Nessun esame in calendario
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Aggiungi il tuo primo esame indicando la data dell’appello, il numero di pagine e quante ripetizioni vuoi completare.
            </p>
            <button
              type="button"
              onClick={onOpenNewExamModal}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Configura Primo Esame</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {sortedExams.map((exam) => {
              const plan = plans[exam.id];
              if (!plan) return null;

              const todaySlot = plan.todaySlot;
              const isSkippedToday = Boolean(todaySlot?.skipped);
              const isBufferToday = Boolean(todaySlot?.isBufferDay);
              const isRestToday = Boolean(todaySlot?.isRestDay);
              const isHalfToday = todaySlot?.dayCapacityFactor === 0.5;
              const pagesDoneToday = todaySlot?.pagesCompleted ?? 0;
              const plannedToday = todaySlot?.plannedPages ?? 0;
              const isTodayCompleted = !isSkippedToday && plannedToday > 0 && pagesDoneToday >= plannedToday;
              const examVelocity = paceForecast.byExam[exam.id];

              return (
                <article
                  key={exam.id}
                  data-testid={`exam-daily-card-${exam.id}`}
                  className="bg-white border border-slate-200 rounded-xl p-5 transition-colors"
                >
                  {/* Riga superiore: Titolo esame, metadati non inscatolati, link quaderno */}
                  <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        {plan.engineeringSummary && (
                          <>
                            <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
                              <Cpu className="w-3.5 h-3.5" />
                              <span>Ingegneria</span>
                            </span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span className="font-medium text-slate-700">{exam.professor}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{exam.cfu} CFU</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {plan.engineeringSummary?.oralExamDate ? (
                            <>
                              Scritto:{' '}
                              <strong className="text-slate-800 font-mono tabular-nums">
                                {formatItalianDate(exam.examDate)}
                              </strong>{' '}
                              · Orale:{' '}
                              <strong className="text-indigo-800 font-mono tabular-nums">
                                {formatItalianDate(plan.engineeringSummary.oralExamDate)}
                              </strong>
                            </>
                          ) : (
                            <>
                              Appello:{' '}
                              <strong className="text-slate-800 font-mono tabular-nums">
                                {formatItalianDate(exam.examDate)}
                              </strong>{' '}
                              (giorno esame escluso)
                            </>
                          )}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-blue-700 font-medium">
                          {plan.availableActiveDaysRemaining} giorni utili rimasti
                        </span>
                        {plan.bufferDaysCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-indigo-700 font-medium">
                              {plan.bufferDaysCount} gg cuscinetto ripasso
                            </span>
                          </>
                        )}
                      </div>

                      <h3 className="text-base font-bold text-slate-900 mt-1">
                        {exam.title}
                      </h3>
                      {exam.isBlockingPrerequisite && (
                        <div
                          data-testid={`blocking-prereq-meta-${exam.id}`}
                          className="mt-0.5 text-xs font-semibold text-amber-800"
                        >
                          Propedeutico Bloccante
                          {exam.unlocksExams ? ` · Sblocca: ${exam.unlocksExams}` : ''}
                        </div>
                      )}

                      {/* Stato Ciclo / Ripetizione, Ritmo Reale e Rimodulazione */}
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                        <span>
                          Ciclo attuale:{' '}
                          <strong className="text-slate-900 font-mono tabular-nums">
                            {plan.repetitionBreakdown.currentPass}ª di {exam.repetitions} letture
                          </strong>{' '}
                          ({plan.repetitionBreakdown.pagesInCurrentPass}/{exam.totalPages} pag. nel ciclo corrente)
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Volume complessivo:{' '}
                          <strong className="text-slate-900 font-mono tabular-nums">
                            {plan.totalCompletedVolume} / {plan.totalTargetVolume} pag. ({plan.completionPercentage}%)
                          </strong>
                        </span>
                        {examVelocity && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-slate-700">
                              Ritmo {examVelocity.isMeasured ? 'reale' : 'stimato'}:{' '}
                              <strong>{examVelocity.pagesPerHour} pag./ora</strong>
                              {examVelocity.estimatedTodayHours > 0
                                ? ` (~${examVelocity.estimatedTodayHours}h oggi)`
                                : ''}
                            </span>
                          </>
                        )}
                        {exam.chapters && exam.chapters.length > 0 && plan.difficultyMultiplier !== 1 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-slate-600">
                              Capitoli ({exam.chapters.length}) · peso {plan.difficultyMultiplier}×
                            </span>
                          </>
                        )}
                        {plan.rescheduleDelta !== 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-mono tabular-nums font-medium ${
                                plan.rescheduleDelta > 0 ? 'text-amber-700' : 'text-emerald-700'
                              }`}
                            >
                              Rimodulazione: {plan.rescheduleDelta > 0 ? `+${plan.rescheduleDelta}` : plan.rescheduleDelta} pag./g rispetto a media iniziale ({plan.initialDailyAverage} pag./g)
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenExamNotes(exam.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>Argomenti & Note ({exam.notes.length})</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Corpo card: 3 colonne operative */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-4 items-center">
                    {/* Colonna 1: Obiettivo di Oggi e Media Futura */}
                    <div className="lg:col-span-4 space-y-2">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs font-medium text-slate-500">
                          Quota di Oggi ({formatItalianDate(todayDate)})
                          {isHalfToday ? ' · Tirocinio 50%' : ''}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-500">
                          Domani e succ.: <strong className="text-slate-900">{plan.futureDailyAverage} pag./g</strong>
                        </span>
                      </div>

                      {isBufferToday ? (
                        <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-950">
                          <div className="font-semibold flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
                            <span>Giorno Cuscinetto Pre-Esame</span>
                          </div>
                          <p className="mt-1 text-indigo-900">
                            Riservato a ripasso orale, schemi e citazioni del professore (<strong>0 pagine nuove</strong>).
                          </p>
                        </div>
                      ) : isRestToday ? (
                        <div className="p-3 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-800">
                          <div className="font-semibold">
                            Giorno di Riposo / Reparto Fisso (0%)
                          </div>
                          <p className="mt-1 text-slate-600">
                            Impostato nel tuo ritmo settimanale: <strong>0 pagine pianificate</strong> oggi. Puoi comunque registrare pagine extra se studi.
                          </p>
                        </div>
                      ) : isSkippedToday ? (
                        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                          <div className="font-semibold flex items-center gap-1.5">
                            <CalendarOff className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                            <span>Giornata segnata come "Non studiato"</span>
                          </div>
                          <p className="mt-1 text-amber-800 font-mono tabular-nums">
                            Carico rimodulato sui {plan.availableActiveDaysRemaining} giorni rimasti ({plan.futureDailyAverage} pag./giorno).
                          </p>
                        </div>
                      ) : (
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                          <div className="flex items-baseline justify-between">
                            <div>
                              <span className="text-xs text-slate-500">Fatte / Previste oggi:</span>
                              <div className="text-xl font-bold font-mono tabular-nums text-slate-900">
                                {pagesDoneToday} / {plannedToday} pag.
                              </div>
                            </div>
                            <div className="text-right">
                              <span className="text-xs text-slate-500">Rimanenti oggi:</span>
                              <div className="text-sm font-bold font-mono tabular-nums text-blue-700">
                                {Math.max(0, plannedToday - pagesDoneToday)} pag.
                              </div>
                            </div>
                          </div>
                          <div className="mt-2 w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                            <div
                              className={`h-full transition-transform duration-150 origin-left ${
                                isTodayCompleted ? 'bg-emerald-600' : 'bg-blue-600'
                              }`}
                              style={{
                                transform: `scaleX(${
                                  plannedToday > 0
                                    ? Math.min(1, pagesDoneToday / plannedToday)
                                    : pagesDoneToday > 0
                                    ? 1
                                    : 0
                                })`,
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Colonna 2: Input pagine effettivamente studiate oggi & pulsante "Non ho studiato oggi" */}
                    <div className="lg:col-span-5 space-y-2.5">
                      <label
                        htmlFor={`daily-pages-input-${exam.id}`}
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Pagine effettivamente studiate oggi ({exam.title})
                      </label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isSkippedToday || pagesDoneToday <= 0}
                          onClick={() =>
                            onUpdateDailyPages(exam.id, todayDate, Math.max(0, pagesDoneToday - 5), true)
                          }
                          aria-label={`Togli 5 pagine fatte oggi per ${exam.title}`}
                          className="px-2.5 py-1.5 text-xs font-mono font-medium bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 rounded-lg transition-colors"
                        >
                          -5
                        </button>
                        <button
                          type="button"
                          disabled={isSkippedToday || pagesDoneToday <= 0}
                          onClick={() =>
                            onUpdateDailyPages(exam.id, todayDate, Math.max(0, pagesDoneToday - 1), true)
                          }
                          aria-label={`Togli 1 pagina fatta oggi per ${exam.title}`}
                          className="px-2.5 py-1.5 text-xs font-mono font-medium bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 rounded-lg transition-colors"
                        >
                          -1
                        </button>

                        <input
                          id={`daily-pages-input-${exam.id}`}
                          type="number"
                          min={0}
                          max={exam.totalPages * exam.repetitions}
                          disabled={isSkippedToday}
                          value={pagesDoneToday}
                          onChange={(e) => {
                            const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                            onUpdateDailyPages(exam.id, todayDate, val, true);
                          }}
                          className="w-20 px-2.5 py-1.5 text-center text-sm font-mono font-bold tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100"
                        />

                        <button
                          type="button"
                          disabled={isSkippedToday}
                          onClick={() =>
                            onUpdateDailyPages(exam.id, todayDate, pagesDoneToday + 1, true)
                          }
                          aria-label={`Aggiungi 1 pagina fatta oggi per ${exam.title}`}
                          className="px-2.5 py-1.5 text-xs font-mono font-medium bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 rounded-lg transition-colors"
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          disabled={isSkippedToday}
                          onClick={() =>
                            onUpdateDailyPages(exam.id, todayDate, pagesDoneToday + 5, true)
                          }
                          aria-label={`Aggiungi 5 pagine fatte oggi per ${exam.title}`}
                          className="px-2.5 py-1.5 text-xs font-mono font-medium bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 rounded-lg transition-colors"
                        >
                          +5
                        </button>

                        {!isSkippedToday && plannedToday > 0 && pagesDoneToday !== plannedToday && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateDailyPages(exam.id, todayDate, plannedToday, true)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Completa ({plannedToday}p)</span>
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onToggleSkipDay(exam.id, todayDate)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                            isSkippedToday
                              ? 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100'
                              : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          {isSkippedToday ? (
                            <>
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Ripristina Studio Oggi</span>
                            </>
                          ) : (
                            <>
                              <CalendarOff className="w-3.5 h-3.5" />
                              <span>Oggi non ho studiato (Rimodula)</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Colonna 3: Modifica Rapida Pagine Totali Esame & Ripetizioni */}
                    <div className="lg:col-span-3 lg:border-l lg:border-slate-100 lg:pl-5 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                        <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                        <span>Modifica Pagine & Ripetizioni</span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-600">Pagine esame:</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onAdjustExamPages(exam.id, -10)}
                            aria-label={`Riduci di 10 le pagine totali di ${exam.title}`}
                            className="px-2 py-1 text-xs font-mono bg-slate-100 hover:bg-slate-200 text-slate-700 rounded"
                          >
                            -10
                          </button>
                          <span
                            data-testid={`exam-total-pages-${exam.id}`}
                            className="px-2 text-xs font-mono font-bold tabular-nums text-slate-900"
                          >
                            {exam.totalPages}p
                          </span>
                          <button
                            type="button"
                            onClick={() => onAdjustExamPages(exam.id, 10)}
                            aria-label={`Aumenta di 10 le pagine totali di ${exam.title}`}
                            className="px-2 py-1 text-xs font-mono bg-slate-100 hover:bg-slate-200 text-slate-700 rounded"
                          >
                            +10
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-600">Ripetizioni:</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={exam.repetitions <= 1}
                            onClick={() => onAdjustExamRepetitions(exam.id, -1)}
                            aria-label={`Riduci ripetizioni per ${exam.title}`}
                            className="p-1 text-xs bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 rounded"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2 text-xs font-mono font-bold tabular-nums text-slate-900">
                            {exam.repetitions}× ({plan.totalTargetVolume}p)
                          </span>
                          <button
                            type="button"
                            onClick={() => onAdjustExamRepetitions(exam.id, 1)}
                            aria-label={`Aumenta ripetizioni per ${exam.title}`}
                            className="p-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {plan.isOverloaded && (
                        <div className="flex items-center gap-1.5 text-[11px] text-rose-700 font-medium pt-0.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>Carico elevato (&gt;60 pag./g)</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Fascia Operativa Ingegneria: Esercizi Numerici, Temi d'Esame, Fase & Milestone */}
                  {plan.engineeringSummary && (
                    <div
                      data-testid={`engineering-panel-${exam.id}`}
                      className="mt-4 pt-4 border-t border-indigo-100 bg-indigo-50/30 -mx-5 -mb-5 px-5 py-4 rounded-b-xl space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-indigo-950">
                            {plan.engineeringSummary.phaseFocusLabel}
                          </span>
                          {plan.engineeringSummary.averageMockScore !== null && (
                            <>
                              <span aria-hidden="true" className="text-indigo-300">·</span>
                              <span className="font-mono tabular-nums text-indigo-800">
                                Media simulazioni scritto:{' '}
                                <strong>{plan.engineeringSummary.averageMockScore}/30</strong>{' '}
                                ({plan.engineeringSummary.mockExamsCount} prove)
                              </span>
                            </>
                          )}
                        </div>
                        {plan.engineeringSummary.nextMilestone && (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-teal-900 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-md">
                            <Flag className="w-3 h-3 text-teal-700 shrink-0" />
                            <span>
                              Prossima consegna:{' '}
                              <strong>{plan.engineeringSummary.nextMilestone.title}</strong> (
                              {formatItalianDate(plan.engineeringSummary.nextMilestone.dueDate)})
                            </span>
                          </span>
                        )}
                      </div>

                      {/* Indicatori Avanzati Ingegneria: Budget Tempo Scritto, Parziali Target & Dimostrazioni Orale */}
                      {(() => {
                        const hasTypes = (exam.exerciseTypes?.length ?? 0) > 0;
                        const hasPartials = (exam.partials?.length ?? 0) > 0;
                        const hasProofs = (exam.theoremProofs?.length ?? 0) > 0;
                        if (!hasTypes && !hasPartials && !hasProofs) return null;

                        const timeBudget = hasTypes
                          ? computeWrittenTimeBudget(
                              exam.exerciseTypes,
                              exam.writtenExamDurationMinutes ?? 120
                            )
                          : null;
                        const gradeForecast = hasPartials
                          ? computeWeightedGradeForecast(exam.partials, exam.targetGrade ?? 26)
                          : null;
                        const proofsPlan = hasProofs
                          ? computeProofsOralPlan(
                              exam.theoremProofs,
                              todayDate,
                              exam.examDate,
                              exam.oralExamDate
                            )
                          : null;

                        return (
                          <div
                            data-testid={`eng-advanced-strip-${exam.id}`}
                            className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums pt-1 border-t border-indigo-100/80"
                          >
                            {timeBudget && (
                              <span
                                className={
                                  timeBudget.isOverBudget
                                    ? 'text-rose-700 font-bold'
                                    : 'text-emerald-800 font-semibold'
                                }
                              >
                                Budget scritto: ~{timeBudget.estimatedTotalMinutes}m/
                                {timeBudget.officialDurationMinutes}m
                                {timeBudget.isOverBudget
                                  ? ` (+${timeBudget.deltaMinutes}m fuori tempo)`
                                  : ` (autonomia ${timeBudget.autonomyRatePct}%)`}
                              </span>
                            )}
                            {gradeForecast && gradeForecast.requiredGradeOnRemaining !== null && (
                              <>
                                <span aria-hidden="true" className="text-indigo-300">·</span>
                                <span className="text-indigo-900">
                                  Target {gradeForecast.targetGrade}/30:{' '}
                                  <strong>
                                    serve &ge; {gradeForecast.requiredGradeOnRemaining}/30
                                  </strong>{' '}
                                  sul {gradeForecast.remainingWeightPercent}%
                                </span>
                              </>
                            )}
                            {proofsPlan && (
                              <>
                                <span aria-hidden="true" className="text-indigo-300">·</span>
                                <span className="text-slate-700">
                                  Dimostrazioni orale:{' '}
                                  <strong>
                                    {proofsPlan.foglioBiancoCount}/{proofsPlan.totalProofs} foglio bianco
                                  </strong>{' '}
                                  ({proofsPlan.proofsPerDayNeeded}/g)
                                </span>
                              </>
                            )}
                          </div>
                        );
                      })()}

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                        {/* Esercizi di oggi */}
                        <div className="md:col-span-7 flex flex-wrap items-center justify-between gap-3 bg-white border border-indigo-200/80 rounded-lg p-3">
                          <div className="space-y-0.5">
                            <div className="text-[11px] font-semibold text-slate-600">
                              Esercizi Numerici Oggi · Totale:{' '}
                              <span className="font-mono tabular-nums text-slate-900">
                                {plan.engineeringSummary.completedExercises}/
                                {plan.engineeringSummary.totalExercises}
                              </span>
                            </div>
                            <div className="text-sm font-bold font-mono tabular-nums text-indigo-950">
                              <span data-testid={`eng-today-ex-${exam.id}`}>
                                {plan.engineeringSummary.todayCompletedExercises}
                              </span>{' '}
                              / {plan.engineeringSummary.todayPlannedExercises} ex. oggi
                              <span className="ml-2 text-[11px] font-normal text-slate-500">
                                (futuri: {plan.engineeringSummary.futureDailyExercisesAvg} ex./g)
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={
                                isSkippedToday ||
                                plan.engineeringSummary.todayCompletedExercises <= 0
                              }
                              onClick={() =>
                                onUpdateDailyEngineeringProgress(exam.id, todayDate, {
                                  exercisesCompleted: Math.max(
                                    0,
                                    plan.engineeringSummary!.todayCompletedExercises - 1
                                  ),
                                })
                              }
                              aria-label={`Togli 1 esercizio svolto oggi per ${exam.title}`}
                              className="px-2 py-1.5 text-xs font-mono font-semibold bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 rounded-md"
                            >
                              -1
                            </button>
                            <button
                              type="button"
                              data-testid={`eng-add-ex-${exam.id}`}
                              disabled={isSkippedToday}
                              onClick={() =>
                                onUpdateDailyEngineeringProgress(exam.id, todayDate, {
                                  exercisesCompleted:
                                    plan.engineeringSummary!.todayCompletedExercises + 1,
                                })
                              }
                              aria-label={`Aggiungi 1 esercizio svolto oggi per ${exam.title}`}
                              className="px-2.5 py-1.5 text-xs font-mono font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-md"
                            >
                              +1 ex
                            </button>
                            <button
                              type="button"
                              disabled={isSkippedToday}
                              onClick={() =>
                                onUpdateDailyEngineeringProgress(exam.id, todayDate, {
                                  exercisesCompleted:
                                    plan.engineeringSummary!.todayCompletedExercises + 3,
                                })
                              }
                              aria-label={`Aggiungi 3 esercizi svolti oggi per ${exam.title}`}
                              className="px-2 py-1.5 text-xs font-mono font-semibold bg-indigo-50 hover:bg-indigo-100 disabled:opacity-40 text-indigo-800 border border-indigo-200 rounded-md"
                            >
                              +3
                            </button>
                          </div>
                        </div>

                        {/* Temi d'esame completi */}
                        <div className="md:col-span-5 flex flex-wrap items-center justify-between gap-3 bg-white border border-indigo-200/80 rounded-lg p-3">
                          <div className="space-y-0.5">
                            <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                              <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600" />
                              <span>Temi d’Esame Completi</span>
                            </div>
                            <div className="text-sm font-bold font-mono tabular-nums text-slate-900">
                              {plan.engineeringSummary.completedPastPapers} /{' '}
                              {plan.engineeringSummary.totalPastPapers} svolti
                              {plan.engineeringSummary.todayCompletedPastPapers > 0 && (
                                <span className="ml-1.5 text-[11px] text-emerald-700">
                                  (+{plan.engineeringSummary.todayCompletedPastPapers} oggi)
                                </span>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={isSkippedToday}
                            onClick={() =>
                              onUpdateDailyEngineeringProgress(exam.id, todayDate, {
                                pastPapersCompleted:
                                  plan.engineeringSummary!.todayCompletedPastPapers + 1,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-40 border border-indigo-200 rounded-md transition-colors whitespace-nowrap shrink-0"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>+1 Tema Oggi</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
