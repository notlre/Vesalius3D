import { useEffect, useState } from 'react'

/**
 * Full-screen loading state, like the prototype's #load.
 * Shows the real download percentage, fades out when the skeleton is ready.
 */
export default function LoadingScreen({ progress = 0, ready = false, error = null }) {
  const [gone, setGone] = useState(false)

  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => setGone(true), 700)
    return () => clearTimeout(t)
  }, [ready])

  if (gone) return null

  const percent = Math.round(progress)

  return (
    <div
      role="status"
      className={`absolute inset-0 z-[9] grid place-items-center bg-bg px-6 text-center transition-opacity duration-[600ms] ${
        ready ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {error ? (
        <p className="m-0 font-serif text-[22px] italic">
          The model could not be loaded.
        </p>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <p className="m-0 font-serif text-[22px] italic">
            Assembling the skeleton…
          </p>
          <div className="h-px w-44 bg-line" aria-hidden="true">
            <div
              className="h-full bg-acc transition-[width] duration-200"
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="m-0 font-sans text-[13px] tabular-nums text-mut">
            {percent}%
          </p>
        </div>
      )}
    </div>
  )
}