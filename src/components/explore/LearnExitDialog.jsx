import { useEffect, useRef } from 'react'

export default function LearnExitDialog({ open, onContinue, onLeave }) {
  const dialogRef = useRef(null)
  const continueRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      continueRef.current?.focus()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      className="learn-exit-dialog"
      aria-labelledby="learn-exit-title"
      aria-describedby="learn-exit-description"
      onCancel={(event) => {
        event.preventDefault()
        onContinue()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onContinue()
      }}
    >
      <div className="learn-exit-surface">
        <p className="learn-exit-eyebrow">Learn session in progress</p>
        <h2 id="learn-exit-title">Leave this test?</h2>
        <p id="learn-exit-description">Finish or leave the current test before opening another section. Leaving now discards the unfinished score.</p>
        <div className="learn-exit-actions">
          <button type="button" className="learn-exit-leave" onClick={onLeave}>Leave test</button>
          <button ref={continueRef} type="button" className="learn-exit-continue" onClick={onContinue}>Continue learning</button>
        </div>
      </div>
    </dialog>
  )
}
