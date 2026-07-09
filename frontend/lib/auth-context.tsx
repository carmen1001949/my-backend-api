"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import type { Session } from "@supabase/supabase-js"
import { supabase } from "./supabase"
import { syncProfile, fetchMe } from "./api"
import type { UserProfile } from "./consultation-data"
import { disconnectSocket } from "./socket"

type AuthContextValue = {
  session: Session | null
  profile: UserProfile | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, name: string, role: UserProfile["role"]) => Promise<void>
  signOut: () => Promise<void>
  getAccessToken: () => Promise<string | null>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)

  const loadProfile = useCallback(async (accessToken: string) => {
    const { user } = await fetchMe(accessToken)
    setProfile(user)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      if (data.session?.access_token) {
        loadProfile(data.session.access_token).finally(() => setLoading(false))
      } else {
        setLoading(false)
      }
    })

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      setSession(nextSession)
      if (nextSession?.access_token) {
        await loadProfile(nextSession.access_token)
      } else {
        setProfile(null)
        disconnectSocket()
      }
    })

    return () => sub.subscription.unsubscribe()
  }, [loadProfile])

  const getAccessToken = useCallback(async () => {
    const { data } = await supabase.auth.getSession()
    return data.session?.access_token ?? null
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }, [])

  const signUp = useCallback(
    async (email: string, password: string, name: string, role: UserProfile["role"]) => {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name, role } },
      })
      if (error) throw error
      if (data.session?.access_token) {
        await syncProfile(data.session.access_token, { name, role })
      }
    },
    []
  )

  const signOut = useCallback(async () => {
    disconnectSocket()
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  }, [])

  const refreshProfile = useCallback(async () => {
    const token = await getAccessToken()
    if (token) await loadProfile(token)
  }, [getAccessToken, loadProfile])

  const value = useMemo(
    () => ({
      session,
      profile,
      loading,
      signIn,
      signUp,
      signOut,
      getAccessToken,
      refreshProfile,
    }),
    [session, profile, loading, signIn, signUp, signOut, getAccessToken, refreshProfile]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within AuthProvider")
  return ctx
}
