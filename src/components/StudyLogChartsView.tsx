import React, { useState, useMemo } from 'react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  ReferenceLine,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Clock,
  BookOpen,
  Plus,
  Search,
  Trash2,
  Check,
  Pencil,
  BarChart3,
  FileSpreadsheet,
} from 'lucide-react';
import { Exam, formatItalianDate } from '../utils/studyPlanner';
import {
  StudySessionRecord,
  buildDailyStudyChartData,
  buildExamTimeBreakdown,
  computeWorkLogSummary,
  formatDurationItalian,
} from '../utils/sessionAnalytics';

interface StudyLogChartsViewProps {
  todayDate: string;
  exams: Exam[];
  sessions: StudySessionRecord[];
  onAddManualSession: (session: Omit<StudySessionRecord, 'id'>) => void;
  onUpdateSessionTopics: (sessionId: string, topicsStudied: string) => void;
  onDeleteSession: (sessionId: string) => void;
}

export const StudyLogChartsView: React.FC<StudyLogChartsViewProps> = ({
  todayDate,
  exams,
  sessions,
  onAddManualSession,
  onUpdateSessionTopics,
  onDeleteSession,
}) => {
  const [periodDays, setPeriodDays] = useState<7 | 14>(7);
  const [chartExamFilter, setChartExamFilter] = useState<string>('all');
  const [logSearch, setLogSearch] = useState<string>('');
  const [logExamFilter, setLogExamFilter] = useState<string>('all');

  // Form registrazione manuale sessione
  const [manualExamId, setManualExamId] = useState<string>(exams[0]?.id || '');
  const [manualDate, setManualDate] = useState<string>(todayDate);
  const [manualMinutes, setManualMinutes] = useState<string>('45');
  const [manualPages, setManualPages] = useState<string>('10');
  const [manualTopics, setManualTopics] = useState<string>('');
  const [manualError, setManualError] = useState<string | null>(null);

  // Modifica inline argomenti di una sessione salvata
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTopicsDraft, setEditingTopicsDraft] = useState<string>('');

  const summary = useMemo(
    () => computeWorkLogSummary(sessions, todayDate),
    [sessions, todayDate]
  );

  const dailyChartData = useMemo(
    () => buildDailyStudyChartData(sessions, todayDate, periodDays, chartExamFilter),
    [sessions, todayDate, periodDays, chartExamFilter]
  );

  const examBreakdown = useMemo(
    () => buildExamTimeBreakdown(sessions, exams),
    [sessions, exams]
  );

  // Dati grafico andamento voti simulazioni scritto (/30) per esami di Ingegneria
  const mockScoreChartData = useMemo(() => {
    const rows: Array<{
      id: string;
      date: string;
      label: string;
      examId: string;
      examTitle: string;
      paperTitle: string;
      score: number;
      durationMinutes: number;
      unsolvedNotes: string;
    }> = [];

    exams.forEach((ex) => {
      if (chartExamFilter !== 'all' && ex.id !== chartExamFilter) return;
      (ex.mockExams || []).forEach((m) => {
        rows.push({
          id: m.id,
          date: m.date,
          label: formatItalianDate(m.date).slice(0, 6),
          examId: ex.id,
          examTitle: ex.title,
          paperTitle: m.paperTitle,
          score: Math.min(31, Math.max(0, m.score)),
          durationMinutes: m.durationMinutes,
          unsolvedNotes: m.unsolvedNotes,
        });
      });
    });

    return rows.sort((a, b) => a.date.localeCompare(b.date));
  }, [exams, chartExamFilter]);

  const hasEngineeringExams = useMemo(
    () =>
      exams.some(
        (ex) => ex.studyMode === 'ingegneria' || (ex.mockExams && ex.mockExams.length > 0)
      ),
    [exams]
  );

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (logExamFilter !== 'all' && s.examId !== logExamFilter) return false;
      if (logSearch.trim()) {
        const q = logSearch.toLowerCase();
        return (
          s.topicsStudied.toLowerCase().includes(q) ||
          s.examTitle.toLowerCase().includes(q) ||
          s.mode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [sessions, logExamFilter, logSearch]);

  const handleCreateManualSession = (e: React.FormEvent) => {
    e.preventDefault();
    const chosenExam = exams.find((ex) => ex.id === (manualExamId || exams[0]?.id));
    if (!chosenExam) {
      setManualError('Crea prima almeno un esame per registrare una sessione di studio.');
      return;
    }
    const mins = parseInt(manualMinutes, 10);
    if (isNaN(mins) || mins < 1 || mins > 1440) {
      setManualError('Inserisci una durata valida tra 1 e 1440 minuti.');
      return;
    }
    const pages = Math.max(0, parseInt(manualPages, 10) || 0);
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    onAddManualSession({
      examId: chosenExam.id,
      examTitle: chosenExam.title,
      date: manualDate || todayDate,
      startedAt: hhmm,
      durationMinutes: mins,
      pagesCompleted: pages,
      topicsStudied:
        manualTopics.trim() || 'Sessione di studio senza argomento specificato',
      mode: 'Manuale',
    });

    setManualTopics('');
    setManualError(null);
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip Registro Tempo */}
      <section
        aria-label="Riepilogo registro del lavoro e tempo di studio"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Tempo Totale Registrato
          </div>
          <div
            data-testid="worklog-total-time"
            className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900"
          >
            {summary.totalHoursFormatted}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {summary.totalMinutes} minuti complessivi
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Sessioni di Studio Completate
          </div>
          <div
            data-testid="worklog-total-sessions"
            className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900"
          >
            {summary.totalSessions}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {summary.totalPagesInSessions} pagine registrate nelle sessioni
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Media Giornaliera (Ultimi 7 gg)
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-blue-700">
            {formatDurationItalian(summary.last7DaysAvgMinutes)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            Totale ultimi 7 gg: {formatDurationItalian(summary.last7DaysMinutes)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Ritmo Medio di Studio
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {summary.avgPagesPerHour} pag./ora
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Calcolato sulle sessioni con pagine e timer
          </div>
        </div>
      </section>

      {/* Sezione Grafici: Andamento Giornaliero + Ripartizione per Esame */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Grafico a barre giornaliero (8 colonne) */}
        <section
          aria-label="Grafico andamento tempo di studio giornaliero"
          className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Grafico Tempo di Studio Giornaliero</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ogni sessione registrata con il timer o manualmente aggiorna automaticamente questo grafico (minuti al giorno).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => setPeriodDays(7)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    periodDays === 7
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  7 giorni
                </button>
                <button
                  type="button"
                  onClick={() => setPeriodDays(14)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    periodDays === 14
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  14 giorni
                </button>
              </div>

              <select
                aria-label="Filtra grafico per esame"
                value={chartExamFilter}
                onChange={(e) => setChartExamFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 max-w-[200px]"
              >
                <option value="all">Tutti gli esami</option>
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="h-[260px] w-full" data-testid="study-time-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dailyChartData}
                margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  unit="m"
                />
                <Tooltip
                  cursor={{ fill: '#f1f5f9' }}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#ffffff',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown, name: unknown) => {
                    const num = Number(value || 0);
                    if (name === 'minutes') {
                      return [`${num} min (${formatDurationItalian(num)})`, 'Tempo studiato'];
                    }
                    return [String(num), String(name)];
                  }}
                />
                <Bar
                  dataKey="minutes"
                  name="minutes"
                  fill="#2563eb"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={44}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Ripartizione Tempo per Esame (4 colonne) */}
        <section
          aria-label="Distribuzione tempo di studio per esame"
          className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4"
        >
          <div className="pb-3 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900">
              Tempo Dedicato per Esame
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Confronto tra ore investite, sessioni e velocità media di lettura.
            </p>
          </div>

          {examBreakdown.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Avvia il timer in "Piano Oggi" o registra una sessione manuale per visualizzare la ripartizione per materia.
            </div>
          ) : (
            <div className="space-y-4 flex-1">
              {examBreakdown.map((item) => (
                <div key={item.examId} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {item.examTitle}
                    </span>
                    <span className="text-xs font-mono font-bold tabular-nums text-blue-700 shrink-0">
                      {formatDurationItalian(item.totalMinutes)} ({item.sharePercentage}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-blue-600 h-full transition-transform duration-150 origin-left"
                      style={{ transform: `scaleX(${item.sharePercentage / 100})` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                    <span>
                      {item.sessionCount} sessioni · {item.totalPages} pag.
                    </span>
                    <span>{item.pagesPerHour} pag./ora</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Sezione Ingegneria: Grafico Andamento Voti Simulazioni Scritto (/30) */}
      {hasEngineeringExams && (
        <section
          aria-label="Andamento voti simulazioni prova scritta"
          data-testid="mock-exam-scores-section"
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>Andamento Voti Simulazioni Scritto (/30)</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Evoluzione dei punteggi nelle prove scritte cronometrate (soglia sufficienza 18/30) ed esercizi lasciati in sospeso.
              </p>
            </div>
            {mockScoreChartData.length > 0 && (
              <div className="text-xs font-mono tabular-nums text-indigo-800 font-semibold">
                {mockScoreChartData.length} simulazioni · Media:{' '}
                {(
                  mockScoreChartData.reduce((s, r) => s + Math.min(30, r.score), 0) /
                  mockScoreChartData.length
                ).toFixed(1)}
                /30
              </div>
            )}
          </div>

          {mockScoreChartData.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              Avvia il preset “Scritto 120m” o “Scritto 180m” nel Timer di Piano Oggi per registrare la prima simulazione cronometrata con voto /30.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 h-[220px] w-full" data-testid="mock-score-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={mockScoreChartData}
                    margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={{ stroke: '#cbd5e1' }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[12, 31]}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <ReferenceLine
                      y={18}
                      stroke="#10b981"
                      strokeDasharray="4 4"
                      label={{
                        value: '18/30',
                        position: 'insideTopRight',
                        fill: '#047857',
                        fontSize: 11,
                      }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: 'none',
                        borderRadius: '8px',
                        color: '#ffffff',
                        fontSize: '12px',
                      }}
                      formatter={(value: unknown) => {
                        const v = Number(value || 0);
                        return [v === 31 ? '30 e Lode' : `${v}/30`, 'Voto simulazione'];
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="score"
                      stroke="#4f46e5"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#4f46e5', strokeWidth: 2, stroke: '#ffffff' }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="lg:col-span-5 space-y-2 max-h-[220px] overflow-y-auto pr-1">
                {[...mockScoreChartData].reverse().map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-900 truncate">
                        {m.paperTitle}
                      </span>
                      <span
                        className={`font-mono font-bold tabular-nums shrink-0 ${
                          m.score >= 18 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {m.score === 31 ? '30L' : `${m.score}/30`}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {formatItalianDate(m.date)} · {m.examTitle} · {m.durationMinutes}m
                    </div>
                    {m.unsolvedNotes && (
                      <div className="text-[11px] text-amber-800">
                        Da riprendere: {m.unsolvedNotes}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Form Registrazione Rapida Sessione Manuale */}
      <section
        aria-label="Registra sessione di studio manuale"
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="pb-3 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Aggiungi Sessione al Registro (Senza Timer Attivo)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Hai studiato offline o in biblioteca? Inserisci durata, pagine e argomenti trattati per aggiornare subito grafico e registro.
          </p>
        </div>

        <form onSubmit={handleCreateManualSession} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
            <div className="lg:col-span-3">
              <label
                htmlFor="manual-session-exam"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Esame
              </label>
              <select
                id="manual-session-exam"
                value={manualExamId || exams[0]?.id || ''}
                onChange={(e) => setManualExamId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="manual-session-date"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Data
              </label>
              <input
                id="manual-session-date"
                type="date"
                value={manualDate}
                onChange={(e) => setManualDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              />
            </div>

            <div className="lg:col-span-1">
              <label
                htmlFor="manual-session-minutes"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Minuti
              </label>
              <input
                id="manual-session-minutes"
                type="number"
                min={1}
                max={1440}
                value={manualMinutes}
                onChange={(e) => setManualMinutes(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-mono font-bold tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              />
            </div>

            <div className="lg:col-span-1">
              <label
                htmlFor="manual-session-pages"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Pagine
              </label>
              <input
                id="manual-session-pages"
                type="number"
                min={0}
                max={2000}
                value={manualPages}
                onChange={(e) => setManualPages(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-mono font-bold tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              />
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="manual-session-topics"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Argomenti studiati nella sessione
              </label>
              <input
                id="manual-session-topics"
                type="text"
                maxLength={500}
                value={manualTopics}
                onChange={(e) => setManualTopics(e.target.value)}
                placeholder="Es. Fisiopatologia dello shock cardiogeno..."
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              />
            </div>

            <div className="lg:col-span-2">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Salva Sessione</span>
              </button>
            </div>
          </div>

          {manualError && (
            <p role="alert" className="text-xs text-rose-600 font-medium">
              {manualError}
            </p>
          )}
        </form>
      </section>

      {/* Registro Cronologico Completo delle Sessioni di Studio */}
      <section
        aria-label="Registro cronologico delle sessioni e argomenti studiati"
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Registro Cronologico del Lavoro & Argomenti Studiati
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Storico completo di ogni sessione cronometrata o manuale, con possibilità di aggiornare gli argomenti trattati.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filtra registro per esame"
              value={logExamFilter}
              onChange={(e) => setLogExamFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            >
              <option value="all">Tutti gli esami ({sessions.length})</option>
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title}
                </option>
              ))}
            </select>

            <div className="relative min-w-[210px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Cerca argomento studiato..."
                aria-label="Cerca tra gli argomenti studiati nel registro"
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              />
            </div>
          </div>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <BookOpen className="w-7 h-7 text-slate-400 mx-auto" />
            <p className="text-xs text-slate-500">
              Nessuna sessione di studio registrata corrisponde ai filtri selezionati.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 bg-slate-50">
                  <th className="py-2.5 px-3 font-semibold">Data & Ora</th>
                  <th className="py-2.5 px-3 font-semibold">Esame</th>
                  <th className="py-2.5 px-3 font-semibold">Argomenti Studiati</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Durata</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Pagine</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Azioni</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSessions.map((session) => {
                  const isEditing = editingSessionId === session.id;
                  return (
                    <tr key={session.id} className="hover:bg-slate-50 align-top">
                      <td className="py-3 px-3 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        <div>{formatItalianDate(session.date)}</div>
                        <div className="text-[11px] text-slate-500">
                          {session.startedAt} · {session.mode}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-900 max-w-[200px]">
                        {session.examTitle}
                      </td>
                      <td className="py-3 px-3 text-slate-700 min-w-[260px]">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              maxLength={500}
                              aria-label="Modifica argomenti studiati"
                              value={editingTopicsDraft}
                              onChange={(e) => setEditingTopicsDraft(e.target.value)}
                              className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-blue-400 rounded-md text-slate-900"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateSessionTopics(
                                  session.id,
                                  editingTopicsDraft.trim() || session.topicsStudied
                                );
                                setEditingSessionId(null);
                              }}
                              aria-label="Salva argomenti modificati"
                              className="p-1.5 bg-emerald-600 text-white rounded-md hover:bg-emerald-700"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="leading-relaxed">
                            {session.topicsStudied || 'Nessun argomento indicato'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-blue-700 whitespace-nowrap">
                        {formatDurationItalian(session.durationMinutes)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        <div>{session.pagesCompleted} pag.</div>
                        {typeof session.exercisesCompleted === 'number' &&
                          session.exercisesCompleted > 0 && (
                            <div className="text-[11px] text-indigo-700 font-semibold">
                              +{session.exercisesCompleted} ex.
                            </div>
                          )}
                        {typeof session.mockScore === 'number' && (
                          <div className="text-[11px] text-emerald-700 font-semibold">
                            Voto {session.mockScore === 31 ? '30L' : `${session.mockScore}/30`}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSessionId(session.id);
                              setEditingTopicsDraft(session.topicsStudied);
                            }}
                            aria-label={`Modifica argomenti della sessione del ${session.date}`}
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSession(session.id)}
                            aria-label={`Elimina sessione del ${session.date}`}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
