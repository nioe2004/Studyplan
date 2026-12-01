import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  CalendarOff,
  RotateCcw,
  Plus,
  CheckCircle2,
  GraduationCap,
} from 'lucide-react';
import {
  Exam,
  ExamPlanSummary,
  parseISODate,
  formatISODate,
  formatItalianDate,
  DayScheduleSlot,
} from '../utils/studyPlanner';

interface CalendarScheduleViewProps {
  todayDate: string;
  exams: Exam[];
  plans: Record<string, ExamPlanSummary>;
  onUpdateDailyPages: (examId: string, date: string, pagesCompleted: number, confirmed?: boolean) => void;
  onToggleSkipDay: (examId: string, date: string) => void;
  onToggleSkipAllExamsOnDate: (date: string, skip: boolean) => void;
  onOpenNewExamOnDate: (examDate: string) => void;
  onUpdateExamDate: (examId: string, newExamDate: string) => void;
}

const WEEKDAYS_IT = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
const MONTHS_IT = [
  'Gennaio',
  'Febbraio',
  'Marzo',
  'Aprile',
  'Maggio',
  'Giugno',
  'Luglio',
  'Agosto',
  'Settembre',
  'Ottobre',
  'Novembre',
  'Dicembre',
];

export const CalendarScheduleView: React.FC<CalendarScheduleViewProps> = ({
  todayDate,
  exams,
  plans,
  onUpdateDailyPages,
  onToggleSkipDay,
  onToggleSkipAllExamsOnDate,
  onOpenNewExamOnDate,
  onUpdateExamDate,
}) => {
  const initialDateObj = parseISODate(todayDate);
  const [viewYear, setViewYear] = useState<number>(initialDateObj.getUTCFullYear());
  const [viewMonth, setViewMonth] = useState<number>(initialDateObj.getUTCMonth()); // 0..11
  const [selectedDate, setSelectedDate] = useState<string>(todayDate);
  const [filterExamId, setFilterExamId] = useState<string>('all');
  const [tableExamId, setTableExamId] = useState<string>(exams[0]?.id || '');

  // Mappa veloce: examId -> date -> DayScheduleSlot
  const slotByExamAndDate = useMemo(() => {
    const map: Record<string, Record<string, DayScheduleSlot>> = {};
    exams.forEach((ex) => {
      const plan = plans[ex.id];
      if (!plan) return;
      map[ex.id] = {};
      plan.schedule.forEach((slot) => {
        map[ex.id][slot.date] = slot;
      });
    });
    return map;
  }, [exams, plans]);

  // Costruzione griglia calendario mensile (Lunedì = primo giorno)
  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(Date.UTC(viewYear, viewMonth, 1));
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();

    // getUTCDay(): 0 = Domenica, 1 = Lunedì ... 6 = Sabato -> convertiamo in 0 = Lunedì .. 6 = Domenica
    const startWeekday = (firstDayOfMonth.getUTCDay() + 6) % 7;

    const cells: Array<{ dateStr: string; dayNumber: number; inCurrentMonth: boolean }> = [];

    // Giorni del mese precedente per riempire la prima settimana
    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(viewYear, viewMonth, -i));
      cells.push({
        dateStr: formatISODate(d),
        dayNumber: d.getUTCDate(),
        inCurrentMonth: false,
      });
    }

    // Giorni del mese corrente
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(Date.UTC(viewYear, viewMonth, day));
      cells.push({
        dateStr: formatISODate(d),
        dayNumber: day,
        inCurrentMonth: true,
      });
    }

    // Giorni del mese successivo fino a multiplo di 7
    let nextMonthDay = 1;
    while (cells.length % 7 !== 0) {
      const d = new Date(Date.UTC(viewYear, viewMonth + 1, nextMonthDay++));
      cells.push({
        dateStr: formatISODate(d),
        dayNumber: d.getUTCDate(),
        inCurrentMonth: false,
      });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    const dt = parseISODate(todayDate);
    setViewYear(dt.getUTCFullYear());
    setViewMonth(dt.getUTCMonth());
    setSelectedDate(todayDate);
  };

  const visibleExams =
    filterExamId === 'all' ? exams : exams.filter((e) => e.id === filterExamId);

  // Esami attivi o con appello nella data selezionata
  const selectedDateExamEntries = exams
    .map((exam) => {
      const slot = slotByExamAndDate[exam.id]?.[selectedDate];
      return { exam, slot };
    })
    .filter((entry) => entry.slot !== undefined);

  const allSkippedOnSelectedDate =
    selectedDateExamEntries.length > 0 &&
    selectedDateExamEntries.every((e) => e.slot?.isExamDay || e.slot?.skipped);

  const activeTableExam =
    exams.find((e) => e.id === tableExamId) || exams[0] || null;
  const activeTablePlan = activeTableExam ? plans[activeTableExam.id] : null;

  return (
    <div className="space-y-6">
      {/* Barra Filtro Esame e Controlli Mese */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Mese precedente"
              className="p-2 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-base font-bold text-slate-900 min-w-[165px] text-center">
              {MONTHS_IT[viewMonth]} {viewYear}
            </h2>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Mese successivo"
              className="p-2 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={handleJumpToday}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Torna a Oggi
          </button>
        </div>

        {/* Filtro per Esame */}
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setFilterExamId('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filterExamId === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tutti gli Esami ({exams.length})
          </button>
          {exams.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => setFilterExamId(ex.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 max-w-[180px] truncate ${
                filterExamId === ex.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {ex.title}
            </button>
          ))}
        </div>
      </div>

      {/* Griglia Calendario + Pannello Laterale Dettaglio Giorno */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Griglia Mensile (8 colonne) */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
            {WEEKDAYS_IT.map((dayName) => (
              <div
                key={dayName}
                className="py-2.5 text-center text-xs font-semibold text-slate-600"
              >
                {dayName}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
            {calendarDays.map((cell) => {
              const isToday = cell.dateStr === todayDate;
              const isSelected = cell.dateStr === selectedDate;

              // Raccogliamo gli slot degli esami visibili per questa data
              const daySlots = visibleExams
                .map((exam) => ({
                  exam,
                  slot: slotByExamAndDate[exam.id]?.[cell.dateStr],
                }))
                .filter((item) => item.slot !== undefined);

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateStr)}
                  aria-label={`Seleziona data ${cell.dateStr}`}
                  className={`min-h-[104px] p-2 text-left flex flex-col justify-between transition-colors focus:outline-none ${
                    !cell.inCurrentMonth ? 'bg-slate-50/60 text-slate-400' : 'bg-white'
                  } ${
                    isSelected
                      ? 'ring-2 ring-inset ring-blue-600 bg-blue-50/30'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-xs font-mono font-bold tabular-nums px-1.5 py-0.5 rounded ${
                        isToday
                          ? 'bg-blue-600 text-white'
                          : cell.inCurrentMonth
                          ? 'text-slate-900'
                          : 'text-slate-400'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>
                    {isToday && (
                      <span className="text-[10px] font-semibold text-blue-700">
                        Oggi
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 space-y-1 w-full">
                    {daySlots.slice(0, 3).map(({ exam, slot }) => {
                      if (!slot) return null;

                      if (slot.isExamDay) {
                        return (
                          <div
                            key={exam.id}
                            className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-semibold truncate"
                            title={`ESAME: ${exam.title} (Escluso dallo studio)`}
                          >
                            ESAME: {exam.title}
                          </div>
                        );
                      }

                      if (slot.skipped) {
                        return (
                          <div
                            key={exam.id}
                            className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-mono truncate"
                          >
                            {exam.title.slice(0, 10)}: Saltato
                          </div>
                        );
                      }

                      const hasDone = slot.pagesCompleted > 0;
                      return (
                        <div
                          key={exam.id}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums truncate flex items-center justify-between ${
                            slot.status === 'completed' || slot.status === 'ahead'
                              ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                              : hasDone
                              ? 'bg-blue-50 text-blue-900 border border-blue-200'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          <span className="truncate mr-1">{exam.title.slice(0, 9)}</span>
                          <span className="font-bold shrink-0">
                            {slot.isPast || slot.isToday
                              ? `${slot.pagesCompleted}/${slot.plannedPages}p`
                              : `${slot.plannedPages}p`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Pannello Laterale: Ispettore e Modifica Giorno Selezionato (4 colonne) */}
        <aside
          aria-label="Dettaglio e modifica giorno selezionato"
          className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="pb-3 border-b border-slate-100 flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-slate-500">
                Giorno Selezionato
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-0.5">
                {formatItalianDate(selectedDate, true)}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onOpenNewExamOnDate(selectedDate)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Fissa Esame qui</span>
            </button>
          </div>

          {selectedDateExamEntries.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <CalendarIcon className="w-6 h-6 text-slate-400 mx-auto" />
              <p className="text-xs text-slate-500">
                Nessun esame ha studio attivo in questa data.
              </p>
            </div>
          ) : (
            <>
              {/* Azione rapida sull'intera giornata */}
              <div className="flex items-center justify-between gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                <span className="text-xs font-medium text-slate-700">
                  Intera giornata:
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onToggleSkipAllExamsOnDate(selectedDate, !allSkippedOnSelectedDate)
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  {allSkippedOnSelectedDate ? (
                    <>
                      <RotateCcw className="w-3 h-3" />
                      <span>Ripristina tutti</span>
                    </>
                  ) : (
                    <>
                      <CalendarOff className="w-3 h-3" />
                      <span>Non ho studiato (Tutti)</span>
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-3">
                {selectedDateExamEntries.map(({ exam, slot }) => {
                  if (!slot) return null;

                  if (slot.isExamDay) {
                    return (
                      <div
                        key={exam.id}
                        className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 space-y-2"
                      >
                        <div className="flex items-center gap-2 text-rose-900 font-bold text-xs">
                          <GraduationCap className="w-4 h-4 text-rose-700 shrink-0" />
                          <span>GIORNO D’ESAME: {exam.title}</span>
                        </div>
                        <p className="text-xs text-rose-800">
                          Questa data è il giorno dell’appello. Come richiesto, <strong>0 pagine</strong> sono assegnate a questa giornata; tutto il carico è distribuito nei giorni precedenti.
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={exam.id}
                      className="p-3.5 rounded-lg border border-slate-200 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-bold text-slate-900">
                            {exam.title}
                          </h4>
                          <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                            Quota prevista: <strong>{slot.plannedPages} pag.</strong> · Fatte:{' '}
                            <strong>{slot.pagesCompleted} pag.</strong>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onToggleSkipDay(exam.id, selectedDate)}
                          className={`px-2 py-1 text-[11px] font-semibold rounded border transition-colors whitespace-nowrap shrink-0 ${
                            slot.skipped
                              ? 'bg-blue-50 text-blue-800 border-blue-200'
                              : 'bg-amber-50 text-amber-900 border-amber-200'
                          }`}
                        >
                          {slot.skipped ? 'Ripristina Giorno' : 'Non studiato'}
                        </button>
                      </div>

                      {!slot.skipped && (
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <label
                            htmlFor={`cal-pages-${exam.id}`}
                            className="text-xs text-slate-600"
                          >
                            Pagine effettive:
                          </label>
                          <div className="flex items-center gap-1">
                            <input
                              id={`cal-pages-${exam.id}`}
                              type="number"
                              min={0}
                              max={exam.totalPages * exam.repetitions}
                              value={slot.pagesCompleted}
                              onChange={(e) => {
                                const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                                onUpdateDailyPages(exam.id, selectedDate, val, true);
                              }}
                              className="w-16 px-2 py-1 text-xs font-mono font-bold tabular-nums text-center border border-slate-300 rounded bg-white text-slate-900"
                            />
                            {slot.plannedPages > 0 &&
                              slot.pagesCompleted !== slot.plannedPages && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateDailyPages(
                                      exam.id,
                                      selectedDate,
                                      slot.plannedPages,
                                      true
                                    )
                                  }
                                  title="Imposta uguale alla quota prevista"
                                  className="px-2 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded"
                                >
                                  ={slot.plannedPages}p
                                </button>
                              )}
                          </div>
                        </div>
                      )}

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                        <span>Appello attuale: {formatItalianDate(exam.examDate)}</span>
                        {selectedDate > todayDate && selectedDate !== exam.examDate && (
                          <button
                            type="button"
                            onClick={() => onUpdateExamDate(exam.id, selectedDate)}
                            className="text-blue-600 hover:underline font-medium"
                          >
                            Sposta appello qui
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </aside>
      </div>

      {/* Tabella di Marcia Giorno per Giorno dell'Esame */}
      {activeTableExam && activeTablePlan && (
        <section
          aria-label="Tabella di marcia giornaliera dell'esame"
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Piano Giorno per Giorno & Verifica Rimodulazione
              </h3>
              <p className="text-xs text-slate-500">
                Distribuzione esatta di tutte le {activeTablePlan.totalTargetVolume} pagine-studio ({activeTableExam.totalPages} pag. × {activeTableExam.repetitions} ripetizioni) fino al giorno precedente l’esame.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="table-exam-select" className="text-xs font-medium text-slate-600">
                Esame:
              </label>
              <select
                id="table-exam-select"
                value={activeTableExam.id}
                onChange={(e) => setTableExamId(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title} (Appello {formatItalianDate(ex.examDate)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 bg-slate-50 sticky top-0">
                  <th className="py-2.5 px-3 font-semibold">Data</th>
                  <th className="py-2.5 px-3 font-semibold">Stato Giornata</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Quota Pianificata</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Pagine Effettive</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Azioni Rapide</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeTablePlan.schedule.map((slot) => (
                  <tr
                    key={slot.date}
                    className={`hover:bg-slate-50 ${
                      slot.isToday ? 'bg-blue-50/40 font-medium' : ''
                    } ${slot.isExamDay ? 'bg-rose-50/60' : ''}`}
                  >
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-900">
                      {formatItalianDate(slot.date, true)}
                      {slot.isToday && (
                        <span className="ml-2 text-[11px] font-sans font-bold text-blue-700">
                          · OGGI
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      {slot.isExamDay ? (
                        <span className="font-bold text-rose-700">
                          GIORNO D’ESAME (Escluso dallo studio)
                        </span>
                      ) : slot.skipped ? (
                        <span className="text-amber-800 font-medium">
                          Non studiato · Ripartito sui giorni successivi
                        </span>
                      ) : slot.status === 'completed' || slot.status === 'ahead' ? (
                        <span className="text-emerald-700 font-medium">
                          Obiettivo raggiunto
                        </span>
                      ) : slot.status === 'partial' ? (
                        <span className="text-blue-700 font-medium">
                          Studio parziale registrato
                        </span>
                      ) : slot.isPast ? (
                        <span className="text-slate-400">Nessuna pagina registrata</span>
                      ) : (
                        <span className="text-slate-600">Pianificato</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                      {slot.isExamDay ? '0 pag.' : `${slot.plannedPages} pag.`}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                      {slot.isExamDay ? '—' : `${slot.pagesCompleted} pag.`}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {!slot.isExamDay && (
                        <div className="inline-flex items-center gap-1.5">
                          {!slot.skipped && slot.plannedPages > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateDailyPages(
                                  activeTableExam.id,
                                  slot.date,
                                  slot.plannedPages,
                                  true
                                )
                              }
                              className="px-2 py-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded"
                            >
                              Segna {slot.plannedPages}p
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onToggleSkipDay(activeTableExam.id, slot.date)
                            }
                            className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded"
                          >
                            {slot.skipped ? 'Ripristina' : 'Salta giorno'}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
