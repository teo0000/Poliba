/*
 * useWebSocket.ts — Custom Hook per la connessione WebSocket real-time
 * =====================================================================
 *
 * PATTERN APPLICATO: Custom Hook (React) + Observer (architetturale)
 *   - Il hook incapsula tutta la logica di connessione/riconnessione WS
 *   - Il componente che usa il hook è l'"Observer": reagisce ai cambiamenti
 *     di stato senza sapere nulla del protocollo WebSocket
 *
 * FUNZIONALITÀ:
 *   - Auto-connessione quando matchId è disponibile
 *   - Heartbeat (risponde ai ping del server)
 *   - Auto-riconnessione in caso di disconnessione (con backoff)
 *   - Cleanup automatico all'unmount del componente
 *   - Espone: view (stato corrente), connected, lastMessage
 *
 * URL WebSocket:
 *   Dev  (Vite proxy): ws://localhost:5173/ws/matches/{id} → ws://localhost:8000/ws/matches/{id}
 *   Prod (Nginx):      ws://localhost:3000/ws/matches/{id} → ws://backend:8000/ws/matches/{id}
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { MatchView, WSMessage } from '../types';

interface UseMatchWebSocketResult {
  view:        MatchView | null;   // stato corrente del match (aggiornato real-time)
  connected:   boolean;           // true = WebSocket attivo
  lastMessage: WSMessage | null;  // ultimo messaggio ricevuto (per effetti collaterali)
}

export function useMatchWebSocket(matchId: string | undefined): UseMatchWebSocketResult {
  const [view,        setView]        = useState<MatchView | null>(null);
  const [connected,   setConnected]   = useState(false);
  const [lastMessage, setLastMessage] = useState<WSMessage | null>(null);

  const wsRef         = useRef<WebSocket | null>(null);
  const reconnectRef  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectWait = useRef(1000);  // ms, raddoppia ad ogni retry (max 10s)

  const connect = useCallback(() => {
    if (!matchId) return;

    // Costruisce l'URL WebSocket in modo relativo al host corrente.
    // Funziona sia con il proxy Vite (dev) sia con Nginx (prod).
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url   = `${proto}//${window.location.host}/ws/matches/${matchId}`;

    console.log('[WS] Connecting to', url);
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('[WS] Connected to match', matchId);
      setConnected(true);
      reconnectWait.current = 1000;  // reset del backoff al successo
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
    };

    ws.onmessage = (event: MessageEvent<string>) => {
      let msg: WSMessage;
      try {
        if (!event.data) throw new Error('Messaggio WebSocket vuoto');
        msg = JSON.parse(event.data) as WSMessage;
      } catch (error) {
        console.error('[WS] Messaggio non valido:', error);
        return;
      }

      // Il server invia heartbeat ogni 60s — rispondiamo con "ping"
      if (msg.type === 'HEARTBEAT') {
        ws.send('ping');
        return;
      }

      // Aggiorna la vista e il lastMessage per ogni messaggio con view
      if (
        msg.type === 'INITIAL_STATE' ||
        msg.type === 'STATE_UPDATED'  ||
        msg.type === 'ROUND_ENDED'
      ) {
        setView(msg.view);
      }

      setLastMessage(msg);
    };

    ws.onclose = (event) => {
      console.log('[WS] Closed', event.code, event.reason);
      setConnected(false);
      wsRef.current = null;

      // Auto-riconnessione con exponential backoff (1s → 2s → 4s → 10s)
      const wait = Math.min(reconnectWait.current, 10_000);
      reconnectWait.current = wait * 2;
      console.log(`[WS] Reconnecting in ${wait}ms…`);
      reconnectRef.current = setTimeout(connect, wait);
    };

    ws.onerror = (error) => {
      console.error('[WS] Error', error);
      ws.close();  // onclose si occuperà della riconnessione
    };
  }, [matchId]);

  // Avvia la connessione al mount, cleanup all'unmount
  useEffect(() => {
    connect();
    return () => {
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      if (wsRef.current) {
        // Chiude senza riconnessione (rimuoviamo onclose prima)
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, [connect]);

  return { view, connected, lastMessage };
}
