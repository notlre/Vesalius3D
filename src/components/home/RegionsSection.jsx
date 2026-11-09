import { useState } from 'react'
import Button from '../ui/Button'
import Reveal from '../ui/Reveal'
import { POSES } from '../../config/figures'
import { LANDING_REGIONS } from '../../data/landingRegions'

// Traced against the back-view artwork. The crop ends at the top of the thighs.
const OUTLINES = {
  'head-and-neck': 'M450 65Q458 17 512 16Q568 19 577 77L578 128Q572 153 558 161L566 204Q540 223 512 239Q483 219 454 204L466 161Q441 148 444 100Z',
  'chest-and-upper-back': 'M454 222Q510 247 566 222L655 269Q620 308 655 373Q646 435 607 495Q557 530 512 529Q457 524 414 496Q379 443 367 374Q399 311 369 271Z',
  'abdomen-and-lower-back': 'M414 493Q512 545 608 493L620 590Q650 628 650 707Q623 768 554 786L512 751L468 786Q402 775 374 707Q372 642 399 594Z',
  'arm-and-hand': 'M357 263Q408 268 394 305L364 360Q370 433 337 505Q324 566 298 627L233 724L223 809L153 831L126 802L176 733L216 623Q229 552 273 501Q285 412 293 343Q296 293 357 263Z M667 263Q723 290 733 347L751 500Q792 550 808 624L849 734L899 802L872 831L800 810L790 724L727 626Q700 572 687 505Q655 433 660 360L631 307Q619 272 667 263Z',
  'leg-and-foot': 'M374 733Q408 799 494 784L500 840H361Z M650 733Q616 799 530 784L524 840H663Z',
}

export default function RegionsSection() {
  const [selected, setSelected] = useState(null)
  const [hovered, setHovered] = useState(null)
  const [focused, setFocused] = useState(null)
  const active = hovered ?? focused ?? selected
  const region = LANDING_REGIONS.find(({ id }) => id === selected)

  function preview(event, id) {
    if (event.pointerType !== 'touch') setHovered(id)
  }

  function select(id) {
    setSelected((current) => current === id ? null : id)
    setHovered(null)
  }

  return (
    <section aria-labelledby="regions-title" className="landing-section landing-regions">
      <Reveal once distance={14}>
        <p className="landing-kicker">Explore by region</p>
        <h2 id="regions-title" className="landing-title">Navigate the <em>human body</em></h2>
        <p className="landing-copy">Select a region on the figure or choose its label.</p>
      </Reveal>
      <Reveal once distance={18} className="landing-region-stage">
        <div className="landing-art landing-region-art">
          <svg viewBox="0 0 1024 840" role="img" aria-label={POSES.back.alt} className="block w-full">
            <image href={POSES.back.src} width="1024" height="1536" />
            {LANDING_REGIONS.map(({ id }) => (
              <path
                key={id}
                d={OUTLINES[id]}
                className="landing-region-outline"
                data-active={id === active}
                onPointerEnter={(event) => preview(event, id)}
                onPointerLeave={() => setHovered(null)}
                onClick={() => select(id)}
              />
            ))}
          </svg>
        </div>
        <ul className="landing-region-labels" aria-label="Body regions">
          {LANDING_REGIONS.map(({ id, label }) => (
            <li key={id}>
              <button
                type="button" aria-pressed={id === selected} data-active={id === active}
                onPointerEnter={(event) => preview(event, id)}
                onPointerLeave={() => setHovered(null)}
                onFocus={(event) => { if (event.currentTarget.matches(':focus-visible')) setFocused(id) }}
                onBlur={() => setFocused(null)}
                onClick={() => select(id)}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
      </Reveal>
      <div className="landing-region-action">
        <Button
          to={region ? `/explore?system=muscular&region=${region.id}` : '/explore'}
          className="landing-action"
        >
          {region ? `Explore ${region.label}` : 'Open the 3D viewer'}
        </Button>
      </div>
    </section>
  )
}
