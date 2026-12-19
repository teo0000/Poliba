import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export type Language = 'it' | 'en';

const translations: Record<Language, Record<string, string>> = {
  it: {
    language: 'Lingua',
    italian: 'Italiano',
    english: 'English',
    welcomeSubtitle: 'Benvenuto, giocatore — Politecnico di Bari',
    welcome: 'Benvenuto nell’Arena 🏆',
    welcomeDescription: 'Competi in tempo reale con i tuoi compagni per riconoscere i',
    winningDescription: 'Vince la squadra più veloce e precisa!',
    createdSuccess: 'Partita creata con successo!',
    shareCode: 'Condividi questo codice con i tuoi compagni:',
    clickToCopy: 'Clicca per copiare',
    copyAndHost: 'Poi entra nella partita qui sotto come host.',
    createMatchTab: '➕ Crea Partita',
    joinMatchTab: '🚪 Entra in Partita',
    createConfig: '🎮 Configurazione Partita',
    matchTitle: 'Titolo della partita',
    titlePlaceholder: 'es. Lezione 7 — Pattern Strutturali',
    roundsCount: 'Numero di round',
    quickDemo: '1 = demo rapida, 8 = partita completa',
    correctPoints: 'Punti corretta',
    pointsSummary: '100 + 50 (velocità)',
    availablePatterns: 'Pattern',
    availableCount: '8 disponibili',
    createButton: '🚀 Crea Partita',
    creating: '⏳ Creazione…',
    joinTitle: '🚪 Unisciti alla Partita',
    matchId: 'Match ID',
    matchIdPlaceholder: 'es. a3f7b2c1',
    name: 'Il tuo nome',
    namePlaceholder: 'es. Mario Rossi',
    chooseTeam: 'Scegli la tua squadra',
    joining: '⏳ Accesso…',
    joinButton: '🎮 Entra nell’Arena',
    noMatchId: 'Non hai un Match ID? Chiedi all’host della partita oppure',
    createYourOwn: 'crea una nuova partita',
    architecture: 'ℹ️ Architettura del Sistema',
    realTimeUpdates: 'Aggiornamenti in tempo reale',
    commandsQueries: 'Comandi separati dalle query',
    everyActionStored: 'Ogni azione viene registrata',
    stepByStepDebrief: 'Debriefing passo per passo',
    createMatchError: 'Errore durante la creazione della partita.',
    enterIdAndName: 'Inserisci il Match ID e il tuo nome.',
    joinMatchError: 'Impossibile entrare nella partita.',
    titleCopyFailed: 'Impossibile copiare il codice.',
  },
  en: {
    language: 'Language',
    italian: 'Italiano',
    english: 'English',
    welcomeSubtitle: 'Welcome, player — Polytechnic University of Bari',
    welcome: 'Welcome to the Arena 🏆',
    welcomeDescription: 'Compete with your classmates in real time to recognize',
    winningDescription: 'The fastest and most accurate team wins!',
    createdSuccess: 'Match created successfully!',
    shareCode: 'Share this code with your classmates:',
    clickToCopy: 'Click to copy',
    copyAndHost: 'Then join the match below as the host.',
    createMatchTab: '➕ Create Match',
    joinMatchTab: '🚪 Join Match',
    createConfig: '🎮 Match Setup',
    matchTitle: 'Match title',
    titlePlaceholder: 'e.g. Lesson 7 — Structural Patterns',
    roundsCount: 'Number of rounds',
    quickDemo: '1 = quick demo, 8 = full match',
    correctPoints: 'Correct answer points',
    pointsSummary: '100 + 50 (speed)',
    availablePatterns: 'Patterns',
    availableCount: '8 available',
    createButton: '🚀 Create Match',
    creating: '⏳ Creating…',
    joinTitle: '🚪 Join the Match',
    matchId: 'Match ID',
    matchIdPlaceholder: 'e.g. a3f7b2c1',
    name: 'Your name',
    namePlaceholder: 'e.g. Alex Smith',
    chooseTeam: 'Choose your team',
    joining: '⏳ Joining…',
    joinButton: '🎮 Enter the Arena',
    noMatchId: 'Don’t have a Match ID? Ask the host or',
    createYourOwn: 'create a new match',
    architecture: 'ℹ️ System Architecture',
    realTimeUpdates: 'Real-time updates',
    commandsQueries: 'Commands separated from queries',
    everyActionStored: 'Every action is recorded',
    stepByStepDebrief: 'Step-by-step debrief',
    createMatchError: 'Could not create the match.',
    enterIdAndName: 'Enter the Match ID and your name.',
    joinMatchError: 'Could not join the match.',
    titleCopyFailed: 'Could not copy the code.',
  },
};

interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() =>
    localStorage.getItem('pattern-arena-language') === 'en' ? 'en' : 'it',
  );

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo<LanguageContextValue>(() => ({
    language,
    setLanguage: next => {
      localStorage.setItem('pattern-arena-language', next);
      setLanguageState(next);
    },
    t: key => translations[language][key] ?? translations.it[key] ?? key,
  }), [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error('useLanguage must be used within LanguageProvider');
  return value;
}

export function localizeApiError(message: string, language: Language): string {
  if (language === 'it') return message;
  const translations: Record<string, string> = {
    'Non puoi unirti a una partita già avviata.': 'You cannot join a match that has already started.',
    'La partita non è in stato WAITING.': 'The match is not in the WAITING state.',
    'Almeno una squadra deve essere presente.': 'At least one team must have joined.',
    'La partita deve essere in stato RUNNING.': 'The match must be in the RUNNING state.',
    'Tutti i round sono stati completati.': 'All rounds have been completed.',
    'La partita non è in corso.': 'The match is not in progress.',
    'Nessun round avviato.': 'No round has been started.',
    'La squadra ha già risposto in questo round.': 'This team has already answered this round.',
    'La partita è già terminata.': 'The match has already finished.',
    'player_name, team_id e team_name sono obbligatori.': 'player_name, team_id, and team_name are required.',
  };
  const missingMatch = message.match(/^Match '(.+)' non trovato\.$/);
  if (missingMatch) return `Match '${missingMatch[1]}' was not found.`;
  return translations[message] ?? message;
}
