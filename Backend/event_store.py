def apply_event(state: Optional[MatchState], event: DomainEvent) -> MatchState:
    """Applica un singolo evento a uno stato e restituisce lo stato aggiornato."""
    if state is None:
        state = MatchState(match_id=event.match_id)

    etype = event.event_type
    data = event.payload

    if etype == "MatchCreated":
        state.title = data["title"]
        state.status = "CREATED"
        state.history_log.append(f"Partita creata: '{state.title}'")

    elif etype == "PlayerJoined":
        team_id = data["team_id"]
        if team_id not in state.teams:
            state.teams[team_id] = TeamScore(
                team_id=team_id,
                team_name=data["team_name"]
            )
        state.history_log.append(
            f"{data['player_name']} entra nella squadra {data['team_name']}"
        )

    elif etype == "MatchStarted":
        state.status = "RUNNING"
        state.history_log.append("Partita avviata")

    elif etype == "RoundStarted":
        state.current_round = data["round_number"]
        state.history_log.append(f"Inizia il round {state.current_round}")

    elif etype == "AnswerEvaluated":
        team_id = data["team_id"]
        points_delta = int(data["points_delta"])
        is_correct = bool(data["is_correct"])

        if team_id in state.teams:
            state.teams[team_id].score += points_delta
            if is_correct:
                state.teams[team_id].correct_answers += 1

        esito = "corretta" if is_correct else "errata"
        state.history_log.append(
            f"Squadra {team_id}: risposta {esito} ({points_delta:+d} pt)"
        )

    elif etype == "MatchFinished":
        state.status = "FINISHED"
        state.history_log.append("Partita terminata: debriefing disponibile")

    return state


def rebuild_state_at_step(events: List[DomainEvent], step: int) -> MatchState:
    """
    Ricostruisce lo stato del match fino allo 'step'-esimo evento (1-based).
    Fondamentale per il replay mossa per mossa nel debriefing.
    """
    current_state: Optional[MatchState] = None
    ordered_events = sorted(events, key=lambda e: e.sequence_number)

    for ev in ordered_events[:step]:
        current_state = apply_event(current_state, ev)

    if current_state is None:
        raise ValueError("Nessun evento disponibile per ricostruire lo stato.")

    return current_state