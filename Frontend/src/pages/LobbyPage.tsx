/*
 * LobbyPage.tsx — Schermata iniziale: Crea o Entra in una Partita
 * ================================================================
 *
 * FLUSSO UTENTE:
 *   Host:    compila il form "Crea Partita" → riceve match_id → entra come primo giocatore
 *   Studente: inserisce match_id esistente → compila nome/squadra → entra
 *
 * Dopo il join, l'utente viene reindirizzato a /arena/:matchId
 * con i dati della sessione salvati in sessionStorage.
 */

import { useState, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { createMatch, joinTeam } from '../api';
import { PlayerSession } from '../types';

// Squadre predefinite per semplificare il join
const PRESET_TEAMS = [
  { id: 'alfa',  name: 'Team Alfa  🔵' },
  { id: 'beta',  name: 'Team Beta  🟡' },
  { id: 'gamma', name: 'Team Gamma 🟢' },
  { id: 'delta', name: 'Team Delta 🔴' },
];

export default function LobbyPage() {
  const navigate = useNavigate();

  // ── Stato tab ─────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<'create' | 'join'>('create');

  // ── Form "Crea Partita" ───────────────────────────────────
  const [title,         setTitle]         = useState('Pattern Arena');
  const [totalRounds,   setTotalRounds]   = useState(5);
  const [roundDuration, setRoundDuration] = useState(30);
  const [createdId,     setCreatedId]     = useState<string | null>(null);

  // ── Form "Entra in Partita" ───────────────────────────────
  const [joinMatchId,   setJoinMatchId]   = useState('');
  const [playerName,    setPlayerName]    = useState('');
  const [selectedTeam,  setSelectedTeam]  = useState(PRESET_TEAMS[0].id);

  // ── Stato UI ──────────────────────────────────────────────
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState<string | null>(null);

  // ── Handler: Crea partita ─────────────────────────────────
  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setLoading(true); setError(null);
    try {
      const result = await createMatch(title.trim() || 'Pattern Arena', totalRounds, roundDuration);
      setCreatedId(result.match_id);
      setJoinMatchId(result.match_id);  // pre-compila il campo join
      setActiveTab('join');             // passa alla tab join
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nella creazione del match.');
    } finally {
      setLoading(false);
    }
  }

  // ── Handler: Entra nella partita ─────────────────────────
  async function handleJoin(e: FormEvent) {
    e.preventDefault();
    if (!joinMatchId.trim() || !playerName.trim()) {
      setError('Inserisci il Match ID e il tuo nome.');
      return;
    }
    setLoading(true); setError(null);
    const mid  = joinMatchId.trim().toLowerCase();
    const team = PRESET_TEAMS.find(t => t.id === selectedTeam) ?? PRESET_TEAMS[0];
    try {
      await joinTeam(mid, playerName.trim(), team.id, team.name.replace(/\s+[^\s]+$/, '').trim());
      // Salva la sessione del giocatore
      const session: PlayerSession = {
        matchId:    mid,
        playerId:   crypto.randomUUID(),
        playerName: playerName.trim(),
        teamId:     team.id,
        teamName:   team.name.replace(/\s+[^\s]+$/, '').trim(),
        isHost:     createdId === mid,
      };
      sessionStorage.setItem('playerSession', JSON.stringify(session));
      navigate(`/arena/${mid}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossibile entrare nel match.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      {/* ── Header ───────────────────────────────────────── */}
      <header className="app-header">
        <div className="container">
          <div className="app-logo">🎮 Pattern <span>Arena</span></div>
          <span className="text-muted" style={{ fontSize: '0.85rem' }}>
            Real-Time Multiplayer Serious Game — Politecnico di Bari
          </span>
        </div>
      </header>

      {/* ── Hero ─────────────────────────────────────────── */}
      <div style={{
        background: 'linear-gradient(135deg, rgba(99,102,241,0.15) 0%, rgba(99,102,241,0.03) 100%)',
        borderBottom: '1px solid var(--border)',
        padding: '3rem 0',
      }}>
        <div className="container text-center">
          <h1>Benvenuto nell'Arena 🏆</h1>
          <p className="mt-1" style={{ maxWidth: 520, margin: '0.5rem auto 0' }}>
            Compete in tempo reale con i tuoi compagni nel riconoscere i <strong style={{ color: 'var(--accent)' }}>Design Pattern</strong>.
            Vince la squadra più veloce e precisa!
          </p>
        </div>
      </div>

      {/* ── Contenuto principale ─────────────────────────── */}
      <main style={{ flex: 1, padding: '2.5rem 0' }}>
        <div className="container" style={{ maxWidth: 820 }}>

          {/* Messaggio partita creata */}
          {createdId && (
            <div className="card mb-2 fade-in" style={{ borderColor: 'var(--success)', background: 'rgba(63,185,80,0.07)' }}>
              <p className="card-title text-success">✅ Partita creata con successo!</p>
              <p className="mb-1" style={{ color: 'var(--text-primary)' }}>
                Condividi questo codice con i tuoi compagni:
              </p>
              <div className="match-id-chip" title="Clicca per copiare" onClick={() => {
                navigator.clipboard.writeText(createdId);
              }}>
                {createdId.toUpperCase()}
              </div>
              <p className="mt-1 text-muted" style={{ fontSize: '0.8rem' }}>
                (Clicca per copiare) — Ora entra nella partita qui sotto per essere l'host.
              </p>
            </div>
          )}

          {/* Tab selector */}
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
            <button
              className={`btn ${activeTab === 'create' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => { setActiveTab('create'); setError(null); }}
            >
              ➕ Crea Partita
            </button>
            <button
              className={`btn ${activeTab === 'join' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => { setActiveTab('join'); setError(null); }}
            >
              🚪 Entra in Partita
            </button>
          </div>

          {/* Messaggio errore */}
          {error && (
            <div className="card mb-2" style={{ borderColor: 'var(--error)', background: 'rgba(248,81,73,0.07)' }}>
              <p className="text-error">⚠️ {error}</p>
            </div>
          )}

          {/* ── Tab: Crea Partita ──────────────────────── */}
          {activeTab === 'create' && (
            <div className="card fade-in">
              <p className="card-title">🎮 Configurazione Partita</p>
              <form onSubmit={handleCreate}>
                <div className="form-group">
                  <label htmlFor="title">Titolo della partita</label>
                  <input
                    id="title" type="text" value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="es. Lezione 7 — Pattern Strutturali"
                    maxLength={100}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label htmlFor="rounds">
                      Numero di round <span style={{ color: 'var(--accent)' }}>{totalRounds}</span>
                    </label>
                    <input
                      id="rounds" type="range"
                      min={1} max={8} value={totalRounds}
                      onChange={e => setTotalRounds(Number(e.target.value))}
                    />
                    <small className="text-muted">1 = demo rapida, 8 = partita completa</small>
                  </div>
                  <div className="form-group">
                    <label htmlFor="duration">
                      Timer per round <span style={{ color: 'var(--accent)' }}>{roundDuration}s</span>
                    </label>
                    <input
                      id="duration" type="range"
                      min={10} max={120} step={5} value={roundDuration}
                      onChange={e => setRoundDuration(Number(e.target.value))}
                    />
                    <small className="text-muted">+{roundDuration / 2}s = bonus velocità</small>
                  </div>
                </div>

                {/* Riepilogo */}
                <div className="card mt-2" style={{ background: 'var(--bg-secondary)', padding: '0.75rem 1rem' }}>
                  <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
                    {[
                      { label: 'Round', value: totalRounds },
                      { label: 'Durata/round', value: `${roundDuration}s` },
                      { label: 'Punti corretta', value: '100 + 50 (velocità)' },
                      { label: 'Pattern', value: '8 disponibili' },
                    ].map(item => (
                      <div key={item.label}>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{item.label}</div>
                        <div style={{ fontWeight: 600 }}>{item.value}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <button className="btn btn-primary btn-full btn-lg mt-2" disabled={loading}>
                  {loading ? '⏳ Creazione…' : '🚀 Crea Partita'}
                </button>
              </form>
            </div>
          )}

          {/* ── Tab: Entra in Partita ───────────────────── */}
          {activeTab === 'join' && (
            <div className="card fade-in">
              <p className="card-title">🚪 Unisciti alla Partita</p>
              <form onSubmit={handleJoin}>
                <div className="form-group">
                  <label htmlFor="matchId">Match ID</label>
                  <input
                    id="matchId" type="text" value={joinMatchId}
                    onChange={e => setJoinMatchId(e.target.value.toLowerCase())}
                    placeholder="es. a3f7b2c1"
                    style={{ fontFamily: 'var(--font-mono)', fontSize: '1.1rem', letterSpacing: '0.1em' }}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="playerName">Il tuo nome</label>
                  <input
                    id="playerName" type="text" value={playerName}
                    onChange={e => setPlayerName(e.target.value)}
                    placeholder="es. Mario Rossi"
                    maxLength={30} required
                  />
                </div>

                <div className="form-group">
                  <label>Scegli la tua squadra</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem' }}>
                    {PRESET_TEAMS.map(team => (
                      <button
                        key={team.id}
                        type="button"
                        className={`option-btn ${selectedTeam === team.id ? 'selected' : ''}`}
                        onClick={() => setSelectedTeam(team.id)}
                        style={{ justifyContent: 'center', padding: '0.75rem' }}
                      >
                        {team.name}
                      </button>
                    ))}
                  </div>
                </div>

                <button className="btn btn-primary btn-full btn-lg mt-2" disabled={loading}>
                  {loading ? '⏳ Accesso…' : '🎮 Entra nell\'Arena'}
                </button>
              </form>

              <hr className="divider" />
              <p className="text-muted text-center" style={{ fontSize: '0.85rem' }}>
                Non hai un Match ID? Chiedi all'host della partita o{' '}
                <button className="btn btn-ghost" style={{ padding: '0.1rem 0.5rem', fontSize: '0.85rem' }}
                  onClick={() => setActiveTab('create')}>crea tu una nuova partita</button>.
              </p>
            </div>
          )}

          {/* Info architetturale per presentazione */}
          <div className="card mt-2" style={{ padding: '1rem 1.5rem' }}>
            <p className="card-title">ℹ Architettura del Sistema</p>
            {/* <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem' }}>
              {[
                { icon: '📡', title: 'WebSocket',    desc: 'Aggiornamenti real-time' },
                { icon: '📋', title: 'CQRS',         desc: 'Comandi separati da Query' },
                { icon: '🗂️', title: 'Event Sourcing', desc: 'Ogni azione salvata' },
                { icon: '🔍', title: 'Replay',        desc: 'Debriefing step-by-step' },
              ].map(item => (
                <div key={item.title} style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '1.5rem' }}>{item.icon}</div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{item.title}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{item.desc}</div>
                </div>
              ))}
            </div> */}
          </div>
        </div>
      </main>
    </div>
  );
}
