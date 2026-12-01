import { requestsMedicalAdvice } from './_lib/policy.js'
import { requireUser } from './_lib/auth.js'
import { validateRequest } from './_lib/validate.js'
import { reserveRequest } from './_lib/limits.js'
import { createProviderRequestId, embed, FALLBACK_TEXT_MODEL, gemini, ServiceError, TEXT_MODEL, withGenerationRetry } from './_lib/gemini.js'
import { loadKnowledge, retrieve } from './_lib/retrieve.js'
import { makePrompt, NOT_COVERED, MEDICAL_REPLY, validateAnswer } from './_lib/prompt.js'
import { geminiEvents } from './_lib/stream.js'
import { buildChunks, partById, partPair } from './_lib/catalog.js'
import { hasLocationIntent } from './_lib/anatomyTerms.js'
import { resolveSubject } from './_lib/subject.js'
import { answerPlannedQuestion, hasComparativeEvidence, planQuestion } from './_lib/questionIntent.js'
import { addAttachmentEvidence, attachmentClarification, attachmentReply, directAttachmentResult, planAttachmentLookup } from './_lib/attachmentLookup.js'

const headers = { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
const encode = (event) => new TextEncoder().encode(JSON.stringify(event) + '\n')
const fixedReply = (answer, sources = [], focus = null, extra = {}) => new Response(encode({
  type: 'result', value: { answer, sources, focus, ...extra },
}), { headers })
export const schema = {
  type: 'OBJECT',
  properties: {
    medical: { type: 'BOOLEAN' },
    answer: { type: 'STRING' },
    focus: { type: 'INTEGER', description: 'Cited excerpt number to show, or 0 for no viewer action.' },
  },
  required: ['medical', 'answer', 'focus'], propertyOrdering: ['medical', 'answer', 'focus'],
}

export async function handleChat(request) {
  if (request.method !== 'POST') return Response.json({ error: 'Use POST.' }, { status: 405, headers: { Allow: 'POST' } })
  let release
  const requestId = createProviderRequestId()
  const deadlineAt = Date.now() + 55000
  const controller = new AbortController()
  const signal = AbortSignal.any([controller.signal, request.signal, AbortSignal.timeout(55000)])
  const finish = async () => {
    const current = release
    release = null
    if (current) await current().catch(() => console.error('chat: quota lease release failed'))
  }
  try {
    if (process.env.CHAT_ENABLED === 'false') throw new ServiceError('Chat is temporarily paused.')
    const origin = request.headers.get('origin')
    if (origin && origin !== new URL(request.url).origin) throw new ServiceError('Invalid request origin.', 403)
    const user = await requireUser(request)
    const { messages, references } = await validateRequest(request)
    const question = messages.at(-1).content
    release = await reserveRequest(request, user.id)
    if (requestsMedicalAdvice(question)) {
      await finish()
      return fixedReply(MEDICAL_REPLY)
    }
    const subjectContext = { system: null, region: null, partId: null }
    const catalogChunks = buildChunks()
    const initialSubject = resolveSubject(question, subjectContext, catalogChunks, messages, references)
    if (initialSubject.clarification) {
      await finish()
      return fixedReply(initialSubject.clarification)
    }
    if (initialSubject.targets.length + initialSubject.models.length > 5) {
      await finish()
      return fixedReply('Please narrow your question to at most five structures and a shorter description.')
    }
    const attachmentPlan = planAttachmentLookup(question, initialSubject)
    if (attachmentPlan?.pure) {
      if (attachmentPlan.kind === 'attachment' && !initialSubject.targets.length && !initialSubject.models.length) {
        await finish()
        const clarification = attachmentClarification()
        return fixedReply(clarification.answer)
      }
      await finish()
      const direct = attachmentReply({ ...attachmentPlan, question })
      return fixedReply(direct.answer, direct.sources, direct.focus, {
        ...(direct.related ? { related: direct.related } : {}),
        ...(direct.focusGroup ? { focusGroup: direct.focusGroup } : {}),
      })
    }
    const namedShow = !attachmentPlan ? directAttachmentResult(question, initialSubject) : null
    if (namedShow && !namedShow.plan) {
      await finish()
      return fixedReply(namedShow.answer, namedShow.sources, namedShow.focus, {
        ...(namedShow.focusGroup ? { focusGroup: namedShow.focusGroup } : {}),
      })
    }
    const canUseQuestionShortcut = !initialSubject.targets.length && !initialSubject.models.length
    const proposedPlan = planQuestion(question, subjectContext)
    const plan = canUseQuestionShortcut || proposedPlan.type === 'rag'
      ? proposedPlan : { type: 'rag', context: subjectContext, scopeRegion: null, scopeTerm: null }
    const kb = plan.type === 'rag' ? await loadKnowledge() : null
    const direct = canUseQuestionShortcut ? answerPlannedQuestion(plan) : null
    if (direct) {
      await finish()
      return fixedReply(direct.answer, direct.sources, direct.focus)
    }
    const queryContext = plan.context ?? subjectContext
    const subject = initialSubject
    if (subject.targets.length + subject.models.length > 5 || Buffer.byteLength(subject.query, 'utf8') > 2048) {
      await finish()
      return fixedReply('Please narrow your question to at most five structures and a shorter description.')
    }
    const vector = await embed(subject.query, signal, { requestId, stage: 'embedding' })
    if (signal.aborted) {
      const timedOut = signal.reason?.name === 'TimeoutError'
      throw new ServiceError(timedOut ? 'The AI service timed out. Please try again.' : 'The request was cancelled.', 503, {
        category: timedOut ? 'provider_timeout' : 'cancelled', stage: 'embedding', requestId,
      })
    }
    const promptSubject = {
      ...subject,
      scopeRegion: plan.scopeRegion,
      scopeTerm: plan.scopeTerm,
      comparisonTerm: plan.comparisonTerm,
      comparisonEntity: plan.comparisonEntity,
    }
    const systems = new Set([...subject.targets.map(({ system }) => system), ...subject.models.map(({ system }) => system)])
    const asksOtherSystem = [...systems].some((value) => value === 'skeletal'
      ? /\b(muscle|muscular)\b/i.test(question) : /\b(bone|skeletal)\b/i.test(question))
    const asksConnection = /\b(bone|bones|skeletal)\b/i.test(question) && /\b(muscle|muscles|muscular)\b/i.test(question)
    const searchSystem = systems.size > 1 || asksOtherSystem || asksConnection ? 'both'
      : [...systems][0] ?? queryContext.system ?? 'both'
    const retrieved = retrieve(kb, vector, {
      system: searchSystem, question, subject, scopeRegion: plan.scopeRegion, side: subject.targets[0]?.side,
    })
    const modelEvidence = plan.scopeRegion ? [] : subject.models.map((chunk) => ({ chunk, score: 1, pinned: true }))
    const matches = [...modelEvidence, ...retrieved.slice(0, Math.max(0, 5 - modelEvidence.length))]
    if (!matches.length || plan.comparisonTerm && !hasComparativeEvidence(matches, plan.comparisonTerm, plan.comparisonEntity, plan.scopeTerm)) {
      await finish()
      return fixedReply(NOT_COVERED)
    }
    const thinkingFor = (model) => model === 'gemini-3.1-flash-lite'
      ? { thinkingBudget: 0 }
      : model === 'gemini-3.5-flash-lite' ? { thinkingLevel: 'MINIMAL' } : undefined
    const generationModel = process.env.GEMINI_MODEL || TEXT_MODEL
    const generationBody = {
      systemInstruction: { parts: [{ text: makePrompt(matches, promptSubject) }] },
      contents: messages.map(({ role, content }) => ({ role: role === 'assistant' ? 'model' : 'user', parts: [{ text: content }] })),
      generationConfig: {
        temperature: 0.1, maxOutputTokens: 1000, responseMimeType: 'application/json', responseSchema: schema,
      },
    }
    while (generationBody.contents.length > 1 && (generationBody.contents[0].role !== 'user'
      || Buffer.byteLength(JSON.stringify(generationBody), 'utf8') > 17500)) {
      generationBody.contents.shift()
    }
    const stream = new ReadableStream({
      async start(output) {
        let raw = ''
        let complete = false
        let activeAttempt = 1
        let activeModel = generationModel
        let latestUsage = null
        let failureCategory = 'unknown'
        const generationStartedAt = Date.now()
        let activeSignal = signal
        try {
          const upstream = await withGenerationRetry(({ attempt }) => {
            activeAttempt = attempt
            activeModel = attempt === 1 ? generationModel : FALLBACK_TEXT_MODEL
            const thinkingConfig = thinkingFor(activeModel)
            const attemptBody = thinkingConfig
              ? { ...generationBody, generationConfig: { ...generationBody.generationConfig, thinkingConfig } }
              : generationBody
            const remainingMs = deadlineAt - Date.now()
            const attemptMs = Math.min(attempt === 1 ? 15000 : 25000, remainingMs - 3000)
            if (attemptMs <= 0) throw new ServiceError('The AI service timed out. Please try again.', 503, {
              category: 'provider_timeout', stage: 'generation', requestId, attempt,
            })
            const attemptSignal = AbortSignal.any([signal, AbortSignal.timeout(attemptMs)])
            activeSignal = attemptSignal
            return gemini('streamGenerateContent', attemptBody, {
              model: activeModel, signal: attemptSignal, stream: true,
              stage: 'generation', requestId, attempt,
            })
          }, {
            signal,
            requestId,
            getRemainingMs: () => deadlineAt - Date.now(),
            safetyMarginMs: 10000,
            onRetry: () => output.enqueue(encode({ type: 'status', value: 'The AI service is busy. Trying once more…' })),
          })
          for await (const event of geminiEvents(upstream.body)) {
            if (signal.aborted) throw new ServiceError(
              signal.reason?.name === 'TimeoutError' ? 'The AI service timed out. Please try again.' : 'The request was cancelled.',
              503, { category: signal.reason?.name === 'TimeoutError' ? 'provider_timeout' : 'cancelled', stage: 'generation', requestId, attempt: activeAttempt },
            )
            if (event.usageMetadata) latestUsage = event.usageMetadata
            const candidate = event.candidates?.[0]
            if (candidate?.finishReason && candidate.finishReason !== 'STOP') throw new ServiceError(
              'The AI service interrupted the answer. Please try again.', 503,
              { category: 'stream_interrupted', stage: 'generation', requestId, attempt: activeAttempt },
            )
            for (const part of candidate?.content?.parts ?? []) {
              if (!part.thought) raw += part.text ?? ''
            }
            if (raw.length > 20000) throw new ServiceError(
              'The AI service returned an invalid answer. Please try again.', 503,
              { category: 'invalid_output', stage: 'generation', requestId, attempt: activeAttempt },
            )
            complete ||= candidate?.finishReason === 'STOP'
          }
          if (!complete) throw new ServiceError(
            'The AI service interrupted the answer. Please try again.', 503,
            { category: 'stream_interrupted', stage: 'generation', requestId, attempt: activeAttempt },
          )
          let parsed
          try { parsed = JSON.parse(raw) } catch {
            throw new ServiceError('The AI service returned an invalid answer. Please try again.', 503,
              { category: 'invalid_output', stage: 'generation', requestId, attempt: activeAttempt })
          }
          let result
          try { result = validateAnswer(parsed, matches) } catch {
            throw new ServiceError('The AI service returned an invalid answer. Please try again.', 503,
              { category: 'invalid_output', stage: 'generation', requestId, attempt: activeAttempt })
          }
          // Viewer actions require an explicit location request, even if the model requests a focus.
          if (!hasLocationIntent(question)) result.focus = null
          else if (result.focus == null && subject.targets.length === 1
            && result.answer !== NOT_COVERED && result.answer !== MEDICAL_REPLY) {
            const targetChunk = matches.find(({ chunk }) => chunk.id === subject.targets[0].id)?.chunk
            if (targetChunk && ['part', 'region'].includes(targetChunk.kind)) {
              const target = { system: targetChunk.system, region: targetChunk.region ?? null, partId: targetChunk.partId ?? null }
              if (!result.sources.some((s) => s.target?.system === target.system && s.target?.partId === target.partId && s.target?.region === target.region)) {
                result.sources = [...result.sources, {
                  ...targetChunk.source, number: result.sources.length + 1, type: 'website',
                  title: targetChunk.source.title.replace(/^Vesalius3D · /, ''),
                  ...(targetChunk.reference ? { reference: targetChunk.reference } : {}),
                  target,
                }]
              }
              result.focus = target
            }
          }
          const relatedResult = attachmentPlan?.kind === 'attachment' && !attachmentPlan.pure
            ? addAttachmentEvidence(result, attachmentPlan) : result
          Object.assign(result, relatedResult)
          if (result.focus?.partId != null) {
            const focusSystem = result.focus.system
            const focused = partById(focusSystem, result.focus.partId)
            const pair = subject.defaultedSidePartIds?.includes(`${focusSystem}:part:${result.focus.partId}`)
              ? partPair(focusSystem, result.focus.partId) : null
            const counterpart = pair?.find((chunk) => chunk.partId !== result.focus.partId) ?? null
            if (counterpart) {
              if (!result.sources.some((s) => s.target?.system === counterpart.system && s.target?.partId === counterpart.partId)) {
                result.sources = [...result.sources, {
                  ...counterpart.source, number: result.sources.length + 1, type: 'website',
                  title: counterpart.source.title.replace(/^Vesalius3D · /, ''),
                  reference: counterpart.reference,
                  target: { system: counterpart.system, region: counterpart.region, partId: counterpart.partId },
                }]
              }
              result.focus = null
              result.focusGroup = {
                system: focusSystem, region: focused.region,
                partIds: pair.map(({ partId }) => partId),
              }
            } else if (['left', 'right'].includes(focused.side) && !/\b(left|right)\b/i.test(result.answer)) {
              result.answer += ` Showing ${focused.label}.`
            }
          }
          failureCategory = 'success'
          output.enqueue(encode({ type: 'result', value: result }))
        } catch (error) {
          const timedOut = activeSignal?.reason?.name === 'TimeoutError'
          const failure = error instanceof ServiceError ? error : new ServiceError(
            timedOut ? 'The AI service timed out. Please try again.' : 'The AI service interrupted the answer. Please try again.',
            503, { category: timedOut ? 'provider_timeout' : 'stream_interrupted', stage: 'generation', requestId, attempt: activeAttempt },
          )
          failureCategory = failure.category
          controller.abort()
          if (!request.signal.aborted) {
            try { output.enqueue(encode({ type: 'error', value: failure.message })) } catch { /* Reader closed. */ }
          }
          console.error(JSON.stringify({ event: 'chat:generation_failed', requestId, model: activeModel, attempt: activeAttempt, category: failureCategory }))
        } finally {
          if (latestUsage) console.info(JSON.stringify({
            event: 'chat:usage', requestId, model: activeModel, attempt: activeAttempt,
            inputTokens: latestUsage.promptTokenCount, outputTokens: latestUsage.candidatesTokenCount,
          }))
          console.info(JSON.stringify({
            event: 'chat:generation_complete', requestId, model: activeModel,
            attempt: activeAttempt, durationMs: Date.now() - generationStartedAt, category: failureCategory,
          }))
          await finish()
          try { output.close() } catch { /* Reader closed. */ }
        }
      },
      cancel() { controller.abort(); return finish() },
    })
    return new Response(stream, { headers })
  } catch (error) {
    controller.abort()
    await finish()
    const status = error instanceof ServiceError ? error.status : 503
    const message = error instanceof ServiceError ? error.message : 'Chat is temporarily unavailable. Please try again.'
    console.error(JSON.stringify({ event: 'chat:request_failed', requestId, status, category: error instanceof ServiceError ? error.category : 'unknown' }))
    return Response.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store', ...(status === 429 ? { 'Retry-After': '60' } : {}) } })
  }
}

export default { fetch: handleChat }
