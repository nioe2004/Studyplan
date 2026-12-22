import React, { useState } from 'react';
import {
  Clock,
  Calculator,
  BookMarked,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Target,
} from 'lucide-react';
import {
  Exam,
  ExerciseTypeEntry,
  PartialAssessment,
  ProofMasteryState,
  TheoremProofItem,
  addDays,
  formatItalianDate,
} from '../utils/studyPlanner';
import {
  computeWrittenTimeBudget,
  computeWeightedGradeForecast,
  computeProofsOralPlan,
} from '../utils/engineeringAdvanced';

interface EngineeringToolkitPanelProps {
  exam: Exam;
  todayDate: string;
  onUpdateExamField: <K extends keyof Exam>(examId: string, field: K, value: Exam[K]) => void;
}

type ToolkitTab = 'tipologie' | 'parziali' | 'dimostrazioni';

const PROOF_STATE_LABELS: Record<ProofMasteryState, string> = {
  enunciato: 'Solo enunciato',
  guidata: 'Guidata',
  foglio_bianco: 'Foglio bianco',
};

export const EngineeringToolkitPanel: React.FC<EngineeringToolkitPanelProps> = ({
  exam,
  todayDate,
  onUpdateExamField,
}) => {
  const [activeTab, setActiveTab] = useState<ToolkitTab>('tipologie');

  // Drafts per nuovi elementi
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeTarget, setNewTypeTarget] = useState('15');
  const [newTypeAvgMin, setNewTypeAvgMin] = useState('30');
  const [newTypeInWritten, setNewTypeInWritten] = useState('1');

  const [newPartialTitle, setNewPartialTitle] = useState('');
  const [newPartialWeight, setNewPartialWeight] = useState('50');
  const [newPartialDate, setNewPartialDate] = useState(() => addDays(todayDate, 10));
  const [newPartialMinPass, setNewPartialMinPass] = useState('18');

  const [newProofTitle, setNewProofTitle] = useState('');
  const [newProofProb, setNewProofProb] = useState<'alta' | 'media' | 'bassa'>('alta');

  const exerciseTypes = exam.exerciseTypes || [];
  const partials = exam.partials || [];
  const theoremProofs = exam.theoremProofs || [];
  const officialDuration = exam.writtenExamDurationMinutes ?? 120;
  const targetGrade = exam.targetGrade ?? 26;

  const timeBudget = computeWrittenTimeBudget(exerciseTypes, officialDuration);
  const gradeForecast = computeWeightedGradeForecast(partials, targetGrade);
  const proofsPlan = computeProofsOralPlan(
    theoremProofs,
    todayDate,
    exam.examDate,
    exam.oralExamDate
  );

  // --- Handlers Tipologie & Budget Tempo ---
  const handleAddExerciseType = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTypeName.trim()) return;
    const entry: ExerciseTypeEntry = {
      id: `et-${Date.now()}`,
      name: newTypeName.trim(),
      targetCount: Math.max(1, parseInt(newTypeTarget, 10) || 10),
      solvedAlone: 0,
      solvedWithHelp: 0,
      avgMinutes: Math.max(5, parseInt(newTypeAvgMin, 10) || 25),
      inWrittenExamCount: Math.max(0, parseInt(newTypeInWritten, 10) || 1),
    };
    onUpdateExamField(exam.id, 'exerciseTypes', [...exerciseTypes, entry]);
    setNewTypeName('');
  };

  const handlePatchExerciseType = (
    entryId: string,
    patch: Partial<ExerciseTypeEntry>
  ) => {
    const next = exerciseTypes.map((et) =>
      et.id === entryId ? { ...et, ...patch } : et
    );
    onUpdateExamField(exam.id, 'exerciseTypes', next);
  };

  const handleDeleteExerciseType = (entryId: string) => {
    onUpdateExamField(
      exam.id,
      'exerciseTypes',
      exerciseTypes.filter((et) => et.id !== entryId)
    );
  };

  // --- Handlers Parziali & Media Target ---
  const handleAddPartial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPartialTitle.trim()) return;
    const item: PartialAssessment = {
      id: `par-${Date.now()}`,
      title: newPartialTitle.trim(),
      weightPercent: Math.min(100, Math.max(5, parseInt(newPartialWeight, 10) || 50)),
      dueDate: newPartialDate || exam.examDate,
      minPassGrade: Math.min(30, Math.max(12, parseInt(newPartialMinPass, 10) || 18)),
      achievedGrade: null,
    };
    onUpdateExamField(exam.id, 'partials', [...partials, item]);
    setNewPartialTitle('');
  };

  const handlePatchPartial = (
    partialId: string,
    patch: Partial<PartialAssessment>
  ) => {
    const next = partials.map((p) =>
      p.id === partialId ? { ...p, ...patch } : p
    );
    onUpdateExamField(exam.id, 'partials', next);
  };

  const handleDeletePartial = (partialId: string) => {
    onUpdateExamField(
      exam.id,
      'partials',
      partials.filter((p) => p.id !== partialId)
    );
  };

  // --- Handlers Dimostrazioni Orale ---
  const handleAddProof = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProofTitle.trim()) return;
    const item: TheoremProofItem = {
      id: `prf-${Date.now()}`,
      title: newProofTitle.trim(),
      state: 'enunciato',
      probability: newProofProb,
    };
    onUpdateExamField(exam.id, 'theoremProofs', [...theoremProofs, item]);
    setNewProofTitle('');
  };

  const handlePatchProof = (
    proofId: string,
    patch: Partial<TheoremProofItem>
  ) => {
    const next = theoremProofs.map((t) =>
      t.id === proofId ? { ...t, ...patch } : t
    );
    onUpdateExamField(exam.id, 'theoremProofs', next);
  };

  const handleDeleteProof = (proofId: string) => {
    onUpdateExamField(
      exam.id,
      'theoremProofs',
      theoremProofs.filter((t) => t.id !== proofId)
    );
  };

  return (
    <div
      data-testid={`engineering-toolkit-${exam.id}`}
      className="rounded-xl border border-indigo-200 bg-white overflow-hidden"
    >
      {/* Header sub-tab navigazione */}
      <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tipologie'}
            data-testid={`toolkit-tab-tipologie-${exam.id}`}
            onClick={() => setActiveTab('tipologie')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'tipologie'
                ? 'bg-indigo-700 text-white'
                : 'text-slate-700 hover:bg-slate-200/70'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Tipologie & Budget Tempo ({exerciseTypes.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'parziali'}
            data-testid={`toolkit-tab-parziali-${exam.id}`}
            onClick={() => setActiveTab('parziali')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'parziali'
                ? 'bg-indigo-700 text-white'
                : 'text-slate-700 hover:bg-slate-200/70'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Parziali & Media Target ({partials.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'dimostrazioni'}
            data-testid={`toolkit-tab-dimostrazioni-${exam.id}`}
            onClick={() => setActiveTab('dimostrazioni')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'dimostrazioni'
                ? 'bg-indigo-700 text-white'
                : 'text-slate-700 hover:bg-slate-200/70'
            }`}
          >
            <BookMarked className="w-3.5 h-3.5" />
            <span>
              Dimostrazioni Orale ({proofsPlan.foglioBiancoCount}/{proofsPlan.totalProofs})
            </span>
          </button>
        </div>

        {/* Sintesi numerica sempre visibile a colpo d'occhio */}
        <div className="text-[11px] font-mono tabular-nums text-slate-600 flex flex-wrap items-center gap-2">
          <span className={timeBudget.isOverBudget ? 'text-rose-700 font-bold' : 'text-emerald-700 font-semibold'}>
            Scritto: ~{timeBudget.estimatedTotalMinutes}m/{timeBudget.officialDurationMinutes}m
          </span>
          <span aria-hidden="true">·</span>
          <span>Autonomia: <strong>{timeBudget.autonomyRatePct}%</strong></span>
        </div>
      </div>

      {/* TAB 1: MATRICE TIPOLOGIE DI ESERCIZI & BUDGET TEMPO SCRITTO */}
      {activeTab === 'tipologie' && (
        <div className="p-4 space-y-4">
          {/* Riepilogo Budget Tempo & Durata Ufficiale Scritto */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
            <div
              data-testid={`time-budget-box-${exam.id}`}
              className={`lg:col-span-8 p-3.5 rounded-lg border text-xs space-y-1 ${
                timeBudget.isOverBudget
                  ? 'bg-rose-50/70 border-rose-200 text-rose-950'
                  : 'bg-emerald-50/60 border-emerald-200 text-emerald-950'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold flex items-center gap-1.5">
                  {timeBudget.isOverBudget ? (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                  <span>
                    Budget Tempo Scritto:{' '}
                    <span className="font-mono tabular-nums">
                      ~{timeBudget.estimatedTotalMinutes} min
                    </span>{' '}
                    su{' '}
                    <span className="font-mono tabular-nums">
                      {timeBudget.officialDurationMinutes} min
                    </span>{' '}
                    ufficiali{' '}
                    {timeBudget.isOverBudget
                      ? `(+${timeBudget.deltaMinutes} min fuori tempo)`
                      : `(${Math.abs(timeBudget.deltaMinutes)} min di margine)`}
                  </span>
                </span>
                <span className="font-mono tabular-nums font-semibold">
                  Autonomia: {timeBudget.autonomyRatePct}% ({timeBudget.totalSolvedAlone} da solo ·{' '}
                  {timeBudget.totalSolvedWithHelp} con soluzione)
                </span>
              </div>
              {timeBudget.slowestBottleneck && timeBudget.weakestType && (
                <p className="text-[11px] opacity-90">
                  Collo di bottiglia tempo: <strong>{timeBudget.slowestBottleneck.name}</strong> (
                  {timeBudget.slowestBottleneck.avgMinutes}m ×{' '}
                  {timeBudget.slowestBottleneck.inWrittenExamCount}) · Tipologia più debole:{' '}
                  <strong>{timeBudget.weakestType.name}</strong> (
                  {timeBudget.weakestType.solvedAlone}/{timeBudget.weakestType.targetCount} da solo).
                </p>
              )}
            </div>

            <div className="lg:col-span-4 p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor={`written-duration-${exam.id}`}
                  className="font-semibold text-slate-700"
                >
                  Durata ufficiale scritto
                </label>
                <span className="font-mono font-bold text-slate-900">
                  {officialDuration} min
                </span>
              </div>
              <div className="flex items-center gap-1">
                {[90, 120, 150, 180].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() =>
                      onUpdateExamField(exam.id, 'writtenExamDurationMinutes', mins)
                    }
                    className={`flex-1 py-1 text-[11px] font-mono font-semibold rounded border transition-colors ${
                      officialDuration === mins
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Tabella Matrice Tipologie */}
          {exerciseTypes.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    <th className="py-2 px-3 font-semibold">Tipologia Esercizio</th>
                    <th className="py-2 px-2 font-semibold text-center">Risolti da solo</th>
                    <th className="py-2 px-2 font-semibold text-center">Con soluzione</th>
                    <th className="py-2 px-2 font-semibold text-center">Min/ex</th>
                    <th className="py-2 px-2 font-semibold text-center">N° nello scritto</th>
                    <th className="py-2 px-2 font-semibold text-right">Impatto</th>
                    <th className="py-2 px-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {exerciseTypes.map((et) => {
                    const impact = et.avgMinutes * et.inWrittenExamCount;
                    const alonePct = Math.min(
                      100,
                      Math.round((et.solvedAlone / Math.max(1, et.targetCount)) * 100)
                    );
                    return (
                      <tr key={et.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 min-w-[200px]">
                          <div className="font-semibold text-slate-900">{et.name}</div>
                          <div className="mt-1 flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-500">
                            <div className="w-24 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-indigo-600 origin-left"
                                style={{ transform: `scaleX(${alonePct / 100})` }}
                              />
                            </div>
                            <span>
                              {et.solvedAlone}/{et.targetCount} target ({alonePct}%)
                            </span>
                          </div>
                        </td>
                        <td className="py-2 px-2 text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <span
                              data-testid={`et-alone-${et.id}`}
                              className="font-mono font-bold tabular-nums text-emerald-700 w-6 text-center"
                            >
                              {et.solvedAlone}
                            </span>
                            <button
                              type="button"
                              data-testid={`et-add-alone-${et.id}`}
                              onClick={() =>
                                handlePatchExerciseType(et.id, {
                                  solvedAlone: et.solvedAlone + 1,
                                })
                              }
                              className="px-2 py-1 text-[11px] font-mono font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded"
                            >
                              +1 solo
                            </button>
                          </div>
                        </td>
                        <td className="py-2 px-2 text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <span className="font-mono font-bold tabular-nums text-amber-700 w-6 text-center">
                              {et.solvedWithHelp}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handlePatchExerciseType(et.id, {
                                  solvedWithHelp: et.solvedWithHelp + 1,
                                })
                              }
                              className="px-2 py-1 text-[11px] font-mono font-semibold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded"
                            >
                              +1 aiuto
                            </button>
                          </div>
                        </td>
                        <td className="py-2 px-2 text-center">
                          <input
                            type="number"
                            min={5}
                            max={180}
                            aria-label={`Minuti medi per ${et.name}`}
                            value={et.avgMinutes}
                            onChange={(e) =>
                              handlePatchExerciseType(et.id, {
                                avgMinutes: Math.max(5, parseInt(e.target.value, 10) || 5),
                              })
                            }
                            className="w-16 px-1.5 py-1 text-center font-mono font-semibold bg-white border border-slate-200 rounded text-slate-900"
                          />
                        </td>
                        <td className="py-2 px-2 text-center">
                          <input
                            type="number"
                            min={0}
                            max={10}
                            aria-label={`Numero esercizi nello scritto per ${et.name}`}
                            value={et.inWrittenExamCount}
                            onChange={(e) =>
                              handlePatchExerciseType(et.id, {
                                inWrittenExamCount: Math.max(
                                  0,
                                  parseInt(e.target.value, 10) || 0
                                ),
                              })
                            }
                            className="w-12 px-1.5 py-1 text-center font-mono font-semibold bg-white border border-slate-200 rounded text-slate-900"
                          />
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-bold tabular-nums text-slate-800 whitespace-nowrap">
                          {impact}m
                        </td>
                        <td className="py-2 px-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteExerciseType(et.id)}
                            aria-label={`Elimina tipologia ${et.name}`}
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

          {/* Aggiungi nuova tipologia */}
          <form
            onSubmit={handleAddExerciseType}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-slate-100 items-center"
          >
            <input
              type="text"
              value={newTypeName}
              onChange={(e) => setNewTypeName(e.target.value)}
              placeholder="Nuova tipologia (es. Instabilità di Eulero, Integrali di linea...)"
              aria-label={`Nuova tipologia di esercizio per ${exam.title}`}
              className="sm:col-span-5 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
            <input
              type="number"
              min={1}
              max={200}
              value={newTypeTarget}
              onChange={(e) => setNewTypeTarget(e.target.value)}
              title="Obiettivo esercizi"
              aria-label="Target esercizi tipologia"
              className="sm:col-span-2 px-2 py-1.5 text-xs font-mono text-center bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              placeholder="Target"
            />
            <input
              type="number"
              min={5}
              max={180}
              value={newTypeAvgMin}
              onChange={(e) => setNewTypeAvgMin(e.target.value)}
              title="Minuti medi per esercizio"
              aria-label="Minuti medi tipologia"
              className="sm:col-span-2 px-2 py-1.5 text-xs font-mono text-center bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              placeholder="Min/ex"
            />
            <input
              type="number"
              min={0}
              max={10}
              value={newTypeInWritten}
              onChange={(e) => setNewTypeInWritten(e.target.value)}
              title="Numero nello scritto"
              aria-label="Quantità nello scritto"
              className="sm:col-span-1 px-2 py-1.5 text-xs font-mono text-center bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
            <button
              type="submit"
              className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tipologia</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: PARZIALI / ESONERI & CALCOLATORE VOTO PONDERATO */}
      {activeTab === 'parziali' && (
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
            <div
              data-testid={`grade-forecast-box-${exam.id}`}
              className={`lg:col-span-8 p-3.5 rounded-lg border text-xs space-y-1 ${
                gradeForecast.status === 'impossibile' ||
                gradeForecast.status === 'insufficiente_parziale'
                  ? 'bg-rose-50/70 border-rose-200 text-rose-950'
                  : gradeForecast.status === 'completato'
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                  : 'bg-indigo-50/60 border-indigo-200 text-indigo-950'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold flex items-center gap-1.5">
                  <Target className="w-4 h-4 shrink-0" />
                  <span>Calcolatore Voto Finale Ponderato (Target {gradeForecast.targetGrade}/30)</span>
                </span>
                <span className="font-mono tabular-nums font-semibold">
                  Peso totale: {gradeForecast.totalWeightPercent}% · Media attuale:{' '}
                  {gradeForecast.currentWeightedAverage !== null
                    ? `${gradeForecast.currentWeightedAverage}/30`
                    : '—'}
                </span>
              </div>
              <p className="text-xs font-medium">{gradeForecast.statusMessage}</p>
            </div>

            <div className="lg:col-span-4 p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor={`target-grade-${exam.id}`}
                  className="font-semibold text-slate-700"
                >
                  Voto Obiettivo Finale
                </label>
                <span className="font-mono font-bold text-indigo-800">
                  {targetGrade}/30
                </span>
              </div>
              <input
                id={`target-grade-${exam.id}`}
                type="range"
                min={18}
                max={30}
                step={1}
                value={targetGrade}
                onChange={(e) =>
                  onUpdateExamField(exam.id, 'targetGrade', parseInt(e.target.value, 10))
                }
                className="w-full accent-indigo-700"
              />
            </div>
          </div>

          {partials.length > 0 && (
            <div className="space-y-2">
              {partials.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50/50 text-xs"
                >
                  <div className="space-y-0.5 flex-1 min-w-[200px]">
                    <div className="font-semibold text-slate-900">{p.title}</div>
                    <div className="font-mono tabular-nums text-[11px] text-slate-500">
                      Peso: <strong className="text-slate-800">{p.weightPercent}%</strong> ·
                      Scadenza: {formatItalianDate(p.dueDate)} · Soglia min: {p.minPassGrade}/30
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor={`partial-grade-${p.id}`}
                      className="text-[11px] text-slate-600"
                    >
                      Voto (/30):
                    </label>
                    <input
                      id={`partial-grade-${p.id}`}
                      type="number"
                      min={0}
                      max={30}
                      placeholder="Da fare"
                      value={p.achievedGrade === null ? '' : p.achievedGrade}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        handlePatchPartial(p.id, {
                          achievedGrade:
                            raw === ''
                              ? null
                              : Math.min(30, Math.max(0, parseInt(raw, 10) || 0)),
                        });
                      }}
                      className="w-20 px-2 py-1 text-center font-mono font-bold bg-white border border-slate-300 rounded-md text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => handleDeletePartial(p.id)}
                      aria-label={`Elimina parziale ${p.title}`}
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
            onSubmit={handleAddPartial}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-slate-100 items-center"
          >
            <input
              type="text"
              value={newPartialTitle}
              onChange={(e) => setNewPartialTitle(e.target.value)}
              placeholder="Nuova prova (es. 2° Esonero, Progetto Lab...)"
              aria-label={`Titolo nuovo parziale per ${exam.title}`}
              className="sm:col-span-5 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
            <input
              type="number"
              min={5}
              max={100}
              value={newPartialWeight}
              onChange={(e) => setNewPartialWeight(e.target.value)}
              aria-label="Peso percentuale parziale"
              title="Peso %"
              className="sm:col-span-2 px-2 py-1.5 text-xs font-mono text-center bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
            <input
              type="date"
              value={newPartialDate}
              onChange={(e) => setNewPartialDate(e.target.value)}
              aria-label="Data scadenza parziale"
              className="sm:col-span-3 px-2 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
            <button
              type="submit"
              className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Parziale</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: CHECKLIST DIMOSTRAZIONI OBBLIGATORIE (FINESTRA SCRITTO -> ORALE) */}
      {activeTab === 'dimostrazioni' && (
        <div className="p-4 space-y-4">
          <div
            data-testid={`proofs-summary-box-${exam.id}`}
            className="p-3.5 rounded-lg bg-indigo-50/60 border border-indigo-200 flex flex-wrap items-center justify-between gap-2 text-xs text-indigo-950"
          >
            <div>
              <div className="font-bold">
                Dimostrazioni su Foglio Bianco:{' '}
                <span
                  data-testid={`proofs-mastery-count-${exam.id}`}
                  className="font-mono tabular-nums"
                >
                  {proofsPlan.foglioBiancoCount}/{proofsPlan.totalProofs}
                </span>{' '}
                ({proofsPlan.masteryPct}%)
              </div>
              <div className="text-[11px] text-indigo-900 mt-0.5 font-mono tabular-nums">
                Solo enunciato: {proofsPlan.enunciatoCount} · Guidata: {proofsPlan.guidataCount} ·
                Finestra orale: {proofsPlan.daysAvailableForOral} gg →{' '}
                <strong>{proofsPlan.proofsPerDayNeeded} dimostrazioni/giorno</strong> da portare a foglio bianco
              </div>
            </div>
          </div>

          {theoremProofs.length > 0 && (
            <div className="space-y-2">
              {theoremProofs.map((proof) => (
                <div
                  key={proof.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg border border-slate-200 bg-white text-xs"
                >
                  <div className="flex-1 min-w-[210px] space-y-0.5">
                    <div className="font-semibold text-slate-900">{proof.title}</div>
                    <div className="text-[11px] text-slate-500">
                      Probabilità all’orale:{' '}
                      <strong
                        className={
                          proof.probability === 'alta'
                            ? 'text-rose-700'
                            : proof.probability === 'media'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                        }
                      >
                        {proof.probability}
                      </strong>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg">
                      {(['enunciato', 'guidata', 'foglio_bianco'] as ProofMasteryState[]).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            data-testid={`proof-state-${proof.id}-${st}`}
                            onClick={() => handlePatchProof(proof.id, { state: st })}
                            className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                              proof.state === st
                                ? st === 'foglio_bianco'
                                  ? 'bg-emerald-700 text-white'
                                  : st === 'guidata'
                                  ? 'bg-amber-600 text-white'
                                  : 'bg-slate-800 text-white'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {PROOF_STATE_LABELS[st]}
                          </button>
                        )
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteProof(proof.id)}
                      aria-label={`Elimina dimostrazione ${proof.title}`}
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
            onSubmit={handleAddProof}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-slate-100 items-center"
          >
            <input
              type="text"
              value={newProofTitle}
              onChange={(e) => setNewProofTitle(e.target.value)}
              placeholder="Nuova dimostrazione obbligatoria (es. Teorema di Menabrea, Lemma di Jordan...)"
              aria-label={`Nuova dimostrazione per ${exam.title}`}
              className="sm:col-span-7 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
            <select
              value={newProofProb}
              onChange={(e) =>
                setNewProofProb(e.target.value as 'alta' | 'media' | 'bassa')
              }
              aria-label="Probabilità esame orale"
              className="sm:col-span-3 px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            >
              <option value="alta">Probabilità alta</option>
              <option value="media">Probabilità media</option>
              <option value="bassa">Probabilità bassa</option>
            </select>
            <button
              type="submit"
              className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Teorema</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
