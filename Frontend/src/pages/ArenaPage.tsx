/*
 * ArenaPage.tsx — Arena di Gioco in Tempo Reale
 * ===============================================
 *
 * STATI DEL MATCH che questa pagina gestisce:
 *   WAITING  → Lobby: i giocatori entrano, l'host vede il pulsante "Avvia"
 *   RUNNING  → Arena: sfida attiva con timer, opzioni cliccabili, classifica live
 *   FINISHED → Fine: classifica finale, link al debriefing
 *
 * CONNESSIONI TECNOLOGICHE:
 *   - useMatchWebSocket: riceve aggiornamenti real-time via WebSocket
 *   - api.ts: invia comandi (StartMatch, StartRound, SubmitAnswer) via HTTP POST
 *   - sessionStorage: recupera i dati del giocatore (nome, squadra, isHost)
 *
 * TIMER:
 *   - Tracciato lato client con useRef + setInterval
 *   - Resettato automaticamente ad ogni nuovo round (via lastMessage)
 *   - Il colore cambia: verde → giallo (50%) → rosso (25%)
 */

import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useMatchWebSocket } from '../hooks/useWebSocket';
import { startMatch, startRound, submitAnswer } from '../api';
import { Challenge, PlayerSession } from '../types';
import { localizeApiError, localizeChallenge, localizeHistory, useLanguage } from '../i18n';

