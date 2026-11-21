import { useEffect, useRef } from 'react'
import regionData from '../../data/regions.json'
import { learnPartsFor } from '../../utils/learn'
import { ArrowRightIcon, CloseIcon } from '../ui/Icons'

const modeNames = { nameIt: 'Name It', findIt: 'Find It' }
const scoreLabel = (score) => score ? `${score.correct} of ${score.total}` : 'Not tried'

function LearnIcon({ size = 20 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M12 1v3m0 16v3M1 12h3m16 0h3" />
    </svg>
  )
}

export default function LearnPanel({ learn, onClose }) {
  const { session } = learn
  const nameModeRef = useRef(null)
  const nameInputRef = useRef(null)
  const questionHeadingRef = useRef(null)
  const nextRef = useRef(null)
  const resultsHeadingRef = useRef(null)

  useEffect(() => {
    if (!session) return
    if (session.phase === 'chooser') nameModeRef.current?.focus()
    else if (session.phase === 'question' && session.mode === 'nameIt') nameInputRef.current?.focus()
    else if (session.phase === 'question') questionHeadingRef.current?.focus()
    else if (session.phase === 'feedback') nextRef.current?.focus()
    else if (session.phase === 'results') resultsHeadingRef.current?.focus()
  }, [session])

  if (!session) return null
  const regionText = regionData.regions.find(({ id }) => id === session.region)?.[session.system]
  const total = learnPartsFor(session.system, session.region).length
  const current = learn.currentQuestion
  const progressBest = learn.regionProgress(session.system, session.region, total)
  const previousBest = learn.bestForMode(session.system, session.region, session.mode, total)
  const progressLabel = (mode) => scoreLabel(learn.bestForMode(session.system, session.region, mode, total))
  const percentage = session.phase === 'results' && session.score
    ? Math.round((session.score.correct / session.score.total) * 100)
    : 0

  return (
    <section id="learn-panel" className="learn-panel" aria-label="Learn session" data-phase={session.phase}>
      <div className="learn-panel-heading">
        <span className="learn-panel-icon"><LearnIcon /></span>
        <div className="min-w-0">
          <p className="learn-panel-kicker">Learn · {regionText?.label ?? 'Selected region'}</p>
          <h2 ref={session.phase === 'results' ? resultsHeadingRef : undefined} tabIndex={session.phase === 'results' ? -1 : undefined} className="learn-panel-title">
            {session.phase === 'chooser' ? 'Choose a mode'
              : session.phase === 'results' ? (percentage === 100 ? 'Perfect run' : 'Session complete')
                : modeNames[session.mode]}
          </h2>
        </div>
        <button type="button" className="learn-close" aria-label="Close Learn" title="Close Learn" onClick={onClose}>
          <CloseIcon size={19} />
        </button>
      </div>

      {session.phase === 'chooser' && (
        <>
          <p className="learn-panel-description">Practice the major parts in this region. Choose how you want to learn.</p>
          <div className="learn-mode-grid">
            <button ref={nameModeRef} type="button" className="learn-mode-card" onClick={() => learn.start('nameIt')}>
              <span className="learn-mode-icon"><LearnIcon size={30} /></span>
              <span className="learn-mode-copy">
                <span className="learn-mode-title">Name It</span>
                <span className="learn-mode-description">Identify the highlighted major part.</span>
                <span className="learn-mode-best">{total} questions · Best {progressLabel('nameIt')}</span>
              </span>
              <ArrowRightIcon size={20} className="learn-mode-arrow" />
            </button>
            <button type="button" className="learn-mode-card" onClick={() => learn.start('findIt')}>
              <span className="learn-mode-icon learn-mode-search" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="10.8" cy="10.8" r="7.2" />
                  <path d="m16.2 16.2 5 5" />
                </svg>
              </span>
              <span className="learn-mode-copy">
                <span className="learn-mode-title">Find It</span>
                <span className="learn-mode-description">Locate and select the named major part.</span>
                <span className="learn-mode-best">{total} questions · Best {progressLabel('findIt')}</span>
              </span>
              <ArrowRightIcon size={20} className="learn-mode-arrow" />
            </button>
          </div>
        </>
      )}

      {(session.phase === 'question' || session.phase === 'feedback') && current && (
        <>
          <div className="learn-question-meta">
            <p className="learn-panel-description">
              {session.mode === 'nameIt' ? 'Identify the highlighted major part.' : 'Locate and select this major part on the model.'}
            </p>
            <span className="learn-question-count">{session.index + 1} / {session.questions.length}</span>
          </div>
          <div className="learn-question-progress" role="progressbar" aria-label="Learn session progress" aria-valuemin="0" aria-valuemax={session.questions.length} aria-valuenow={session.index + (session.phase === 'feedback' ? 1 : 0)} aria-valuetext={`Question ${session.index + 1} of ${session.questions.length}`}>
            {session.questions.map((question, index) => (
              <span key={question.id} className={`learn-question-segment ${index < session.index ? 'is-complete' : ''} ${index === session.index ? 'is-current' : ''} ${index === session.index && session.phase === 'feedback' ? (session.feedback.correct ? 'is-correct' : 'is-incorrect') : ''}`} />
            ))}
          </div>

          {session.mode === 'nameIt' ? (
            <form className="learn-answer-form" onSubmit={(event) => { event.preventDefault(); learn.submitName() }}>
              <label className="sr-only" htmlFor="learn-answer">Name the highlighted part</label>
              <input
                ref={nameInputRef}
                id="learn-answer"
                value={learn.answer}
                onChange={(event) => learn.setAnswer(event.target.value)}
                disabled={session.phase === 'feedback'}
                placeholder="Enter the name of the part…"
                autoComplete="off"
                className="learn-answer-input"
              />
              {session.phase === 'question' ? (
                <button type="submit" className="learn-primary-action" aria-label="Submit answer" disabled={!learn.answer.trim()}>
                  <ArrowRightIcon size={21} />
                </button>
              ) : (
                <button ref={nextRef} type="button" className="learn-primary-action learn-next-action" onClick={learn.advance} aria-label="Next question">
                  <ArrowRightIcon size={21} />
                </button>
              )}
            </form>
          ) : (
            <div className="learn-find-prompt">
              <p className="learn-target-name">{current.name}</p>
              {session.phase === 'question' ? (
                <p ref={questionHeadingRef} tabIndex={-1} className="learn-find-instruction">Select it in the 3D model.</p>
              ) : (
                <p className={`learn-feedback ${session.feedback.correct ? 'is-correct' : 'is-incorrect'}`} role="status" aria-live="polite">
                  {session.feedback.correct ? 'Correct.' : `Not quite. The answer is ${current.name}.`}
                </p>
              )}
              {session.phase === 'feedback' && (
                <button ref={nextRef} type="button" className="learn-primary-action learn-next-action" onClick={learn.advance}>
                  Next <ArrowRightIcon size={18} />
                </button>
              )}
            </div>
          )}

          {session.mode === 'nameIt' && session.phase === 'feedback' && (
            <p className={`learn-feedback learn-name-feedback ${session.feedback.correct ? 'is-correct' : 'is-incorrect'}`} role="status" aria-live="polite">
              {session.feedback.correct ? 'Correct.' : `Not quite. The answer is ${current.name}.`}
            </p>
          )}
        </>
      )}

      {session.phase === 'results' && session.score && (
        <div className="learn-results">
          <div className="learn-result-score">
            <strong>{session.score.correct}<span> / {session.score.total}</span></strong>
            <span>{percentage}% correct</span>
          </div>
          <div className="learn-results-detail">
            <span>{session.improved ? 'New personal best' : `Best ${modeNames[session.mode]} score`}</span>
            <strong>{scoreLabel(previousBest)}</strong>
          </div>
          <p className="learn-results-progress">Region progress <strong>{progressBest.percentage}%</strong></p>
          {!session.persisted && <p className="learn-storage-message" role="status">Browser storage is unavailable. Progress lasts for this visit only.</p>}
          <div className="learn-result-actions">
            <button type="button" className="learn-secondary-action" onClick={learn.retry}>Retry</button>
            <button type="button" className="learn-secondary-action" onClick={learn.changeMode}>Change mode</button>
            <button type="button" className="learn-primary-text-action" onClick={onClose}>Close</button>
          </div>
        </div>
      )}
    </section>
  )
}
