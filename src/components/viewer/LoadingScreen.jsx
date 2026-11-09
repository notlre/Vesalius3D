/**
 * Status over the canvas: download progress while a model loads, or an error.
 * Stays in place (invisible) once the model is ready so it can fade out.
 */
export default function LoadingScreen({ system, progress = 0, ready = false, error = null, restoring = false, onRetry }) {
  const percent = Math.round(progress)

  return (
    <div
      role="status"
      className={`absolute inset-0 z-10 grid place-items-center px-6 text-center motion-safe:transition-opacity motion-safe:duration-(--duration-model) motion-safe:ease-soft motion-reduce:transition-none ${
        ready ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {error ? (
        <div className="flex flex-col items-center gap-3">
          <p className="m-0 font-sans text-base font-medium text-ink">
            The 3D model could not be loaded.
          </p>
          <button
            type="button"
            onClick={onRetry ?? (() => window.location.reload())}
            className="h-10 rounded-full border border-line bg-pan px-5 font-sans text-[13px] font-medium text-ink transition-colors hover:border-mut"
          >
            Try again
          </button>
        </div>
      ) : restoring ? (
        <p className="m-0 font-sans text-sm text-mut">Restoring the 3D viewer…</p>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <p className="m-0 font-sans text-sm text-mut">
            Loading the {system} model
          </p>
          <div className="h-px w-44 bg-line" aria-hidden="true">
            <div
              className="h-full bg-acc transition-[width] duration-200"
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="m-0 font-sans text-[13px] tabular-nums text-mut">{percent}%</p>
        </div>
      )}
    </div>
  )
}
