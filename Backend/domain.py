from dataclasses import dataclass, field
from typing import Dict, List, Optional
import uuid


@dataclass(frozen=True)
class DomainEvent:
    """Classe base per ogni evento immutabile avvenuto in un match."""
    match_id: str
    sequence_number: int
    event_type: str
    payload: dict
    event_id: str = field(default_factory=lambda: str(uuid.uuid4()))


@dataclass
class TeamScore:
    """Rappresenta lo stato di una squadra in un dato momento della partita."""
    team_id: str
    team_name: str
    score: int = 0
    correct_answers: int = 0


@dataclass
class MatchState:
    """Fotografia ('proiezione') dello stato di una partita in un certo istante."""
    match_id: str
    title: str = ""
    status: str = "CREATED"  # CREATED -> RUNNING -> FINISHED
    current_round: int = 0
    teams: Dict[str, TeamScore] = field(default_factory=dict)
    history_log: List[str] = field(default_factory=list)