import { POSES } from '../../config/figures'

/**
 * Empty frame that reserves where a section's figure sits (always 2:3 like the images).
 * While the travelling figure is on, the slot stays empty. Otherwise (phones,
 * reduced motion) it shows its own static image, which is the plain Figma layout.
 */
export default function FigureSlot({ name, pose, travel, priority = false, className = '', imgClassName = '' }) {
  const { src, alt } = POSES[pose]
  return (
    <div data-figure-slot={name} className={`relative aspect-[2/3] ${className}`}>
      {!travel && (
        <img
          src={src}
          alt={alt}
          width="1024"
          height="1536"
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          decoding="async"
          className={`absolute inset-0 size-full object-contain ${imgClassName}`}
        />
      )}
    </div>
  )
}