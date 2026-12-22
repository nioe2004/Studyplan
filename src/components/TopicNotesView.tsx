import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  CheckCircle2,
  Circle,
  Trash2,
  BookMarked,
  Quote,
  Brain,
  Download,
  Printer,
  Clock,
} from 'lucide-react';
import {
  Exam,
  ExamPlanSummary,
  ExamTopicNote,
  NoteCategory,
  formatItalianDate,
} from '../utils/studyPlanner';
import {
  RecallRating,
  getDueReviewItems,
  generateExamSummaryText,
} from '../utils/studyInsights';
import { OralRecallSimulator } from './OralRecallSimulator';

interface TopicNotesViewProps {
  todayDate: string;
  exams: Exam[];
  plans: Record<string, ExamPlanSummary>;
  selectedExamId: string;
  studentLabel: string;
  initialMode?: 'notes' | 'simulator';
  onSelectExam: (examId: string) => void;
  onAddNote: (
    examId: string,
    note: Omit<ExamTopicNote, 'id' | 'createdAt' | 'mastered'>
  ) => void;
  onToggleMastered: (examId: string, noteId: string) => void;
  onRateNote: (examId: string, noteId: string, rating: RecallRating) => void;
  onDeleteNote: (examId: string, noteId: string) => void;
}

const CATEGORY_META: Record<
  NoteCategory,
  {
    label: string;
    shortLabel: string;
    description: string;
    accentText: string;
  }
> = {
  review: {
    label: 'Argomenti da Rivedere di Più',
    shortLabel: 'Da Rivedere',
    description:
      'Concetti complessi, diagnosi differenziali e capitoli ad alta priorità da ripassare prima dell’appello.',
    accentText: 'text-amber-800',
  },
  new_topic: {
    label: 'Argomenti Nuovi da Studiare',
    shortLabel: 'Argomenti Nuovi',
    description:
      'Capitoli non ancora affrontati, nuove linee guida o integrazioni di programma.',
    accentText: 'text-blue-800',
  },
  professor_note: {
    label: 'Note & Citazioni del Professore (Verbatim)',
    shortLabel: 'Note del Professore',
    description:
      'Indicazioni testuali dette a lezione dal docente, criteri richiesti all’orale e punti da non dimenticare mai.',
    accentText: 'text-emerald-800',
  },
  formula_theorem: {
    label: 'Formulario, Teoremi & Ipotesi di Validità',
    shortLabel: 'Formulario & Teoremi',
    description:
      'Formule chiave, enunciati di teoremi e ipotesi di validità (es. De Saint-Venant, Cauchy-Riemann, Nyquist).',
    accentText: 'text-indigo-800',
  },
  error_log: {
    label: 'Registro Errori Ricorrenti negli Esercizi',
    shortLabel: 'Registro Errori',
    description:
      'Errori di segno, condizioni al contorno, unità di misura o passaggi algebrici da ricontrollare allo scritto.',
    accentText: 'text-rose-800',
  },
};

