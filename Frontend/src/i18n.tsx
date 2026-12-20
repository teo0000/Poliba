import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Challenge } from './types';
import { englishChallenges } from './challengeTranslations';

export type Language = 'it' | 'en';

const translations: Record<Language, Record<string, string>> = {
  it: {
    language: 'Lingua',
    italian: 'Italiano',
    english: 'English',
    welcomeSubtitle: 'Politecnico di Bari, facoltà di Ingegneria informatica, Corso di Ingegneria del Software — a.a. 2026/27. Pagliari Teodoro',
    loading: 'Caricamento…',
    replayLoadError: 'Impossibile caricare il riepilogo della partita.',
    stepLoadError: 'Impossibile caricare l’evento {step}.',
    welcome: 'Benvenuto nell’Arena ',
    welcomeDescription: 'Competi in tempo reale con i tuoi compagni per riconoscere i',
    winningDescription: 'Vince la squadra più veloce e precisa!',
    createdSuccess: 'Partita creata con successo!',
    shareCode: 'Condividi questo codice con i tuoi compagni:',
    clickToCopy: 'Copia',
    copyAndHost: 'Poi accedi come organizzatore.',
    createMatchTab: 'Crea',
    joinMatchTab: 'Entra',
    createConfig: 'Nuova partita',
    matchTitle: 'Titolo della partita',
    titlePlaceholder: 'es.  Pattern Strutturali',
    roundsCount: 'Numero di turni',
    roundsUnit: 'turni',
    pointsBase: 'Punti risposta corretta',
    speedBonusPoints: 'Bonus risposta veloce',
    durationPerRound: 'Timer per round',
    quickDemo: '',
    speedBonus: '+{seconds}s = bonus velocità',
    correctPoints: 'Punti corretta',
    pointsSummary: '100 ',
    availablePatterns: 'Pattern',
    availableCount: '8 disponibili',
    createButton: 'Crea',
    creating: 'Creo…',
    joinTitle: 'Entra',
    matchId: 'Codice partita',
    matchIdPlaceholder: 'es. a3f7b2c1',
    name: 'Il tuo nome',
    namePlaceholder: 'es. Mario Rossi',
    chooseTeam: 'Scegli la tua squadra',
    joining: 'Entro…',
    joinButton: 'Entra',
    noMatchId: 'Non hai un Match ID? Chiedi all’host della partita oppure',
    createYourOwn: 'crea una nuova partita',
    architecture: ' Architettura del Sistema',
    realTimeUpdates: 'Aggiornamenti in tempo reale',
    commandsQueries: 'Comandi separati dalle query',
    everyActionStored: 'Ogni azione viene registrata',
    stepByStepDebrief: 'correzione',
    createMatchError: 'Errore durante la creazione della partita.',
    enterIdAndName: 'Inserisci il Match ID e il tuo nome.',
    joinMatchError: 'Impossibile entrare nella partita.',
    waiting: 'In attesa',
    inProgress: 'In corso',
    finished: 'Terminata',
    disconnected: 'Disconnesso',
    connected: 'Connesso',
    host: 'Organizzatore',
    timeRemaining: 'Tempo rimanente',
    correctInFirstHalf: 'Rispondendo nella prima metà ottieni +{points} punti bonus',
    teamsAnswered: 'Risposte {answered}/{total}',
    waitHostStart: 'Attendi che l’host avvii la partita.',
    answerSubmitted: 'Inviata',
    sending: 'Invio…',
    timeExpired: 'Tempo scaduto',
    selectOption: 'Scegli',
    sendAnswer: 'Rispondi',
    waitingTitle: 'In attesa che tutti i giocatori si uniscano alla partita.',
    shareMatchCode: 'Condividi il codice:',
    waitingTeams: 'Squadre in attesa',
    starting: 'Avvio…',
    startMatch: 'Avvia',
    waitingForHost: 'Attendi che l’host avvii la partita…',
    waitForHost: 'Attendi che l’host avvii la partita.',
    basePoints: '{points} punti per la risposta corretta · +{bonus} punti bonus velocità',
    hostControls: 'Gestione',
    startRoundOne: 'Avvia',
    startRoundNumber: 'Avvia',
    liveLeaderboard: 'Classifica',
    you: 'tu',
    correctAnswers: 'risposte corrette',
    answered: 'ha risposto',
    eventLog: 'Registro eventi',
    noEvents: 'Nessun evento ancora.',
    matchFinished: 'Partita conclusa!',
    winner: 'Vincitore',
    pointsAndCorrect: '{points} punti · {correct} risposte corrette',
    finalLeaderboard: 'Classifica Finale',
    correctOfTotal: '{correct}/{total} corrette',
    goToDebrief: 'Rivedi',
    backToLobby: 'Esci',
    debriefing: 'Riepilogo partita',
    backToArena: 'Partita',
    loadingReplay: 'Caricamento del riepilogo…',
    previousStep: 'Indietro',
    previous: 'Indietro',
    nextStep: 'Avanti',
    next: 'Avanti',
    eventCount: 'Evento {current} di {total}',
    stateAtStep: ' Stato al passo {step}',
    state: 'Stato',
    round: 'Turno',
    challenge: 'Sfida',
    leaderboardAtStep: 'Classifica',
    noTeamsYet: 'Nessuna squadra ancora.',
    replayLogAtStep: ' Registro al passo {step}',
    matchNotStartedAtStep: 'La partita non è ancora iniziata in questo passaggio.',
    noActiveChallenge: 'Nessuna sfida attiva in questo passaggio.',
    fullTimeline: ' Timeline completa — seleziona un evento per raggiungerlo',
    patternExplanation: ' Spiegazione del Pattern',
    correctAnswer: 'Soluzione:',
    question: 'Domanda',
    answerForTeam: 'Squadra {team}',
    answerCount: 'Risposta {current} di {total}',
    answerExplanation: 'Spiegazione',
    noAnswersToReview: 'Nessuna risposta da rivedere.',
    noQuestionAvailable: 'Domanda non disponibile.',
    answerCorrect: 'Corretta',
    answerIncorrect: 'Errata',
    yourAnswer: 'Risposta:',
    noAnswer: 'Nessuna risposta',
    option: 'opzione {option}',
    difficultyEasy: 'facile',
    difficultyMedium: 'media',
    difficultyHard: 'difficile',
    statusWaiting: 'In attesa',
    statusRunning: 'In corso',
    statusFinished: 'Terminata',
    roundLabel: 'Round',
    titleCopyFailed: 'Impossibile copiare il codice.',
    dbError: 'Errore di comunicazione con il server.',
  },
  en: {
    language: 'Language',
    italian: 'Italiano',
    english: 'English',
    welcomeSubtitle: 'Politecnico di Bari, Computer Engineering Faculty, Software Engineering Course — 2026/27. Teodoro Pagliari',
    welcome: 'Welcome to the Arena ',
    welcomeDescription: 'Compete with your classmates in real time to recognize',
    winningDescription: 'The fastest and most accurate team wins!',
    createdSuccess: 'Match created successfully!',
    shareCode: 'Share this code with your classmates:',
    clickToCopy: 'Copy',
    copyAndHost: 'Then join as organizer.',
    createMatchTab: 'Create',
    joinMatchTab: 'Join',
    createConfig: 'New match',
    matchTitle: 'Match title',
    titlePlaceholder: 'e.g. Lesson 7 — Structural Patterns',
    roundsCount: 'Number of rounds',
    roundsUnit: 'rounds',
    pointsBase: 'Correct answer points',
    speedBonusPoints: 'Speed bonus points',
    durationPerRound: 'Timer per round',
    quickDemo: '',
    speedBonus: '+{seconds}s = speed bonus',
    correctPoints: 'Correct answer points',
    pointsSummary: '100 ',
    availablePatterns: 'Patterns',
    availableCount: '8 available',
    createButton: 'Create',
    creating: 'Creating…',
    joinTitle: 'Join',
    matchId: 'Match code',
    matchIdPlaceholder: 'e.g. a3f7b2c1',
    name: 'Your name',
    namePlaceholder: 'e.g. Alex Smith',
    chooseTeam: 'Choose your team',
    joining: 'Joining…',
    joinButton: 'Join',
    noMatchId: 'Don’t have a Match ID? Ask the host or',
    createYourOwn: 'create a new match',
    architecture: ' System Architecture',
    realTimeUpdates: 'Real-time updates',
    commandsQueries: 'Commands separated from queries',
    everyActionStored: 'Every action is recorded',
    stepByStepDebrief: 'Step-by-step debrief',
    createMatchError: 'Could not create the match.',
    enterIdAndName: 'Enter the Match ID and your name.',
    joinMatchError: 'Could not join the match.',
    waiting: 'Waiting',
    inProgress: 'In progress',
    finished: 'Finished',
    disconnected: 'Disconnected',
    connected: 'Connected',
    host: 'Organizer',
    timeRemaining: 'Time remaining',
    correctInFirstHalf: 'Answer in the first half to earn +{points} bonus points',
    teamsAnswered: 'Answers {answered}/{total}',
    waitHostStart: 'Wait for the host to start the match.',
    answerSubmitted: 'Sent',
    sending: 'Sending…',
    timeExpired: 'Time is up',
    selectOption: 'Choose',
    sendAnswer: 'Answer',
    waitingTitle: 'Waiting for all players to join the match.',
    shareMatchCode: 'Share the match code:',
    waitingTeams: 'Teams waiting',
    starting: 'Starting…',
    startMatch: 'Start',
    waitingForHost: 'Wait for the host to start the match…',
    waitForHost: 'Wait for the host to start the match.',
    basePoints: '{points} points for a correct answer · +{bonus} speed bonus',
    hostControls: 'Controls',
    startRoundOne: 'Start',
    startRoundNumber: 'Start',
    liveLeaderboard: 'Leaderboard',
    you: 'you',
    correctAnswers: 'correct answers',
    answered: 'answered',
    eventLog: 'Event Log',
    noEvents: 'No events yet.',
    matchFinished: 'Match finished!',
    winner: 'Winner',
    pointsAndCorrect: '{points} points · {correct} correct answers',
    finalLeaderboard: 'Final Leaderboard',
    correctOfTotal: '{correct}/{total} correct',
    goToDebrief: 'Review',
    backToLobby: 'Exit',
    debriefing: 'Match review',
    backToArena: 'Match',
    loadingReplay: 'Loading match review…',
    previousStep: 'Previous',
    previous: 'Previous',
    nextStep: 'Next',
    next: 'Next',
    eventCount: 'Event {current} of {total}',
    stateAtStep: ' State at step {step}',
    state: 'Status',
    round: 'Round',
    challenge: 'Challenge',
    leaderboardAtStep: 'Leaderboard',
    noTeamsYet: 'No teams yet.',
    replayLogAtStep: ' Log at step {step}',
    matchNotStartedAtStep: 'The match has not started at this point.',
    noActiveChallenge: 'There is no active challenge at this point.',
    fullTimeline: ' Full timeline — select an event to jump to it',
    patternExplanation: ' Pattern Explanation',
    correctAnswer: 'Solution:',
    question: 'Question',
    answerForTeam: 'Team {team}',
    answerCount: 'Answer {current} of {total}',
    answerExplanation: 'Explanation',
    noAnswersToReview: 'No answers to review.',
    noQuestionAvailable: 'Question unavailable.',
    answerCorrect: 'Correct',
    answerIncorrect: 'Incorrect',
    yourAnswer: 'Answer:',
    noAnswer: 'No answer',
    option: 'option {option}',
    difficultyEasy: 'easy',
    difficultyMedium: 'medium',
    difficultyHard: 'hard',
    statusWaiting: 'Waiting',
    statusRunning: 'In progress',
    statusFinished: 'Finished',
    roundLabel: 'Round',
    titleCopyFailed: 'Could not copy the code.',
    dbError: 'Could not communicate with the server.',
    loading: 'Loading…',
    replayLoadError: 'Could not load the match review.',
    stepLoadError: 'Could not load event {step}.',
  },
};

interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: string, values?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('pattern-arena-language');
    return saved === 'en' ? 'en' : 'it';
  });

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = (next: Language) => {
    localStorage.setItem('pattern-arena-language', next);
    setLanguageState(next);
  };

  const value = useMemo<LanguageContextValue>(() => ({
    language,
    setLanguage,
    t: (key, values = {}) => {
      const template = translations[language][key] ?? translations.it[key] ?? key;
      return template.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? `{${name}}`));
    },
  }), [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error('useLanguage must be used within LanguageProvider');
  return value;
}

export function localizeChallenge(challenge: Challenge, language: Language): Challenge {
  if (language === 'it') return challenge;
  const translation = englishChallenges[challenge.id];
  if (!translation) return challenge;
  return {
    ...challenge,
    scenario_text: translation.scenario,
    code_snippet: translation.code ?? challenge.code_snippet,
    options: challenge.options.map(option => ({
      ...option,
      label: translation.options[option.id] ?? option.label,
    })),
    explanation: challenge.explanation ? translation.explanation : undefined,
  };
}

export function localizeHistory(entry: string, language: Language): string {
  if (language === 'it') return entry;
  const patterns: Array<[RegExp, (match: RegExpMatchArray) => string]> = [
    [/^Partita creata: '(.+)' \((\d+) round, (\d+)s\/round\)$/, m => `Match created: '${m[1]}' (${m[2]} rounds, ${m[3]}s/round)`],
    [/^(.+) → squadra '(.+)'$/, m => `${m[1]} joined team '${m[2]}'`],
    [/^Partita avviata! Che il gioco abbia inizio\.$/, () => 'Match started! Let the game begin.'],
    [/^Round (\d+)\/(\d+) iniziato \(sfida #(\d+)\)$/, m => `Round ${m[1]}/${m[2]} started (challenge #${m[3]})`],
    [/^Squadra '(.+)' ha risposto al round (\d+)$/, m => `Team '${m[1]}' answered round ${m[2]}`],
    [/^Squadra '(.+)' — risposta corretta \(([+-]?\d+) pt, totale: (\d+)\)$/, m => `Team '${m[1]}' — correct answer (${m[2]} pts, total: ${m[3]})`],
    [/^Squadra '(.+)' — risposta errata \(([+-]?\d+) pt, totale: (\d+)\)$/, m => `Team '${m[1]}' — incorrect answer (${m[2]} pts, total: ${m[3]})`],
    [/^Round (\d+) terminato\. Risposta corretta: '(.+)'$/, m => `Round ${m[1]} ended. Correct answer: '${m[2]}'`],
    [/^Partita conclusa! Vincitore: '(.+)'\.$/, m => `Match finished! Winner: '${m[1]}'.`],
  ];
  for (const [pattern, format] of patterns) {
    const match = entry.match(pattern);
    if (match) return format(match);
  }
  return entry;
}

export function localizeEventText(
  eventType: string,
  payload: Record<string, unknown>,
  original: string,
  language: Language,
  kind: 'summary' | 'description',
): string {
  if (language === 'it') return original;
  const team = String(payload.team_name ?? payload.team_id ?? '?');
  const round = String(payload.round_number ?? '?');
  const points = Number(payload.points_delta ?? 0);

  if (kind === 'summary') {
    if (Object.keys(payload).length === 0) {
      const summaryPatterns: Array<[RegExp, (match: RegExpMatchArray) => string]> = [
        [/^Partita creata: '(.+)'$/, m => `Match created: '${m[1]}'`],
        [/^(.+) → (.+)$/, m => `${m[1]} → ${m[2]}`],
        [/^▶ Partita avviata$/, () => '▶ Match started'],
        [/^Round (\d+) iniziato$/, m => `Round ${m[1]} started`],
        [/^Squadra '(.+)' ha risposto$/, m => `Team '${m[1]}' answered`],
        [/^Corretto '(.+)' \(([+-]?\d+) pt\)$/, m => `Correct '${m[1]}' (${m[2]} pts)`],
        [/^Errato '(.+)' \(([+-]?\d+) pt\)$/, m => `Incorrect '${m[1]}' (${m[2]} pts)`],
        [/^Round (\d+) concluso$/, m => `Round ${m[1]} ended`],
        [/^Vince '(.+)'$/, m => `'${m[1]}' wins`],
      ];
      for (const [pattern, format] of summaryPatterns) {
        const match = original.match(pattern);
        if (match) return format(match);
      }
    }
    switch (eventType) {
      case 'MatchCreated': return `Match created: '${String(payload.title ?? '')}'`;
      case 'PlayerJoined': return `${String(payload.player_name ?? '?')} → ${String(payload.team_name ?? '?')}`;
      case 'MatchStarted': return 'Match started';
      case 'RoundStarted': return `Round ${round} started`;
      case 'AnswerSubmitted': return `Team '${team}' answered`;
      case 'AnswerEvaluated': return `${payload.is_correct ? 'Correct' : 'Incorrect'} '${team}' (${points >= 0 ? '+' : ''}${points} pts)`;
      case 'RoundEnded': return `Round ${round} ended`;
      case 'MatchFinished': return `'${String(payload.winner_team_name ?? 'N/A')}' wins`;
      default: return original;
    }
  }

  switch (eventType) {
    case 'MatchCreated': return `Match '${String(payload.title ?? '')}' created`;
    case 'PlayerJoined': return `${String(payload.player_name ?? '?')} joined team '${String(payload.team_name ?? '?')}'`;
    case 'MatchStarted': return 'The match has started!';
    case 'RoundStarted': return `Round ${round} started`;
    case 'AnswerSubmitted': return `Team '${team}' submitted an answer`;
    case 'AnswerEvaluated': return `Answer ${payload.is_correct ? 'correct' : 'incorrect'} for team '${team}' (${points >= 0 ? '+' : ''}${points} points)`;
    case 'RoundEnded': return `Round ${round} ended`;
    case 'MatchFinished': return `Match finished! Winner: '${String(payload.winner_team_name ?? 'N/A')}'`;
    default: return original;
  }
}

export function localizeApiError(message: string, language: Language): string {
  if (language === 'it') return message;
  const known: Record<string, string> = {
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
  return known[message] ?? message;
}
