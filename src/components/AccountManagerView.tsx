import React, { useState, useEffect } from 'react';
import {
  User,
  UserPlus,
  Users,
  GraduationCap,
  CheckCircle2,
  Cloud,
  LogOut,
  Trash2,
  ArrowRight,
  Pencil,
  Save,
  Copy,
  Check,
  Send,
  Eye,
  X,
  UserMinus,
} from 'lucide-react';
import {
  StudentAccount,
  formatDurationItalian,
} from '../utils/sessionAnalytics';
import {
  FriendshipRecord,
  partitionFriendshipsForUser,
  getOtherParty,
  buildDeterministicFriendshipId,
} from '../utils/friendships';

interface AccountManagerViewProps {
  accounts: StudentAccount[];
  activeAccountId: string;
  currentUserIdentityId: string;
  cloudUserEmail: string | null;
  isCloudSyncing: boolean;
  cloudStatusMessage: string | null;
  cloudSyncError?: string | null;
  friendships: FriendshipRecord[];
  friendActionMessage: string | null;
  friendActionError: string | null;
  isFriendActionLoading: boolean;
  onSelectAccount: (accountId: string, navigateToDashboard?: boolean) => void;
  onCreateLocalAccount: (data: {
    firstName: string;
    lastName: string;
    degreeCourse: string;
    starterPreset: 'none' | 'medicina' | 'ingegneria';
  }) => void;
  onUpdateActiveAccountProfile: (data: {
    firstName: string;
    lastName: string;
    degreeCourse: string;
  }) => void;
  onDeleteLocalAccount: (accountId: string) => void;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onPushCurrentToCloud: () => void;
  onImportLocalAccountToCloud?: (localAccountId: string) => Promise<void>;
  onSendFriendRequestByCode: (friendCode: string) => Promise<void>;
  onRespondFriendRequest: (
    friendship: FriendshipRecord,
    decision: 'accepted' | 'declined'
  ) => Promise<void>;
  onRemoveFriendship: (friendship: FriendshipRecord) => Promise<void>;
  onViewFriendStudyPlan: (friendship: FriendshipRecord) => Promise<void>;
  initialSubTab?: 'profiles' | 'friends';
  onStartStudyTogetherWithFriend?: (friendId: string) => void;
}

const DEGREE_SUGGESTIONS = [
  'Medicina e Chirurgia',
  'Odontoiatria e Protesi Dentaria',
  'Infermieristica',
  'Farmacia',
  'Chimica e Tecnologia Farmaceutiche (CTF)',
  'Biotecnologie Mediche',
  'Fisioterapia',
  'Psicologia Clinica',
  'Giurisprudenza',
  'Ingegneria Biomedica',
  'Ingegneria Informatica',
  'Ingegneria Meccanica',
];

