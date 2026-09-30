import { useAppStore, selectHasSelection } from '../../store/useAppStore'
import { PLACEHOLDER_REGIONS } from '../../data/placeholderRegions'

function Chevron({ className = '' }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`transition-transform duration-300 ${className}`}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}

/**
 * Hidden until something is selected, then slides in like the prototype's
 * #panel: from the right on desktop, up from the bottom on phones.
 * Info display on top, chat box below (separately minimizable).
 */
export default function RightPanel() {
  const open = useAppStore(selectHasSelection)
  const selectedRegionId = useAppStore((s) => s.selectedRegionId)
  const chatOpen = useAppStore((s) => s.chatOpen)
  const toggleChat = useAppStore((s) => s.toggleChat)

  const region = PLACEHOLDER_REGIONS.find((r) => r.id === selectedRegionId)

  return (
    <aside
      id="panel"
      aria-label="Study panel"
      data-open={open}
      className="absolute z-[3] flex flex-col overflow-hidden border-line bg-pan pb-[env(safe-area-inset-bottom)] transition-[translate,opacity,visibility] duration-500 ease-[cubic-bezier(.2,.7,.2,1)] data-[open=false]:invisible data-[open=false]:opacity-0 max-app:inset-x-0 max-app:bottom-0 max-app:h-[44%] max-app:border-t max-app:data-[open=false]:translate-y-full app:inset-y-0 app:right-0 app:w-[390px] app:border-l app:data-[open=false]:translate-x-full"
    >
      {/* Info display (top) */}
      <section
        aria-labelledby="info-title"
        aria-live="polite"
        className="min-h-0 flex-1 overflow-y-auto px-7 py-[30px] max-app:px-5 max-app:py-[18px]"
      >
        <div key={selectedRegionId ?? 'none'} className="animate-info-in">
        <h2
          id="info-title"
          className="m-0 mb-3 font-serif text-[34px] font-medium leading-[1.05] max-app:text-[26px]"
        >
          {region ? region.name : 'Information'}
        </h2>
        <p className="mb-3.5 max-w-[60ch]">
          {region
            ? `Placeholder text. The description of ${region.name.toLowerCase()} will appear here.`
            : 'Select a bone or region to see its name, function, location and other key details here.'}
        </p>
        <h3 className="mb-2 mt-[22px] font-sans text-sm font-semibold text-acc">
          Worth knowing
        </h3>
        <p className="max-w-[60ch] font-sans text-sm leading-relaxed text-mut">
          Placeholder text. Facts about the selection will appear here.
        </p>
        </div>
      </section>

      {/* Chat box (bottom, separately minimizable) */}
      <section
        aria-labelledby="chat-title"
        data-open={chatOpen}
        className="group/chat flex shrink-0 flex-col overflow-hidden border-t border-line bg-bg/40 transition-[height] duration-300 ease-[cubic-bezier(.2,.7,.2,1)] data-[open=false]:h-12 max-app:data-[open=true]:h-[65%] app:data-[open=true]:h-[42%]"
      >
        <h2 id="chat-title" className="m-0 shrink-0">
          <button
            type="button"
            onClick={toggleChat}
            aria-expanded={chatOpen}
            aria-controls="chat-body"
            className="flex h-12 w-full items-center justify-between px-7 font-sans text-sm font-semibold text-ink transition-colors hover:bg-line max-app:px-5"
          >
            <span>Ask Vesalius</span>
            <Chevron className="group-data-[open=false]/chat:rotate-180" />
          </button>
        </h2>

        <div
          id="chat-body"
          className="flex min-h-0 flex-1 flex-col gap-3 px-7 pb-4 transition-[opacity,visibility] duration-200 group-data-[open=false]/chat:invisible group-data-[open=false]/chat:opacity-0 max-app:px-5"
        >
          <div className="min-h-0 flex-1 overflow-y-auto">
            <p className="m-0 max-w-[32ch] border border-line border-l-[3px] border-l-acc bg-bg px-3 py-2 font-sans text-sm leading-snug">
              Have any questions about the skeletal or muscular system? Ask me
              anything.
            </p>
          </div>
          <div className="flex gap-2">
            <label htmlFor="chat-input" className="sr-only">
              Your question
            </label>
            <input
              id="chat-input"
              type="text"
              disabled
              placeholder="Chat coming soon"
              className="min-w-0 flex-1 rounded-sm border border-line bg-bg px-3 py-2 font-sans text-sm text-ink placeholder:text-mut disabled:opacity-60"
            />
            <button
              type="button"
              disabled
              className="rounded-sm border border-line px-3.5 py-2 font-sans text-sm font-medium text-ink disabled:opacity-60"
            >
              Send
            </button>
          </div>
        </div>
      </section>
    </aside>
  )
}