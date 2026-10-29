import AppShell from '../components/layout/AppShell'

// The current viewer, unchanged, fitted under the site header. Replaced in Phase 3.
export default function Explore() {
  return (
    <div className="h-[calc(100dvh-var(--header-h))]">
      <AppShell />
    </div>
  )
}
