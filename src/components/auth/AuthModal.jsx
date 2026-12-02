import { useEffect, useId, useRef, useState } from 'react'
import { useAuth } from '../../context/useAuth'
import { CloseIcon, EyeIcon, EyeOffIcon } from '../ui/Icons'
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
  const usernameRef = useRef(null)
  const emailRef = useRef(null)
  const returnFocusRef = useRef(null)
  const [mode, setMode] = useState('signin')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const id = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (authModalOpen && !dialog.open) {
      returnFocusRef.current = document.activeElement
      const nextMode = authModalMode || 'signin'
      setMode(nextMode)
      setError('')
      setNotice('')
      setPassword('')
      setShowPassword(false)
      dialog.showModal()
      requestAnimationFrame(() => {
        const target = nextMode === 'signup' ? usernameRef.current : emailRef.current
        target?.focus({ preventScroll: true })
      })
    } else if (!authModalOpen && dialog.open) {
      setShowPassword(false)
      dialog.close()
      if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus({ preventScroll: true })
    }
  }, [authModalOpen, authModalMode])

  const switchMode = (next) => {
    setMode(next)
    setShowPassword(false)
    setError('')
    setNotice('')
    requestAnimationFrame(() => {
      const target = next === 'signup' ? usernameRef.current : emailRef.current
      target?.focus({ preventScroll: true })
    })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (submitting) return
    setError('')
    setNotice('')

    const cleanUsername = username.trim()
    const cleanEmail = email.trim()
    if (mode === 'signup' && (!cleanUsername || !cleanEmail || !password)) {
      setError('Enter your username, email, and password.')
      return
    }
    if (mode === 'signin' && (!cleanEmail || !password)) {
      setError('Enter your email and password.')
      return
    }
    if (mode === 'signup' && password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    setShowPassword(false)
    setSubmitting(true)
    try {
      if (mode === 'signin') {
        const result = await signIn(cleanEmail, password)
        if (result.error) setError(result.error)
      } else {
        const result = await signUp(cleanEmail, password, cleanUsername)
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

        <h2 key={mode} id={`${id}-title`} className="auth-title">
          {mode === 'signin' ? 'Sign in to study' : 'Create your account'}
        </h2>
        <p id={`${id}-reason`} className="auth-subtitle">
          {authModalReason || 'Sync your notes, track Learn scores, and ask Vesalius.'}
        </p>

        <div className="auth-tabs" data-mode={mode} role="tablist" aria-label="Account action">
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
          <div
            className="auth-field-collapse"
            data-open={mode === 'signup'}
            aria-hidden={mode !== 'signup'}
            inert={mode !== 'signup'}
          >
            <div className="auth-field-collapse-inner">
              <div className="auth-field">
                <label htmlFor={`${id}-username`}>Username</label>
                <input
                  ref={usernameRef}
                  id={`${id}-username`}
                  type="text"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="username"
                  placeholder="Your username"
                  maxLength={40}
                  required={mode === 'signup'}
                  disabled={submitting || !configured}
                />
              </div>
            </div>
          </div>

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
            <div className="auth-password-wrap">
              <input
                id={`${id}-password`}
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
                minLength={mode === 'signup' ? 6 : undefined}
                required
                disabled={submitting || !configured}
              />
              <button
                type="button"
                className="auth-password-toggle"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                aria-controls={`${id}-password`}
                disabled={submitting || !configured}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
              </button>
            </div>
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
