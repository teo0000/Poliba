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
import { localizeApiError, useLanguage } from '../i18n';

// Squadre predefinite per semplificare il join
const PRESET_TEAMS = [
  { id: 'alfa',  name: 'Team Alfa' },
  { id: 'beta',  name: 'Team Beta' },
  { id: 'gamma', name: 'Team Gamma' },
  { id: 'delta', name: 'Team Delta' },
];

export default function LobbyPage() {
  const navigate = useNavigate();
  const { language, t } = useLanguage();

  // ── Stato tab ─────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<'create' | 'join'>('create');

  // ── Form "Crea Partita" ───────────────────────────────────
  const [title,         setTitle]         = useState('');
  const [totalRounds,   setTotalRounds]   = useState(5);
  const [pointsBase,    setPointsBase]    = useState(100);
  const [speedBonus,    setSpeedBonus]    = useState(50);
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
      const result = await createMatch(title.trim() || 'Pattern Arena', totalRounds, 30, pointsBase, speedBonus);
      setCreatedId(result.match_id);
      setJoinMatchId(result.match_id);  // pre-compila il campo join
      setActiveTab('join');             // passa alla tab join
    } catch (err) {
      setError(localizeApiError(err instanceof Error ? err.message : t('createMatchError'), language));
    } finally {
      setLoading(false);
    }
  }

  // ── Handler: Entra nella partita ─────────────────────────
  async function handleJoin(e: FormEvent) {
    e.preventDefault();
    if (!joinMatchId.trim() || !playerName.trim()) {
      setError(t('enterIdAndName'));
      return;
    }
    setLoading(true); setError(null);
    const mid  = joinMatchId.trim().toLowerCase();
    const team = PRESET_TEAMS.find(t => t.id === selectedTeam) ?? PRESET_TEAMS[0];
    try {
      await joinTeam(mid, playerName.trim(), team.id, team.name);
      // Salva la sessione del giocatore
      const session: PlayerSession = {
        matchId:    mid,
        playerId:   crypto.randomUUID(),
        playerName: playerName.trim(),
        teamId:     team.id,
        teamName:   team.name,
        isHost:     createdId === mid,
      };
      sessionStorage.setItem('playerSession', JSON.stringify(session));
      navigate(`/arena/${mid}`);
    } catch (err) {
      setError(localizeApiError(err instanceof Error ? err.message : t('joinMatchError'), language));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      {/* ── Header ───────────────────────────────────────── */}
      <header className="app-header">
        <div className="container">
          <div className="app-logo"> Pattern <span>Arena</span></div>
          <span className="text-muted" style={{ fontSize: '0.85rem' }}>
            {t('welcomeSubtitle')}
          </span>
        </div>
      </header>

      {/* ── Hero ───────────────────────────────────────────
      <div style={{
        background: 'linear-gradient(135deg, rgba(99,102,241,0.15) 0%, rgba(99,102,241,0.03) 100%)',
        borderBottom: '1px solid var(--border)',
        padding: '3rem 0',
      }}>
        <div className="container text-center">
          <h1>{t('welcome')}</h1>
          <p className="mt-1" style={{ maxWidth: 520, margin: '0.5rem auto 0' }}>
            {t('welcomeDescription')}{' '}
            <strong style={{ color: 'var(--accent)' }}>Design Patterns</strong>.{' '}
            {t('winningDescription')}
          </p>
        </div>
      </div> */}

      {/* ── Contenuto principale ─────────────────────────── */}
      <main style={{ flex: 1, padding: '2.5rem 0' }}>
        <div className="container" style={{ maxWidth: 820 }}>

          {/* Messaggio partita creata */}
          {createdId && (
            <div className="card mb-2 fade-in" style={{ borderColor: 'var(--success)', background: 'rgba(63,185,80,0.07)' }}>
              <p className="card-title text-success">{t('createdSuccess')}</p>
              <p className="mb-1" style={{ color: 'var(--text-primary)' }}>
                {t('shareCode')}
              </p>
              <div className="match-id-chip" title={t('clickToCopy')} onClick={() => {
                navigator.clipboard.writeText(createdId).catch(() => setError(t('titleCopyFailed')));
              }}>
                {createdId.toUpperCase()}
              </div>
              <p className="mt-1 text-muted" style={{ fontSize: '0.8rem' }}>
                ({t('clickToCopy')}) — {t('copyAndHost')}
              </p>
            </div>
          )}

          {/* Tab selector */}
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
            <button
              className={`btn ${activeTab === 'create' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => { setActiveTab('create'); setError(null); }}
            >
              {t('createMatchTab')}
            </button>
            <button
              className={`btn ${activeTab === 'join' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => { setActiveTab('join'); setError(null); }}
            >
              {t('joinMatchTab')}
            </button>
          </div>

          {/* Messaggio errore */}
          {error && (
            <div className="card mb-2" style={{ borderColor: 'var(--error)', background: 'rgba(248,81,73,0.07)' }}>
              <p className="text-error"> {error}</p>
            </div>
          )}

          {/* ── Tab: Crea Partita ──────────────────────── */}
          {activeTab === 'create' && (
            <div className="card fade-in">
              <p className="card-title">{t('createConfig')}</p>
              <form onSubmit={handleCreate}>
                <div className="form-group">
                  <label htmlFor="title">{t('matchTitle')}</label>
                  <input
                    id="title" type="text" value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder={t('titlePlaceholder')}
                    maxLength={100}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label htmlFor="rounds">
                      {t('roundsCount')}
                    </label>
                    <input
                      id="rounds" type="range"
                      min={1} max={8} value={totalRounds}
                      onChange={e => setTotalRounds(Number(e.target.value))}
                    />
                      <strong className="text-accent">{totalRounds} {t('roundsUnit')}</strong>
                  </div>
                    <div className="form-group">
                      <label htmlFor="points-base">{t('pointsBase')}</label>
                      <input
                        id="points-base" type="number" min={0} max={1000} step={10}
                        value={pointsBase}
                        onChange={e => setPointsBase(Math.max(0, Math.min(1000, Number(e.target.value))))}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="speed-bonus">{t('speedBonusPoints')}</label>
                      <input
                        id="speed-bonus" type="number" min={0} max={500} step={10}
                        value={speedBonus}
                        onChange={e => setSpeedBonus(Math.max(0, Math.min(500, Number(e.target.value))))}
                        required
                      />
                    </div>
                </div>

                {/* Riepilogo */}
                <div className="card mt-2" style={{ background: 'var(--bg-secondary)', padding: '0.75rem 1rem' }}>
                  <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
                    {[
                      { label: t('correctPoints'), value: `${pointsBase} pt` },
                      { label: t('speedBonus'), value: `+${speedBonus} pt` },
                      { label: t('availablePatterns'), value: t('availableCount') },
                    ].map(item => (
                      <div key={item.label}>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{item.label}</div>
                        <div style={{ fontWeight: 600 }}>{item.value}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <button className="btn btn-primary btn-full btn-lg mt-2" disabled={loading}>
                  {loading ? t('creating') : t('createButton')}
                </button>
              </form>
            </div>
          )}

          {/* ── Tab: Entra in Partita ───────────────────── */}
          {activeTab === 'join' && (
            <div className="card fade-in">
              <p className="card-title">{t('joinTitle')}</p>
              <form onSubmit={handleJoin}>
                <div className="form-group">
                  <label htmlFor="matchId">{t('matchId')}</label>
                  <input
                    id="matchId" type="text" value={joinMatchId}
                    onChange={e => setJoinMatchId(e.target.value.toLowerCase())}
                    placeholder={t('matchIdPlaceholder')}
                    style={{ fontFamily: 'var(--font-mono)', fontSize: '1.1rem', letterSpacing: '0.1em' }}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="playerName">{t('name')}</label>
                  <input
                    id="playerName" type="text" value={playerName}
                    onChange={e => setPlayerName(e.target.value)}
                    placeholder={t('namePlaceholder')}
                    maxLength={30} required
                  />
                </div>

                <div className="form-group">
                  <label>{t('chooseTeam')}</label>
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
                  {loading ? t('joining') : t('joinButton')}
                </button>
              </form>

              <hr className="divider" />
              <p className="text-muted text-center" style={{ fontSize: '0.85rem' }}>
                {t('noMatchId')}{' '}
                <button className="btn btn-ghost" style={{ padding: '0.1rem 0.5rem', fontSize: '0.85rem' }}
                  onClick={() => setActiveTab('create')}>{t('createYourOwn')}</button>.
              </p>
            </div>
          )}

          {/* Info architetturale per presentazione */}
          {/* <div className="card mt-2" style={{ padding: '1rem 1.5rem' }}>
            <p className="card-title">{t('architecture')}</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem' }}>
              {[
                { icon: '📡', title: 'WebSocket',    desc: t('realTimeUpdates') },
                { icon: '📋', title: 'CQRS',         desc: t('commandsQueries') },
                { icon: '🗂️', title: 'Event Sourcing', desc: t('everyActionStored') },
                { icon: '🔍', title: 'Replay',        desc: t('stepByStepDebrief') },
              ].map(item => (
                <div key={item.title} style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '1.5rem' }}>{item.icon}</div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{item.title}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{item.desc}</div>
                </div>
              ))}
            </div>
          </div> */}
        </div>
      </main>
    </div>
  );
}
