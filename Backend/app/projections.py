"""
projections.py — Lato Lettura (Read Side) del CQRS
====================================================

CONCETTI ARCHITETTURALI COPERTI IN QUESTO FILE:
  CQRS — READ SIDE (Query Responsibility):
    Le funzioni qui non scrivono mai nulla. Prendono un MatchState
    già ricostruito e producono "viste" (Views) ottimizzate per
    ciò di cui il client ha bisogno in un dato momento:
      - build_match_view()       → stato live per l'arena
      - build_replay_step_view() → stato per il debriefing con info sulla sfida

    Questa separazione rispetta il principio:
      "Modelli di lettura ottimizzati per le query,
       modelli di scrittura ottimizzati per il dominio."

    In un sistema distribuito più grande, il Read Side potrebbe essere
    un database separato (es. Redis, Elasticsearch, una tabella denormalizzata)
    aggiornato in modo asincrono dagli eventi. Qui, per semplicità didattica,
    le proiezioni sono calcolate in-process dallo MatchState in memoria.
"""

from typing import Dict, List, Optional

from app.domain import MatchState, TeamScore


# ─────────────────────────────────────────────────────────────────────────────
# PROIEZIONI DI CLASSIFICA
# ─────────────────────────────────────────────────────────────────────────────

def get_leaderboard(state: MatchState) -> List[Dict]:
    """
    Calcola la classifica ordinata delle squadre dal punteggio più alto.

    Criteri di ordinamento (in cascata):
      1. Score totale (decrescente) — criterio principale
      2. Numero di risposte corrette (decrescente) — spareggio primario
      3. Nome squadra (alfabetico) — spareggio finale deterministico

    Args:
        state: stato corrente o storico del match

    Returns:
        Lista di dizionari con rank, team_id, team_name, score, correct_answers
    """
    sorted_teams: List[TeamScore] = sorted(
        state.teams.values(),
        key=lambda t: (-t.score, -t.correct_answers, t.team_name),
    )

    return [
        {
            "rank":            idx + 1,
            "team_id":         team.team_id,
            "team_name":       team.team_name,
            "score":           team.score,
            "correct_answers": team.correct_answers,
        }
        for idx, team in enumerate(sorted_teams)
    ]


# ─────────────────────────────────────────────────────────────────────────────
# VISTA PRINCIPALE — usata per l'Arena in tempo reale
# ─────────────────────────────────────────────────────────────────────────────

def build_match_view(state: MatchState) -> Dict:
    """
    Crea la vista JSON completa da inviare ai client WebSocket.

    Questa è la "proiezione" principale del CQRS Read Side:
    trasforma lo stato di dominio (MatchState) in un DTO
    (Data Transfer Object) leggero, seriale, pronto per il client React.

    Il client NON riceve mai l'oggetto MatchState grezzo —
    riceve sempre questa vista controllata.

    Args:
        state: MatchState corrente (ricostruito dagli eventi)

    Returns:
        Dizionario JSON-serializzabile con tutto ciò che serve alla UI
    """
    return {
        "match_id":             state.match_id,
        "title":                state.title,
        "status":               state.status,          # WAITING | RUNNING | FINISHED
        "current_round":        state.current_round,
        "round_completed":      state.round_completed,
        "total_rounds":         state.total_rounds,
        "round_duration_secs":  state.round_duration_secs,
        "points_base":          state.points_base,
        "speed_bonus":          state.speed_bonus,
        "current_challenge_id": state.current_challenge_id,
        "leaderboard":          get_leaderboard(state),
        # Le risposte già pervenute nel round corrente (senza rivelare la scelta)
        "teams_answered":       list(state.round_answers.keys()),
        "history_log":          state.history_log[-20:],  # ultimi 20 log per non appesantire
    }


# ─────────────────────────────────────────────────────────────────────────────
# VISTA REPLAY — usata per il Debriefing step-by-step
# ─────────────────────────────────────────────────────────────────────────────

def build_replay_step_view(
    state: MatchState,
    step: int,
    total_steps: int,
    current_event_type: str,
    current_event_payload: Dict,
    challenge_info: Optional[Dict] = None,
) -> Dict:
    """
    Crea la vista per il replay/debriefing a uno specifico step.

    Rispetto a build_match_view(), questa vista aggiunge:
      - step e total_steps (per il navigatore Avanti/Indietro/Slider)
      - evento corrente (tipo + payload) — il "perché" di questo step
      - challenge_info — scenario completo + spiegazione didattica del pattern
        (fondamentale per il debriefing in aula)

    Args:
        state:                   MatchState ricostruito fino a questo step
        step:                    numero dello step corrente (1-based)
        total_steps:             numero totale di eventi del match
        current_event_type:      tipo dell'evento a questo step
        current_event_payload:   payload dell'evento a questo step
        challenge_info:          dati della sfida (dal catalogo challenges.py)

    Returns:
        Dizionario JSON con stato + metadati per il debriefing
    """
    base_view = build_match_view(state)

    # Arricchisce la vista base con le informazioni specifiche del replay
    return {
        **base_view,
        # ── Navigazione replay ──────────────────────────────────────────────
        "step":                step,
        "total_steps":         total_steps,
        "is_first_step":       step == 1,
        "is_last_step":        step == total_steps,
        # ── Evento corrente ─────────────────────────────────────────────────
        "current_event": {
            "event_type":  current_event_type,
            "payload":     current_event_payload,
            # Descrizione human-readable per l'UI
            "description": _describe_event(current_event_type, current_event_payload),
        },
        # ── Info sfida didattica (mostrata nel pannello destro del debriefing) ──
        "challenge": challenge_info,
    }


# ─────────────────────────────────────────────────────────────────────────────
# UTILITY INTERNA
# ─────────────────────────────────────────────────────────────────────────────

def _describe_event(event_type: str, payload: Dict) -> str:
    """
    Genera una descrizione testuale human-readable di un evento.
    Usata nella timeline del debriefing per ogni step.

    Args:
        event_type: tipo dell'evento
        payload:    dati dell'evento

    Returns:
        Stringa descrittiva per l'interfaccia di debriefing
    """
    descriptions = {
        "MatchCreated":    lambda p: f"Partita '{p.get('title', '')}' creata",
        "PlayerJoined":    lambda p: f"{p.get('player_name', '?')} entra nella squadra '{p.get('team_name', '?')}'",
        "MatchStarted":    lambda p: "La partita ha avuto inizio!",
        "RoundStarted":    lambda p: f"Inizia il Round {p.get('round_number', '?')} — sfida #{p.get('challenge_id', '?')}",
        "AnswerSubmitted": lambda p: f"Squadra '{p.get('team_name', p.get('team_id', '?'))}' ha inviato la risposta",
        "AnswerEvaluated": lambda p: (
            f"Risposta {' corretta' if p.get('is_correct') else ' errata'} "
            f"per la squadra '{p.get('team_name', p.get('team_id', '?'))}' "
            f"({p.get('points_delta', 0):+d} punti)"
        ),
        "RoundEnded":      lambda p: f"Round {p.get('round_number', '?')} terminato. Risposta corretta: '{p.get('correct_option', '?')}'",
        "MatchFinished":   lambda p: f"Partita conclusa! Vincitore: '{p.get('winner_team_name', 'N/D')}'",
    }

    factory = descriptions.get(event_type)
    if factory:
        try:
            return factory(payload)
        except Exception:
            return event_type

    return event_type
