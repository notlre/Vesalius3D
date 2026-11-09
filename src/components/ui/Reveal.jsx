import { useEffect, useRef, useState } from 'react'

/**
 * Slides and fades its content in when it scrolls into view, and slides and fades it
 * out again once it has fully left the screen (up if it left through the top, back
 * down if it left through the bottom). Plays every time. The motion is plain CSS
 * (.reveal in index.css) and is switched off for people who prefer reduced motion.
 *
 * from: 'up' = rises from below, 'right' = slides in from the right
 * delay: ms before the slide-in starts (use it to stagger siblings)
 */
export default function Reveal({ as: Tag = 'div', from = 'up', distance = 24, delay = 0, once = false, className = '', style, children, ...rest }) {
  const ref = useRef(null)
  const [state, setState] = useState(() => typeof IntersectionObserver === 'undefined' ? 'in' : 'below')

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      ([entry]) => {
        // A tall section can be on screen without ever reaching a fixed visible percentage.
        if (entry.isIntersecting) {
          setState('in')
          if (once) observer.disconnect()
        } else {
          const top = entry.rootBounds?.top ?? 0
          setState(entry.boundingClientRect.bottom <= top ? 'above' : 'below')
        }
      },
      { threshold: 0, rootMargin: '-72px 0px 0px 0px' }, // the sticky header covers the top
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [once])

  const travel = Math.min(distance, 24)
  const vars = {
    '--reveal-dist': `${travel}px`,
    '--reveal-x': from === 'right' ? `${travel}px` : '0px',
    '--reveal-y': from === 'right' ? '0px' : `${travel}px`,
    '--reveal-delay': `${delay}ms`,
  }

  return (
    <Tag ref={ref} data-state={state} className={`reveal ${className}`} style={{ ...vars, ...style }} {...rest}>
      {children}
    </Tag>
  )
}
