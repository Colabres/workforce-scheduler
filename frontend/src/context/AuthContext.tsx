
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react'

import type { ReactNode } from 'react'
import type { User, LoginCredentials } from '@/types/auth'

import { api, ApiError } from '@/lib/api'

interface AuthContextValue {
  user: User | null
  loading: boolean
  error: boolean
  login: (credentials: LoginCredentials) => Promise<void>
  logout: () => Promise<void>
  refreshSession: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(
  undefined,
)

export function AuthProvider({
  children,
}: {
  children: ReactNode
}) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  async function refreshSession() {
    setLoading(true)
    setError(false)

    try {
      const currentUser = await api<User>('/auth/me')
      setUser(currentUser)
    } catch (err) {
      setUser(null)

      if (!(err instanceof ApiError && err.status === 401)) {
        setError(true)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refreshSession()
  }, [])

  async function login(credentials: LoginCredentials) {
    const currentUser = await api<User>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    })

    setUser(currentUser)
    setError(false)
  }

  async function logout() {
    await api('/auth/logout', {
      method: 'POST',
    })

    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        login,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }

  return context
}
