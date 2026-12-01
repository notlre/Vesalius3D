import { useEffect, useId, useRef, useState } from 'react'
import { useAuth } from '../../context/useAuth'
import { CloseIcon } from '../ui/Icons'
import Wordmark from '../ui/Wordmark'
import './auth.css'

export default function AuthModal() {
  const {
    authModalOpen,
    authModalReason,
    authModalMode,
    closeAuthModal,
    signIn,
    signUp,
    configured,
  } = useAuth()
  const dialogRef = useRef(null)
  const emailRef = useRef(null)
  const returnFocusRef = useRef(null)
  const [mode, setMode] = useState('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const id = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (authModalOpen && !dialog.open) {
      returnFocusRef.current = document.activeElement
      setMode(authModalMode || 'signin')
      setError('')
      setNotice('')
      setPassword('')
      dialog.showModal()
      requestAnimationFrame(() => emailRef.current?.focus({ preventScroll: true }))
    } else if (!authModalOpen && dialog.open) {
      dialog.close()
      if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus({ preventScroll: true })
    }
  }, [authModalOpen, authModalMode])

  const switchMode = (next) => {
    setMode(next)
    setError('')
    setNotice('')
    emailRef.current?.focus({ preventScroll: true })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (submitting) return
    setError('')
    setNotice('')

    const cleanEmail = email.trim()
    if (!cleanEmail || !password) {
      setError('Enter your email and password.')
      return
    }
    if (mode === 'signup' && password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'signin') {
        const result = await signIn(cleanEmail, password)
        if (result.error) setError(result.error)
      } else {
        const result = await signUp(cleanEmail, password)
        if (result.error) setError(result.error)
        else if (result.needsConfirmation) {
          setNotice('Check your email to confirm your account, then sign in.')
          setMode('signin')
          setPassword('')
        }
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      id="vesalius-auth-dialog"
      className="auth-dialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={authModalReason ? `${id}-reason` : undefined}
      onCancel={(event) => {
        event.preventDefault()
        if (!submitting) closeAuthModal()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) closeAuthModal()
      }}
    >
      <div className="auth-surface">
        <header className="auth-header">
          <div className="auth-brand">
            <Wordmark />
          </div>
          <button
            type="button"
            className="auth-close"
            aria-label="Close sign in dialog"
            disabled={submitting}
            onClick={closeAuthModal}
          >
            <CloseIcon size={18} />
          </button>
        </header>

        <h2 id={`${id}-title`} className="auth-title">
          {mode === 'signin' ? 'Sign in to study' : 'Create your account'}
        </h2>
        <p id={`${id}-reason`} className="auth-subtitle">
          {authModalReason || 'Sync your notes, track Learn scores, and ask Vesalius.'}
        </p>

        <div className="auth-tabs" role="tablist" aria-label="Account action">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            className="auth-tab"
            onClick={() => switchMode('signin')}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className="auth-tab"
            onClick={() => switchMode('signup')}
          >
            Create account
          </button>
        </div>

        {!configured && (
          <p className="auth-alert" role="alert">
            Supabase authentication is not configured for this environment.
          </p>
        )}
        {error && <p className="auth-alert" role="alert">{error}</p>}
        {notice && <p className="auth-notice" role="status">{notice}</p>}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="auth-field">
            <label htmlFor={`${id}-email`}>Email</label>
            <input
              ref={emailRef}
              id={`${id}-email`}
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              placeholder="you@example.com"
              required
              disabled={submitting || !configured}
            />
          </div>

          <div className="auth-field">
            <label htmlFor={`${id}-password`}>Password</label>
            <input
              id={`${id}-password`}
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
              minLength={mode === 'signup' ? 6 : undefined}
              required
              disabled={submitting || !configured}
            />
          </div>

          <button type="submit" className="auth-submit" disabled={submitting || !configured}>
            {submitting
              ? (mode === 'signin' ? 'Signing in…' : 'Creating account…')
              : (mode === 'signin' ? 'Sign in' : 'Create account')}
          </button>
        </form>
      </div>
    </dialog>
  )
}
