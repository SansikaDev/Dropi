import { useCallback, useEffect, useState } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { syncAll } from '../lib/sync'
import type { Plan, Profile } from '../types'

interface AuthState {
  session: Session | null
  user: User | null
  profile: Profile | null
  loading: boolean
  configured: boolean
}

export function useAuth() {
  const [state, setState] = useState<AuthState>({
    session: null,
    user: null,
    profile: null,
    loading: true,
    configured: isSupabaseConfigured,
  })

  const loadProfile = useCallback(async (user: User) => {
    const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
    if (data) {
      setState((s) => ({ ...s, profile: data as Profile }))
      return
    }
    // Trigger may not have run yet — upsert a profile
    const profile: Profile = {
      id: user.id,
      email: user.email ?? null,
      plan: 'trial' as Plan,
      created_at: new Date().toISOString(),
    }
    await supabase.from('profiles').upsert(profile)
    setState((s) => ({ ...s, profile }))
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setState((s) => ({ ...s, loading: false }))
      return
    }

    let mounted = true

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return
      const session = data.session
      setState((s) => ({
        ...s,
        session,
        user: session?.user ?? null,
        loading: false,
      }))
      if (session?.user) {
        void loadProfile(session.user)
        void syncAll(session.user.id)
      }
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setState((s) => ({
        ...s,
        session,
        user: session?.user ?? null,
        loading: false,
      }))
      if (session?.user) {
        void loadProfile(session.user)
        void syncAll(session.user.id)
      } else {
        setState((s) => ({ ...s, profile: null }))
      }
    })

    return () => {
      mounted = false
      sub.subscription.unsubscribe()
    }
  }, [loadProfile])

  const signUp = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({ email, password })
    if (error) throw error
    return data
  }

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    return data
  }

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  }

  return {
    ...state,
    signUp,
    signIn,
    signOut,
  }
}
