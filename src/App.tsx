import React, { useState, useEffect, useMemo } from 'react';
import {
  Exam,
  ExamPlanSummary,
  ExamTopicNote,
  computeExamPlan,
  createInitialExams,
  formatISODate,
} from './utils/studyPlanner';
import { DailyOverviewView } from './components/DailyOverviewView';
import { CalendarScheduleView } from './components/CalendarScheduleView';
import { ExamsManagerView } from './components/ExamsManagerView';
import { TopicNotesView } from './components/TopicNotesView';
import { NewExamModal } from './components/NewExamModal';

type ActiveTab = 'oggi' | 'calendario' | 'esami' | 'quaderno';

const STORAGE_KEY = 'medplan_studio_exams_v1';

export default function App() {
  const todayDate = useMemo(() => formatISODate(new Date()), []);

  const [exams, setExams] = useState<Exam[]>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Fallback ai dati iniziali
    }
    return createInitialExams(todayDate);
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('oggi');
  const [selectedTimerExamId, setSelectedTimerExamId] = useState<string>(
    () => exams[0]?.id || ''
  );
  const [selectedNotesExamId, setSelectedNotesExamId] = useState<string>(
    () => exams[0]?.id || ''
  );
  const [isNewExamModalOpen, setIsNewExamModalOpen] = useState<boolean>(false);
  const [prefilledExamDate, setPrefilledExamDate] = useState<string | undefined>(
    undefined
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(exams));
    } catch {
      // Ignore storage quota errors
    }
  }, [exams]);

  // Calcolo in tempo reale dei piani di studio per tutti gli esami
  const plans = useMemo(() => {
    const map: Record<string, ExamPlanSummary> = {};
    exams.forEach((exam) => {
      map[exam.id] = computeExamPlan(exam, todayDate);
    });
    return map;
  }, [exams, todayDate]);

  // Aggiorna pagine effettivamente studiate in un dato giorno (con rimodulazione automatica)
  const handleUpdateDailyPages = (
    examId: string,
    date: string,
    pagesCompleted: number,
    confirmed = true
  ) => {
    setExams((prev) =>
      prev.map((exam) => {
        if (exam.id !== examId) return exam;
        const existingLog = exam.dailyLogs[date];
        return {
          ...exam,
          dailyLogs: {
            ...exam.dailyLogs,
            [date]: {
              date,
              pagesCompleted: Math.max(0, pagesCompleted),
              skipped: false,
              confirmed,
              studyMinutes: existingLog?.studyMinutes ?? 0,
              note: existingLog?.note,
            },
          },
        };
      })
    );
  };

  // Segna o ripristina un giorno come "Non ho studiato" (skipped)
  const handleToggleSkipDay = (examId: string, date: string) => {
    setExams((prev) =>
      prev.map((exam) => {
        if (exam.id !== examId) return exam;
        const existing = exam.dailyLogs[date];
        const nextSkipped = !existing?.skipped;
        return {
          ...exam,
          dailyLogs: {
            ...exam.dailyLogs,
            [date]: {
              date,
              pagesCompleted: nextSkipped ? 0 : existing?.pagesCompleted ?? 0,
              skipped: nextSkipped,
              confirmed: true,
              studyMinutes: existing?.studyMinutes ?? 0,
              note: existing?.note,
            },
          },
        };
      })
    );
  };

  // Segna o ripristina un'intera data nel calendario come "Non ho studiato" su tutti gli esami attivi
  const handleToggleSkipAllExamsOnDate = (date: string, skip: boolean) => {
    setExams((prev) =>
      prev.map((exam) => {
        if (date < exam.startDate || date >= exam.examDate) return exam;
        const existing = exam.dailyLogs[date];
        return {
          ...exam,
          dailyLogs: {
            ...exam.dailyLogs,
            [date]: {
              date,
              pagesCompleted: skip ? 0 : existing?.pagesCompleted ?? 0,
              skipped: skip,
              confirmed: true,
              studyMinutes: existing?.studyMinutes ?? 0,
              note: existing?.note,
            },
          },
        };
      })
    );
  };

  // Aggiungi o togli pagine al totale di un esame
  const handleAdjustExamPages = (examId: string, delta: number) => {
    setExams((prev) =>
      prev.map((exam) => {
        if (exam.id !== examId) return exam;
        return {
          ...exam,
          totalPages: Math.max(10, exam.totalPages + delta),
        };
      })
    );
  };

  // Aggiungi o togli ripetizioni a un esame
  const handleAdjustExamRepetitions = (examId: string, delta: number) => {
    setExams((prev) =>
      prev.map((exam) => {
        if (exam.id !== examId) return exam;
        return {
          ...exam,
          repetitions: Math.min(10, Math.max(1, exam.repetitions + delta)),
        };
      })
    );
  };

  // Modifica generica campo esame
  const handleUpdateExamField = <K extends keyof Exam>(
    examId: string,
    field: K,
    value: Exam[K]
  ) => {
    setExams((prev) =>
      prev.map((exam) => (exam.id === examId ? { ...exam, [field]: value } : exam))
    );
  };

  // Registra sessione del Timer di Studio
  const handleLogStudySession = (
    examId: string,
    minutes: number,
    pagesRead: number
  ) => {
    setExams((prev) =>
      prev.map((exam) => {
        if (exam.id !== examId) return exam;
        const existing = exam.dailyLogs[todayDate];
        const currentPages = existing?.skipped ? 0 : existing?.pagesCompleted ?? 0;
        const currentMinutes = existing?.studyMinutes ?? 0;
        return {
          ...exam,
          dailyLogs: {
            ...exam.dailyLogs,
            [todayDate]: {
              date: todayDate,
              pagesCompleted: currentPages + Math.max(0, pagesRead),
              skipped: false,
              confirmed: true,
              studyMinutes: currentMinutes + Math.max(0, minutes),
              note: existing?.note,
            },
          },
        };
      })
    );
  };

  // Crea nuovo esame
  const handleCreateExam = (newExam: Exam) => {
    setExams((prev) => [...prev, newExam]);
    setSelectedTimerExamId(newExam.id);
    setSelectedNotesExamId(newExam.id);
  };

  // Elimina esame
  const handleDeleteExam = (examId: string) => {
    setExams((prev) => prev.filter((e) => e.id !== examId));
  };

  // Aggiungi nota/argomento al quaderno d'esame
  const handleAddNote = (
    examId: string,
    noteData: Omit<ExamTopicNote, 'id' | 'createdAt' | 'mastered'>
  ) => {
    const newNote: ExamTopicNote = {
      ...noteData,
      id: `note-${Date.now()}`,
      createdAt: todayDate,
      mastered: false,
    };

    setExams((prev) =>
      prev.map((exam) =>
        exam.id === examId
          ? { ...exam, notes: [newNote, ...exam.notes] }
          : exam
      )
    );
  };

  const handleToggleMastered = (examId: string, noteId: string) => {
    setExams((prev) =>
      prev.map((exam) =>
        exam.id === examId
          ? {
              ...exam,
              notes: exam.notes.map((n) =>
                n.id === noteId ? { ...n, mastered: !n.mastered } : n
              ),
            }
          : exam
      )
    );
  };

  const handleDeleteNote = (examId: string, noteId: string) => {
    setExams((prev) =>
      prev.map((exam) =>
        exam.id === examId
          ? {
              ...exam,
              notes: exam.notes.filter((n) => n.id !== noteId),
            }
          : exam
      )
    );
  };

  const handleOpenExamNotes = (examId: string) => {
    setSelectedNotesExamId(examId);
    setActiveTab('quaderno');
  };

  const handleOpenNewExamOnDate = (dateStr: string) => {
    setPrefilledExamDate(dateStr);
    setIsNewExamModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 Zone (Brand 1-line | 4 Nav Links single-line | 1 Primary CTA) */}
      <header className="flex items-center justify-between gap-8 px-6 py-4 bg-white border-b border-slate-200 sticky top-0 z-30">
        <a
          href="#oggi"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('oggi');
          }}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          MedPlan Studio
        </a>

        <nav
          aria-label="Navigazione principale"
          className="flex items-center gap-6 text-sm font-medium text-slate-600 overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => setActiveTab('oggi')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'oggi'
                ? 'border-blue-600 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Piano Oggi
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('calendario')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'calendario'
                ? 'border-blue-600 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Calendario Esami
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('esami')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'esami'
                ? 'border-blue-600 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Programma & Pagine
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('quaderno')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'quaderno'
                ? 'border-blue-600 text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Quaderno & Note
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => {
              setPrefilledExamDate(undefined);
              setIsNewExamModalOpen(true);
            }}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Nuovo Esame
          </button>
        </div>
      </header>

      {/* Contenuto Principale */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'oggi' && (
          <DailyOverviewView
            todayDate={todayDate}
            exams={exams}
            plans={plans}
            selectedTimerExamId={selectedTimerExamId || exams[0]?.id || ''}
            onSelectTimerExam={setSelectedTimerExamId}
            onUpdateDailyPages={handleUpdateDailyPages}
            onToggleSkipDay={handleToggleSkipDay}
            onAdjustExamPages={handleAdjustExamPages}
            onAdjustExamRepetitions={handleAdjustExamRepetitions}
            onLogStudySession={handleLogStudySession}
            onOpenExamNotes={handleOpenExamNotes}
            onOpenNewExamModal={() => {
              setPrefilledExamDate(undefined);
              setIsNewExamModalOpen(true);
            }}
          />
        )}

        {activeTab === 'calendario' && (
          <CalendarScheduleView
            todayDate={todayDate}
            exams={exams}
            plans={plans}
            onUpdateDailyPages={handleUpdateDailyPages}
            onToggleSkipDay={handleToggleSkipDay}
            onToggleSkipAllExamsOnDate={handleToggleSkipAllExamsOnDate}
            onOpenNewExamOnDate={handleOpenNewExamOnDate}
            onUpdateExamDate={(examId, newDate) =>
              handleUpdateExamField(examId, 'examDate', newDate)
            }
          />
        )}

        {activeTab === 'esami' && (
          <ExamsManagerView
            todayDate={todayDate}
            exams={exams}
            plans={plans}
            onOpenNewExamModal={() => {
              setPrefilledExamDate(undefined);
              setIsNewExamModalOpen(true);
            }}
            onUpdateExamField={handleUpdateExamField}
            onAdjustExamPages={handleAdjustExamPages}
            onDeleteExam={handleDeleteExam}
            onOpenExamNotes={handleOpenExamNotes}
          />
        )}

        {activeTab === 'quaderno' && (
          <TopicNotesView
            exams={exams}
            selectedExamId={selectedNotesExamId || exams[0]?.id || ''}
            onSelectExam={setSelectedNotesExamId}
            onAddNote={handleAddNote}
            onToggleMastered={handleToggleMastered}
            onDeleteNote={handleDeleteNote}
          />
        )}
      </main>

      {/* Footer sobrio con azione di ripristino dati demo */}
      <footer className="border-t border-slate-200 bg-white px-6 py-4 mt-12">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>
            MedPlan Studio · Calcolo e rimodulazione dinamica delle pagine sui giorni utili (giorno d’esame escluso)
          </span>
          <button
            type="button"
            onClick={() => {
              const resetData = createInitialExams(todayDate);
              setExams(resetData);
              setSelectedTimerExamId(resetData[0]?.id || '');
              setSelectedNotesExamId(resetData[0]?.id || '');
            }}
            className="text-slate-600 hover:text-slate-900 underline"
          >
            Ripristina Esami Dimostrativi
          </button>
        </div>
      </footer>

      <NewExamModal
        isOpen={isNewExamModalOpen}
        todayDate={todayDate}
        prefilledExamDate={prefilledExamDate}
        onClose={() => setIsNewExamModalOpen(false)}
        onCreateExam={handleCreateExam}
      />
    </div>
  );
}
