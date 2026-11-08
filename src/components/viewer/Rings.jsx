/**
 * Faint decoration behind the model: a sphere outline, a dashed orbit ring and
 * a floor with a grid, as in the design. Purely visual.
 */
export default function Rings() {
  return (
    <svg
      viewBox="0 0 800 900"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full bg-[radial-gradient(ellipse_at_50%_45%,var(--pan),transparent_72%)] text-line"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
    >
      <circle cx="400" cy="450" r="372" />
      <ellipse cx="400" cy="480" rx="372" ry="95" strokeDasharray="4 6" />
      <g opacity="0.8">
        <ellipse cx="400" cy="815" rx="340" ry="78" />
        <ellipse cx="400" cy="815" rx="225" ry="52" />
        <ellipse cx="400" cy="815" rx="110" ry="25" />
        <path d="M400 737v156M60 815h680M160 760l480 110M640 760 160 870" />
      </g>
      <g fill="currentColor" stroke="none">
        <circle cx="52" cy="400" r="2.2" />
        <circle cx="758" cy="188" r="2.2" />
        <circle cx="715" cy="560" r="2.2" />
        <circle cx="123" cy="690" r="2.2" />
        <circle cx="400" cy="590" r="2" />
      </g>
    </svg>
  )
}
