/*
 * types.ts — Tipi TypeScript condivisi tra tutti i componenti
 * =============================================================
 * Questi tipi rispecchiano esattamente i modelli del backend Python:
 *   - TeamInfo        ↔ TeamScore + proiezione classifica
 *   - Option          ↔ opzione di risposta nel catalogo sfide
 *   - Challenge       ↔ app/challenges.py::Challenge
 *   - MatchView       ↔ projections.py::build_match_view()
 *   - ReplayStepView  ↔ projections.py::build_replay_step_view()
 *   - WSMessage       ↔ messaggi broadcast WebSocket da main.py
 */

/** Voce della classifica per una squadra */
export interface TeamInfo {
  rank:            number;
  team_id:         string;
  team_name:       string;
  score:           number;
  correct_answers: number;
}

/** Singola opzione di risposta multipla */
export interface Option {
  id:    string;   // "A" | "B" | "C" | "D"
  label: string;   // testo dell'opzione
}

/** Sfida design pattern dal catalogo */
export interface Challenge {
  id:              number;
  pattern_name:    string;
  difficulty:      'easy' | 'medium' | 'hard';
  scenario_text:   string;
  code_snippet:    string | null;
  options:         Option[];
  points_base:     number;
  speed_bonus:     number;
  // Solo nel debriefing (hide_answer=False):
  correct_option?: string;
  explanation?:    string;
}

/**
 * Vista principale del match (CQRS Read Side).
 * Prodotta da build_match_view() nel backend.
 * È l'oggetto principale che il frontend usa per renderizzare l'arena.
 */
export interface MatchView {
  match_id:             string;
  title:                string;
  status:               'WAITING' | 'RUNNING' | 'FINISHED';
  current_round:        number;
  round_completed:      boolean;
  total_rounds:         number;
  round_duration_secs:  number;
  points_base:          number;
  speed_bonus:          number;
  current_challenge_id: number | null;
  leaderboard:          TeamInfo[];
  teams_answered:       string[];     // team_id delle squadre che hanno già risposto
  history_log:          string[];
  current_challenge?:   Challenge;   // sfida corrente (senza risposta)
}

/**
 * Vista di un singolo passo del replay.
 * Prodotta da build_replay_step_view() nel backend.
 * Estende MatchView con metadati per la navigazione e la sfida completa.
 */
export interface ReplayStepView extends MatchView {
  step:            number;
  total_steps:     number;
  is_first_step:   boolean;
  is_last_step:    boolean;
  current_event: {
    event_type:  string;
    payload:     Record<string, unknown>;
    description: string;
  };
  challenge?: Challenge;   // con correct_option ed explanation
}

/** Elemento della timeline del replay */
export interface TimelineStep {
  step:       number;
  event_type: string;
  summary:    string;
}

/** Lista completa del replay (GET /matches/{id}/replay) */
export interface ReplayTimeline {
  match_id:    string;
  total_steps: number;
  steps:       TimelineStep[];
}

/**
 * Messaggi WebSocket inviati dal backend.
 * Usati dal hook useMatchWebSocket per aggiornare la UI.
 *
 * Il pattern discriminated union di TypeScript permette di
 * fare type narrowing sul campo 'type':
 *   if (msg.type === 'INITIAL_STATE') { ... msg.view ... }
 */
export type WSMessage =
  | { type: 'INITIAL_STATE'; view: MatchView }
  | { type: 'STATE_UPDATED'; command_type: string; sequence_number: number; event_type: string; view: MatchView }
  | { type: 'ROUND_ENDED';   round: number; timeout: boolean; view: MatchView }
  | { type: 'HEARTBEAT' };

/** Dati di sessione del giocatore (salvati in sessionStorage) */
export interface PlayerSession {
  matchId:   string;
  playerId:  string;
  playerName: string;
  teamId:    string;
  teamName:  string;
  isHost:    boolean;
}
