/*
 * DebriefingPage.tsx — Riepilogo della partita
 * ==============================================================
 *
 * SCOPO DIDATTICO:
 *   Questa pagina implementa il requisito più importante del progetto:
 *   rivedere gli eventi della partita e controllare le risposte.
 *
 * COME FUNZIONA (Event Sourcing Time-Travel):
 *   Naviga tra gli eventi e visualizza la classifica aggiornata.
 *
 * NAVIGAZIONE:
 *   - Pulsanti Indietro / Avanti e barra di scorrimento
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getFullReplay, getReplayStep } from '../api';
import { ReplayStepView, ReplayTimeline } from '../types';
import { localizeApiError, localizeChallenge, useLanguage } from '../i18n';

export default function DebriefingPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const { language, t } = useLanguage();

  // ── Dati ─────────────────────────────────────────────────
  const [timeline,     setTimeline]     = useState<ReplayTimeline | null>(null);
  const [currentStep,  setCurrentStep]  = useState<ReplayStepView | null>(null);
  const [answerIndex,  setAnswerIndex]  = useState(0);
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

  const answerSteps = useMemo(
    () => timeline?.steps.filter(item => item.event_type === 'AnswerEvaluated') ?? [],
    [timeline],
  );

  // ── Carica la revisione della risposta selezionata ────────
  const loadAnswer = useCallback(async (index: number) => {
    const target = answerSteps[index];
    if (!matchId || !target) return;
    setLoading(true); setError(null);
    try {
      const data = await getReplayStep(matchId, target.step);
      setCurrentStep(data);
      setAnswerIndex(index);
    } catch (e) {
      setError(localizeApiError(e instanceof Error ? e.message : t('stepLoadError', { step: target.step }), language));
    } finally {
      setLoading(false);
    }
  }, [matchId, answerSteps, language, t]);

  // Carica la prima risposta valutata
  useEffect(() => {
    if (answerSteps.length > 0) loadAnswer(0);
  }, [answerSteps, loadAnswer]);

  // Navigazione con le frecce della tastiera
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' && answerIndex > 0) loadAnswer(answerIndex - 1);
      if (e.key === 'ArrowRight' && answerIndex < answerSteps.length - 1) loadAnswer(answerIndex + 1);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [answerIndex, answerSteps.length, loadAnswer]);

  const totalAnswers = answerSteps.length;
  const answerReview = currentStep?.current_event.event_type === 'AnswerEvaluated' ? currentStep : null;
  const challenge = answerReview?.challenge
    ? localizeChallenge(answerReview.challenge, language)
    : null;
  const selectedOptionId = typeof answerReview?.current_event.payload.selected_option === 'string'
    ? answerReview.current_event.payload.selected_option
    : null;
  const selectedOption = challenge?.options.find(option => option.id === selectedOptionId);
  const correctOption = challenge?.options.find(option => option.id === challenge.correct_option);
  const isCorrect = answerReview?.current_event.payload.is_correct === true;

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
            <p className="text-muted">{t('loadingReplay')}</p>
          </div>
        </div>
      )}

      {/* ── Contenuto principale ─────────────────────────── */}
      {!initLoading && timeline && (
        <main style={{ flex: 1, padding: '1.5rem 0' }}>
          <div className="container">
            {totalAnswers === 0 ? (
              <div className="card text-center">{t('noAnswersToReview')}</div>
            ) : (
              <>
                <div className="card mb-2">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                    <button
                      className="btn btn-ghost"
                      onClick={() => loadAnswer(answerIndex - 1)}
                      disabled={answerIndex <= 0 || loading}
                      title={t('previous')}
                    >
                      {t('previous')}
                    </button>
                    <div style={{ flex: 1, minWidth: 160 }}>
                      <input
                        type="range"
                        min={0}
                        max={totalAnswers - 1}
                        value={answerIndex}
                        onChange={e => loadAnswer(Number(e.target.value))}
                        style={{ width: '100%' }}
                        disabled={loading}
                      />
                    </div>
                    <button
                      className="btn btn-ghost"
                      onClick={() => loadAnswer(answerIndex + 1)}
                      disabled={answerIndex >= totalAnswers - 1 || loading}
                      title={t('next')}
                    >
                      {t('next')}
                    </button>
                    <strong style={{ minWidth: 110, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                      {loading ? '…' : t('answerCount', { current: answerIndex + 1, total: totalAnswers })}
                    </strong>
                  </div>
                </div>

                {answerReview && challenge && (
                  <div className="card">
                    <p className="card-title">{t('question')}</p>
                    <p style={{ lineHeight: 1.6 }}>{challenge.scenario_text}</p>
                    {challenge.code_snippet && <pre className="code-block">{challenge.code_snippet}</pre>}

                    <hr className="divider" />

                    <p className="card-title">
                      {t('answerForTeam', {
                        team: String(answerReview.current_event.payload.team_name ?? '?'),
                      })}
                    </p>
                    <p>
                      {t('yourAnswer')}{' '}
                      <strong style={{ color: isCorrect ? 'var(--success)' : 'var(--error)' }}>
                        {selectedOption
                          ? `${selectedOption.id}. ${selectedOption.label}`
                          : selectedOptionId
                            ? t('option', { option: selectedOptionId })
                            : t('noAnswer')}
                      </strong>
                      {' — '}{isCorrect ? t('answerCorrect') : t('answerIncorrect')}
                    </p>
                    {!isCorrect && correctOption && (
                      <p className="mt-1">
                        {t('correctAnswer')}{' '}
                        <strong className="text-success">{correctOption.id}. {correctOption.label}</strong>
                      </p>
                    )}
                    {challenge.explanation && (
                      <div className="mt-1">
                        <p className="card-title">{t('answerExplanation')}</p>
                        <p style={{ lineHeight: 1.6 }}>{challenge.explanation}</p>
                      </div>
                    )}
                  </div>
                )}
                {answerReview && !challenge && (
                  <div className="card text-center">{t('noQuestionAvailable')}</div>
                )}
              </>
            )}
          </div>
        </main>
      )}
    </div>
  );
}

