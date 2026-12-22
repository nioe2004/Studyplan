import React from 'react';
import { X, GraduationCap, Eye, Calendar, Layers, ShieldCheck, GitCompareArrows } from 'lucide-react';
import {
  Exam,
  WeeklyCapacityMap,
  computeExamPlan,
  formatItalianDate,
} from '../utils/studyPlanner';
import { compareMockExamsWithFriend } from '../utils/engineeringAdvanced';

interface FriendStudyPlanModalProps {
  isOpen: boolean;
  todayDate: string;
  friendName: string;
  friendDegree: string;
  exams: Exam[];
  myExams?: Exam[];
  weeklyCapacity?: WeeklyCapacityMap;
  isLoading?: boolean;
  errorMessage?: string | null;
  onClose: () => void;
}

const WEEKDAY_NAMES: Record<number, string> = {
  1: 'Lun',
  2: 'Mar',
  3: 'Mer',
  4: 'Gio',
  5: 'Ven',
  6: 'Sab',
  0: 'Dom',
};

export const FriendStudyPlanModal: React.FC<FriendStudyPlanModalProps> = ({
  isOpen,
  todayDate,
  friendName,
  friendDegree,
  exams,
  myExams = [],
  weeklyCapacity,
  isLoading = false,
  errorMessage = null,
  onClose,
}) => {
  if (!isOpen) return null;

  const sortedExams = [...exams].sort((a, b) => a.examDate.localeCompare(b.examDate));
  const plans = sortedExams.map((exam) => ({
    exam,
    plan: computeExamPlan(exam, todayDate, weeklyCapacity),
  }));
  const mockComparisons = compareMockExamsWithFriend(myExams, exams);
  const sharedMocksCount = mockComparisons.filter((r) => r.isBothCompleted).length;

  let totalPlannedToday = 0;
  let totalCompletedToday = 0;
  let totalTargetVolume = 0;
  let totalCompletedVolume = 0;

  plans.forEach(({ plan }) => {
    totalTargetVolume += plan.totalTargetVolume;
    totalCompletedVolume += plan.totalCompletedVolume;
    if (plan.todaySlot && !plan.todaySlot.isExamDay) {
      totalPlannedToday += plan.todaySlot.plannedPages;
      totalCompletedToday += plan.todaySlot.pagesCompleted;
    }
  });

  const globalPct =
    totalTargetVolume > 0
      ? Math.min(100, Math.round((totalCompletedVolume / totalTargetVolume) * 100))
      : 0;

  const restDaysLabels = weeklyCapacity
    ? [1, 2, 3, 4, 5, 6, 0]
        .filter((d) => weeklyCapacity[d] === 0)
        .map((d) => WEEKDAY_NAMES[d])
    : [];
  const reducedDaysLabels = weeklyCapacity
    ? [1, 2, 3, 4, 5, 6, 0]
        .filter((d) => weeklyCapacity[d] === 0.5)
        .map((d) => WEEKDAY_NAMES[d])
    : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="friend-plan-modal-title"
      data-testid="friend-plan-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full max-h-[88vh] flex flex-col shadow-xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 flex items-start justify-between gap-4 bg-slate-50">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1 font-semibold text-blue-700">
                <Eye className="w-3.5 h-3.5" />
                <span>Sola Lettura · Piano di Studio Condiviso</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Aggiornato al {formatItalianDate(todayDate)}
              </span>
            </div>
            <h2
              id="friend-plan-modal-title"
              className="text-lg font-bold text-slate-900"
            >
              Piano di {friendName}
            </h2>
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <GraduationCap className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>{friendDegree}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi visualizzazione piano amico"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {isLoading ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Caricamento del piano di studio condiviso dal Cloud...
            </div>
          ) : errorMessage ? (
            <div
              role="alert"
              className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800"
            >
              {errorMessage}
            </div>
          ) : (
            <>
              {/* KPI sintetici dell'amico */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-medium text-slate-500">
                    Obiettivo Oggi
                  </div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
                    {totalCompletedToday} / {totalPlannedToday} pag.
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-medium text-slate-500">
                    Avanzamento Globale
                  </div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-emerald-700">
                    {globalPct}% ({totalCompletedVolume}/{totalTargetVolume}p)
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-medium text-slate-500">
                    Esami in Programma
                  </div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
                    {sortedExams.length} esami
                  </div>
                </div>
              </div>

              {(restDaysLabels.length > 0 || reducedDaysLabels.length > 0) && (
                <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 flex flex-wrap items-center gap-3">
                  <span className="font-semibold text-slate-900">Ritmo settimanale:</span>
                  {reducedDaysLabels.length > 0 && (
                    <span>
                      Tirocinio/Lezioni 50%: <strong>{reducedDaysLabels.join(', ')}</strong>
                    </span>
                  )}
                  {restDaysLabels.length > 0 && (
                    <span>
                      Riposo/Reparto 0%: <strong>{restDaysLabels.join(', ')}</strong>
                    </span>
                  )}
                </div>
              )}

              {/* Confronto Simulazioni Scritto sullo stesso tema d'esame (Ingegneria) */}
              {mockComparisons.length > 0 && (
                <section
                  data-testid="friend-mock-comparison-section"
                  className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/30 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                      <GitCompareArrows className="w-4 h-4 text-indigo-700" />
                      <span>Confronto Simulazioni Scritto (Stessi Temi d’Esame)</span>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-indigo-800 font-semibold">
                      {sharedMocksCount} temi svolti da entrambi · {mockComparisons.length} totali
                    </span>
                  </div>

                  <div className="overflow-x-auto bg-white rounded-lg border border-indigo-100">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                          <th className="py-2 px-3 font-semibold">Tema d’Esame / Appello</th>
                          <th className="py-2 px-3 font-semibold text-center">Il tuo esito</th>
                          <th className="py-2 px-3 font-semibold text-center">
                            {friendName.split(' ')[0]}
                          </th>
                          <th className="py-2 px-3 font-semibold">Note / Punti critici</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {mockComparisons.map((row) => (
                          <tr
                            key={row.paperKey}
                            className={row.isBothCompleted ? 'bg-indigo-50/40' : ''}
                          >
                            <td className="py-2 px-3">
                              <div className="font-semibold text-slate-900">
                                {row.paperTitle}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {row.examTitle}
                                {row.isBothCompleted ? ' · Svolto da entrambi' : ''}
                              </div>
                            </td>
                            <td className="py-2 px-3 text-center font-mono tabular-nums whitespace-nowrap">
                              {row.myScore !== null ? (
                                <span
                                  className={`font-bold ${
                                    row.myScore >= 18 ? 'text-emerald-700' : 'text-rose-700'
                                  }`}
                                >
                                  {row.myScore === 31 ? '30L' : `${row.myScore}/30`}
                                  <span className="text-[10px] font-normal text-slate-500 ml-1">
                                    ({row.myDurationMinutes}m)
                                  </span>
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-center font-mono tabular-nums whitespace-nowrap">
                              {row.friendScore !== null ? (
                                <span
                                  className={`font-bold ${
                                    row.friendScore >= 18 ? 'text-indigo-700' : 'text-rose-700'
                                  }`}
                                >
                                  {row.friendScore === 31 ? '30L' : `${row.friendScore}/30`}
                                  <span className="text-[10px] font-normal text-slate-500 ml-1">
                                    ({row.friendDurationMinutes}m)
                                  </span>
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-[11px] text-slate-600 space-y-0.5 max-w-[260px]">
                              {row.myUnsolvedNotes && (
                                <div>
                                  <strong className="text-slate-800">Tu:</strong>{' '}
                                  {row.myUnsolvedNotes}
                                </div>
                              )}
                              {row.friendUnsolvedNotes && (
                                <div>
                                  <strong className="text-indigo-900">
                                    {friendName.split(' ')[0]}:
                                  </strong>{' '}
                                  {row.friendUnsolvedNotes}
                                </div>
                              )}
                              {!row.myUnsolvedNotes && !row.friendUnsolvedNotes && (
                                <span className="text-slate-400">Nessuna nota registrata</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {plans.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  {friendName} non ha ancora inserito esami nel proprio piano di studio.
                </div>
              ) : (
                <div className="space-y-3">
                  {plans.map(({ exam, plan }) => (
                    <article
                      key={exam.id}
                      className="p-4 rounded-xl border border-slate-200 bg-white space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span>{exam.professor}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{exam.cfu} CFU</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-800 font-semibold">
                              <Calendar className="w-3 h-3" />
                              {plan.engineeringSummary?.oralExamDate
                                ? `Scritto ${formatItalianDate(exam.examDate)} · Orale ${formatItalianDate(plan.engineeringSummary.oralExamDate)}`
                                : `Appello ${formatItalianDate(exam.examDate)}`}
                            </span>
                            {plan.bufferDaysCount > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 text-indigo-700 font-mono tabular-nums">
                                  <ShieldCheck className="w-3 h-3" />
                                  {plan.bufferDaysCount}g cuscinetto
                                </span>
                              </>
                            )}
                          </div>
                          <h3 className="text-sm font-bold text-slate-900">
                            {exam.title}
                          </h3>
                        </div>

                        <div className="text-right font-mono tabular-nums text-xs">
                          <div className="font-bold text-blue-700">
                            Oggi: {plan.todaySlot?.pagesCompleted ?? 0} /{' '}
                            {plan.todaySlot?.plannedPages ?? 0} pag.
                            {plan.engineeringSummary &&
                              plan.engineeringSummary.totalExercises > 0 && (
                                <>
                                  {' '}· {plan.engineeringSummary.todayCompletedExercises}/
                                  {plan.engineeringSummary.todayPlannedExercises} ex.
                                </>
                              )}
                          </div>
                          <div className="text-slate-500">
                            Media futura: {plan.futureDailyAverage} pag./g
                          </div>
                        </div>
                      </div>

                      {/* Barra avanzamento */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-600">
                          <span>
                            {plan.repetitionBreakdown.currentPass}ª di {exam.repetitions}{' '}
                            ripetizioni · {plan.totalCompletedVolume}/{plan.totalTargetVolume}{' '}
                            pag.-studio
                          </span>
                          <strong className="text-slate-900">
                            {plan.completionPercentage}%
                          </strong>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600 origin-left"
                            style={{ transform: `scaleX(${plan.completionPercentage / 100})` }}
                          />
                        </div>
                      </div>

                      {/* Metriche Ingegneria se presenti */}
                      {plan.engineeringSummary && (
                        <div className="px-3 py-2 rounded-lg bg-indigo-50/50 border border-indigo-100 flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums text-indigo-950">
                          <span className="font-sans font-semibold text-indigo-700">
                            {plan.engineeringSummary.phaseFocusLabel}
                          </span>
                          {plan.engineeringSummary.totalExercises > 0 && (
                            <span>
                              Esercizi:{' '}
                              <strong>
                                {plan.engineeringSummary.completedExercises}/
                                {plan.engineeringSummary.totalExercises}
                              </strong>
                            </span>
                          )}
                          {plan.engineeringSummary.totalPastPapers > 0 && (
                            <span>
                              Temi d’esame:{' '}
                              <strong>
                                {plan.engineeringSummary.completedPastPapers}/
                                {plan.engineeringSummary.totalPastPapers}
                              </strong>
                            </span>
                          )}
                          {plan.engineeringSummary.averageMockScore !== null && (
                            <span>
                              Media scritti:{' '}
                              <strong>{plan.engineeringSummary.averageMockScore}/30</strong>
                            </span>
                          )}
                          {plan.engineeringSummary.milestonesTotal > 0 && (
                            <span>
                              Milestone:{' '}
                              <strong>
                                {plan.engineeringSummary.milestonesCompleted}/
                                {plan.engineeringSummary.milestonesTotal}
                              </strong>
                            </span>
                          )}
                        </div>
                      )}

                      {/* Capitoli se presenti */}
                      {exam.chapters && exam.chapters.length > 0 && (
                        <div className="pt-2 border-t border-slate-100 space-y-1.5">
                          <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                            <Layers className="w-3 h-3 text-slate-400" />
                            <span>Capitoli ({exam.chapters.length})</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {exam.chapters.map((ch) => (
                              <div
                                key={ch.id}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-100 text-[11px] flex items-center justify-between gap-2"
                              >
                                <span className="truncate text-slate-800">{ch.title}</span>
                                <span className="font-mono tabular-nums text-slate-500 shrink-0">
                                  {ch.completedPages}/{ch.pages}p · {ch.difficulty}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
          <span>
            Solo gli account con amicizia accettata possono consultare reciprocamente il piano di studio.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
};
