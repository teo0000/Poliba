"""
main.py — Punto di Ingresso dell'API FastAPI (CQRS Orchestrator)
=================================================================

CONCETTI ARCHITETTURALI COPERTI IN QUESTO FILE:
  1. CQRS — SEPARAZIONE COMANDI / QUERY:
       POST /matches/{id}/commands → Command Side (scrittura + eventi)
       GET  /matches/{id}/...      → Query Side  (lettura proiezioni)

  2. EVENT SOURCING nel Command Handler:
       Leggi stato corrente (dagli eventi) →
       Valida il comando sul dominio →
       Genera l'evento →
       Salva nell'Event Store (append-only) →
       Applica l'evento allo stato →
       Broadcast WebSocket

  3. REAL-TIME con WebSocket:
       ConnectionManager gestisce le connessioni per ogni match_id.
       Ogni volta che un evento viene salvato, TUTTI i client del match
       ricevono il nuovo stato via broadcast.

  4. TIMER ASINCRONO dei Round:
       asyncio.create_task() avvia un countdown in background.
       Allo scadere del tempo, il sistema emette automaticamente
       RoundEnded e AnswerEvaluated per le squadre che non hanno risposto.

  5. DOMAIN VALIDATION nel Command Handler:
       Il backend non esegue comandi insensati (es. risposta fuori tempo,
       risposta doppia, round non avviato). Questa logica sta qui e in domain.py.

ENDPOINT COMPLETI:
  POST   /matches                           → crea match (CreateMatch)
  GET    /matches                           → lista tutte le partite
  GET    /matches/{id}                      → stato corrente
  POST   /matches/{id}/commands             → invia un comando
  GET    /matches/{id}/replay/{step}        → stato al passo N (debriefing)
  GET    /matches/{id}/replay               → tutti gli step del replay
  GET    /challenges                        → catalogo sfide (senza risposte)
  GET    /challenges/{id}                   → singola sfida
  WS     /ws/matches/{id}                   → WebSocket real-time
"""

import asyncio
import logging
import os
import random
import time
from contextlib import asynccontextmanager
from typing import Dict, List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.challenges import (
    CHALLENGES,
    challenge_to_dict,
    get_challenge,
    get_all_challenges,
)
from app.domain import DomainEvent, MatchState, apply_event, rebuild_state_at_step
from app.event_store import PostgresEventStore
from app.projections import build_match_view, build_replay_step_view

# ─────────────────────────────────────────────────────────────────────────────
# CONFIGURAZIONE
# ─────────────────────────────────────────────────────────────────────────────

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
if not DATABASE_URL:
    raise RuntimeError(
        "DATABASE_URL is required. Set it in the project-root .env file or environment."
    )

# ─────────────────────────────────────────────────────────────────────────────
# ISTANZE GLOBALI (Singleton pattern — vedi sfida #1!)
# ─────────────────────────────────────────────────────────────────────────────

store = PostgresEventStore(DATABASE_URL)


