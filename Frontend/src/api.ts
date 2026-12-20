/*
 * api.ts — Client HTTP per il backend FastAPI (CQRS Query/Command Side)
 * ======================================================================
 * Tutte le chiamate REST al backend passano per questo modulo.
 * In locale Vite inoltra /api al backend; in produzione VITE_API_URL
 * contiene l'origine pubblica del backend.
 *
 * Pattern: Repository/Gateway — il frontend non conosce i dettagli
 * del protocollo HTTP; usa solo queste funzioni tipizzate.
 */

import { Challenge, MatchView, ReplayStepView, ReplayTimeline } from './types';

const API = import.meta.env.VITE_API_URL?.replace(/\/+$/, '') || '/api';

/** Helper interno: lancia un errore leggibile se la risposta non è OK */
async function handleResponse<T>(res: Response): Promise<T> {
  if (res.ok) return res.json() as Promise<T>;
  let detail = `HTTP ${res.status}`;
  try {
    const body = await res.json();
    detail = body.detail ?? JSON.stringify(body);
  } catch {
    detail = await res.text();
  }
  throw new Error(detail);
}

// ─────────────────────────────────────────────────────────────────────────────
// MATCH — Gestione partite
// ─────────────────────────────────────────────────────────────────────────────

/** Crea una nuova partita → POST /matches */
export async function createMatch(
  title: string,
  totalRounds: number,
  roundDuration: number,
  pointsBase: number,
  speedBonus: number,
): Promise<{ match_id: string; title: string; total_rounds: number; round_duration_secs: number; points_base: number; speed_bonus: number }> {
  const res = await fetch(`${API}/matches`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title,
      total_rounds:        totalRounds,
      round_duration_secs: roundDuration,
      points_base:         pointsBase,
      speed_bonus:         speedBonus,
    }),
  });
  return handleResponse(res);
}

/** Recupera lo stato corrente di una partita → GET /matches/{id} */
export async function getMatch(matchId: string): Promise<MatchView> {
  const res = await fetch(`${API}/matches/${matchId}`);
  return handleResponse(res);
}

// ─────────────────────────────────────────────────────────────────────────────
// COMMANDS — Lato scrittura CQRS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Invia un comando al backend → POST /matches/{id}/commands
 *
 * CQRS Command Side: il backend valida, genera l'evento,
 * lo salva e fa broadcast WebSocket a tutti i client.
 */
export async function sendCommand(
  matchId:     string,
  commandType: string,
  payload:     Record<string, unknown> = {},
): Promise<{ status: string; view: MatchView; sequence_number: number }> {
  const res = await fetch(`${API}/matches/${matchId}/commands`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ command_type: commandType, payload }),
  });
  return handleResponse(res);
}

/** Shorthand: un giocatore entra in una squadra */
export async function joinTeam(
  matchId:    string,
  playerName: string,
  teamId:     string,
  teamName:   string,
) {
  return sendCommand(matchId, 'JoinTeam', { player_name: playerName, team_id: teamId, team_name: teamName });
}

/** Shorthand: l'host avvia la partita */
export async function startMatch(matchId: string) {
  return sendCommand(matchId, 'StartMatch', { started_by: 'host' });
}

/** Shorthand: l'host avvia il round successivo */
export async function startRound(matchId: string) {
  return sendCommand(matchId, 'StartRound', {});
}

/** Shorthand: una squadra invia la risposta */
export async function submitAnswer(
  matchId:        string,
  teamId:         string,
  selectedOption: string,
  elapsedSeconds: number,
) {
  return sendCommand(matchId, 'SubmitAnswer', {
    team_id:         teamId,
    selected_option: selectedOption,
    elapsed_seconds: elapsedSeconds,
  });
}

/** Shorthand: l'host termina manualmente la partita */
export async function finishMatch(matchId: string) {
  return sendCommand(matchId, 'FinishMatch', {});
}

// ─────────────────────────────────────────────────────────────────────────────
// REPLAY — Lato lettura CQRS per il debriefing
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Recupera lo stato al passo N del replay → GET /matches/{id}/replay/{step}
 * CQRS Query Side + Event Sourcing time-travel.
 */
export async function getReplayStep(matchId: string, step: number): Promise<ReplayStepView> {
  const res = await fetch(`${API}/matches/${matchId}/replay/${step}`);
  return handleResponse(res);
}

/** Recupera la timeline completa del replay → GET /matches/{id}/replay */
export async function getFullReplay(matchId: string): Promise<ReplayTimeline> {
  const res = await fetch(`${API}/matches/${matchId}/replay`);
  return handleResponse(res);
}

// ─────────────────────────────────────────────────────────────────────────────
// CHALLENGES — Catalogo sfide
// ─────────────────────────────────────────────────────────────────────────────

/** Recupera tutte le sfide (senza risposte) → GET /challenges */
export async function getChallenges(): Promise<Challenge[]> {
  const res = await fetch(`${API}/challenges`);
  return handleResponse(res);
}
