import SystemToggle from '../ui/SystemToggle'
import { useId, useState } from 'react'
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

const SKELETAL_OUTLINES = {
  'head-and-neck': 'M434 85Q429 10 502 5Q575 5 575 85L571 123L555 144L552 175L534 192L538 231L563 251L446 251L470 231L474 192L454 176L449 144L436 122Z',
  'chest-and-upper-back': 'M343 258Q417 262 456 244L552 244Q600 264 673 258L655 304L639 374L636 463L621 522L611 554L565 527L536 509L473 509L445 529L392 555L374 522L363 463L363 379L351 321Z',
  'abdomen-and-lower-back': 'M468 510L537 510L546 591Q603 566 629 603L631 634L610 688L607 721L576 751L555 779L518 770L502 748L480 772L446 779L419 748L391 716L395 683L376 623Q369 579 416 587L460 601Z',
  'arm-and-hand': 'M308 283Q335 264 351 298L337 335L315 427L294 495L313 532L303 558L269 623L224 731L226 778L207 838H145L149 797L123 804L135 771L178 729L206 640L242 553L245 519L273 472L298 361Z M665 295Q688 264 708 291L720 363L745 475L774 520L775 553L818 645L845 728L886 771L897 805L873 797L879 838H810L794 778L799 731L749 621L716 558L711 533L731 494L709 426L686 334Z',
  'leg-and-foot': 'M357 704Q377 693 402 716L399 757L394 788L404 840H368L360 785L347 741Z M605 718Q630 702 649 722L654 757L637 792L633 840H598L606 790L600 755Z',
}

const MODELS = [
  { id: 'muscular', pose: POSES.back, outlines: OUTLINES },
  { id: 'skeletal', pose: POSES.skeleton, outlines: SKELETAL_OUTLINES },
]

// Coordinates are relative to the shared stage; the artwork occupies its center 54%.
const CALLOUTS = [
  { line: 'M27 13 C37 12 43 20 48.5 24', point: [48.5, 24] },
  { line: 'M27 37 C35 36 42 34 48 43', point: [48, 43] },
  { line: 'M27 63 C35 62 43 59 50 72', point: [50, 72] },
  { line: 'M73 32 C66 30 63 37 58.7 47', point: [58.7, 47] },
  { line: 'M73 70 C65 67 60 76 56 92', point: [56, 92] },
]

export default function RegionsSection() {
  const uid = useId()
  const [system, setSystem] = useState('muscular')
  const [selected, setSelected] = useState(null)

  return (
    <section aria-labelledby="regions-title" className="landing-section landing-regions">
      <Reveal className="landing-sequence">
        <p className="landing-kicker">Explore by region</p>
        <h2 id="regions-title" className="landing-title">Navigate the <em>human body</em></h2>
        <p className="landing-copy">Choose a label to highlight its region on the figure.</p>
      </Reveal>
      <Reveal distance={18} style={{ "--reveal-duration": "var(--duration-model)" }} className="landing-region-stage">
        <div className="landing-art landing-region-art">
          {MODELS.map(({ id: modelId, pose, outlines }) => {
            const imageId = `${uid}-${modelId}`
            return (
              <svg
                key={modelId}
                viewBox="0 0 1024 840"
                role="img"
                aria-label={pose.alt}
                aria-hidden={modelId !== system}
                data-system={modelId}
                className="landing-region-model landing-model-slide"
              >
                <defs>
                  <image id={imageId} href={pose.src} width="1024" height="1536" />
                  {LANDING_REGIONS.map(({ id }) => (
                    <clipPath key={id} id={`${imageId}-${id}`}><path d={outlines[id]} /></clipPath>
                  ))}
                </defs>
                <use href={`#${imageId}`} className="landing-region-base" data-dimmed={selected !== null} />
                {LANDING_REGIONS.map(({ id }) => (
                  <g key={id} className="landing-region-highlight" data-active={id === selected}>
                    <use href={`#${imageId}`} clipPath={`url(#${imageId}-${id})`} />
                    <path d={outlines[id]} className="landing-region-outline" />
                  </g>
                ))}
              </svg>
            )
          })}
        </div>
        <svg key={system} className="landing-region-connectors" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {LANDING_REGIONS.map(({ id }, index) => {
            const { line, point } = CALLOUTS[index]
            return (
              <g key={id} data-active={id === selected} style={{ '--callout-index': index }}>
                <path d={line} pathLength={1} />
                <circle cx={point[0]} cy={point[1]} r=".38" />
              </g>
            )
          })}
        </svg>
        <ul className="landing-region-labels" aria-label="Body regions">
          {LANDING_REGIONS.map(({ id, label }) => (
            <li key={id}>
              <button
                type="button"
                aria-pressed={id === selected}
                onClick={() => setSelected((current) => current === id ? null : id)}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
      </Reveal>
      <SystemToggle system={system} onChange={setSystem} className="mt-5" />
    </section>
  )
}
