import { POSES } from '../../config/figures'

const FADE = 'linear-gradient(to bottom, #000 0%, #000 50%, transparent 98%)'

/**
 * The top part of a figure (head to about the waist), enlarged, fading to transparent
 * at the bottom so it blends into the page. Size it with className (height or width);
 * the shape follows the crop.
 */
export default function CroppedFigure({ pose, priority = false, className = '' }) {
  const { src, alt, shown } = POSES[pose]
  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{ aspectRatio: `1024 / ${1536 * shown}`, maskImage: FADE, WebkitMaskImage: FADE }}
    >
      <img
        src={src}
        alt={alt}
        width="1024"
        height="1536"
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        decoding="async"
        className="absolute left-0 top-0 h-auto w-full max-w-none"
      />
    </div>
  )
}