import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { answerMatchesLearnPart, createLearnQuestions } from '../utils/learn'
import { emptyProgress, getModeBest, getRegionBest, mergeLearnBest, progressFromRows } from '../utils/learnProgress'

export function useLearn(user) {
  const userId = user?.id ?? null
  const [ownerId, setOwnerId] = useState(userId)
  const [progress, setProgress] = useState(emptyProgress)
  const [session, setSession] = useState(null)
  const [answer, setAnswer] = useState('')

  if (ownerId !== userId) {
    setOwnerId(userId)
    setProgress(emptyProgress())
    setSession(null)
    setAnswer('')
  }

  useEffect(() => {
    if (!userId || !supabase) return undefined
    let active = true
    supabase
      .from('learn_progress')
      .select('system, region, mode, correct, total')
      .then(({ data, error }) => {
        if (!active) return
        setProgress(!error && data ? progressFromRows(data) : emptyProgress())
      })
      .catch(() => {
        if (active) setProgress(emptyProgress())
      })
    return () => { active = false }
  }, [userId])

  const open = useCallback((system, region) => {
    setAnswer('')
    setSession({ system, region, phase: 'chooser', mode: null, questions: [], index: 0, correct: 0, answers: [], feedback: null, persisted: true })
  }, [])

  const start = useCallback((mode, current = session) => {
    if (!current) return
    const questions = createLearnQuestions(current.system, current.region)
    setAnswer('')
    setSession({ ...current, phase: questions.length ? 'question' : 'empty', mode, questions, index: 0, correct: 0, answers: [], feedback: null, persisted: true })
  }, [session])

  const submit = useCallback((correct) => {
    setSession((current) => {
      if (!current || current.phase !== 'question') return current
      return {
        ...current,
        phase: 'feedback',
        correct: current.correct + Number(correct),
        answers: [...(current.answers ?? []), correct],
        feedback: { correct },
      }
    })
    return correct
  }, [])

  const submitName = useCallback((value = answer) => {
    if (!session || session.phase !== 'question' || session.mode !== 'nameIt') return null
    const question = session.questions[session.index]
    const submittedAnswer = value.trim()
    const correct = answerMatchesLearnPart(question, submittedAnswer)
    submit(correct)
    setAnswer(correct ? submittedAnswer : question.name)
    return correct
  }, [answer, session, submit])

  const submitFind = useCallback((partId) => {
    if (!session || session.phase !== 'question' || session.mode !== 'findIt') return null
    const correct = session.questions[session.index].partIds.includes(partId)
    submit(correct)
    return correct
  }, [session, submit])

  const revealFindAnswer = useCallback(() => {
    setSession((current) => {
      if (!current || current.mode !== 'findIt' || current.phase !== 'feedback' || current.feedback.correct) return current
      return { ...current, feedback: { ...current.feedback, revealed: true } }
    })
  }, [])

  const advance = useCallback(() => {
    if (!session || session.phase !== 'feedback') return
    if (session.index + 1 < session.questions.length) {
      setAnswer('')
      setSession({ ...session, phase: 'question', index: session.index + 1, feedback: null })
      return
    }

    const score = { correct: session.correct, total: session.questions.length }
    const result = mergeLearnBest(progress, session.system, session.region, session.mode, score)
    setProgress(result.progress)
    setSession({ ...session, phase: 'results', score, improved: result.improved, persisted: true })

    if (result.improved && userId && supabase) {
      supabase
        .from('learn_progress')
        .upsert({
          owner_id: userId,
          system: session.system,
          region: session.region,
          mode: session.mode,
          correct: score.correct,
          total: score.total,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'owner_id,system,region,mode' })
        .then(({ error }) => {
          if (error) {
            setSession((current) => current?.phase === 'results' ? { ...current, persisted: false } : current)
          }
        })
        .catch(() => {
          setSession((current) => current?.phase === 'results' ? { ...current, persisted: false } : current)
        })
    }
  }, [progress, session, userId])

  const changeMode = useCallback(() => {
    if (!session) return
    setAnswer('')
    setSession({ ...session, phase: 'chooser', mode: null, questions: [], index: 0, correct: 0, answers: [], feedback: null })
  }, [session])

  const retry = useCallback(() => {
    if (!session) return
    start(session.mode)
  }, [session, start])

  const close = useCallback(() => {
    setSession(null)
    setAnswer('')
  }, [])

  const currentQuestion = session?.questions[session.index] ?? null
  const bestForMode = useCallback((system, region, mode, total) => (
    getModeBest(progress, system, region, mode, total)
  ), [progress])
  const regionProgress = useCallback((system, region, total) => (
    getRegionBest(progress, system, region, total)
  ), [progress])
  const activeModelPartIds = useMemo(() => {
    if (!session || !currentQuestion) return null
    if (session.mode === 'nameIt' && session.phase !== 'results') return currentQuestion.practiceIds
    if (session.mode === 'findIt' && session.phase === 'feedback' && !session.feedback.correct && !session.feedback.revealed) return null
    if (session.phase === 'feedback' || session.phase === 'results') return currentQuestion.partIds
    return null
  }, [currentQuestion, session])

  return {
    session,
    progress,
    answer,
    setAnswer,
    currentQuestion,
    activeModelPartIds,
    open,
    start,
    submitName,
    submitFind,
    revealFindAnswer,
    advance,
    changeMode,
    retry,
    close,
    bestForMode,
    regionProgress,
    active: Boolean(session),
    controlsLocked: Boolean(session),
  }
}
