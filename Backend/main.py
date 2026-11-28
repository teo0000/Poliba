import os
from typing import Dict, List
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from pydantic import BaseModel

from app.domain import DomainEvent, MatchState, apply_event, rebuild_state_at_step
from app.event_store import PostgresEventStore
from app.projections import build_match_view

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://arena_user:arena_password@localhost:5432/pattern_arena",
)

app = FastAPI(title="Pattern Arena API")
store = PostgresEventStore(DATABASE_URL)


class ConnectionManager:
    """Gestisce le connessioni WebSocket attive, raggruppate per match_id."""

    def __init__(self) -> None:
        self.active_connections: Dict[str, List[WebSocket]] = {}

    async def connect(self, match_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self.active_connections.setdefault(match_id, []).append(websocket)

    def disconnect(self, match_id: str, websocket: WebSocket) -> None:
        connections = self.active_connections.get(match_id, [])
        if websocket in connections:
            connections.remove(websocket)
        if not connections and match_id in self.active_connections:
            del self.active_connections[match_id]

    async def broadcast(self, match_id: str, message: dict) -> None:
        """Invia lo stesso aggiornamento JSON a tutti i client collegati al match."""
        for websocket in list(self.active_connections.get(match_id, [])):
            try:
                await websocket.send_json(message)
            except Exception:
                self.disconnect(match_id, websocket)


manager = ConnectionManager()


class CommandRequest(BaseModel):
    """Struttura minima di un comando inviato dal client."""
    command_type: str
    payload: dict


def load_current_state(match_id: str) -> tuple[MatchState, int]:
    """Ricostruisce lo stato attuale e restituisce anche l'ultimo sequence_number."""
    events = store.get_events_for_match(match_id)
    state = MatchState(match_id=match_id)
    last_seq = 0
    for ev in events:
        state = apply_event(state, ev)
        last_seq = ev.sequence_number
    return state, last_seq


@app.post("/matches/{match_id}/commands")
async def send_command(match_id: str, cmd: CommandRequest):
    """Riceve un comando, genera l'evento, lo salva e notifica via WebSocket."""
    state, last_seq = load_current_state(match_id)
    next_seq = last_seq + 1

    # Esempio didattico: traduciamo alcuni comandi base in eventi
    if cmd.command_type == "CreateMatch":
        if last_seq > 0:
            raise HTTPException(status_code=400, detail="Partita già esistente.")
        event = DomainEvent(
            match_id=match_id,
            sequence_number=next_seq,
            event_type="MatchCreated",
            payload={"title": cmd.payload.get("title", "Arena Match")},
        )
    elif cmd.command_type == "JoinTeam":
        event = DomainEvent(
            match_id=match_id,
            sequence_number=next_seq,
            event_type="PlayerJoined",
            payload=cmd.payload,
        )
    elif cmd.command_type == "EvaluateAnswer":
        event = DomainEvent(
            match_id=match_id,
            sequence_number=next_seq,
            event_type="AnswerEvaluated",
            payload=cmd.payload,
        )
    else:
        raise HTTPException(status_code=400, detail="Comando non supportato.")

    # 1. Salva nell'Event Store
    store.append_event(event)

    # 2. Aggiorna lo stato e costruisce la vista per il client
    updated_state = apply_event(state, event)
    view = build_match_view(updated_state)

    # 3. Spinge l'aggiornamento in tempo reale a tutti i WebSocket del match
    await manager.broadcast(
        match_id,
        {
            "type": "STATE_UPDATED",
            "sequence_number": event.sequence_number,
            "event_type": event.event_type,
            "view": view,
        },
    )

    return {"status": "ok", "sequence_number": event.sequence_number, "view": view}


@app.get("/matches/{match_id}/replay/{step}")
def get_replay_step(match_id: str, step: int):
    """Restituisce com'era la partita esattamente al passo 'step' (1..N)."""
    events = store.get_events_for_match(match_id)
    if not events or step < 1 or step > len(events):
        raise HTTPException(status_code=400, detail="Step di replay non valido.")

    state_at_step = rebuild_state_at_step(events, step)
    return {
        "step": step,
        "total_steps": len(events),
        "event": {
            "sequence_number": events[step - 1].sequence_number,
            "event_type": events[step - 1].event_type,
            "payload": events[step - 1].payload,
        },
        "view": build_match_view(state_at_step),
    }


@app.websocket("/ws/matches/{match_id}")
async def websocket_endpoint(websocket: WebSocket, match_id: str):
    """Apre il canale WebSocket e invia subito lo stato attuale al momento della connessione."""
    await manager.connect(match_id, websocket)
    try:
        state, _ = load_current_state(match_id)
        await websocket.send_json({"type": "INITIAL_STATE", "view": build_match_view(state)})
        while True:
            # Mantiene la connessione aperta in ascolto di eventuali ping/messaggi
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(match_id, websocket)