import { useEffect, useRef } from 'react'
import { POSES, SLOTS, SLOT_ALPHA, SYSTEM_POSE } from '../../config/figures'

// How the figure gets from one slot to the next:
// 'turn' = spins around (swapping pose edge-on), otherwise the old pose fades out and a new one arrives
// 'fade' gaps: [share of the trip the old pose spends leaving, point where the new pose starts arriving]
const GAPS = ['turn', [0.25, 0.75], [0.6, 0.4]]
const SHOWN = ['half', 'back', 'skeleton', 'profile']
const FLIP_MS = 520

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const smooth = (v) => {
  const t = clamp01(v)
  return t * t * (3 - 2 * t)
}
const lerp = (a, b, t) => a + (b - a) * t

/**
 * One figure layer above the page. It rests inside each section's slot (so the
 * layout is exactly the design) and glides, turning in 3D, between slots as you scroll.
 * Plain scroll maths, no animation library: the page scrolls normally.
 */
export default function TravelFigure({ system }) {
  const root = useRef(null)
  const mover = useRef(null)
  const tilter = useRef(null)
  const shadow = useRef(null)
  const imgs = useRef({})
  const sysRef = useRef(system)
  const flip = useRef(null) // { from: pose, start: ms } while the systems toggle spins the figure
  const owner = useRef(0) // index of the slot the figure currently rests in
  const schedule = useRef(() => {})

  useEffect(() => {
    const slots = SLOTS.map((name) => document.querySelector(`[data-figure-slot="${name}"]`))
    if (slots.some((el) => !el)) return undefined

    let rects = []
    let zones = []
    let baseH = 1
    let raf = 0
    const tilt = { x: 0, y: 0, tx: 0, ty: 0 }

    // Where each slot is on the page, and the scroll range in which the figure rests in it
    const measure = () => {
      const vh = window.innerHeight
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh)
      rects = slots.map((el) => {
        const r = el.getBoundingClientRect()
        return { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height }
      })
      baseH = Math.max(...rects.map((r) => r.h))
      const centers = rects.map((r) => Math.min(maxScroll, Math.max(0, r.y + r.h / 2 - vh / 2)))
      zones = centers.map((c, i) => {
        const before = i > 0 ? c - centers[i - 1] : Infinity
        const after = i < centers.length - 1 ? centers[i + 1] - c : Infinity
        const half = Math.max(0, Math.min(0.2 * vh, 0.4 * before, 0.4 * after))
        return { start: c - half, end: c + half }
      })
      mover.current.style.width = `${(baseH * 2) / 3}px`
      mover.current.style.height = `${baseH}px`
    }

    const render = () => {
      raf = 0
      const y = window.scrollY
      const last = zones.length - 1
      const sysPose = SYSTEM_POSE[sysRef.current]
      const poseOf = (i) => (i === 1 ? sysPose : i === 2 ? 'profile' : 'half')
      let animating = false

      // Resting in a slot, or travelling between two slots (u = 0..1 along the way)?
      let own = -1
      let gap = -1
      let u = 0
      for (let i = 0; i <= last && own < 0 && gap < 0; i += 1) {
        if (y >= zones[i].start && y <= zones[i].end) own = i
        else if (i < last && y > zones[i].end && y < zones[i + 1].start) {
          gap = i
          u = (y - zones[i].end) / (zones[i + 1].start - zones[i].end)
        }
      }
      if (own < 0 && gap < 0) own = y < zones[0].start ? 0 : last

      const weight = { half: 0, back: 0, skeleton: 0, profile: 0 }
      let rect
      let alpha
      let rotY = 0
      let rotX = 0

      if (own >= 0) {
        owner.current = own
        rect = rects[own]
        alpha = SLOT_ALPHA[SLOTS[own]]
        weight[poseOf(own)] = 1
        const f = flip.current
        if (f && own === 1) {
          const p = (performance.now() - f.start) / FLIP_MS
          if (p >= 1) flip.current = null
          else {
            const v = smooth(p)
            weight[sysPose] = 0
            weight[v < 0.5 ? f.from : sysPose] = 1
            rotY = v < 0.5 ? 180 * v : 180 * v - 180
            animating = true
          }
        }
      } else {
        const v = smooth(u)
        const a = rects[gap]
        const b = rects[gap + 1]
        rect = { x: lerp(a.x, b.x, v), y: lerp(a.y, b.y, v), h: lerp(a.h, b.h, v) }
        alpha = lerp(SLOT_ALPHA[SLOTS[gap]], SLOT_ALPHA[SLOTS[gap + 1]], v)
        const from = poseOf(gap)
        const to = poseOf(gap + 1)
        if (GAPS[gap] === 'turn') {
          weight[v < 0.5 ? from : to] = 1
          rotY = v < 0.5 ? 180 * v : 180 * v - 180
          rotX = 5 * Math.sin(Math.PI * v)
        } else {
          const [leaveEnd, arriveStart] = GAPS[gap]
          const out = smooth(u / leaveEnd)
          const arrive = smooth((u - arriveStart) / (1 - arriveStart))
          weight[from] = 1 - out
          weight[to] = arrive
          rotY = u < 0.5 ? 40 * out : -40 * (1 - arrive)
        }
      }

      // Pointer tilt: strongest on the hero and systems figures
      const tiltAmount = own === 0 || own === 1 ? 1 : 0.35
      tilt.x += (tilt.tx - tilt.x) * 0.08
      tilt.y += (tilt.ty - tilt.y) * 0.08
      if (Math.abs(tilt.tx - tilt.x) > 0.002 || Math.abs(tilt.ty - tilt.y) > 0.002) animating = true

      const scale = rect.h / baseH
      mover.current.style.transform = `translate3d(${rect.x.toFixed(1)}px, ${(rect.y - y).toFixed(1)}px, 0) scale(${scale.toFixed(4)})`
      mover.current.style.opacity = alpha.toFixed(3)
      tilter.current.style.transform = `perspective(1600px) rotateX(${(rotX - tilt.y * 3 * tiltAmount).toFixed(2)}deg) rotateY(${(rotY + tilt.x * 6 * tiltAmount).toFixed(2)}deg)`
      shadow.current.style.opacity = (weight.half + weight.back + weight.skeleton).toFixed(3)
      SHOWN.forEach((name) => {
        imgs.current[name].style.opacity = weight[name].toFixed(3)
      })
      root.current.style.visibility = 'visible'

      if (animating) request()
    }

    const request = () => {
      if (!raf) raf = requestAnimationFrame(render)
    }
    schedule.current = request

    const remeasure = () => {
      measure()
      request()
    }
    const onMove = (e) => {
      tilt.tx = (e.clientX / window.innerWidth - 0.5) * 2
      tilt.ty = (e.clientY / window.innerHeight - 0.5) * 2
      request()
    }
    const onLeave = () => {
      tilt.tx = 0
      tilt.ty = 0
      request()
    }

    const observer = new ResizeObserver(remeasure)
    observer.observe(document.body)
    window.addEventListener('resize', remeasure)
    window.addEventListener('load', remeasure)
    window.addEventListener('scroll', request, { passive: true })
    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    remeasure()

    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      window.removeEventListener('resize', remeasure)
      window.removeEventListener('load', remeasure)
      window.removeEventListener('scroll', request)
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  // Systems toggle: spin the figure to the other pose if it is resting in that section
  useEffect(() => {
    const previous = sysRef.current
    if (previous === system) return
    sysRef.current = system
    if (owner.current === 1) flip.current = { from: SYSTEM_POSE[previous], start: performance.now() }
    schedule.current()
  }, [system])

  return (
    <div ref={root} aria-hidden="true" className="pointer-events-none fixed inset-0 z-20 overflow-hidden" style={{ visibility: 'hidden' }}>
      <div ref={mover} className="absolute left-0 top-0 origin-top-left will-change-transform">
        <div
          ref={shadow}
          className="absolute inset-x-[16%] -bottom-[0.5%] h-[4%] rounded-[50%] bg-[radial-gradient(closest-side,rgb(0_0_0/0.3),transparent)] blur-[6px]"
        />
        <div ref={tilter} className="relative size-full">
          <div className="size-full animate-float">
            {SHOWN.map((name) => (
              <img
                key={name}
                ref={(el) => {
                  imgs.current[name] = el
                }}
                src={POSES[name].src}
                alt=""
                width="1024"
                height="1536"
                decoding="async"
                className="absolute inset-0 size-full object-contain"
                style={{ opacity: 0 }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}