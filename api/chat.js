import { requestsMedicalAdvice } from './_lib/policy.js'
import { validateRequest } from './_lib/validate.js'
import { reserveRequest } from './_lib/limits.js'
import { embed, gemini, ServiceError, TEXT_MODEL } from './_lib/gemini.js'
import { loadKnowledge, retrieve } from './_lib/retrieve.js'
import { makePrompt, NOT_COVERED, MEDICAL_REPLY, validateAnswer } from './_lib/prompt.js'
import { geminiEvents } from './_lib/stream.js'
import { buildChunks, partById } from './_lib/catalog.js'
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
    citations: { type: 'ARRAY', items: { type: 'INTEGER' } },
    focus: { type: 'INTEGER', description: 'Cited excerpt number to show, or 0 for no viewer action.' },
  },
  required: ['medical', 'answer', 'citations', 'focus'], propertyOrdering: ['medical', 'answer', 'citations', 'focus'],
}

export async function handleChat(request) {
  if (request.method !== 'POST') return Response.json({ error: 'Use POST.' }, { status: 405, headers: { Allow: 'POST' } })
  let release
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
    const { messages, context, references } = await validateRequest(request)
    const question = messages.at(-1).content
    release = await reserveRequest(request)
    if (requestsMedicalAdvice(question, messages)) {
      await finish()
      return fixedReply(MEDICAL_REPLY)
    }
    const subjectContext = { ...context, region: null, partId: null }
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
    const proposedPlan = planQuestion(question, subjectContext, messages)
    const plan = canUseQuestionShortcut || proposedPlan.type === 'rag'
      ? proposedPlan : { type: 'rag', context: subjectContext, scopeRegion: null, scopeTerm: null }
    const kb = plan.type === 'rag' ? await loadKnowledge() : null
    const direct = canUseQuestionShortcut ? answerPlannedQuestion(plan) : null
    if (direct) {
      await finish()
      return fixedReply(direct.answer, direct.sources, direct.focus)
    }
    const queryContext = plan.context ?? context
    const subject = resolveSubject(question, queryContext, kb.chunks, messages, references)
    if (subject.clarification) {
      await finish()
      return fixedReply(subject.clarification)
    }
    if (subject.targets.length + subject.models.length > 5 || Buffer.byteLength(subject.query, 'utf8') > 2048) {
      await finish()
      return fixedReply('Please narrow your question to at most five structures and a shorter description.')
    }
    const vector = await embed(subject.query, signal)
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
      : [...systems][0] ?? queryContext.system
    const retrieved = retrieve(kb, vector, {
      system: searchSystem, question, subject, scopeRegion: plan.scopeRegion, side: subject.targets[0]?.side,
    })
    const modelEvidence = plan.scopeRegion ? [] : subject.models.map((chunk) => ({ chunk, score: 1, pinned: true }))
    const matches = [...modelEvidence, ...retrieved.slice(0, Math.max(0, 5 - modelEvidence.length))]
    if (!matches.length || plan.comparisonTerm && !hasComparativeEvidence(matches, plan.comparisonTerm, plan.comparisonEntity, plan.scopeTerm)) {
      await finish()
      return fixedReply(NOT_COVERED)
    }
    const upstream = await gemini('streamGenerateContent', {
      systemInstruction: { parts: [{ text: makePrompt(matches, queryContext, promptSubject) }] },
      contents: [{ role: 'user', parts: [{ text: question }] }],
      generationConfig: { temperature: 0.1, maxOutputTokens: 1000, responseMimeType: 'application/json', responseSchema: schema },
    }, { model: process.env.GEMINI_MODEL || TEXT_MODEL, signal, stream: true })

    const stream = new ReadableStream({
      async start(output) {
        let raw = ''
        let complete = false
        try {
          for await (const event of geminiEvents(upstream.body)) {
            if (signal.aborted) throw new Error('Request ended')
            if (event.usageMetadata) console.info(JSON.stringify({ event: 'chat:usage', inputTokens: event.usageMetadata.promptTokenCount, outputTokens: event.usageMetadata.candidatesTokenCount }))
            const candidate = event.candidates?.[0]
            if (candidate?.finishReason && candidate.finishReason !== 'STOP') throw new Error('Incomplete answer')
            for (const part of candidate?.content?.parts ?? []) {
              if (!part.thought) raw += part.text ?? ''
            }
            if (raw.length > 20000) throw new Error('Answer too large')
            complete ||= candidate?.finishReason === 'STOP'
          }
          if (!complete) throw new Error('Incomplete stream')
          const result = validateAnswer(JSON.parse(raw), matches)
          // Viewer actions require an explicit location request, even if the model requests a focus.
          if (!/\b(where|show|locate|find|see|point)\b/i.test(question)
            || /\b(?:not|never|without|don't|doesn't|do not|does not)\b.{0,50}\b(?:where|show|locate|find|see|point)\b/i.test(question)) result.focus = null
          const relatedResult = attachmentPlan?.kind === 'attachment' && !attachmentPlan.pure
            ? addAttachmentEvidence(result, attachmentPlan) : result
          Object.assign(result, relatedResult)
          if (result.focus?.partId != null && !/\b(left|right)\b/i.test(result.answer)) {
            const focused = partById(result.focus.system, result.focus.partId)
            if (['left', 'right'].includes(focused.side)) result.answer += ` Showing ${focused.label}.`
          }
          output.enqueue(encode({ type: 'result', value: result }))
        } catch {
          controller.abort()
          if (!request.signal.aborted) {
            try { output.enqueue(encode({ type: 'error', value: 'The answer could not be completed. Please try again.' })) } catch { /* Reader closed. */ }
          }
          console.error('chat: generation failed')
        } finally {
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
    console.error(`chat: request failed (${status})`)
    return Response.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store', ...(status === 429 ? { 'Retry-After': '60' } : {}) } })
  }
}

export default { fetch: handleChat }