export default function ArenaPage() {
  const { matchId }  = useParams<{ matchId: string }>();
  const navigate     = useNavigate();
  const { language, t } = useLanguage();

  // ── Sessione giocatore (da sessionStorage) ────────────────
  const [session] = useState<PlayerSession | null>(() => {
    const raw = sessionStorage.getItem('playerSession');
    if (!raw) return null;
    const s: PlayerSession = JSON.parse(raw);
    return s.matchId === matchId ? s : null;
  });

  // Redirect alla lobby se non c'è sessione
  useEffect(() => {
    if (!session) navigate('/');
  }, [session, navigate]);

  // ── WebSocket real-time ───────────────────────────────────
  const { view, connected } = useMatchWebSocket(matchId);

  // ── Stato UI ──────────────────────────────────────────────
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [submitted,      setSubmitted]      = useState(false);
  const [cmdLoading,     setCmdLoading]     = useState(false);
  const [cmdError,       setCmdError]       = useState<string | null>(null);

  // ── Timer countdown ───────────────────────────────────────
  const [timeLeft,      setTimeLeft]      = useState(0);
  const roundStartedAt  = useRef<number | null>(null);
  const prevRound       = useRef(0);

  // Resetta il timer e lo stato risposta quando inizia un nuovo round
  useEffect(() => {
    if (!view) return;
    if (view.status === 'RUNNING' && view.current_round > prevRound.current) {
      prevRound.current    = view.current_round;
      roundStartedAt.current = Date.now();
      setTimeLeft(view.round_duration_secs);
      setSelectedOption(null);
      setSubmitted(false);
      setCmdError(null);
    }
  }, [view]);

  // Verifica se questa squadra ha già risposto (aggiornamento via WS)
  useEffect(() => {
    if (!view || !session) return;
    if (view.teams_answered.includes(session.teamId)) {
      setSubmitted(true);
    }
  }, [view, session]);

  // Countdown attivo solo durante RUNNING
  useEffect(() => {
    if (!view || view.status !== 'RUNNING' || !roundStartedAt.current) return;
    const duration = view.round_duration_secs;
    const interval = setInterval(() => {
      const elapsed = (Date.now() - roundStartedAt.current!) / 1000;
      const left    = Math.max(0, duration - elapsed);
      setTimeLeft(Math.ceil(left));
      if (left <= 0) clearInterval(interval);
    }, 250);
    return () => clearInterval(interval);
  }, [view?.current_round, view?.status, view?.round_duration_secs]);

  // ── Handlers ──────────────────────────────────────────────
  async function handleStartMatch() {
    if (!matchId) return;
    setCmdLoading(true); setCmdError(null);
    try { await startMatch(matchId); }
    catch (e) { setCmdError(localizeApiError(e instanceof Error ? e.message : t('dbError'), language)); }
    finally { setCmdLoading(false); }
  }

  async function handleStartRound() {
    if (!matchId) return;
    setCmdLoading(true); setCmdError(null);
    try { await startRound(matchId); }
    catch (e) { setCmdError(localizeApiError(e instanceof Error ? e.message : t('dbError'), language)); }
    finally { setCmdLoading(false); }
  }

  async function handleSubmit() {
    if (!matchId || !session || !selectedOption || submitted) return;
    const elapsed = roundStartedAt.current
      ? (Date.now() - roundStartedAt.current) / 1000
      : (view?.round_duration_secs ?? 30);
    setCmdLoading(true); setCmdError(null);
    try {
      await submitAnswer(matchId, session.teamId, selectedOption, elapsed);
      setSubmitted(true);
    } catch (e) {
      setCmdError(localizeApiError(e instanceof Error ? e.message : t('dbError'), language));
    } finally {
      setCmdLoading(false);
    }
  }

  // ── Utility UI ────────────────────────────────────────────
  const duration   = view?.round_duration_secs ?? 30;
  const pct        = duration > 0 ? (timeLeft / duration) * 100 : 0;
  const timerColor = pct > 50 ? 'var(--success)' : pct > 25 ? 'var(--warning)' : 'var(--error)';
  const rankLabels = ['1', '2', '3', '4'];

  if (!session) return null;

  // ══════════════════════════════════════════════════════════════
  //  RENDER
  // ══════════════════════════════════════════════════════════════
  return (
    <div className="page">
      {/* ── Header ───────────────────────────────────────── */}
      <header className="app-header">
        <div className="container" style={{ gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link to="/" className="app-logo" style={{ textDecoration: 'none' }}>
            Pattern <span>Arena</span>
          </Link>

          {/* Badge stato partita */}
          {view && (
            <span className={`badge badge-${view.status.toLowerCase()}`}>
              {view.status === 'WAITING'  ? t('statusWaiting') :
               view.status === 'RUNNING'  ? t('statusRunning') :
               t('statusFinished')}
            </span>
          )}

          {/* Info round */}
          {view && view.status === 'RUNNING' && (
            <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              Round <strong style={{ color: 'var(--text-primary)' }}>{view.current_round}</strong>
              /{view.total_rounds}
            </span>
          )}

          <div style={{ flex: 1 }} />

          {/* Match ID */}
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            #{matchId?.toUpperCase()}
          </span>

          {/* Indicatore WS */}
          <span className={`badge ${connected ? 'badge-ws-ok' : 'badge-ws-err'} animate-pulse`}>
            {connected ? 'Live' : t('disconnected')}
          </span>

          {/* Info giocatore */}
          <span style={{ fontSize: '0.85rem' }}>
            <strong>{session.playerName}</strong>
            <span style={{ color: 'var(--text-muted)' }}> · {session.teamName}</span>
            {session.isHost && <span className="badge badge-running" style={{ marginLeft: '0.4rem' }}>{t('host')}</span>}
          </span>
        </div>
      </header>

      {/* ── Errore comandi ────────────────────────────────── */}
      {cmdError && (
        <div style={{ background: 'rgba(248,81,73,0.1)', borderBottom: '1px solid var(--error)', padding: '0.5rem 1.5rem' }}>
          <span className="text-error"> {cmdError}</span>
        </div>
      )}

      {/* ── Corpo ────────────────────────────────────────── */}
      <main style={{ flex: 1, padding: '1.5rem 0' }}>
        <div className="container">

          {/* ═══ STATO: WAITING ═══════════════════════════ */}
          {(!view || view.status === 'WAITING') && (
            <WaitingPanel
              view={view}
              matchId={matchId!}
              session={session}
              cmdLoading={cmdLoading}
              onStartMatch={handleStartMatch}
            />
          )}

          {/* ═══ STATO: RUNNING ═══════════════════════════ */}
          {view?.status === 'RUNNING' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '1.5rem', alignItems: 'start' }}
                 className="arena-layout">

              {/* ── Colonna sinistra: Sfida + Risposta ── */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

                {/* Timer */}
                <div className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <span className="card-title" style={{ marginBottom: 0 }}>{t('timeRemaining')}</span>
                    <span className="timer-display" style={{ color: timerColor, fontSize: '1.8rem' }}>
                      {timeLeft}s
                    </span>
                  </div>
                  <div className="timer-bar-wrap">
                    <div className="timer-bar" style={{ width: `${pct}%`, background: timerColor }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                    <span>{t('correctInFirstHalf', { points: view.speed_bonus })}</span>
                    <span>{t('teamsAnswered', { answered: view.teams_answered.length, total: view.leaderboard.length })}</span>
                  </div>
                </div>

                {/* Sfida */}
                {view.current_challenge ? (
                  <ChallengePanel
                    challenge={view.current_challenge}
                    pointsBase={view.points_base}
                    speedBonus={view.speed_bonus}
                    selectedOption={selectedOption}
                    submitted={submitted}
                    onSelect={setSelectedOption}
                  />
                ) : (
                  <div className="card text-center">
                    <p className="text-muted">{t('waitHostStart')}</p>
                  </div>
                )}

                {/* Pulsante Invia */}
                <button
                  className="btn btn-success btn-full btn-lg"
                  onClick={handleSubmit}
                  disabled={!selectedOption || submitted || cmdLoading || timeLeft === 0}
                >
                  {submitted    ? t('answerSubmitted')
                   : cmdLoading ? t('sending')
                   : timeLeft === 0 ? t('timeExpired')
                   : selectedOption ? t('sendAnswer', { option: selectedOption })
                   : t('selectOption')}
                </button>

                {/* Pulsanti Host */}
                {session.isHost && (
                  <HostControls
                    view={view}
                    cmdLoading={cmdLoading}
                    onStartRound={handleStartRound}
                  />
                )}
              </div>

              {/* ── Colonna destra: Classifica + Log ──── */}
              <aside style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <LeaderboardCard
                  leaderboard={view.leaderboard}
                  myTeamId={session.teamId}
                  teamsAnswered={view.teams_answered}
                  rankLabels={rankLabels}
                />
                <HistoryCard log={view.history_log} />
              </aside>
            </div>
          )}

          {/* ═══ STATO: FINISHED ══════════════════════════ */}
          {view?.status === 'FINISHED' && (
            <FinishedPanel view={view} matchId={matchId!} rankLabels={rankLabels} />
          )}
        </div>
      </main>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SUB-COMPONENTI
// ─────────────────────────────────────────────────────────────────────────────

function WaitingPanel({ view, matchId, session, cmdLoading, onStartMatch }: {
  view: ReturnType<typeof useMatchWebSocket>['view'];
  matchId: string;
  session: PlayerSession;
  cmdLoading: boolean;
  onStartMatch: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div style={{ maxWidth: 640, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="card text-center">
        <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}></div>
        <h2>{view?.title ?? t('loading')}</h2>
        <p className="mt-1">{t('waitingTitle')}</p>
        <div style={{ marginTop: '1rem' }}>
          <p className="text-muted" style={{ fontSize: '0.85rem', marginBottom: '0.4rem' }}>{t('shareMatchCode')}</p>
          <div className="match-id-chip" onClick={() => navigator.clipboard.writeText(matchId)}>
            {matchId.toUpperCase()}
          </div>
        </div>
      </div>

      {/* Squadre presenti */}
      {view && view.leaderboard.length > 0 && (
        <div className="card">
          <p className="card-title">{t('waitingTeams')}</p>
          <ul className="leaderboard-list">
            {view.leaderboard.map((t, i) => (
              <li key={t.team_id} className={`leaderboard-item rank-${i + 1}`}>
                <span className="rank-badge">{i + 1}</span>
                <span className="team-name">{t.team_name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Pulsante host */}
      {session.isHost && (
        <button
          className="btn btn-success btn-full btn-lg"
          onClick={onStartMatch}
          disabled={cmdLoading || !view || view.leaderboard.length === 0}
        >
          {cmdLoading ? t('starting') : t('startMatch')}
        </button>
      )}
      {!session.isHost && <p className="text-muted text-center">{t('waitingForHost')}</p>}
    </div>
  );
}

function ChallengePanel({ challenge, pointsBase, speedBonus, selectedOption, submitted, onSelect }: {
  challenge: Challenge;
  pointsBase: number;
  speedBonus: number;
  selectedOption: string | null;
  submitted: boolean;
  onSelect: (id: string) => void;
}) {
  const { language, t } = useLanguage();
  const localized = localizeChallenge(challenge, language);
  const diffColor = { easy: 'var(--success)', medium: 'var(--warning)', hard: 'var(--error)' }[challenge.difficulty];

  return (
    <div className="card fade-in">
      {/* Header sfida */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
        <span style={{ fontSize: '1.4rem' }} aria-hidden="true"></span>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <strong style={{ fontSize: '1.1rem' }}>{challenge.pattern_name}</strong>
            <span style={{
              fontSize: '0.7rem', fontWeight: 600, padding: '0.1rem 0.5rem',
              borderRadius: 999, background: `${diffColor}22`, color: diffColor, textTransform: 'uppercase',
            }}>
              {t(`difficulty${challenge.difficulty[0].toUpperCase()}${challenge.difficulty.slice(1)}`)}
            </span>
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            {t('basePoints', { points: pointsBase, bonus: speedBonus })}
          </div>
        </div>
      </div>

      {/* Scenario */}
      <div style={{
        background: 'var(--bg-secondary)', border: '1px solid var(--border)',
        borderRadius: 'var(--radius)', padding: '1rem', marginBottom: '1rem', lineHeight: 1.6,
      }}>
        <p style={{ color: 'var(--text-primary)' }}>{localized.scenario_text}</p>
      </div>

      {/* Code snippet */}
      {localized.code_snippet && (
        <pre className="code-block">{localized.code_snippet}</pre>
      )}

      {/* Opzioni */}
      <div className="options-grid" style={{ marginTop: '1rem' }}>
        {challenge.options.map(opt => (
          <button
            key={opt.id}
            className={`option-btn ${selectedOption === opt.id ? 'selected' : ''}`}
            onClick={() => !submitted && onSelect(opt.id)}
            disabled={submitted}
          >
            <span className="option-id">{opt.id}</span>
            <span>{localized.options.find(item => item.id === opt.id)?.label ?? opt.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function HostControls({ view, cmdLoading, onStartRound }: {
  view: NonNullable<ReturnType<typeof useMatchWebSocket>['view']>;
  cmdLoading: boolean;
  onStartRound: () => void;
}) {
  const { t } = useLanguage();
  const canStartNextRound = view.round_completed || view.current_round === 0;

  return (
    <div className="card" style={{ borderColor: 'rgba(99,102,241,0.3)', background: 'rgba(99,102,241,0.05)' }}>
      <p className="card-title text-accent">{t('hostControls')}</p>
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        <button
          className="btn btn-primary"
          onClick={onStartRound}
          disabled={cmdLoading || !canStartNextRound || view.current_round >= view.total_rounds}
        >
          {view.current_round === 0 ? t('startRoundOne') : t('startRoundNumber', { round: view.current_round + 1 })}
        </button>
        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', alignSelf: 'center' }}>
          {t('teamsAnswered', { answered: view.teams_answered.length, total: view.leaderboard.length })} · {t('round')} {view.current_round}/{view.total_rounds}
        </span>
      </div>
    </div>
  );
}

function LeaderboardCard({ leaderboard, myTeamId, teamsAnswered, rankLabels }: {
  leaderboard: NonNullable<ReturnType<typeof useMatchWebSocket>['view']>['leaderboard'];
  myTeamId: string;
  teamsAnswered: string[];
  rankLabels: string[];
}) {
  const { t } = useLanguage();
  return (
    <div className="card">
      <p className="card-title">{t('liveLeaderboard')}</p>
      <ul className="leaderboard-list">
        {leaderboard.map((team, i) => (
          <li key={team.team_id} className={`leaderboard-item rank-${i + 1}`}
              style={team.team_id === myTeamId ? { borderColor: 'var(--accent)' } : undefined}>
            <span className="rank-badge">{rankLabels[i] ?? `${i + 1}.`}</span>
            <div style={{ flex: 1 }}>
              <div className="team-name">
                {team.team_name}
                {team.team_id === myTeamId && <span style={{ color: 'var(--accent)', fontSize: '0.75rem', marginLeft: '0.3rem' }}>({t('you')})</span>}
              </div>
              <div className="team-correct text-muted">{team.correct_answers} {t('correctAnswers')}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="team-score">{team.score} pt</div>
              {teamsAnswered.includes(team.team_id) && (
                <div style={{ fontSize: '0.7rem', color: 'var(--success)' }}>✓ {t('answered')}</div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function HistoryCard({ log }: { log: string[] }) {
  const { language, t } = useLanguage();
  return (
    <div className="card">
      <p className="card-title">{t('eventLog')}</p>
      <div className="history-log">
        {[...log].reverse().map((entry, i) => (
          <div key={i} className="log-entry">{localizeHistory(entry, language)}</div>
        ))}
        {log.length === 0 && <p className="text-muted" style={{ fontSize: '0.8rem' }}>{t('noEvents')}</p>}
      </div>
    </div>
  );
}

function FinishedPanel({ view, matchId, rankLabels }: {
  view: NonNullable<ReturnType<typeof useMatchWebSocket>['view']>;
  matchId: string;
  rankLabels: string[];
}) {
  const { t } = useLanguage();
  const winner = view.leaderboard[0];
  return (
    <div style={{ maxWidth: 640, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="card text-center fade-in">
        <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }} aria-hidden="true"></div>
        <h2>{t('matchFinished')}</h2>
        {winner && (
          <div style={{ marginTop: '1rem', padding: '1rem', background: 'rgba(241,224,90,0.1)', borderRadius: 'var(--radius)', border: '1px solid rgba(241,224,90,0.3)' }}>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{t('winner')}</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--gold)' }}>{winner.team_name}</div>
            <div style={{ fontSize: '1rem', color: 'var(--text-muted)' }}>{t('pointsAndCorrect', { points: winner.score, correct: winner.correct_answers })}</div>
          </div>
        )}
      </div>

      {/* Classifica finale */}
      <div className="card">
        <p className="card-title">{t('finalLeaderboard')}</p>
        <ul className="leaderboard-list">
          {view.leaderboard.map((team, i) => (
            <li key={team.team_id} className={`leaderboard-item rank-${i + 1}`}>
              <span className="rank-badge">{rankLabels[i] ?? `${i + 1}.`}</span>
              <span className="team-name">{team.team_name}</span>
              <div style={{ textAlign: 'right' }}>
                <div className="team-score">{team.score} pt</div>
                <div className="team-correct text-muted">{t('correctOfTotal', { correct: team.correct_answers, total: view.total_rounds })}</div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Link debriefing */}
      <Link to={`/debriefing/${matchId}`}
            className="btn btn-primary btn-full btn-lg"
            style={{ textAlign: 'center', textDecoration: 'none' }}>
        {t('goToDebrief')}
      </Link>
      <Link to="/" className="btn btn-ghost btn-full" style={{ textAlign: 'center', textDecoration: 'none' }}>
        {t('backToLobby')}
      </Link>
    </div>
  );
}
