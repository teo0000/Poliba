"""
event_store.py — Persistenza Append-Only degli Eventi (Event Store)
====================================================================

CONCETTI ARCHITETTURALI COPERTI IN QUESTO FILE:
  1. APPEND-ONLY STORE: l'unica operazione di scrittura è INSERT.
     Non esiste UPDATE né DELETE sugli eventi — questo garantisce
     l'immutabilità del log storico.

  2. CQRS — LATO SCRITTURA (Command Side):
     append_event() è l'unica porta di ingresso per modificare lo stato
     del sistema. Riceve un DomainEvent già validato dal dominio.

  3. CQRS — LATO LETTURA (Query Side):
     get_events_for_match() è una query pura di lettura.
     Nessuna logica di business qui: restituisce dati grezzi.

  4. OTTIMISTIC CONCURRENCY CONTROL:
     Il UNIQUE constraint (match_id, sequence_number) nel DB protegge
     da scritture concorrenti duplicate (due richieste che generano
     lo stesso sequence_number vengono rilevate dal DB).

USO DI psycopg (v3):
  Usiamo la versione sincrona di psycopg3.
  FastAPI esegue automaticamente gli endpoint sincroni in un thread pool
  separato (via run_in_executor), quindi non blocca l'event loop asincrono.
  Questa scelta semplifica il codice rispetto a psycopg[async] per un
  progetto didattico.
"""

import json
import logging
from typing import List, Optional

import psycopg
from psycopg.rows import dict_row

from app.domain import DomainEvent

logger = logging.getLogger(__name__)


class PostgresEventStore:
    """
    Implementazione dell'Event Store su PostgreSQL.

    Gestisce esclusivamente la persistenza degli eventi —
    nessuna logica di business, nessuna conoscenza del dominio.
    Rispetta il principio Single Responsibility.

    Args:
        dsn: stringa di connessione PostgreSQL
             es. "postgresql://user:password@host:port/dbname"
    """

    def __init__(self, dsn: str) -> None:
        self._dsn = dsn

    # ── Connessione ──────────────────────────────────────────────────────────

    def _get_connection(self) -> psycopg.Connection:
        """
        Apre una connessione sincrona al database.
        In produzione si userebbe un connection pool (psycopg_pool),
        ma per il progetto didattico la connessione per-richiesta è sufficiente.
        """
        return psycopg.connect(self._dsn, row_factory=dict_row)

    # ── WRITE SIDE ────────────────────────────────────────────────────────────

    def append_event(self, event: DomainEvent) -> None:
        """
        Salva un evento nell'Event Store (operazione APPEND-ONLY).

        La query usa INSERT ... ON CONFLICT DO NOTHING come seconda
        linea di difesa (la prima è il UNIQUE constraint lato DB).
        Se l'evento esiste già (stesso match_id + sequence_number),
        viene silenziosamente ignorato → idempotenza garantita.

        Args:
            event: l'evento immutabile da persistere

        Raises:
            psycopg.Error: in caso di errori di connessione o vincoli DB
        """
        sql = """
            INSERT INTO events (match_id, sequence_number, event_type, payload)
            VALUES (%s, %s, %s, %s)
            ON CONFLICT (match_id, sequence_number) DO NOTHING
        """
        # Il payload è un dict Python → lo serializziamo come JSON per PostgreSQL
        payload_json = json.dumps(event.payload, ensure_ascii=False)

        with self._get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(sql, (
                    event.match_id,
                    event.sequence_number,
                    event.event_type,
                    payload_json,
                ))
            conn.commit()

        logger.debug(
            "Event appended: match=%s seq=%d type=%s",
            event.match_id, event.sequence_number, event.event_type,
        )

    # ── READ SIDE ─────────────────────────────────────────────────────────────

    def get_events_for_match(self, match_id: str) -> List[DomainEvent]:
        """
        Recupera TUTTI gli eventi di un match, ordinati per sequence_number ASC.

        Questo è il metodo principale usato da:
          - load_current_state() → ricostruisce lo stato corrente
          - rebuild_state_at_step() → ricostruisce lo stato a un passo del replay

        L'ordinamento per sequence_number è CRITICO: applicare gli eventi
        in ordine sbagliato produce stati inconsistenti.

        Args:
            match_id: identificatore della partita

        Returns:
            Lista di DomainEvent ordinata per sequence_number
        """
        sql = """
            SELECT match_id, sequence_number, event_type, payload, id AS event_id
            FROM events
            WHERE match_id = %s
            ORDER BY sequence_number ASC
        """
        with self._get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(sql, (match_id,))
                rows = cur.fetchall()

        # Converte le righe DB in oggetti DomainEvent
        # I payload vengono da PostgreSQL già come dict (psycopg gestisce JSONB)
        return [
            DomainEvent(
                match_id        = row["match_id"],
                sequence_number = row["sequence_number"],
                event_type      = row["event_type"],
                payload         = row["payload"] if isinstance(row["payload"], dict)
                                  else json.loads(row["payload"]),
                event_id        = str(row["event_id"]),
            )
            for row in rows
        ]

    def get_last_sequence_number(self, match_id: str) -> int:
        """
        Restituisce l'ultimo sequence_number usato per questo match.
        Ritorna 0 se non ci sono ancora eventi (match non iniziato).

        Usato dal command handler per calcolare il prossimo sequence_number:
            next_seq = get_last_sequence_number(match_id) + 1

        Args:
            match_id: identificatore della partita

        Returns:
            Ultimo sequence_number, oppure 0 se nessun evento esiste
        """
        sql = """
            SELECT COALESCE(MAX(sequence_number), 0) AS last_seq
            FROM events
            WHERE match_id = %s
        """
        with self._get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(sql, (match_id,))
                row = cur.fetchone()

        return int(row["last_seq"]) if row else 0

    def match_exists(self, match_id: str) -> bool:
        """
        Controlla se esiste almeno un evento per questo match_id.
        Usato per validare i comandi (es. evitare di creare due volte la stessa partita).

        Args:
            match_id: identificatore della partita

        Returns:
            True se il match esiste, False altrimenti
        """
        sql = "SELECT 1 FROM events WHERE match_id = %s LIMIT 1"
        with self._get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(sql, (match_id,))
                return cur.fetchone() is not None

    def list_all_matches(self) -> List[dict]:
        """
        Restituisce un elenco sintetico di tutte le partite esistenti.
        Usato dalla lobby per mostrare le stanze disponibili.

        Aggrega gli eventi per estrarre il titolo (da MatchCreated)
        e il numero totale di eventi.

        Returns:
            Lista di dizionari {match_id, event_count, latest_event_type}
        """
        sql = """
            SELECT
                match_id,
                COUNT(*)            AS event_count,
                MAX(event_type)     AS latest_event_type,
                MIN(occurred_at)    AS created_at
            FROM events
            GROUP BY match_id
            ORDER BY created_at DESC
        """
        with self._get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(sql)
                rows = cur.fetchall()

        return [dict(row) for row in rows]
