import { Link } from 'react-router'
import { ArrowRightIcon } from './Icons'

// Sizes follow the Figma buttons (nav pill and the larger section pills).
const SIZES = {
  sm: { box: 'h-9 gap-2.5 pl-5 pr-1.5 text-[11px]', arrow: 'size-6', icon: 13 },
  md: { box: 'h-12 gap-4 pl-6 pr-1.5 text-[13px] app:text-sm', arrow: 'size-9', icon: 18 },
}

/**
 * Black pill with an uppercase label and a white circular arrow.
 * Pass `to` for a page link, or `onClick` for an action.
 */
export default function Button({ to, onClick, size = 'md', className = '', children, ...rest }) {
  const s = SIZES[size]
  const classes = `inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-ink font-sans font-bold uppercase tracking-wide text-bg transition-opacity hover:opacity-85 ${s.box} ${className}`
  const content = (
    <>
      {children}
      <span className={`grid place-items-center rounded-full border border-line bg-white text-black ${s.arrow}`}>
        <ArrowRightIcon size={s.icon} />
      </span>
    </>
  )

  if (to) {
    return (
      <Link to={to} onClick={onClick} className={classes} {...rest}>
        {content}
      </Link>
    )
  }
  return (
    <button type="button" onClick={onClick} className={classes} {...rest}>
      {content}
    </button>
  )
}