export const TopicNotesView: React.FC<TopicNotesViewProps> = ({
  todayDate,
  exams,
  plans,
  selectedExamId,
  studentLabel,
  initialMode = 'notes',
  onSelectExam,
  onAddNote,
  onToggleMastered,
  onRateNote,
  onDeleteNote,
}) => {
  const activeExam =
    exams.find((e) => e.id === selectedExamId) || exams[0] || null;

  const [viewMode, setViewMode] = useState<'notes' | 'simulator'>(initialMode);
  const [categoryFilter, setCategoryFilter] = useState<NoteCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [newCategory, setNewCategory] = useState<NoteCategory>('review');
  const [newTitle, setNewTitle] = useState<string>('');
  const [newContent, setNewContent] = useState<string>('');
  const [newPageRef, setNewPageRef] = useState<string>('');
  const [newPriority, setNewPriority] = useState<'alta' | 'media' | 'bassa'>('alta');
  const [formError, setFormError] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  useEffect(() => {
    setViewMode(initialMode);
  }, [initialMode]);

  if (!activeExam) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
        Aggiungi prima un esame per utilizzare il Quaderno Argomenti & Note.
      </div>
    );
  }

  const activePlan = plans[activeExam.id];
  const dueThisExamCount = getDueReviewItems([activeExam], todayDate).length;
  const dueAllCount = getDueReviewItems(exams, todayDate).length;

  const handleCreateNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) {
      setFormError(
        'Inserisci sia il titolo dell’argomento sia il contenuto o la nota del professore.'
      );
      return;
    }

    onAddNote(activeExam.id, {
      category: newCategory,
      title: newTitle.trim(),
      content: newContent.trim(),
      pageReference: newPageRef.trim() || undefined,
      priority: newPriority,
    });

    setNewTitle('');
    setNewContent('');
    setNewPageRef('');
    setFormError(null);
  };

  const handleDownloadSummary = () => {
    const content = generateExamSummaryText(activeExam, activePlan, studentLabel);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const slug = activeExam.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-+|-+$/g, '');
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `scheda-pre-esame-${slug || 'esame'}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    setExportNotice(`Scheda pre-esame di ${activeExam.title} scaricata (.txt).`);
    window.setTimeout(() => setExportNotice(null), 4000);
  };

  const handlePrintSummary = () => {
    window.print();
  };

  const filteredNotes = activeExam.notes.filter((n) => {
    if (categoryFilter !== 'all' && n.category !== categoryFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        (n.pageReference && n.pageReference.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const countByCat = {
    review: activeExam.notes.filter((n) => n.category === 'review').length,
    new_topic: activeExam.notes.filter((n) => n.category === 'new_topic').length,
    professor_note: activeExam.notes.filter((n) => n.category === 'professor_note')
      .length,
    formula_theorem: activeExam.notes.filter((n) => n.category === 'formula_theorem')
      .length,
    error_log: activeExam.notes.filter((n) => n.category === 'error_log').length,
  };

  const isEngineeringExam = activeExam.studyMode === 'ingegneria';
  const formCategories: NoteCategory[] = isEngineeringExam
    ? ['formula_theorem', 'error_log', 'review', 'new_topic', 'professor_note']
    : ['review', 'new_topic', 'professor_note', 'formula_theorem', 'error_log'];

  const profNotes = activeExam.notes.filter((n) => n.category === 'professor_note');
  const reviewNotes = activeExam.notes.filter((n) => n.category === 'review');
  const newTopicNotes = activeExam.notes.filter((n) => n.category === 'new_topic');
  const formulaNotes = activeExam.notes.filter((n) => n.category === 'formula_theorem');
  const errorLogNotes = activeExam.notes.filter((n) => n.category === 'error_log');

  return (
    <div className="space-y-6">
      {/* Barra Selettore Esame, Modalità Quaderno/Simulatore ed Esportazione Scheda */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500">
              Quaderno Scientifico, Ripasso Spaziato & Scheda Pre-Esame
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="notes-exam-selector" className="sr-only">
                Seleziona Esame
              </label>
              <select
                id="notes-exam-selector"
                value={activeExam.id}
                onChange={(e) => onSelectExam(e.target.value)}
                className="px-3.5 py-2 text-sm font-bold bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title} ({ex.professor})
                  </option>
                ))}
              </select>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {activeExam.notes.filter((n) => n.mastered).length}/
                {activeExam.notes.length} padroneggiati · {dueThisExamCount} in
                scadenza oggi
              </span>
            </div>
          </div>

          {/* Pulsanti Esportazione & Stampa Scheda Pre-Esame */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadSummary}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Scarica Scheda (.txt)</span>
            </button>
            <button
              type="button"
              onClick={handlePrintSummary}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Stampa Scheda</span>
            </button>
          </div>
        </div>

        {/* Riga inferiore: Selettore Modalità (Quaderno vs Simulatore Orale) + Ricerca */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('notes')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'notes'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookMarked className="w-3.5 h-3.5" />
              <span>Quaderno & Appunti ({activeExam.notes.length})</span>
            </button>
            <button
              type="button"
              data-testid="toggle-oral-simulator-btn"
              onClick={() => setViewMode('simulator')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'simulator'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Brain className="w-3.5 h-3.5" />
              <span>
                Simulatore Orale & Ripasso ({dueAllCount} in scadenza)
              </span>
            </button>
          </div>

          {viewMode === 'notes' && (
            <div className="relative min-w-[240px] flex-1 max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cerca argomento, farmaco, nota..."
                aria-label="Cerca tra gli argomenti e le note dell'esame"
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          )}
        </div>

        {exportNotice && (
          <div
            role="status"
            className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2"
          >
            {exportNotice}
          </div>
        )}
      </div>

      {/* Modalità Simulatore Orale (Active Recall & Spaced Repetition) */}
      {viewMode === 'simulator' ? (
        <div className="no-print">
          <OralRecallSimulator
            todayDate={todayDate}
            exam={activeExam}
            allExams={exams}
            onRateNote={onRateNote}
          />
        </div>
      ) : (
        /* Layout a 2 colonne: Form di inserimento a sinistra + Schede Argomenti a destra */
        <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Form Inserimento Nuovo Argomento o Citazione del Professore (4 col) */}
          <form
            onSubmit={handleCreateNote}
            className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                Aggiungi al Quaderno di {activeExam.title}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Registra argomenti da rivedere, nuovi capitoli o trascrivi fedelmente le indicazioni del docente.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tipologia di annotazione
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {formCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    data-testid={`note-category-btn-${cat}`}
                    onClick={() => setNewCategory(cat)}
                    className={`px-3 py-2 text-left text-xs font-semibold rounded-lg border transition-colors ${
                      newCategory === cat
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {CATEGORY_META[cat].label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="note-title-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Titolo Argomento / Capitolo
              </label>
              <input
                id="note-title-input"
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Es. Fisiopatologia dello shock settico e lattacidemia"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="note-pages-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Pagine / Lezione
                </label>
                <input
                  id="note-pages-input"
                  type="text"
                  value={newPageRef}
                  onChange={(e) => setNewPageRef(e.target.value)}
                  placeholder="Es. pp. 140–155"
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="note-priority-select"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Priorità d’esame
                </label>
                <select
                  id="note-priority-select"
                  value={newPriority}
                  onChange={(e) =>
                    setNewPriority(e.target.value as 'alta' | 'media' | 'bassa')
                  }
                  className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                >
                  <option value="alta">Alta priorità</option>
                  <option value="media">Media priorità</option>
                  <option value="bassa">Bassa priorità</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="note-content-textarea"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {newCategory === 'professor_note'
                  ? 'Citazione fedele del Professore (non verrà modificata)'
                  : newCategory === 'formula_theorem'
                  ? 'Formula, enunciato del teorema e ipotesi di validità'
                  : newCategory === 'error_log'
                  ? 'Descrizione dell’errore ricorrente e controllo anti-errore'
                  : 'Dettagli tecnici, terminologia scientifica e punti chiave'}
              </label>
              <textarea
                id="note-content-textarea"
                rows={4}
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder={
                  newCategory === 'professor_note'
                    ? 'Trascrivi esattamente le parole del professore senza alterazioni...'
                    : newCategory === 'formula_theorem'
                    ? 'Scrivi la formula/teorema e specifica le ipotesi di applicabilità...'
                    : newCategory === 'error_log'
                    ? 'Es. Dimenticato il segno meno nel PLV / unità di misura in kN vs N...'
                    : 'Descrivi i punti specifici da ripassare o approfondire...'
                }
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs text-rose-600 font-medium">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Salva nel Quaderno d’Esame</span>
            </button>
          </form>

          {/* Elenco Argomenti e Note diviso per Categoria (8 col) */}
          <div className="lg:col-span-8 space-y-4">
            {/* Tab Filtri Categoria */}
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-200/70 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tutti ({activeExam.notes.length})
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter('review')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === 'review'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Da Rivedere di Più ({countByCat.review})
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter('new_topic')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === 'new_topic'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Argomenti Nuovi ({countByCat.new_topic})
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter('professor_note')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === 'professor_note'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Note del Professore ({countByCat.professor_note})
              </button>
              {(isEngineeringExam || countByCat.formula_theorem > 0) && (
                <button
                  type="button"
                  data-testid="filter-cat-formula_theorem"
                  onClick={() => setCategoryFilter('formula_theorem')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === 'formula_theorem'
                      ? 'bg-white text-indigo-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Formulario & Teoremi ({countByCat.formula_theorem})
                </button>
              )}
              {(isEngineeringExam || countByCat.error_log > 0) && (
                <button
                  type="button"
                  data-testid="filter-cat-error_log"
                  onClick={() => setCategoryFilter('error_log')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === 'error_log'
                      ? 'bg-white text-rose-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Registro Errori ({countByCat.error_log})
                </button>
              )}
            </div>

            {filteredNotes.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
                <BookMarked className="w-7 h-7 text-slate-400 mx-auto" />
                <h4 className="text-sm font-semibold text-slate-900">
                  Nessuna voce trovata in questa sezione
                </h4>
                <p className="text-xs text-slate-500">
                  Usa il modulo a sinistra per annotare gli argomenti ostici, i nuovi capitoli o le indicazioni esatte del professore.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredNotes.map((note) => {
                  const meta = CATEGORY_META[note.category];
                  const isDueToday = note.nextReviewDate
                    ? note.nextReviewDate <= todayDate
                    : !note.mastered;

                  return (
                    <article
                      key={note.id}
                      className={`bg-white border rounded-xl p-4 transition-colors ${
                        note.mastered
                          ? 'border-slate-200 bg-slate-50/60'
                          : 'border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 flex-1">
                          {/* Metadati puliti non inscatolati con separatori tipografici */}
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className={`font-semibold ${meta.accentText}`}>
                              {meta.shortLabel}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              Priorità:{' '}
                              <strong className="text-slate-700 capitalize">
                                {note.priority}
                              </strong>
                            </span>
                            {note.pageReference && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums text-slate-700">
                                  {note.pageReference}
                                </span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              Annotato il {formatItalianDate(note.createdAt)}
                            </span>
                            {note.category === 'professor_note' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                  <Quote className="w-3 h-3" />
                                  <span>Citazione Verbatim Docente</span>
                                </span>
                              </>
                            )}
                            {note.nextReviewDate ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={`inline-flex items-center gap-1 font-mono tabular-nums ${
                                    isDueToday
                                      ? 'text-amber-700 font-semibold'
                                      : 'text-slate-600'
                                  }`}
                                >
                                  <Clock className="w-3 h-3" />
                                  <span>
                                    {isDueToday
                                      ? 'Ripasso consigliato oggi'
                                      : `Prossimo ripasso: ${formatItalianDate(
                                          note.nextReviewDate
                                        )}`}
                                  </span>
                                </span>
                              </>
                            ) : null}
                          </div>

                          <h4 className="text-sm font-bold text-slate-900">
                            {note.title}
                          </h4>

                          <p className="text-xs text-slate-700 leading-relaxed pt-1 whitespace-pre-line">
                            {note.content}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onToggleMastered(activeExam.id, note.id)}
                            aria-label={
                              note.mastered
                                ? `Segna "${note.title}" come ancora da ripassare`
                                : `Segna "${note.title}" come padroneggiato`
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                              note.mastered
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {note.mastered ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Ripassato</span>
                              </>
                            ) : (
                              <>
                                <Circle className="w-3.5 h-3.5 text-slate-400" />
                                <span>Da ripassare</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onDeleteNote(activeExam.id, note.id)}
                            aria-label={`Elimina nota "${note.title}"`}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Scheda Pre-Esame formattata esclusivamente per la stampa (window.print) */}
      <section
        aria-label="Scheda pre-esame stampabile"
        className="print-only space-y-6 text-slate-900"
      >
        <div className="border-b-2 border-slate-900 pb-3">
          <div className="text-xs uppercase tracking-wider text-slate-600">
            MedPlan Studio · Scheda di Ripasso Pre-Esame
          </div>
          <h1 className="text-2xl font-bold mt-1">{activeExam.title}</h1>
          <div className="text-xs text-slate-700 mt-1 font-mono tabular-nums">
            Studente: {studentLabel} · Docente: {activeExam.professor} ·{' '}
            {activeExam.cfu} CFU · Appello: {formatItalianDate(activeExam.examDate)}
          </div>
          {activePlan && (
            <div className="text-xs text-slate-700 mt-0.5 font-mono tabular-nums">
              Avanzamento: {activePlan.totalCompletedVolume}/
              {activePlan.totalTargetVolume} pag.-studio (
              {activePlan.completionPercentage}%) · Ripetizioni:{' '}
              {activeExam.repetitions}× · Giorni cuscinetto:{' '}
              {activeExam.bufferDays ?? 0}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wide border-b border-slate-300 pb-1">
            1. Indicazioni e Citazioni del Professore (Verbatim)
          </h2>
          {profNotes.length === 0 ? (
            <p className="text-xs text-slate-600">
              Nessuna indicazione del professore registrata.
            </p>
          ) : (
            profNotes.map((n, idx) => (
              <div key={n.id} className="space-y-0.5">
                <div className="text-xs font-bold">
                  {idx + 1}. {n.title}{' '}
                  {n.pageReference ? `[${n.pageReference}]` : ''}
                </div>
                <p className="text-xs whitespace-pre-line leading-relaxed">
                  {n.content}
                </p>
              </div>
            ))
          )}
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wide border-b border-slate-300 pb-1">
            2. Argomenti da Rivedere di Più
          </h2>
          {reviewNotes.length === 0 ? (
            <p className="text-xs text-slate-600">
              Nessun argomento da rivedere registrato.
            </p>
          ) : (
            reviewNotes.map((n, idx) => (
              <div key={n.id} className="space-y-0.5">
                <div className="text-xs font-bold">
                  {idx + 1}. {n.title}{' '}
                  {n.pageReference ? `[${n.pageReference}]` : ''} — Priorità:{' '}
                  {n.priority} ({n.mastered ? 'Padroneggiato' : 'Da ripassare'})
                </div>
                <p className="text-xs whitespace-pre-line leading-relaxed">
                  {n.content}
                </p>
              </div>
            ))
          )}
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wide border-b border-slate-300 pb-1">
            3. Argomenti Nuovi / Integrazioni di Programma
          </h2>
          {newTopicNotes.length === 0 ? (
            <p className="text-xs text-slate-600">
              Nessun argomento nuovo registrato.
            </p>
          ) : (
            newTopicNotes.map((n, idx) => (
              <div key={n.id} className="space-y-0.5">
                <div className="text-xs font-bold">
                  {idx + 1}. {n.title}{' '}
                  {n.pageReference ? `[${n.pageReference}]` : ''} (
                  {n.mastered ? 'Completato' : 'Da studiare'})
                </div>
                <p className="text-xs whitespace-pre-line leading-relaxed">
                  {n.content}
                </p>
              </div>
            ))
          )}
        </div>

        {formulaNotes.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wide border-b border-slate-300 pb-1">
              4. Formulario, Teoremi & Ipotesi di Validità
            </h2>
            {formulaNotes.map((n, idx) => (
              <div key={n.id} className="space-y-0.5">
                <div className="text-xs font-bold">
                  {idx + 1}. {n.title} {n.pageReference ? `[${n.pageReference}]` : ''}
                </div>
                <p className="text-xs whitespace-pre-line leading-relaxed">{n.content}</p>
              </div>
            ))}
          </div>
        )}

        {errorLogNotes.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wide border-b border-slate-300 pb-1">
              5. Registro Errori Ricorrenti negli Esercizi
            </h2>
            {errorLogNotes.map((n, idx) => (
              <div key={n.id} className="space-y-0.5">
                <div className="text-xs font-bold">
                  {idx + 1}. {n.title} {n.pageReference ? `[${n.pageReference}]` : ''}
                </div>
                <p className="text-xs whitespace-pre-line leading-relaxed">{n.content}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
