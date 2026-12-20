"""
domain.py — Modello di Dominio + Logica di Event Sourcing
==========================================================

CONCETTI ARCHITETTURALI COPERTI IN QUESTO FILE:
  1. IMMUTABILITÀ degli eventi: DomainEvent è frozen=True (non modificabile dopo la creazione).
  2. FUNZIONI PURE:  apply_event e rebuild_state_at_step non hanno side-effect —
     dato lo stesso input producono sempre lo stesso output. Questo rende il replay
     deterministico e testabile senza database.
  3. EVENT SOURCING: lo stato (MatchState) non viene mai salvato direttamente;
     viene SEMPRE ricostruito riapplicando gli eventi in ordine.

FLUSSO DATI (Command side):
  Comando HTTP → validazione dominio → DomainEvent → PostgresEventStore (INSERT) →
  apply_event(state, event) → MatchView → WebSocket broadcast
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from typing import Dict, List, Optional


# ─────────────────────────────────────────────────────────────────────────────
# DOMAIN EVENT — Il mattone fondamentale dell'Event Sourcing
# ─────────────────────────────────────────────────────────────────────────────

@dataclass(frozen=True)   # frozen=True → immutabile dopo la costruzione (hashable)
class DomainEvent:
    """
    Rappresenta un fatto immutabile che è accaduto nel dominio.
    "MatchCreated", "AnswerEvaluated" ecc. sono cose che SONO ACCADUTE —
    non comandi, non intenzioni. Non si cancellano, non si modificano.

    Attributi obbligatori:
        match_id        — a quale partita appartiene questo evento
        sequence_number — numero progressivo nell'ambito del match (1, 2, 3…)
        event_type      — tipo semantico dell'evento (stringa)
        payload         — dati specifici dell'evento (dizionario flessibile)
        event_id        — UUID univoco generato automaticamente
    """
    match_id:        str
    sequence_number: int
    event_type:      str
    payload:         dict
    event_id:        str = field(default_factory=lambda: str(uuid.uuid4()))


# ─────────────────────────────────────────────────────────────────────────────
# STATE OBJECTS — Proiezioni in memoria dello stato corrente
# ─────────────────────────────────────────────────────────────────────────────

@dataclass
class TeamScore:
    """Stato di una singola squadra in un dato momento della partita."""
    team_id:         str
    team_name:       str
    score:           int = 0
    correct_answers: int = 0
    # Tiene traccia dei round a cui questa squadra ha già risposto
    # (usato per bloccare le risposte doppie)
    answered_rounds: List[int] = field(default_factory=list)


@dataclass
class MatchState:
    """
    Fotografia completa dello stato di una partita in un certo istante.

    IMPORTANTE: questo oggetto NON viene mai salvato nel database.
    Viene calcolato ogni volta riapplicando gli eventi da zero.
    Questo è il trade-off dell'Event Sourcing:
      PRO  → replay, audit, debug, time-travel
      CON  → ricostruzione O(N) eventi (mitigabile con snapshots in sistemi grandi)
    """
    match_id:            str
    title:               str              = ""
    status:              str              = "WAITING"   # WAITING→RUNNING→FINISHED
    current_round:       int              = 0
    round_completed:     bool             = False
    total_rounds:        int              = 0
    round_duration_secs: int              = 30          # durata timer di ogni round
    points_base:         int              = 100
    speed_bonus:         int              = 50
    teams:               Dict[str, TeamScore] = field(default_factory=dict)
    # challenge_id del round corrente (puntatore al catalogo sfide)
    current_challenge_id: Optional[int]  = None
    # Log narrativo degli eventi (utile per il debriefing)
    history_log:         List[str]        = field(default_factory=list)
    # Risposte già pervenute nel round corrente: {team_id: selected_option}
    round_answers:       Dict[str, str]   = field(default_factory=dict)


# ─────────────────────────────────────────────────────────────────────────────
# APPLY EVENT — La funzione pura che "applica" un evento allo stato
# ─────────────────────────────────────────────────────────────────────────────

def apply_event(state: Optional[MatchState], event: DomainEvent) -> MatchState:
    """
    Prende uno stato e un evento, restituisce il NUOVO stato.
    È una funzione PURA: non modifica lo stato passato, non legge il DB,
    non fa I/O. Questo la rende perfettamente testabile e deterministica.

    Pattern: State Machine — ogni evento guida la transizione di stato.
    La partita segue: WAITING → RUNNING → FINISHED

    Args:
        state: stato corrente (None se è il primo evento del match)
        event: l'evento da applicare

    Returns:
        MatchState aggiornato
    """
    # Al primo evento di un match non esiste ancora uno stato
    if state is None:
        state = MatchState(match_id=event.match_id)

    etype = event.event_type
    data  = event.payload  # abbreviazione per leggibilità

    # ── MatchCreated ─────────────────────────────────────────────────────────
    if etype == "MatchCreated":
        state.title               = data.get("title", "Pattern Arena")
        state.total_rounds        = int(data.get("total_rounds", 5))
        state.round_duration_secs = int(data.get("round_duration_secs", 30))
        state.points_base         = int(data.get("points_base", 100))
        state.speed_bonus         = int(data.get("speed_bonus", 50))
        state.status              = "WAITING"
        state.history_log.append(f" Partita creata: '{state.title}' "
                                  f"({state.total_rounds} round, {state.round_duration_secs}s/round)")

    # ── PlayerJoined ─────────────────────────────────────────────────────────
    elif etype == "PlayerJoined":
        team_id   = data["team_id"]
        team_name = data["team_name"]
        player    = data["player_name"]
        # Crea la squadra se è la prima volta che viene menzionata
        if team_id not in state.teams:
            state.teams[team_id] = TeamScore(team_id=team_id, team_name=team_name)
        state.history_log.append(f" {player} → squadra '{team_name}'")

    # ── MatchStarted ─────────────────────────────────────────────────────────
    elif etype == "MatchStarted":
        state.status = "RUNNING"
        state.history_log.append("Partita avviata! Che il gioco abbia inizio.")

    # ── RoundStarted ─────────────────────────────────────────────────────────
    elif etype == "RoundStarted":
        state.current_round       = int(data["round_number"])
        state.round_completed     = False
        state.current_challenge_id = int(data["challenge_id"])
        # Reset risposte: ogni round ricomincia da zero
        state.round_answers       = {}
        state.history_log.append(
            f"  Round {state.current_round}/{state.total_rounds} iniziato "
            f"(sfida #{state.current_challenge_id})"
        )

    # ── AnswerSubmitted ───────────────────────────────────────────────────────
    elif etype == "AnswerSubmitted":
        # Registra la risposta nel round corrente (non ancora valutata)
        team_id  = data["team_id"]
        selected = data["selected_option"]
        state.round_answers[team_id] = selected
        team_name = state.teams.get(team_id, TeamScore(team_id, "?")).team_name
        state.history_log.append(
            f" Squadra '{team_name}' ha risposto al round {state.current_round}"
        )

    # ── AnswerEvaluated ───────────────────────────────────────────────────────
    elif etype == "AnswerEvaluated":
        # Questo è l'evento che modifica i punti (emesso dopo la valutazione)
        team_id      = data["team_id"]
        points_delta = int(data["points_delta"])
        is_correct   = bool(data["is_correct"])
        round_num    = int(data.get("round_number", state.current_round))

        if team_id in state.teams:
            state.teams[team_id].score += points_delta
            if is_correct:
                state.teams[team_id].correct_answers += 1
            # Segna il round come "già risposto" da questa squadra
            if round_num not in state.teams[team_id].answered_rounds:
                state.teams[team_id].answered_rounds.append(round_num)

        esito     = " corretta" if is_correct else " errata"
        team_name = state.teams.get(team_id, TeamScore(team_id, "?")).team_name
        state.history_log.append(
            f" Squadra '{team_name}' — risposta {esito} "
            f"({points_delta:+d} pt, totale: {state.teams.get(team_id, TeamScore(team_id,'?')).score})"
        )

    # ── RoundEnded ───────────────────────────────────────────────────────────
    elif etype == "RoundEnded":
        round_num      = int(data["round_number"])
        correct_option = data.get("correct_option", "?")
        state.round_completed = True
        state.history_log.append(
            f" Round {round_num} terminato. Risposta corretta: '{correct_option}'"
        )

    # ── MatchFinished ─────────────────────────────────────────────────────────
    elif etype == "MatchFinished":
        state.status = "FINISHED"
        winner = data.get("winner_team_name", "N/D")
        state.history_log.append(
            f" Partita conclusa! Vincitore: '{winner}'. Debriefing disponibile."
        )

    return state


# ─────────────────────────────────────────────────────────────────────────────
# REBUILD STATE AT STEP — Il cuore del Replay / Debriefing
# ─────────────────────────────────────────────────────────────────────────────

def rebuild_state_at_step(events: List[DomainEvent], step: int) -> MatchState:
    """
    Ricostruisce lo stato del match ESATTAMENTE come era dopo il 'step'-esimo evento.

    Questa funzione è la chiave del debriefing step-by-step:
      step=1  → stato dopo solo il primo evento (es. MatchCreated)
      step=5  → stato dopo i primi 5 eventi
      step=N  → stato finale (equivale a load_current_state)

    Grazie all'immutabilità degli eventi e alla purezza di apply_event,
    il risultato è DETERMINISTICO: lo stesso step dà sempre lo stesso stato.

    Args:
        events: lista COMPLETA degli eventi del match (da DB, in ordine)
        step:   quanti eventi applicare (1-based, inclusivo)

    Returns:
        MatchState ricostruito al passo richiesto

    Raises:
        ValueError: se step è fuori range o la lista è vuota
    """
    if not events:
        raise ValueError("Nessun evento disponibile per ricostruire lo stato.")

    if step < 1 or step > len(events):
        raise ValueError(f"Step {step} fuori range [1, {len(events)}].")

    # Ordina per sequence_number — fondamentale per la correttezza causale
    ordered = sorted(events, key=lambda e: e.sequence_number)

    current_state: Optional[MatchState] = None
    # Applica solo i primi 'step' eventi ([:step] è esclusivo, quindi step=1 → [0])
    for ev in ordered[:step]:
        current_state = apply_event(current_state, ev)

    return current_state  # type: ignore[return-value]  # garantito non-None da check sopra
