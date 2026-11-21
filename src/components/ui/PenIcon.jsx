export default function PenIcon({ size = 20, className = '' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7.9 15.2 15.9 7.2a1.35 1.35 0 0 1 1.9 1.9l-8 8a1.35 1.35 0 0 1-1.9-1.9Z" />
      <path d="m7.9 15.2-2.6 3.9 3.9-2.6" />
      <path d="m16.1 6.9 1-1 2 2.1-1 1" />
      <path d="M3.5 20.5c.7.35 1.5.35 2.3-.15" />
    </svg>
  )
}
