import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase, supabaseConfigured } from '../lib/supabase'
import { AuthContext } from './useAuth'

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(supabaseConfigured)
  const [modal, setModal] = useState({ open: false, reason: '', mode: 'signin' })
  const pendingActionRef = useRef(null)

  useEffect(() => {
    if (!supabase) return undefined
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session ?? null)
      setLoading(false)
    }).catch(() => {
      if (active) setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null)
      setLoading(false)
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const openAuthModal = useCallback(({ reason = '', mode = 'signin', onSuccess = null } = {}) => {
    pendingActionRef.current = onSuccess
    setModal({ open: true, reason, mode })
  }, [])

  const closeAuthModal = useCallback(() => {
    pendingActionRef.current = null
    setModal((current) => ({ ...current, open: false }))
  }, [])

  const completeAuth = useCallback((nextSession) => {
    setSession(nextSession)
    const action = pendingActionRef.current
    pendingActionRef.current = null
    setModal((current) => ({ ...current, open: false }))
    if (action) queueMicrotask(() => { void action() })
  }, [])

  const signIn = useCallback(async (email, password) => {
    if (!supabase) return { error: 'Authentication is not configured yet.' }
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) return { error: error.message }
    if (data.session) completeAuth(data.session)
    return { error: null }
  }, [completeAuth])

  const signUp = useCallback(async (email, password, username = '') => {
    if (!supabase) return { error: 'Authentication is not configured yet.' }
    const cleanUsername = username.trim()
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: cleanUsername ? { data: { username: cleanUsername } } : undefined,
    })
    if (error) return { error: error.message }
    if (data.session) {
      completeAuth(data.session)
      return { error: null, needsConfirmation: false }
    }
    return { error: null, needsConfirmation: true }
  }, [completeAuth])

  const signOut = useCallback(async () => {
    pendingActionRef.current = null
    if (!supabase) return { error: null }
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) return { error: error.message }
    setSession(null)
    return { error: null }
  }, [])

  const value = useMemo(() => ({
    user: session?.user ?? null,
    session,
    loading,
    configured: supabaseConfigured,
    authModalOpen: modal.open,
    authModalReason: modal.reason,
    authModalMode: modal.mode,
    openAuthModal,
    closeAuthModal,
    signIn,
    signUp,
    signOut,
  }), [session, loading, modal, openAuthModal, closeAuthModal, signIn, signUp, signOut])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
