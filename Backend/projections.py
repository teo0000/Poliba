from typing import Dict, List
from app.domain import MatchState


def get_leaderboard(state: MatchState) -> List[Dict]:
    """Restituisce le squadre ordinate dal punteggio più alto al più basso."""
    sorted_teams = sorted(
        state.teams.values(),
        key=lambda t: (-t.score, -t.correct_answers, t.team_name)
    )

    return [
        {
            "rank": index + 1,
            "team_id": team.team_id,
            "team_name": team.team_name,
            "score": team.score,
            "correct_answers": team.correct_answers,
        }
        for index, team in enumerate(sorted_teams)
    ]


def build_match_view(state: MatchState) -> Dict:
    """Crea un oggetto leggero con tutto ciò che serve al client in un dato istante."""
    return {
        "match_id": state.match_id,
        "title": state.title,
        "status": state.status,
        "current_round": state.current_round,
        "leaderboard": get_leaderboard(state),
        "history_log": state.history_log,
    }