# ─────────────────────────────────────────────────────────────────────────────
# LIFESPAN — Inizializzazione all'avvio del server
# ─────────────────────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Il lifespan gestisce le operazioni da eseguire all'avvio e allo spegnimento.
    È il posto giusto per verificare la connessione al DB.
    """
    logger.info(" Pattern Arena API starting up…")
    # Verifica che il DB sia raggiungibile (lo schema è già creato da init.sql)
    try:
        store.list_all_matches()   # query leggera per testare la connessione
    except Exception:
        logger.exception("Database connection failed")
        raise
    logger.info(" Database connection OK")

    yield  # ← il server è in esecuzione tra yield e il blocco finale

    logger.info(" Pattern Arena API shutting down…")
    # Cancella tutti i timer di round ancora attivi
    for task in _round_timers.values():
        task.cancel()


# ─────────────────────────────────────────────────────────────────────────────
# FASTAPI APP
# ─────────────────────────────────────────────────────────────────────────────

app = FastAPI(
    title       = "Pattern Arena API",
    description = "Real-Time Multiplayer Serious Game — CQRS + Event Sourcing",
    version     = "1.0.0",
    lifespan    = lifespan,
)

# CORS: necessario perché il frontend (porta 3000) chiama il backend (porta 8000)
# In produzione limitare origins a domini specifici
app.add_middleware(
    CORSMiddleware,
    allow_origins  = ["*"],   # In prod: ["http://localhost:3000"]
    allow_methods  = ["*"],
    allow_headers  = ["*"],
)


# ─────────────────────────────────────────────────────────────────────────────
# WEBSOCKET CONNECTION MANAGER
# Pattern: Observer/Publish-Subscribe
# Il manager è il "Subject" — le connessioni WS sono gli "Observer"
# ─────────────────────────────────────────────────────────────────────────────

class ConnectionManager:
    """
    Gestisce le connessioni WebSocket attive, raggruppate per match_id.

    PATTERN APPLICATO: Observer / Publish-Subscribe
      - connect()    → attach(observer)
      - disconnect() → detach(observer)
      - broadcast()  → notify_all_observers()

    Questo è l'oggetto che rende il gioco "real-time":
    ogni volta che qualcosa cambia nel match, tutti i client collegati
    a quel match_id ricevono immediatamente il nuovo stato.
    """

    def __init__(self) -> None:
        # {match_id: [WebSocket, WebSocket, ...]}
        self.active_connections: Dict[str, List[WebSocket]] = {}

    async def connect(self, match_id: str, websocket: WebSocket) -> None:
        """Accetta una nuova connessione WebSocket e la registra."""
        await websocket.accept()
        self.active_connections.setdefault(match_id, []).append(websocket)
        logger.info("WS connected: match=%s, total=%d",
                    match_id, len(self.active_connections[match_id]))

    def disconnect(self, match_id: str, websocket: WebSocket) -> None:
        """Rimuove una connessione chiusa dalla lista degli Observer."""
        conns = self.active_connections.get(match_id, [])
        if websocket in conns:
            conns.remove(websocket)
        # Pulisce la chiave se non ci sono più connessioni per questo match
        if not conns and match_id in self.active_connections:
            del self.active_connections[match_id]

    async def broadcast(self, match_id: str, message: dict) -> None:
        """
        Invia lo stesso messaggio JSON a TUTTI i client collegati al match.
        Se una connessione è rotta, la rimuove silenziosamente.
        """
        dead_connections = []
        for ws in list(self.active_connections.get(match_id, [])):
            try:
                await ws.send_json(message)
            except Exception as exc:
                logger.warning("WS send failed (%s), removing connection", exc)
                dead_connections.append(ws)

        for ws in dead_connections:
            self.disconnect(match_id, ws)

    async def send_to_one(self, websocket: WebSocket, message: dict) -> None:
        """Invia un messaggio a una singola connessione (es. stato iniziale)."""
        try:
            await websocket.send_json(message)
        except Exception as exc:
            logger.warning("WS single send failed: %s", exc)


manager = ConnectionManager()

# Timer attivi: {match_id: asyncio.Task} — per gestire il countdown dei round
_round_timers: Dict[str, asyncio.Task] = {}


# ─────────────────────────────────────────────────────────────────────────────
# MODELLI PYDANTIC — Validazione input HTTP
# ─────────────────────────────────────────────────────────────────────────────

class CommandRequest(BaseModel):
    """
    Struttura di ogni comando inviato dal client via POST.
    Pydantic valida automaticamente i tipi — se mancano campi obbligatori,
    FastAPI risponde 422 Unprocessable Entity prima ancora di eseguire codice.
    """
    command_type: str = Field(..., description="Tipo del comando (es. 'CreateMatch')")
    payload:      dict = Field(default_factory=dict, description="Dati del comando")


class CreateMatchRequest(BaseModel):
    """Payload specifico per la creazione di una partita (usato da POST /matches)."""
    title:               str = Field(default="Pattern Arena", min_length=1, max_length=100)
    total_rounds:        int = Field(default=5, ge=1, le=8)
    round_duration_secs: int = Field(default=30, ge=10, le=120)
    points_base:         int = Field(default=100, ge=0, le=1000)
    speed_bonus:         int = Field(default=50, ge=0, le=500)


# ─────────────────────────────────────────────────────────────────────────────
# UTILITY — Funzioni helper condivise
# ─────────────────────────────────────────────────────────────────────────────

def load_current_state(match_id: str) -> tuple[MatchState, int]:
    """
    Ricostruisce lo stato attuale del match dagli eventi nel DB.

    Questo è il cuore dell'Event Sourcing applicato:
    NON esiste uno stato "salvato" — viene SEMPRE ricostruito da zero
    riapplicando tutti gli eventi in ordine.

    Returns:
        (MatchState corrente, ultimo sequence_number usato)
    """
    events = store.get_events_for_match(match_id)
    state  = None
    last_seq = 0

    for ev in events:
        state    = apply_event(state, ev)
        last_seq = ev.sequence_number

    if state is None:
        # Nessun evento → match non ancora creato
        state = MatchState(match_id=match_id)

    return state, last_seq


def emit_event(match_id: str, next_seq: int, event_type: str, payload: dict) -> DomainEvent:
    """
    Crea un DomainEvent e lo salva nell'Event Store.
    Funzione helper per evitare la ripetizione del codice boilerplate.
    """
    event = DomainEvent(
        match_id        = match_id,
        sequence_number = next_seq,
        event_type      = event_type,
        payload         = payload,
    )
    store.append_event(event)
    return event


def calculate_points(
    is_correct:      bool,
    elapsed_seconds: float,
    round_duration:  int,
    points_base:     int = 100,
    speed_bonus:     int = 50,
) -> int:
    """
    Calcola il punteggio per una risposta.

    Logica:
      - Risposta errata    → 0 punti
      - Risposta corretta  → 100 punti base
      - Bonus velocità     → +50 punti se risposta nella prima metà del timer

    Args:
        is_correct:      la risposta era giusta?
        elapsed_seconds: secondi trascorsi dall'inizio del round
        round_duration:  durata totale del round in secondi
        points_base:     punti per risposta corretta
        speed_bonus:     bonus per risposta veloce

    Returns:
        Punti da assegnare (0 se errata)
    """
    if not is_correct:
        return 0

    half_time = round_duration / 2
    bonus     = speed_bonus if elapsed_seconds <= half_time else 0
    return points_base + bonus


# ─────────────────────────────────────────────────────────────────────────────
# TIMER ASINCRONO — Countdown del round
# ─────────────────────────────────────────────────────────────────────────────

async def _round_countdown(
    match_id:       str,
    round_number:   int,
    duration_secs:  int,
    challenge_id:   int,
) -> None:
    """
    Task asincrono che gestisce il countdown di un round.

    Flusso:
      1. Aspetta 'duration_secs' secondi
      2. Emette RoundEnded (con la risposta corretta)
      3. Per ogni squadra che NON ha risposto → AnswerEvaluated con 0 punti
      4. Se era l'ultimo round → emette MatchFinished
      5. Broadcast WebSocket dello stato aggiornato

    Questo task viene avviato da StartRound e cancellato se tutte le squadre
    hanno già risposto prima dello scadere del tempo.
    """
    try:
        # Il timer vero e proprio
        await asyncio.sleep(duration_secs)
    except asyncio.CancelledError:
        # Il task è stato cancellato (es. tutte le squadre hanno risposto)
        logger.info("Timer cancelled for match=%s round=%d", match_id, round_number)
        return

    # ── Il tempo è scaduto ──────────────────────────────────────────────────
    logger.info(" Time's up! match=%s round=%d", match_id, round_number)

    state, last_seq = load_current_state(match_id)

    # Verifica che il round sia ancora attivo (potrebbe essere già terminato)
    if state.status != "RUNNING" or state.current_round != round_number:
        return

    challenge = get_challenge(challenge_id)
    if not challenge:
        return

    # 1. Emette RoundEnded
    last_seq += 1
    emit_event(match_id, last_seq, "RoundEnded", {
        "round_number":  round_number,
        "correct_option": challenge.correct_option,
    })

    # 2. Valuta le squadre che NON hanno risposto (penalità 0 punti)
    for team_id, team in state.teams.items():
        if round_number not in team.answered_rounds:
            last_seq += 1
            emit_event(match_id, last_seq, "AnswerEvaluated", {
                "team_id":       team_id,
                "team_name":     team.team_name,
                "round_number":  round_number,
                "is_correct":    False,
                "points_delta":  0,
                "selected_option": None,   # non ha risposto
            })

    # 3. Controlla se era l'ultimo round
    if round_number >= state.total_rounds:
        # Partita finita → determina il vincitore dalla classifica
        final_state, _ = load_current_state(match_id)
        teams_sorted    = sorted(
            final_state.teams.values(),
            key=lambda t: (-t.score, -t.correct_answers),
        )
        winner_name = teams_sorted[0].team_name if teams_sorted else "N/D"

        last_seq += 1
        emit_event(match_id, last_seq, "MatchFinished", {
            "winner_team_id":   teams_sorted[0].team_id if teams_sorted else "",
            "winner_team_name": winner_name,
        })

    # 4. Ricostruisce lo stato finale e fa broadcast
    final_state, _ = load_current_state(match_id)
    await manager.broadcast(match_id, {
        "type":    "ROUND_ENDED",
        "round":   round_number,
        "timeout": True,
        "view":    build_match_view(final_state),
    })

    # Rimuove il timer dalla mappa
    _round_timers.pop(match_id, None)


# ─────────────────────────────────────────────────────────────────────────────
# ENDPOINT: Gestione Match
# ─────────────────────────────────────────────────────────────────────────────

@app.post("/matches", status_code=201, tags=["Matches"])
async def create_match(req: CreateMatchRequest):
    """
    Crea una nuova partita con un match_id unico generato automaticamente.

    CQRS Command Side:
      Comando → Validazione → Evento MatchCreated → Event Store → Response

    Returns:
        match_id e configurazione della partita creata
    """
    import uuid
    match_id = str(uuid.uuid4())[:8]  # ID corto per facilità di condivisione

    # Seleziona casualmente le sfide per i round richiesti
    available_ids    = [c.id for c in CHALLENGES]
    selected_ids     = random.sample(available_ids, min(req.total_rounds, len(available_ids)))

    event = emit_event(match_id, 1, "MatchCreated", {
        "title":               req.title,
        "total_rounds":        req.total_rounds,
        "round_duration_secs": req.round_duration_secs,
        "points_base":         req.points_base,
        "speed_bonus":         req.speed_bonus,
        "challenge_sequence":  selected_ids,  # ordine delle sfide per la partita
    })

    logger.info("Match created: %s (%s)", match_id, req.title)
    return {
        "match_id":            match_id,
        "title":               req.title,
        "total_rounds":        req.total_rounds,
        "round_duration_secs": req.round_duration_secs,
        "points_base":         req.points_base,
        "speed_bonus":         req.speed_bonus,
        "challenge_sequence":  selected_ids,
    }


@app.get("/matches", tags=["Matches"])
def list_matches():
    """
    Restituisce l'elenco di tutti i match esistenti.
    CQRS Query Side — solo lettura.
    """
    return store.list_all_matches()


@app.get("/matches/{match_id}", tags=["Matches"])
def get_match(match_id: str):
    """
    Restituisce lo stato corrente di un match.
    CQRS Query Side — ricostruisce lo stato dagli eventi.
    """
    if not store.match_exists(match_id):
        raise HTTPException(status_code=404, detail=f"Match '{match_id}' non trovato.")

    state, _ = load_current_state(match_id)
    view      = build_match_view(state)

    # Aggiunge l'info sulla sfida corrente (nascondendo la risposta)
    if state.current_challenge_id:
        ch = get_challenge(state.current_challenge_id)
        if ch:
            view["current_challenge"] = challenge_to_dict(ch, hide_answer=True)

    return view


# ─────────────────────────────────────────────────────────────────────────────
# ENDPOINT: Command Handler (il cuore del CQRS Command Side)
# ─────────────────────────────────────────────────────────────────────────────

@app.post("/matches/{match_id}/commands", tags=["Commands"])
async def send_command(match_id: str, cmd: CommandRequest):
    """
    Riceve un comando, lo valida, genera l'evento corrispondente,
    lo salva nell'Event Store e notifica tutti i client via WebSocket.

    FLUSSO CQRS:
      1. Leggi stato corrente (dagli eventi nel DB)
      2. Valida il comando sullo stato (es. non rispondere due volte)
      3. Genera l'evento (DomainEvent immutabile)
      4. Salva nell'Event Store (append-only)
      5. Applica l'evento allo stato per ottenere la vista aggiornata
      6. Broadcast WebSocket a tutti i client del match
      7. Ritorna la risposta HTTP

    Comandi supportati:
      JoinTeam        → PlayerJoined
      StartMatch      → MatchStarted (+ pianifica primo round)
      StartRound      → RoundStarted (avvia timer)
      SubmitAnswer    → AnswerSubmitted + AnswerEvaluated
      FinishMatch     → MatchFinished

    Args:
        match_id: ID del match
        cmd:      comando con command_type e payload

    Returns:
        Dizionario con status, sequence_number e vista aggiornata
    """
    # ── Passo 1: Leggi stato corrente ────────────────────────────────────────
    if not store.match_exists(match_id):
        raise HTTPException(status_code=404, detail=f"Match '{match_id}' non trovato.")

    state, last_seq = load_current_state(match_id)
    events_to_emit  = []  # lista di (event_type, payload) da emettere in sequenza
    all_teams_answered = False

    # ── Passo 2: Validazione e generazione eventi per comando ────────────────
    ctype = cmd.command_type
    data  = cmd.payload

    # ── JoinTeam: uno studente entra in una squadra ──────────────────────────
    if ctype == "JoinTeam":
        player_name = data.get("player_name", "").strip()
        team_id     = data.get("team_id", "").strip()
        team_name   = data.get("team_name", "").strip()

        if not player_name or not team_id or not team_name:
            raise HTTPException(status_code=422, detail="player_name, team_id e team_name sono obbligatori.")
        if state.status != "WAITING":
            raise HTTPException(status_code=400, detail="Non puoi unirti a una partita già avviata.")

        events_to_emit.append(("PlayerJoined", {
            "player_name": player_name,
            "team_id":     team_id,
            "team_name":   team_name,
        }))

    # ── StartMatch: l'host avvia la partita ──────────────────────────────────
    elif ctype == "StartMatch":
        if state.status != "WAITING":
            raise HTTPException(status_code=400, detail="La partita non è in stato WAITING.")
        if len(state.teams) < 1:
            raise HTTPException(status_code=400, detail="Almeno una squadra deve essere presente.")

        events_to_emit.append(("MatchStarted", {"started_by": data.get("started_by", "host")}))

    # ── StartRound: avvia il round corrente con la sfida ─────────────────────
    elif ctype == "StartRound":
        if state.status != "RUNNING":
            raise HTTPException(status_code=400, detail="La partita deve essere in stato RUNNING.")

        round_number = state.current_round + 1
        if round_number > state.total_rounds:
            raise HTTPException(status_code=400, detail="Tutti i round sono stati completati.")

        # Recupera la sequenza di sfide dal primo evento MatchCreated
        all_events     = store.get_events_for_match(match_id)
        created_event  = next((e for e in all_events if e.event_type == "MatchCreated"), None)
        challenge_seq  = created_event.payload.get("challenge_sequence", [1]) if created_event else [1]
        # L'indice è 0-based: round 1 → index 0
        challenge_id   = challenge_seq[(round_number - 1) % len(challenge_seq)]

        events_to_emit.append(("RoundStarted", {
            "round_number": round_number,
            "challenge_id": challenge_id,
        }))

        # Avvia il timer asincrono per questo round
        # (cancella il precedente se esisteva)
        if match_id in _round_timers:
            _round_timers[match_id].cancel()

        _round_timers[match_id] = asyncio.create_task(
            _round_countdown(match_id, round_number, state.round_duration_secs, challenge_id)
        )
        logger.info("Timer started: match=%s round=%d duration=%ds",
                    match_id, round_number, state.round_duration_secs)

    # ── SubmitAnswer: una squadra invia la sua risposta ───────────────────────
    elif ctype == "SubmitAnswer":
        team_id         = data.get("team_id", "")
        selected_option = data.get("selected_option", "")
        elapsed_seconds = float(data.get("elapsed_seconds", state.round_duration_secs))

        if state.status != "RUNNING":
            raise HTTPException(status_code=400, detail="La partita non è in corso.")
        if state.current_round == 0:
            raise HTTPException(status_code=400, detail="Nessun round avviato.")
        if team_id not in state.teams:
            raise HTTPException(status_code=404, detail=f"Squadra '{team_id}' non trovata.")
        if state.current_round in state.teams[team_id].answered_rounds:
            raise HTTPException(status_code=409, detail="La squadra ha già risposto in questo round.")

        team      = state.teams[team_id]
        challenge = get_challenge(state.current_challenge_id)
        if not challenge:
            raise HTTPException(status_code=500, detail="Sfida non trovata nel catalogo.")

        is_correct   = (selected_option.upper() == challenge.correct_option.upper())
        points_delta = calculate_points(
            is_correct      = is_correct,
            elapsed_seconds = elapsed_seconds,
            round_duration  = state.round_duration_secs,
            points_base     = state.points_base,
            speed_bonus     = state.speed_bonus,
        )

        events_to_emit.append(("AnswerSubmitted", {
            "team_id":         team_id,
            "team_name":       team.team_name,
            "round_number":    state.current_round,
            "selected_option": selected_option,
            "elapsed_seconds": elapsed_seconds,
        }))

        events_to_emit.append(("AnswerEvaluated", {
            "team_id":         team_id,
            "team_name":       team.team_name,
            "round_number":    state.current_round,
            "selected_option": selected_option,
            "is_correct":      is_correct,
            "points_delta":    points_delta,
        }))

        # Se tutte le squadre hanno risposto, cancella il timer anticipatamente
        # (aggiornamento ottimistico: contiamo anche questa risposta)
        teams_that_answered = len(state.round_answers) + 1  # +1 = questa risposta
        if teams_that_answered >= len(state.teams):
            all_teams_answered = True
            if match_id in _round_timers:
                logger.info("All teams answered, cancelling timer for match=%s", match_id)
                _round_timers[match_id].cancel()
                _round_timers.pop(match_id, None)

    # ── FinishMatch: termina manualmente la partita ───────────────────────────
    elif ctype == "FinishMatch":
        if state.status == "FINISHED":
            raise HTTPException(status_code=400, detail="La partita è già terminata.")

        # Cancella eventuale timer attivo
        if match_id in _round_timers:
            _round_timers[match_id].cancel()
            _round_timers.pop(match_id, None)

        teams_sorted = sorted(state.teams.values(), key=lambda t: (-t.score, -t.correct_answers))
        winner_name  = teams_sorted[0].team_name if teams_sorted else "N/D"
        winner_id    = teams_sorted[0].team_id   if teams_sorted else ""

        events_to_emit.append(("MatchFinished", {
            "winner_team_id":   winner_id,
            "winner_team_name": winner_name,
        }))

    else:
        raise HTTPException(status_code=400, detail=f"Comando '{ctype}' non supportato.")

    # ── Passo 3: Salva tutti gli eventi generati e aggiorna lo stato ─────────
    last_event = None
    events_emitted = len(events_to_emit)
    for event_type, payload in events_to_emit:
        last_seq  += 1
        last_event = emit_event(match_id, last_seq, event_type, payload)
        state      = apply_event(state, last_event)

    if all_teams_answered:
        last_seq += 1
        last_event = emit_event(match_id, last_seq, "RoundEnded", {
            "round_number": state.current_round,
            "correct_option": challenge.correct_option,
        })
        state = apply_event(state, last_event)
        events_emitted += 1

        if state.current_round >= state.total_rounds:
            teams_sorted = sorted(
                state.teams.values(),
                key=lambda team: (-team.score, -team.correct_answers),
            )
            last_seq += 1
            last_event = emit_event(match_id, last_seq, "MatchFinished", {
                "winner_team_id": teams_sorted[0].team_id if teams_sorted else "",
                "winner_team_name": teams_sorted[0].team_name if teams_sorted else "N/D",
            })
            state = apply_event(state, last_event)
            events_emitted += 1

    # ── Passo 4: Costruisci la vista e fai broadcast WebSocket ───────────────
    view = build_match_view(state)

    # Aggiunge l'info sulla sfida corrente (senza risposta) nella vista
    if state.current_challenge_id:
        ch = get_challenge(state.current_challenge_id)
        if ch:
            view["current_challenge"] = challenge_to_dict(ch, hide_answer=True)

    # Broadcast a tutti i client del match
    await manager.broadcast(match_id, {
        "type":            "STATE_UPDATED",
        "command_type":    ctype,
        "sequence_number": last_seq,
        "event_type":      last_event.event_type if last_event else "",
        "view":            view,
    })

    return {
        "status":          "ok",
        "command_type":    ctype,
        "sequence_number": last_seq,
        "events_emitted":  events_emitted,
        "view":            view,
    }


# ─────────────────────────────────────────────────────────────────────────────
# ENDPOINT: Replay / Debriefing (CQRS Query Side)
# ─────────────────────────────────────────────────────────────────────────────

@app.get("/matches/{match_id}/replay/{step}", tags=["Replay"])
def get_replay_step(match_id: str, step: int):
    """
    Restituisce lo stato del match ESATTAMENTE come era dopo il 'step'-esimo evento.

    Questa è la funzionalità chiave del progetto:
      step=1  → solo il primo evento (MatchCreated)
      step=5  → i primi 5 eventi applicati
      step=N  → stato finale

    Il frontend userà questo endpoint per il navigatore Avanti/Indietro/Slider.

    CQRS Query Side + Event Sourcing Time-Travel:
    Tutti i dati vengono ricostruiti dagli eventi → il replay è deterministico.
    """
    if not store.match_exists(match_id):
        raise HTTPException(status_code=404, detail=f"Match '{match_id}' non trovato.")

    events = store.get_events_for_match(match_id)
    n      = len(events)

    if n == 0 or step < 1 or step > n:
        raise HTTPException(
            status_code=400,
            detail=f"Step {step} non valido. Range: [1, {n}]."
        )

    # Ricostruisce lo stato fino a 'step' eventi
    state_at_step       = rebuild_state_at_step(events, step)
    current_event       = events[step - 1]  # evento a questo step (0-indexed)

    # Recupera le info sulla sfida (con spiegazione — siamo nel debriefing!)
    challenge_info = None
    if state_at_step.current_challenge_id:
        ch = get_challenge(state_at_step.current_challenge_id)
        if ch:
            challenge_info = challenge_to_dict(ch, hide_answer=False)  # mostra risposta

    view = build_replay_step_view(
        state                 = state_at_step,
        step                  = step,
        total_steps           = n,
        current_event_type    = current_event.event_type,
        current_event_payload = current_event.payload,
        challenge_info        = challenge_info,
    )

    return view


@app.get("/matches/{match_id}/replay", tags=["Replay"])
def get_full_replay(match_id: str):
    """
    Restituisce la lista completa di tutti gli step del replay con metadati.
    Usato dal frontend per costruire lo slider e la timeline degli eventi.

    CQRS Query Side — lettura pura degli eventi.
    """
    if not store.match_exists(match_id):
        raise HTTPException(status_code=404, detail=f"Match '{match_id}' non trovato.")

    events = store.get_events_for_match(match_id)

    return {
        "match_id":    match_id,
        "total_steps": len(events),
        "steps": [
            {
                "step":        ev.sequence_number,
                "event_type":  ev.event_type,
                "occurred_at": None,  # non esposto direttamente per semplicità
                "summary":     _summarize_event(ev.event_type, ev.payload),
            }
            for ev in events
        ],
    }


def _summarize_event(event_type: str, payload: dict) -> str:
    """Genera un riassunto breve di un evento per la timeline del debriefing."""
    summaries = {
        "MatchCreated":    lambda p: f"Partita creata: '{p.get('title', '')}'",
        "PlayerJoined":    lambda p: f"{p.get('player_name', '?')} → {p.get('team_name', '?')}",
        "MatchStarted":    lambda p: " Partita avviata",
        "RoundStarted":    lambda p: f"Round {p.get('round_number', '?')} iniziato",
        "AnswerSubmitted": lambda p: f"Squadra '{p.get('team_name', p.get('team_id', '?'))}' ha risposto",
        "AnswerEvaluated": lambda p: (
            f"{'Esatto' if p.get('is_correct') else 'Errato'} "
            f"'{p.get('team_name', p.get('team_id', '?'))}' "
            f"({p.get('points_delta', 0):+d} pt)"
        ),
        "RoundEnded":      lambda p: f"Round {p.get('round_number', '?')} concluso",
        "MatchFinished":   lambda p: f"Ha vinto '{p.get('winner_team_name', 'N/D')}'",
    }
    factory = summaries.get(event_type)
    if factory:
        try:
            return factory(payload)
        except Exception:
            pass
    return event_type


# ─────────────────────────────────────────────────────────────────────────────
# ENDPOINT: Catalogo Sfide (CQRS Query Side — dati statici)
# ─────────────────────────────────────────────────────────────────────────────

@app.get("/challenges", tags=["Challenges"])
def list_challenges():
    """
    Restituisce tutte le sfide del catalogo (senza le risposte corrette).
    Usato dalla pagina admin/preview del catalogo.
    """
    return [challenge_to_dict(c, hide_answer=True) for c in get_all_challenges()]


@app.get("/challenges/{challenge_id}", tags=["Challenges"])
def get_challenge_detail(challenge_id: int):
    """
    Restituisce una sfida specifica (senza risposta — usare il replay per il debriefing).
    """
    ch = get_challenge(challenge_id)
    if not ch:
        raise HTTPException(status_code=404, detail=f"Sfida {challenge_id} non trovata.")
    return challenge_to_dict(ch, hide_answer=True)


# ─────────────────────────────────────────────────────────────────────────────
# WEBSOCKET — Canale Real-Time per ogni Match
# ─────────────────────────────────────────────────────────────────────────────

@app.websocket("/ws/matches/{match_id}")
async def websocket_endpoint(websocket: WebSocket, match_id: str):
    """
    Endpoint WebSocket per la comunicazione real-time durante il match.

    Flusso:
      1. Il client si connette → riceve immediatamente lo stato corrente (INITIAL_STATE)
      2. Il client rimane connesso in ascolto
      3. Ogni volta che qualcuno invia un comando via HTTP, tutti i client
         connessi a questo match_id ricevono STATE_UPDATED via broadcast
      4. Se la connessione si chiude (tab chiusa, rete caduta) → cleanup automatico

    Il client NON invia comandi via WebSocket (uso solo per ricezione).
    I comandi vengono inviati via HTTP POST → separazione responsabilità.

    Pattern: Observer — il client è un Observer, il server è il Subject.
    """
    await manager.connect(match_id, websocket)

    try:
        # Invia subito lo stato corrente al nuovo client
        state, _ = load_current_state(match_id)
        view      = build_match_view(state)

        # Aggiunge la sfida corrente se il match è in corso
        if state.current_challenge_id:
            ch = get_challenge(state.current_challenge_id)
            if ch:
                view["current_challenge"] = challenge_to_dict(ch, hide_answer=True)

        await manager.send_to_one(websocket, {
            "type": "INITIAL_STATE",
            "view": view,
        })

        # Mantiene la connessione aperta
        # Il client può inviare ping per mantenere vivo il WS (non obbligatorio)
        while True:
            try:
                # Aspetta messaggi dal client (es. ping di keepalive)
                data = await asyncio.wait_for(websocket.receive_text(), timeout=60.0)
                if data == "ping":
                    await websocket.send_text("pong")
            except asyncio.TimeoutError:
                # Nessun messaggio in 60s → invia heartbeat per verificare che sia vivo
                await websocket.send_json({"type": "HEARTBEAT"})

    except WebSocketDisconnect:
        logger.info("WS disconnected: match=%s", match_id)
    except Exception as exc:
        logger.warning("WS error on match=%s: %s", match_id, exc)
    finally:
        manager.disconnect(match_id, websocket)


# ─────────────────────────────────────────────────────────────────────────────
# HEALTH CHECK — Usato da Docker healthcheck e da eventuali load balancer
# ─────────────────────────────────────────────────────────────────────────────

@app.get("/health", tags=["System"])
def health_check():
    """Endpoint di health check — risponde sempre 200 se il server è vivo."""
    return {"status": "ok", "service": "pattern-arena-backend"}
