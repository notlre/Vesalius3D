import { useAppStore, selectHasSelection } from '../../store/useAppStore'
import { PLACEHOLDER_REGIONS } from '../../data/placeholderRegions'

const SYSTEMS = [
  { id: 'skeletal', label: 'Skeletal' },
  { id: 'muscular', label: 'Muscular' },
]

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </svg>
  )
}

/**
 * Floating rail over the viewer, like the prototype's #rail:
 * no background, no border, just title + buttons.
 * Desktop: vertical on the left. Phones: horizontal bar across the top.
 */
export default function SideMenu() {
  const theme = useAppStore((s) => s.theme)
  const toggleTheme = useAppStore((s) => s.toggleTheme)
  const activeSystem = useAppStore((s) => s.activeSystem)
  const setActiveSystem = useAppStore((s) => s.setActiveSystem)
  const selectedRegionId = useAppStore((s) => s.selectedRegionId)
  const selectRegion = useAppStore((s) => s.selectRegion)
  const clearSelection = useAppStore((s) => s.clearSelection)
  const hasSelection = useAppStore(selectHasSelection)
  const isDark = theme === 'dark'

  return (
    <nav
      id="rail"
      aria-label="Anatomy navigation"
      className="pointer-events-none absolute inset-y-0 left-0 z-[2] flex w-[250px] flex-col gap-1.5 px-[22px] py-7 *:pointer-events-auto max-app:inset-x-0 max-app:bottom-auto max-app:w-auto max-app:flex-row max-app:items-center max-app:gap-1 max-app:overflow-x-auto max-app:bg-linear-to-b max-app:from-bg max-app:from-70% max-app:to-transparent max-app:p-3 max-app:pt-[calc(0.75rem+env(safe-area-inset-top))]"
    >
      <h1 className="m-0 mb-1 font-serif text-[30px] font-medium leading-none tracking-[.01em] max-app:mb-0 max-app:mr-2 max-app:whitespace-nowrap max-app:text-[22px]">
        Vesalius<i className="text-acc">3D</i>
      </h1>
      <p className="m-0 mb-4 font-sans text-[13px] leading-[1.4] text-mut max-app:hidden">
        A digital anatomy textbook. Pick a region to take it apart.
      </p>

      {/* Body system switch */}
      <div
        role="group"
        aria-label="Body system"
        className="mb-[22px] flex gap-1 max-app:mb-0 max-app:shrink-0"
      >
        {SYSTEMS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={activeSystem === id}
            onClick={() => setActiveSystem(id)}
            className="border border-line bg-transparent px-3 py-1.5 font-sans text-[13px] font-medium text-ink transition-colors hover:bg-line aria-pressed:border-acc aria-pressed:bg-line"
          >
            {label}
          </button>
        ))}
      </div>

      {/* Regions (placeholders until Step 4/5) */}
      {activeSystem === 'skeletal' ? (
        PLACEHOLDER_REGIONS.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            aria-pressed={selectedRegionId === id}
            onClick={() => selectRegion(id)}
            className="border-0 border-l-2 border-line bg-transparent px-3.5 py-[11px] text-left font-sans text-[15px] font-medium leading-tight text-ink transition-[border-color,background-color] duration-200 hover:bg-line aria-pressed:border-acc aria-pressed:bg-line max-app:shrink-0 max-app:whitespace-nowrap max-app:border-b-2 max-app:border-l-0 max-app:px-2.5 max-app:py-2 max-app:text-[13px]"
          >
            {name}
          </button>
        ))
      ) : (
        <p className="m-0 px-3.5 font-sans text-sm text-mut max-app:shrink-0 max-app:whitespace-nowrap max-app:px-2">
          Muscular system coming soon.
        </p>
      )}

      {/* Hidden until something is selected, like the prototype */}
      <button
        type="button"
        onClick={clearSelection}
        className={`mt-2.5 self-start border border-line bg-transparent px-3 py-2 font-sans text-[13px] font-medium text-mut hover:bg-line max-app:m-0 max-app:shrink-0 max-app:whitespace-nowrap ${
          hasSelection ? 'visible' : 'invisible'
        }`}
      >
        Whole skeleton
      </button>

      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        className="mt-auto grid h-9 w-9 shrink-0 place-items-center self-start border border-line bg-transparent text-mut transition-colors hover:bg-line hover:text-ink max-app:ml-auto max-app:mt-0"
      >
        {isDark ? <SunIcon /> : <MoonIcon />}
      </button>
    </nav>
  )
}