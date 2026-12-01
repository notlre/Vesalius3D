import { useCallback, useEffect, useRef, useState } from 'react'
import regionData from '../../data/regions.json'
import modelOverviews from '../../data/modelOverviews.json'
import skeletalDescriptions from '../../data/skeletalDescriptions.json'
import muscularDescriptions from '../../data/muscularDescriptions.json'
import { partById, partsOf } from '../../utils/parts'
import { searchParts } from '../../utils/searchParts'
import { LockIcon } from '../ui/Icons'
import ChatPanel from '../chat/ChatPanel'

const descriptions = { skeletal: skeletalDescriptions, muscular: muscularDescriptions }

/** Search box, region text and the selectable list of parts. Remounted per region, which clears the search. */
function RegionBody({ system, region, part, selectedGroup, showFascia, onSelectPart, overviewOnly = false }) {
  const [query, setQuery] = useState('')
  const selectedRow = useRef(null)
  const detailsBody = useRef(null)
  const selectedId = overviewOnly ? null : part?.id
  const groupParts = !overviewOnly && selectedGroup?.system === system && selectedGroup.region === region
    ? selectedGroup.partIds.map((id) => partById(system, id)).filter(Boolean)
    : []
  const text = regionData.regions.find((r) => r.id === region)[system]
  const content = descriptions[system]
  const description = part && !overviewOnly ? content.parts[part.structure] : null
  const source = description && content.sources[description.source]
  const all = partsOf(system, region, showFascia)
  const q = query.trim().toLowerCase()
  const shown = searchParts(all, query)

  useEffect(() => {
    const row = selectedRow.current
    if (!row) return
    let cancelled = false
    // On small screens the panel can still be expanding when selection changes.
    const transitions = row.closest('[data-explore-panel]')?.getAnimations() ?? []
    Promise.allSettled(transitions.map((transition) => transition.finished)).then(() => {
      if (cancelled) return
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      detailsBody.current.scrollTop = 0
      // Scroll the list without moving the selected part's description or the page.
      const list = row.closest('ul')
      const bounds = list.getBoundingClientRect()
      const item = row.getBoundingClientRect()
      let distance = 0
      if (item.top < bounds.top) distance = item.top - bounds.top
      else if (item.bottom > bounds.bottom) distance = item.bottom - bounds.bottom
      list.scrollBy({ top: distance, behavior: reducedMotion ? 'instant' : 'smooth' })
    })
    return () => { cancelled = true }
  }, [selectedId])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {!overviewOnly && <div className="relative shrink-0">
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mut"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search parts"
          aria-label={`Search ${text.label} parts`}
          className="h-11 w-full rounded-full border border-line bg-bg pl-10 pr-4 font-sans text-sm text-ink placeholder:text-mut focus-visible:border-mut"
        />
      </div>}

      <h2 className="m-0 mt-5 shrink-0 font-sans text-[clamp(1.5rem,2.2vw,2.1rem)] font-normal leading-[1.1] tracking-tight text-ink">
        {text.label}
      </h2>

      <div ref={detailsBody} className="viewer-scrollbar mt-5 flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div
          key={selectedId ?? 'region'}
          className={`viewer-scrollbar viewer:shrink-0 ${overviewOnly ? 'viewer:max-h-none viewer:overflow-visible' : 'viewer:max-h-[32dvh] viewer:overflow-y-auto'}`}
        >
          {groupParts.length ? (
            <section aria-labelledby="selected-group-heading">
              <p className="m-0 viewer-section-label">Selected group</p>
              <h3 id="selected-group-heading" className="mb-0 mt-2 font-sans text-lg font-medium leading-snug text-ink">
                {groupParts.length} related {groupParts.length === 1 ? 'structure' : 'structures'}
              </h3>
              <p className="mb-0 mt-2 font-sans text-sm leading-[1.65] text-mut">Choose a structure to focus it individually.</p>
              <ul className="m-0 mt-3 list-none p-0">
                {groupParts.map((piece) => <li key={piece.id}>
                  <button type="button" onClick={() => onSelectPart(piece)} className="viewer-part-button" aria-label={`Focus ${piece.label} individually`}>
                    {piece.label}
                  </button>
                </li>)}
              </ul>
            </section>
          ) : part && !overviewOnly ? (
            <section aria-labelledby="selected-part-heading">
              <p className="m-0 viewer-section-label">Selected part</p>
              <h3 id="selected-part-heading" className="mb-0 mt-2 font-sans text-lg font-medium leading-snug text-ink">
                {part.label}
              </h3>
              <p className="mb-0 mt-3 font-sans text-base leading-[1.65] text-mut">
                {description?.description ?? 'A description for this part is being prepared.'}
              </p>
              {description?.details && (
                <dl className="mb-0 mt-4 space-y-3 font-sans text-base leading-[1.65]">
                  {Object.entries(description.details).map(([label, value]) => (
                    <div key={label}>
                      <dt className="font-medium text-ink">{label}</dt>
                      <dd className="m-0 mt-1 text-mut">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {source && (
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-block font-sans text-xs text-mut underline underline-offset-2 hover:text-ink"
                >
                  {source.title}
                </a>
              )}
            </section>
          ) : (
            <>
              <p className="m-0 font-sans text-base leading-[1.65] text-mut">
                {text.description}
              </p>
              <p className="mb-0 mt-4 viewer-section-label">
                {system === 'skeletal' ? 'Muscles acting here' : 'What they do'}
              </p>
              <p className="mb-0 mt-2 font-sans text-base leading-[1.65] text-mut">{text.detail}</p>
              <p className="mb-0 mt-4 viewer-section-label">
                Worth knowing
              </p>
              <ul className="mt-2 mb-0 list-disc pl-4 font-sans text-base leading-[1.65] text-mut">
                {text.facts.map((fact) => <li key={fact}>{fact}</li>)}
              </ul>
            </>
          )}
        </div>

        {!overviewOnly && <div className="mt-6 flex shrink-0 items-baseline justify-between">
          <p className="m-0 viewer-section-label">
            Parts · {q ? `${shown.length} of ${all.length}` : all.length}
          </p>
          {part && (
            <button
              type="button"
              onClick={() => onSelectPart(part)}
              className="font-sans text-xs text-mut underline-offset-2 hover:text-ink hover:underline"
            >
              Clear selection
            </button>
          )}
        </div>}

        {!overviewOnly && <ul
          aria-label={`${text.label} parts`}
          className="viewer-scrollbar m-0 mt-2 max-h-72 min-h-0 list-none overflow-y-auto p-0 app:max-h-96 viewer:min-h-32 viewer:max-h-none viewer:flex-1"
        >
          {shown.map((piece) => {
            const active = part?.id === piece.id
            return (
              <li key={piece.id}>
                <button
                  ref={active ? selectedRow : undefined}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectPart(piece)}
                  className="viewer-part-button"
                >
                  {piece.label}
                </button>
              </li>
            )
          })}
          {shown.length === 0 && (
            <li className="py-3 font-sans text-sm text-mut">
              No parts match “{query.trim()}”.
            </li>
          )}
        </ul>}
      </div>
    </div>
  )
}

/** Right-hand panel: the selected region, its parts, and the chat helper. */
export default function InfoPanel({ system, region, part, selectedGroup, showFascia, onSelectPart, chat, chatLocked = false, onFocus, onFocusGroup, visible = true, onClose, chatOpen: controlledChatOpen, onCloseChat, onOpenChat, learnActive = false }) {
  const [localChatOpen, setLocalChatOpen] = useState(false)
  const chatOpen = controlledChatOpen ?? localChatOpen
  const chatTrigger = useRef(null)
  const closeChat = useCallback(() => {
    if (onCloseChat) onCloseChat()
    else setLocalChatOpen(false)
  }, [onCloseChat])
  const requestChatOpen = () => {
    if (onOpenChat) void onOpenChat()
    else setLocalChatOpen(true)
  }
  const groupCount = selectedGroup?.system === system && selectedGroup.region === region ? selectedGroup.partIds.length : 0
  const contextLabel = groupCount
    ? `${groupCount} related ${groupCount === 1 ? 'structure' : 'structures'}`
    : part?.label ?? regionData.regions.find((item) => item.id === region)?.[system].label ?? 'Whole body'

  return (
    <div className="info-panel-stack" data-chat-open={chatOpen}>
      <aside inert={chatOpen} aria-hidden={chatOpen} data-covered={chatOpen} className="anatomy-panel viewer-scrollbar flex min-h-0 flex-col gap-5 rounded-[1.1rem] border border-line bg-pan p-5 viewer:h-full viewer:overflow-y-auto">
        <div className="anatomy-panel-heading">
          <span className="viewer-section-label">Model information</span>
          <button type="button" className="viewer-panel-close" aria-label="Close information panel" title="Close panel" onClick={onClose}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
          </button>
        </div>
        {region ? <RegionBody
          key={`${system}-${region}`}
          system={system}
          region={region}
          part={part}
          selectedGroup={selectedGroup}
          showFascia={showFascia}
          onSelectPart={onSelectPart}
          overviewOnly={learnActive}
        /> : (
          <section className="flex-1" aria-labelledby="model-overview-title">
            <p className="viewer-section-label mt-0">Inside the atlas</p>
            <h2 id="model-overview-title" className="text-3xl font-normal tracking-tight text-ink">{system === 'skeletal' ? 'The skeletal system' : 'The muscular system'}</h2>
            <p className="text-base leading-relaxed text-mut">{modelOverviews[system]}</p>
            <p className="viewer-section-label mt-6">Explore this model</p>
            <p className="text-base leading-relaxed text-mut">{system === 'skeletal' ? '216 skeletal structures' : '563 muscular-system parts'} across five regions. Select a region to see its structures, then choose a part for its description.</p>
            <p className="text-sm leading-relaxed text-mut">Drag to rotate. Use the toolbar to zoom, reset the view, or show labels.</p>
          </section>
        )}
        {chat && !learnActive && (
          <button ref={chatTrigger} type="button" className="ask-vesalius-trigger" data-locked={chatLocked} aria-haspopup="dialog" aria-expanded={chatOpen} aria-controls="vesalius-chat" onClick={requestChatOpen}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l-3 3V11.5A7.5 7.5 0 0 1 9.5 4h3A7.5 7.5 0 0 1 20 11.5Z" />
              <path d="M7 10h8M7 14h5" />
            </svg>
            <span>Ask Vesalius</span>
            {chatLocked
              ? <LockIcon size={16} />
              : <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14m-5-5 5 5-5 5" /></svg>}
          </button>
        )}
      </aside>
      {chat && !learnActive && <ChatPanel chat={chat} onFocus={onFocus} onFocusGroup={onFocusGroup} open={chatOpen && visible} onClose={closeChat} contextLabel={contextLabel} system={system} context={{ system, region, partId: part?.id ?? null }} part={part} triggerRef={chatTrigger} />}
    </div>
  )
}