export const AccountManagerView: React.FC<AccountManagerViewProps> = ({
  accounts,
  activeAccountId,
  currentUserIdentityId,
  cloudUserEmail,
  isCloudSyncing,
  cloudStatusMessage,
  cloudSyncError,
  friendships,
  friendActionMessage,
  friendActionError,
  isFriendActionLoading,
  onSelectAccount,
  onCreateLocalAccount,
  onUpdateActiveAccountProfile,
  onDeleteLocalAccount,
  onSignInGoogle,
  onSignOutGoogle,
  onPushCurrentToCloud,
  onImportLocalAccountToCloud,
  onSendFriendRequestByCode,
  onRespondFriendRequest,
  onRemoveFriendship,
  onViewFriendStudyPlan,
  initialSubTab,
  onStartStudyTogetherWithFriend,
}) => {
  const activeAccount =
    accounts.find((a) => a.id === activeAccountId) || accounts[0];

  const [subTab, setSubTab] = useState<'profiles' | 'friends'>(
    initialSubTab || 'profiles'
  );

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  // Form creazione nuovo account
  const [firstName, setFirstName] = useState<string>('');
  const [lastName, setLastName] = useState<string>('');
  const [degreeCourse, setDegreeCourse] = useState<string>('');
  const [starterPreset, setStarterPreset] = useState<'none' | 'medicina' | 'ingegneria'>('none');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Modifica profilo attivo
  const [isEditingProfile, setIsEditingProfile] = useState<boolean>(false);
  const [editFirstName, setEditFirstName] = useState<string>('');
  const [editLastName, setEditLastName] = useState<string>('');
  const [editDegreeCourse, setEditDegreeCourse] = useState<string>('');

  // Amicizie
  const [targetFriendCode, setTargetFriendCode] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  const currentAccountId = activeAccount?.id || '';
  const friendIdentityId = currentUserIdentityId || currentAccountId;
  const { accepted, incomingPending, outgoingPending } = partitionFriendshipsForUser(
    friendships,
    friendIdentityId
  );

  const otherLocalAccounts = accounts.filter(
    (a) => a.id !== currentAccountId && a.source === activeAccount?.source
  );

  const handleStartEditProfile = () => {
    if (!activeAccount) return;
    setEditFirstName(activeAccount.firstName);
    setEditLastName(activeAccount.lastName);
    setEditDegreeCourse(activeAccount.degreeCourse);
    setIsEditingProfile(true);
  };

  const handleSaveProfileEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editFirstName.trim() || !editLastName.trim() || !editDegreeCourse.trim()) {
      return;
    }
    onUpdateActiveAccountProfile({
      firstName: editFirstName.trim(),
      lastName: editLastName.trim(),
      degreeCourse: editDegreeCourse.trim(),
    });
    setIsEditingProfile(false);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !degreeCourse.trim()) {
      setFormError('Compila tutti i campi obbligatori: Nome, Cognome e Corso di Laurea.');
      setFormSuccess(null);
      return;
    }

    onCreateLocalAccount({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      degreeCourse: degreeCourse.trim(),
      starterPreset,
    });

    setFormSuccess(
      `Account "${firstName.trim()} ${lastName.trim()}" creato e attivato.`
    );
    setFirstName('');
    setLastName('');
    setDegreeCourse('');
    setStarterPreset('none');
    setFormError(null);
  };

  const handleCopyFriendCode = () => {
    if (!activeAccount?.friendCode) return;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(activeAccount.friendCode).catch(() => {});
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2500);
  };

  const handleFriendCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetFriendCode.trim()) return;
    await onSendFriendRequestByCode(targetFriendCode.trim());
    setTargetFriendCode('');
  };

  return (
    <div className="space-y-6">
      {/* Banner Profilo Attualmente Aperto */}
      {activeAccount && (
        <section
          aria-label="Profilo account attualmente aperto"
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-blue-700">Account Attivo</span>
                <span aria-hidden="true">·</span>
                <span>
                  {activeAccount.source === 'cloud'
                    ? `Sincronizzato nel Cloud (${activeAccount.email || cloudUserEmail})`
                    : 'Salvato su questo dispositivo'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Codice Amico: <strong className="text-slate-900">{activeAccount.friendCode}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {activeAccount.exams.length} esami salvati
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {formatDurationItalian(
                    activeAccount.sessions.reduce((s, r) => s + r.durationMinutes, 0)
                  )}{' '}
                  studiati
                </span>
              </div>

              <h2
                data-testid="active-account-fullname"
                className="text-xl font-bold text-slate-900"
              >
                {activeAccount.firstName} {activeAccount.lastName}
              </h2>

              <div className="flex items-center gap-1.5 text-sm text-slate-700">
                <GraduationCap className="w-4 h-4 text-slate-500 shrink-0" />
                <span data-testid="active-account-degree">
                  Corso di Laurea in <strong>{activeAccount.degreeCourse}</strong>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeAccount.source === 'local' && !cloudUserEmail && (
                <button
                  type="button"
                  disabled={isCloudSyncing}
                  onClick={onSignInGoogle}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>Attiva Sync Multi-Dispositivo</span>
                </button>
              )}

              {activeAccount.source === 'local' &&
                cloudUserEmail &&
                onImportLocalAccountToCloud && (
                  <button
                    type="button"
                    data-testid="import-active-local-to-cloud-btn"
                    disabled={isCloudSyncing}
                    onClick={() => void onImportLocalAccountToCloud(activeAccount.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    <span>Importa nel Cloud</span>
                  </button>
                )}

              <button
                type="button"
                onClick={handleStartEditProfile}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Modifica Dati Profilo</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectAccount(activeAccount.id, true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <span>Apri i Miei Esami</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {activeAccount.source === 'local' && (
            <div
              data-testid="local-only-notice"
              className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2"
            >
              <span>
                <strong>Attenzione: profilo salvato solo su questo dispositivo.</strong>{' '}
                {cloudUserEmail
                  ? 'Per ritrovare questi esami su telefono, tablet o altri PC, importa questo profilo nel tuo Account Cloud oppure seleziona il tuo Account Cloud qui sotto.'
                  : 'Per accedere agli stessi esami e progressi da più dispositivi, accedi con il tuo account Google: i tuoi esami attuali verranno copiati automaticamente nel Cloud al primo accesso.'}
              </span>
            </div>
          )}

          {isEditingProfile && (
            <form
              onSubmit={handleSaveProfileEdit}
              className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div>
                <label
                  htmlFor="edit-profile-firstname"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nome
                </label>
                <input
                  id="edit-profile-firstname"
                  type="text"
                  maxLength={80}
                  value={editFirstName}
                  onChange={(e) => setEditFirstName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-profile-lastname"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Cognome
                </label>
                <input
                  id="edit-profile-lastname"
                  type="text"
                  maxLength={80}
                  value={editLastName}
                  onChange={(e) => setEditLastName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-profile-degree"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Corso di Laurea
                </label>
                <input
                  id="edit-profile-degree"
                  type="text"
                  maxLength={120}
                  list="degree-suggestions-list"
                  value={editDegreeCourse}
                  onChange={(e) => setEditDegreeCourse(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Salva</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingProfile(false)}
                  className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Annulla
                </button>
              </div>
            </form>
          )}

          {/* Selettore Sotto-sezione: Profili & Cloud vs Amici & Piani Condivisi */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap sm:inline-flex items-center gap-1 bg-slate-100 p-1 rounded-lg max-w-full">
              <button
                type="button"
                data-testid="account-tab-profiles"
                onClick={() => setSubTab('profiles')}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  subTab === 'profiles'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Profili & Cloud ({accounts.length})</span>
              </button>
              <button
                type="button"
                data-testid="account-tab-friends"
                onClick={() => setSubTab('friends')}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  subTab === 'friends'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>
                  Amici & Piani Condivisi ({accepted.length}
                  {incomingPending.length > 0 ? ` · ${incomingPending.length} nuove` : ''})
                </span>
              </button>
            </div>

            {incomingPending.length > 0 && subTab !== 'friends' && (
              <button
                type="button"
                onClick={() => setSubTab('friends')}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Hai {incomingPending.length} richieste di amicizia in attesa →
              </button>
            )}
          </div>
        </section>
      )}

      {subTab === 'friends' ? (
        /* Sezione Amicizie & Condivisione Reciproca Piano di Studio */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Colonna Sinistra (7 col): Amici Confermati + Richieste Ricevute/Inviate */}
          <div className="lg:col-span-7 space-y-5">
            {/* Richieste Ricevute */}
            {incomingPending.length > 0 && (
              <section
                aria-label="Richieste di amicizia ricevute"
                className="bg-blue-50/50 border border-blue-200 rounded-xl p-5 space-y-3"
              >
                <h3 className="text-sm font-bold text-blue-950">
                  Richieste di Amicizia Ricevute ({incomingPending.length})
                </h3>
                <p className="text-xs text-blue-900">
                  Se accetti, entrambi potrete consultare in sola lettura il piano di studio dell’altro (esami, date d’appello, quote giornaliere e avanzamento).
                </p>
                <div className="space-y-2.5">
                  {incomingPending.map((req) => (
                    <div
                      key={req.id}
                      data-testid={`incoming-friend-req-${req.id}`}
                      className="p-3.5 rounded-xl bg-white border border-blue-200 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {req.requesterName}
                        </div>
                        <div className="text-xs text-slate-600">
                          {req.requesterDegree} · Richiesta in attesa
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isFriendActionLoading}
                          onClick={() => onRespondFriendRequest(req, 'accepted')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Accetta</span>
                        </button>
                        <button
                          type="button"
                          disabled={isFriendActionLoading}
                          onClick={() => onRespondFriendRequest(req, 'declined')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Rifiuta</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Amici Confermati */}
            <section
              aria-label="Amici confermati e piani di studio condivisi"
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <div className="pb-3 border-b border-slate-100">
                <h3 className="text-base font-bold text-slate-900">
                  Amici Confermati ({accepted.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Clicca su “Vedi Piano di Studio” per consultare gli esami e il progresso giornaliero di un collega. Nessuno può modificare il piano dell’altro.
                </p>
              </div>

              {accepted.length === 0 ? (
                <div className="py-6 text-center space-y-1.5">
                  <Users className="w-7 h-7 text-slate-400 mx-auto" />
                  <p className="text-xs font-semibold text-slate-700">
                    Nessuna amicizia ancora attiva
                  </p>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Invia una richiesta inserendo il Codice Amico di un collega nel riquadro a destra (oppure usa un account collega presente sul dispositivo).
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {accepted.map((fr) => {
                    const other = getOtherParty(fr, friendIdentityId);
                    return (
                      <div
                        key={fr.id}
                        data-testid={`accepted-friend-${other.id}`}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-xs text-emerald-700 font-semibold">
                            Amicizia attiva · Condivisione reciproca
                          </div>
                          <div className="text-sm font-bold text-slate-900 mt-0.5">
                            {other.name}
                          </div>
                          <div className="text-xs text-slate-600">{other.degree}</div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {onStartStudyTogetherWithFriend && (
                            <button
                              type="button"
                              data-testid={`study-together-friend-${other.id}`}
                              onClick={() => onStartStudyTogetherWithFriend(other.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                            >
                              <Users className="w-3.5 h-3.5" />
                              <span>Studia Insieme</span>
                            </button>
                          )}
                          <button
                            type="button"
                            data-testid={`view-friend-plan-${other.id}`}
                            onClick={() => onViewFriendStudyPlan(fr)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Vedi Piano di Studio</span>
                          </button>
                          <button
                            type="button"
                            disabled={isFriendActionLoading}
                            onClick={() => onRemoveFriendship(fr)}
                            aria-label={`Rimuovi amicizia con ${other.name}`}
                            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          >
                            <UserMinus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Richieste Inviate in Attesa */}
            {outgoingPending.length > 0 && (
              <section
                aria-label="Richieste di amicizia inviate"
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
              >
                <h3 className="text-sm font-bold text-slate-900">
                  Richieste Inviate in Attesa ({outgoingPending.length})
                </h3>
                <div className="space-y-2">
                  {outgoingPending.map((req) => (
                    <div
                      key={req.id}
                      className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {req.recipientName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {req.recipientDegree} · In attesa di accettazione
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isFriendActionLoading}
                        onClick={() => onRemoveFriendship(req)}
                        className="px-2.5 py-1 text-xs font-semibold text-slate-600 hover:text-rose-700 bg-white border border-slate-200 rounded-lg whitespace-nowrap shrink-0"
                      >
                        Annulla richiesta
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Colonna Destra (5 col): Il Tuo Codice Amico + Invia Richiesta */}
          <div className="lg:col-span-5 space-y-5">
            <section
              aria-label="Il tuo codice amico"
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900">
                Il Tuo Codice Amico Personale
              </h3>
              <p className="text-xs text-slate-500">
                Condividi questo codice con i tuoi compagni di corso (senza esporre la tua email) per farti mandare la richiesta di amicizia.
              </p>
              <div className="flex items-center justify-between gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span
                  data-testid="my-friend-code"
                  className="text-base font-mono font-bold tracking-wider text-slate-900"
                >
                  {activeAccount?.friendCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyFriendCode}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Copiato</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copia Codice</span>
                    </>
                  )}
                </button>
              </div>
            </section>

            <section
              aria-label="Invia richiesta di amicizia"
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Manda Richiesta di Amicizia
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Inserisci il Codice Amico di un altro account ({activeAccount?.source === 'cloud' ? 'Cloud Firebase' : 'su questo dispositivo'}).
                </p>
              </div>

              <form onSubmit={handleFriendCodeSubmit} className="space-y-3">
                <div>
                  <label
                    htmlFor="friend-code-input"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Codice Amico del Collega
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="friend-code-input"
                      type="text"
                      value={targetFriendCode}
                      onChange={(e) => setTargetFriendCode(e.target.value.toUpperCase())}
                      placeholder="Es. MARC-4210"
                      className="flex-1 px-3 py-2 text-xs font-mono uppercase bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <button
                      type="submit"
                      disabled={isFriendActionLoading || !targetFriendCode.trim()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Invia</span>
                    </button>
                  </div>
                </div>
              </form>

              {friendActionMessage && (
                <p role="status" className="text-xs font-medium text-emerald-700">
                  {friendActionMessage}
                </p>
              )}
              {friendActionError && (
                <p role="alert" className="text-xs font-medium text-rose-600">
                  {friendActionError}
                </p>
              )}

              {/* Elenco rapido altri account sullo stesso dispositivo */}
              {otherLocalAccounts.length > 0 && (
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-700">
                    Altri account presenti su questo dispositivo
                  </div>
                  <div className="space-y-2">
                    {otherLocalAccounts.map((acc) => {
                      const fid = buildDeterministicFriendshipId(friendIdentityId, acc.id);
                      const existingRel = friendships.find((f) => f.id === fid);
                      return (
                        <div
                          key={acc.id}
                          className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {acc.firstName} {acc.lastName}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {acc.friendCode} · {acc.degreeCourse}
                            </div>
                          </div>

                          {existingRel?.status === 'accepted' ? (
                            <span className="text-[11px] font-semibold text-emerald-700 shrink-0">
                              Già amici
                            </span>
                          ) : existingRel?.status === 'pending' ? (
                            <span className="text-[11px] font-semibold text-amber-700 shrink-0">
                              In attesa
                            </span>
                          ) : (
                            <button
                              type="button"
                              data-testid={`quick-friend-req-${acc.id}`}
                              disabled={isFriendActionLoading || !acc.friendCode}
                              onClick={() => {
                                if (acc.friendCode) {
                                  void onSendFriendRequestByCode(acc.friendCode);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                              <span>Invia Amicizia</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      ) : (
        /* Griglia 2 Colonne: Cloud Multi-Dispositivo + Lista Account | Form Profilo Locale */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sinistra (7 col): Accesso Multi-Dispositivo Cloud (in cima!) + Elenco Account */}
          <div className="lg:col-span-7 space-y-6">
            {/* Accesso & Sincronizzazione Multi-Dispositivo (Cloud Firebase) */}
            <section
              aria-label="Accesso e sincronizzazione multi-dispositivo con Account Google"
              data-testid="cloud-multidevice-card"
              className={`rounded-xl p-5 space-y-3 border ${
                cloudUserEmail
                  ? 'bg-emerald-50/40 border-emerald-200'
                  : 'bg-blue-50/50 border-blue-200'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-blue-700">
                    {cloudUserEmail
                      ? 'Sincronizzazione Multi-Dispositivo Attiva'
                      : 'Consigliato per PC, Smartphone e Tablet'}
                  </div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                    <Cloud className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Accesso Multi-Dispositivo con Account Google (Cloud)</span>
                  </h3>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {cloudUserEmail
                      ? 'Ogni modifica su esami, pagine studiate, calendario, quaderno, registro e amicizie viene salvata nel Cloud in tempo reale: accedi con lo stesso account Google su qualsiasi altro dispositivo per ritrovare subito tutto.'
                      : 'Accedi con il tuo account Google per salvare automaticamente profilo, esami, ripetizioni, note e registro nel Cloud. Al primo accesso i dati del profilo che stai usando vengono importati automaticamente; poi ti basterà accedere con lo stesso Google su telefono, tablet o un altro PC.'}
                  </p>
                </div>
              </div>

              {cloudUserEmail ? (
                <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-emerald-200/70">
                  <div className="text-xs text-slate-800">
                    Collegato come <strong className="font-mono">{cloudUserEmail}</strong>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="cloud-force-sync-btn"
                      disabled={isCloudSyncing}
                      onClick={onPushCurrentToCloud}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-800 bg-white hover:bg-blue-50 border border-blue-200 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <Cloud className="w-3.5 h-3.5" />
                      <span>
                        {isCloudSyncing ? 'Sincronizzazione...' : 'Sincronizza Ora nel Cloud'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={onSignOutGoogle}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Disconnetti</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    data-testid="account-google-signin-btn"
                    disabled={isCloudSyncing}
                    onClick={onSignInGoogle}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50 max-w-full sm:whitespace-nowrap text-left"
                  >
                    <Cloud className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isCloudSyncing
                        ? 'Accesso in corso...'
                        : 'Accedi con Google (Sync Multi-Dispositivo)'}
                    </span>
                  </button>
                  <span className="text-[11px] text-slate-600">
                    Richiede 1 clic · Nessuna password aggiuntiva da ricordare
                  </span>
                </div>
              )}

              {cloudStatusMessage && (
                <p role="status" className="text-xs text-emerald-800 font-medium pt-1">
                  {cloudStatusMessage}
                </p>
              )}

              {cloudSyncError && (
                <div
                  role="alert"
                  className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex flex-wrap items-center justify-between gap-2"
                >
                  <span>{cloudSyncError}</span>
                  {cloudUserEmail && (
                    <button
                      type="button"
                      onClick={onPushCurrentToCloud}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-rose-300 text-rose-800 rounded-md hover:bg-rose-100 whitespace-nowrap shrink-0"
                    >
                      Riprova salvataggio
                    </button>
                  )}
                </div>
              )}
            </section>

            <section
              aria-label="Elenco account salvati"
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <div className="pb-3 border-b border-slate-100">
                <h3 className="text-base font-bold text-slate-900">
                  Account & Profili Disponibili
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  L’Account Cloud è sincronizzato su tutti i tuoi dispositivi; i profili locali restano salvati solo su questo browser.
                </p>
              </div>

              <div className="space-y-3">
                {accounts.map((acc) => {
                  const isActive = acc.id === activeAccount?.id;
                  const totalMins = acc.sessions.reduce(
                    (sum, s) => sum + (s.durationMinutes || 0),
                    0
                  );

                  return (
                    <div
                      key={acc.id}
                      data-testid={`account-card-${acc.id}`}
                      className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-4 transition-colors ${
                        isActive
                          ? 'border-blue-600 bg-blue-50/40'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectAccount(acc.id, true)}
                        className="flex-1 min-w-0 sm:min-w-[220px] text-left focus:outline-none"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          {acc.source === 'cloud' ? (
                            <Cloud className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : (
                            <User className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          )}
                          <span
                            className={
                              acc.source === 'cloud'
                                ? 'font-semibold text-emerald-700'
                                : 'text-slate-600'
                            }
                          >
                            {acc.source === 'cloud'
                              ? 'Account Cloud (Multi-Dispositivo)'
                              : 'Solo su questo dispositivo'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {acc.exams.length} esami
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatDurationItalian(totalMins)} studiati
                          </span>
                          {acc.friendCode && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-slate-700">
                                {acc.friendCode}
                              </span>
                            </>
                          )}
                        </div>
                        <div className="mt-1 text-sm font-bold text-slate-900">
                          {acc.firstName} {acc.lastName}
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          {acc.degreeCourse}
                        </div>
                      </button>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {acc.source === 'local' &&
                          cloudUserEmail &&
                          onImportLocalAccountToCloud && (
                            <button
                              type="button"
                              data-testid={`import-local-to-cloud-${acc.id}`}
                              disabled={isCloudSyncing}
                              onClick={() => void onImportLocalAccountToCloud(acc.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                            >
                              <Cloud className="w-3 h-3" />
                              <span>Copia nel Cloud</span>
                            </button>
                          )}

                        {isActive ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Attivo</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            data-testid={`switch-account-${acc.id}`}
                            onClick={() => onSelectAccount(acc.id, false)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                          >
                            <span>Usa Account</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {acc.source === 'local' && accounts.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onDeleteLocalAccount(acc.id)}
                            aria-label={`Elimina account ${acc.firstName} ${acc.lastName}`}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Destra (5 col): Form Crea Profilo Locale */}
          <form
            onSubmit={handleCreateSubmit}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                <UserPlus className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Crea Nuovo Profilo Locale</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Conservato solo su questo browser (ideale offline o per prove). Per ritrovare i tuoi esami su altri dispositivi accedi con Google nel riquadro a sinistra.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="new-account-firstname"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nome
                </label>
                <input
                  id="new-account-firstname"
                  type="text"
                  maxLength={80}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Es. Elisa"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="new-account-lastname"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Cognome
                </label>
                <input
                  id="new-account-lastname"
                  type="text"
                  maxLength={80}
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Es. Niosi"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="new-account-degree"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Corso di Laurea
              </label>
              <input
                id="new-account-degree"
                type="text"
                maxLength={120}
                list="degree-suggestions-list"
                value={degreeCourse}
                onChange={(e) => setDegreeCourse(e.target.value)}
                placeholder="Es. Medicina e Chirurgia"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <datalist id="degree-suggestions-list">
                {DEGREE_SUGGESTIONS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1.5 pt-1">
              <label
                htmlFor="new-account-preset"
                className="block text-xs font-semibold text-slate-700"
              >
                Esami iniziali (opzionale)
              </label>
              <select
                id="new-account-preset"
                value={starterPreset}
                onChange={(e) =>
                  setStarterPreset(
                    e.target.value as 'none' | 'medicina' | 'ingegneria'
                  )
                }
                className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              >
                <option value="none">Account pulito (inserirò i miei esami)</option>
                <option value="medicina">
                  Esempio Medicina (3 esami · pagine, ripetizioni e capitoli)
                </option>
                <option value="ingegneria">
                  Esempio Ingegneria (2 esami · scritto/orale, esercizi, temi e milestone)
                </option>
              </select>
            </div>

            {formError && (
              <p role="alert" className="text-xs text-rose-600 font-medium">
                {formError}
              </p>
            )}

            {formSuccess && (
              <p role="status" className="text-xs text-emerald-700 font-medium">
                {formSuccess}
              </p>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              <span>Crea Account e Apri Area Studio</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
