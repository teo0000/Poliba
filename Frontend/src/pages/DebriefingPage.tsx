/*
 * DebriefingPage.tsx — Replay Step-by-Step (Debriefing in Aula)
 * ==============================================================
 *
 * SCOPO DIDATTICO:
 *   Questa pagina implementa il requisito più importante del progetto:
 *   il replay mossa per mossa dell'intera partita per il debriefing in aula.
 *
 * COME FUNZIONA (Event Sourcing Time-Travel):
 *   1. Carica la timeline completa → GET /matches/{id}/replay
 *      (riceve la lista di tutti gli N eventi con summary)
 *   2. Per ogni step selezionato → GET /matches/{id}/replay/{step}
 *      Il backend ricostruisce lo stato applicando i primi N eventi:
 *      rebuild_state_at_step(events, step) in domain.py
 *   3. La UI mostra esattamente com'era la partita in quel momento:
 *      classifica parziale, evento corrente, sfida + spiegazione
 *
 * NAVIGAZIONE:
 *   - Pulsanti ◀ PREV / NEXT ▶
 *   - Slider (input range) da 1 a N
 *   - Click su qualsiasi evento nella timeline in basso
 *
 * SPIEGAZIONE DIDATTICA:
 *   Quando il round è attivo, mostra la sfida completa con:
 *   - Lo snippet di codice
 *   - La risposta corretta evidenziata
 *   - La spiegazione del pattern (testo didattico dal catalogo)
 */

import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getFullReplay, getReplayStep } from '../api';
import { ReplayStepView, ReplayTimeline, TimelineStep } from '../types';
import { localizeApiError, localizeChallenge, localizeEventText, localizeHistory, useLanguage } from '../i18n';

