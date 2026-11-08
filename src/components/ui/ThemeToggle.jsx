import { useAppStore } from '../../store/useAppStore'
import { MoonIcon, SunIcon } from './Icons'

/** Dark / light switch. */
export default function ThemeToggle() {
  const dark = useAppStore((s) => s.theme === 'dark')
  const toggleTheme = useAppStore((s) => s.toggleTheme)
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      onClick={toggleTheme}
      className="relative flex h-8 w-[3.75rem] shrink-0 items-center rounded-full border border-line bg-pan p-[3px] before:absolute before:-inset-2 before:content-['']"
    >
      <span
        aria-hidden="true"
        className={`absolute left-[3px] top-[3px] size-6 rounded-full bg-ink transition-transform duration-300 ${
          dark ? 'translate-x-[1.75rem]' : 'translate-x-0'
        }`}
      />
      <span
        className={`relative grid size-6 place-items-center transition-colors ${dark ? 'text-mut' : 'text-bg'}`}
      >
        <SunIcon size={15} />
      </span>
      <span
        className={`relative ml-auto grid size-6 place-items-center transition-colors ${dark ? 'text-bg' : 'text-mut'}`}
      >
        <MoonIcon size={15} />
      </span>
    </button>
  )
}