export default function DebriefingPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const { language, t } = useLanguage();

  // ── Dati ─────────────────────────────────────────────────
  const [timeline,     setTimeline]     = useState<ReplayTimeline | null>(null);
  const [currentStep,  setCurrentStep]  = useState<ReplayStepView | null>(null);
  const [step,         setStep]         = useState(1);
  const [loading,      setLoading]      = useState(false);
  const [initLoading,  setInitLoading]  = useState(true);
  const [error,        setError]        = useState<string | null>(null);

  // ── Caricamento iniziale della timeline ───────────────────
  useEffect(() => {
    if (!matchId) return;
    getFullReplay(matchId)
      .then(data => {
        setTimeline(data);
        setInitLoading(false);
      })
      .catch(e => {
        setError(localizeApiError(e instanceof Error ? e.message : t('replayLoadError'), language));
        setInitLoading(false);
      });
  }, [matchId, language, t]);

  // ── Carica lo stato per lo step corrente ──────────────────
  const loadStep = useCallback(async (s: number) => {
    if (!matchId || !timeline) return;
    setLoading(true); setError(null);
    try {
      const data = await getReplayStep(matchId, s);
      setCurrentStep(data);
      setStep(s);
    } catch (e) {
      setError(localizeApiError(e instanceof Error ? e.message : t('stepLoadError', { step: s }), language));
    } finally {
      setLoading(false);
    }
  }, [matchId, timeline, language, t]);

  // Carica il primo step quando la timeline è disponibile
  useEffect(() => {
    if (timeline && timeline.total_steps > 0) loadStep(1);
  }, [timeline, loadStep]);

  // Keyboard navigation
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!timeline) return;
      if (e.key === 'ArrowLeft'  && step > 1)                      loadStep(step - 1);
      if (e.key === 'ArrowRight' && step < timeline.total_steps)    loadStep(step + 1);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [step, timeline, loadStep]);

  const totalSteps = timeline?.total_steps ?? 0;
  const rankLabels = ['1', '2', '3', '4'];

  // ── Icone per tipo di evento ──────────────────────────────
  function eventIcon(eventType: string): string {
    const icons: Record<string, string> = {
      MatchCreated: '●', PlayerJoined: '●', MatchStarted: '●',
      RoundStarted: '●', AnswerSubmitted: '●', AnswerEvaluated: '●',
      RoundEnded: '●', MatchFinished: '●',
    };
    return icons[eventType] ?? '●';
  }

  function stepBadgeClass(eventType: string): string {
    if (eventType === 'AnswerEvaluated') return '';  // usiamo il colore dalla payload
    if (eventType === 'MatchFinished')   return 'answer-ok';
    if (eventType === 'RoundStarted')    return 'answer-ok';
    return '';
  }

  // ══════════════════════════════════════════════════════════
  //  RENDER
  // ══════════════════════════════════════════════════════════
  return (
    <div className="page">
      {/* ── Header ───────────────────────────────────────── */}
      <header className="app-header">
        <div className="container">
          <Link to="/" className="app-logo" style={{ textDecoration: 'none' }}>
            Pattern <span>Arena</span>
          </Link>
          <span className="badge badge-finished">{t('debriefing')}</span>
          {currentStep && (
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              {currentStep.title}
            </span>
          )}
          <div style={{ flex: 1 }} />
          <Link to={`/arena/${matchId}`} className="btn btn-ghost" style={{ fontSize: '0.85rem' }}>
            {t('backToArena')}
          </Link>
        </div>
      </header>

      {/* ── Errore ───────────────────────────────────────── */}
      {error && (
        <div style={{ background: 'rgba(248,81,73,0.1)', borderBottom: '1px solid var(--error)', padding: '0.5rem 1.5rem' }}>
          <span className="text-error"> {error}</span>
        </div>
      )}

      {/* ── Loading iniziale ─────────────────────────────── */}
      {initLoading && (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="text-center">
            <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>⏳</div>
            <p className="text-muted">{t('loadingReplay')}</p>
          </div>
        </div>
      )}

      {/* ── Contenuto principale ─────────────────────────── */}
      {!initLoading && timeline && (
        <main style={{ flex: 1, padding: '1.5rem 0' }}>
          <div className="container">

            {/* ── Barra navigazione ────────────────────── */}
            <div className="card mb-2">
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                {/* Pulsanti navigazione */}
                <button
                  className="btn btn-ghost"
                  onClick={() => loadStep(step - 1)}
                  disabled={step <= 1 || loading}
                  title={t('previousStep')}
                >
                  {t('previous')}
                </button>

                {/* Slider */}
                <div style={{ flex: 1, minWidth: 200 }}>
                  <input
                    type="range" min={1} max={totalSteps} value={step}
                    onChange={e => loadStep(Number(e.target.value))}
                    style={{ width: '100%' }}
                    disabled={loading}
                  />
                </div>

                <button
                  className="btn btn-ghost"
                  onClick={() => loadStep(step + 1)}
                  disabled={step >= totalSteps || loading}
                  title={t('nextStep')}
                >
                  {t('next')}
                </button>

                {/* Contatore e hint */}
                <div style={{ textAlign: 'right', minWidth: 100 }}>
                  <div style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                    {loading ? '…' : step} <span className="text-muted">/ {totalSteps}</span>
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    {t('keyboardNavigation')}
                  </div>
                </div>
              </div>

              {/* Descrizione evento corrente */}
              {currentStep && (
                <div style={{
                  marginTop: '0.75rem',
                  padding: '0.6rem 1rem',
                  background: 'rgba(99,102,241,0.08)',
                  border: '1px solid rgba(99,102,241,0.2)',
                  borderRadius: 'var(--radius)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                }}>
                  <span style={{ fontSize: '1.2rem' }}>{eventIcon(currentStep.current_event.event_type)}</span>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                      {currentStep.current_event.event_type}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {localizeEventText(
                        currentStep.current_event.event_type,
                        currentStep.current_event.payload,
                        currentStep.current_event.description,
                        language,
                        'description',
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* ── Corpo del debriefing (2 colonne) ─────── */}
            {currentStep && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', alignItems: 'start' }}>

                {/* ── Colonna sinistra: Stato al passo N ── */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

                  {/* Info stato partita */}
                  <div className="card">
                    <p className="card-title">{t('stateAtStep', { step })}</p>
                    <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t('state')}</div>
                        <span className={`badge badge-${currentStep.status.toLowerCase()}`}>
                          {currentStep.status === 'WAITING' ? t('statusWaiting') :
                            currentStep.status === 'RUNNING' ? t('statusRunning') : t('statusFinished')}
                        </span>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t('round')}</div>
                        <div style={{ fontWeight: 600 }}>{currentStep.current_round}/{currentStep.total_rounds}</div>
                      </div>
                      {currentStep.current_challenge_id && (
                        <div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t('challenge')}</div>
                          <div style={{ fontWeight: 600 }}>#{currentStep.current_challenge_id}</div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Classifica parziale */}
                  <div className="card">
                    <p className="card-title">{t('leaderboardAtStep')}</p>
                    {currentStep.leaderboard.length > 0 ? (
                      <ul className="leaderboard-list">
                        {currentStep.leaderboard.map((team, i) => (
                          <li key={team.team_id} className={`leaderboard-item rank-${i + 1}`}>
                            <span className="rank-badge">{rankLabels[i] ?? `${i + 1}.`}</span>
                            <div style={{ flex: 1 }}>
                              <div className="team-name">{team.team_name}</div>
                              <div className="team-correct text-muted">{team.correct_answers} {t('correctAnswers')}</div>
                            </div>
                            <div className="team-score">{team.score} pt</div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-muted" style={{ fontSize: '0.85rem' }}>{t('noTeamsYet')}</p>
                    )}
                  </div>

                  {/* Log storico fino a questo step */}
                  <div className="card">
                    <p className="card-title">{t('replayLogAtStep', { step })}</p>
                    <div className="history-log">
                      {[...currentStep.history_log].reverse().map((entry, i) => (
                        <div key={i} className="log-entry">{localizeHistory(entry, language)}</div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* ── Colonna destra: Sfida + Spiegazione ─ */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {currentStep.challenge ? (
                    <DebriefingChallengePanel challenge={currentStep.challenge} />
                  ) : (
                    <div className="card text-center" style={{ padding: '3rem 1rem' }}>
                      <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }} aria-hidden="true"></div>
                      <p className="text-muted">
                        {currentStep.status === 'WAITING'
                          ? t('matchNotStartedAtStep')
                          : t('noActiveChallenge')}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── Timeline completa ─────────────────────── */}
            <div className="card mt-2">
              <p className="card-title">{t('fullTimeline')}</p>
              <div className="timeline">
                {timeline.steps.map((s: TimelineStep) => {
                  let cls = stepBadgeClass(s.event_type);
                  // Colora gli AnswerEvaluated in base a is_correct (dal summary)
                  if (s.event_type === 'AnswerEvaluated') {
                    cls = (language === 'it' ? s.summary : localizeEventText(
                      s.event_type,
                      {},
                      s.summary,
                      language,
                      'summary',
                    )).includes('corretta') ? 'answer-ok' : 'answer-err';
                  }
                  const summary = localizeEventText(s.event_type, {}, s.summary, language, 'summary');
                  return (
                    <button
                      key={s.step}
                      className={`timeline-step ${cls} ${s.step === step ? 'active' : ''}`}
                      onClick={() => loadStep(s.step)}
                      title={summary}
                    >
                      <span>{eventIcon(s.event_type)}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>#{s.step}</span>
                      <span style={{ maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {s.event_type.replace(/([A-Z])/g, ' $1').trim()}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

          </div>
        </main>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SUB-COMPONENTE: Sfida nel Debriefing (con risposta e spiegazione)
// ─────────────────────────────────────────────────────────────────────────────

function DebriefingChallengePanel({ challenge }: { challenge: NonNullable<ReplayStepView['challenge']> }) {
  const { language, t } = useLanguage();
  const localized = localizeChallenge(challenge, language);
  const diffColor = { easy: 'var(--success)', medium: 'var(--warning)', hard: 'var(--error)' }[challenge.difficulty] ?? 'var(--accent)';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Header */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
          <span style={{ fontSize: '1.6rem' }} aria-hidden="true"></span>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <strong style={{ fontSize: '1.2rem' }}>{challenge.pattern_name}</strong>
              <span style={{
                fontSize: '0.7rem', fontWeight: 600, padding: '0.1rem 0.5rem',
                borderRadius: 999, background: `${diffColor}22`, color: diffColor, textTransform: 'uppercase',
              }}>
                {t(`difficulty${challenge.difficulty[0].toUpperCase()}${challenge.difficulty.slice(1)}`)}
              </span>
            </div>
          </div>
        </div>

        {/* Scenario */}
        <div style={{
          background: 'var(--bg-secondary)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius)', padding: '0.75rem 1rem', marginBottom: '0.75rem',
        }}>
          <p style={{ color: 'var(--text-primary)', lineHeight: 1.6 }}>{localized.scenario_text}</p>
        </div>

        {/* Code snippet */}
        {localized.code_snippet && (
          <pre className="code-block">{localized.code_snippet}</pre>
        )}

        {/* Opzioni con risposta evidenziata */}
        <div className="options-grid" style={{ marginTop: '0.75rem' }}>
          {challenge.options.map(opt => {
            const isCorrect = challenge.correct_option && opt.id === challenge.correct_option;
            return (
              <div
                key={opt.id}
                className={`option-btn ${isCorrect ? 'correct' : ''}`}
                style={{ cursor: 'default' }}
              >
                <span className="option-id" style={{ color: isCorrect ? 'var(--success)' : undefined }}>
                  {isCorrect ? 'OK' : opt.id}
                </span>
                <span>{localized.options.find(item => item.id === opt.id)?.label ?? opt.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Spiegazione didattica */}
      {challenge.explanation && (
        <div className="card fade-in" style={{
          borderColor: 'rgba(99,102,241,0.3)',
          background: 'rgba(99,102,241,0.05)',
        }}>
          <p className="card-title text-accent">{t('patternExplanation')}</p>
          <p style={{ lineHeight: 1.75, color: 'var(--text-primary)', fontSize: '0.95rem' }}>
            {localized.explanation}
          </p>
        </div>
      )}

      {/* Badge risposta corretta */}
      {challenge.correct_option && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: '0.5rem',
          padding: '0.75rem 1rem',
          background: 'rgba(63,185,80,0.08)',
          border: '1px solid rgba(63,185,80,0.3)',
          borderRadius: 'var(--radius)',
        }}>
          <span style={{ fontSize: '1.2rem' }}>OK</span>
          <span>
            {t('correctAnswer')} <strong style={{ color: 'var(--success)' }}>{t('option', { option: challenge.correct_option })}</strong>
          </span>
        </div>
      )}
    </div>
  );
}
