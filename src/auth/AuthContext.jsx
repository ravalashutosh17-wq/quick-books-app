import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import { clearAuth, loadAuth, saveAuth } from '../utils/storage'

const AuthContext = createContext(null)

const EXPIRY_SKEW_MS = 60_000

function getExpiresAt(expiresInSeconds) {
  const seconds = Number(expiresInSeconds || 0)
  if (!Number.isFinite(seconds) || seconds <= 0) return 0
  return Date.now() + seconds * 1000
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => {
    const stored = loadAuth()
    return (
      stored || {
        accessToken: '',
        refreshToken: '',
        expiresAt: 0,
        realmId: '',
      }
    )
  })

  const refreshPromiseRef = useRef(null)

  useEffect(() => {
    saveAuth(auth)
  }, [auth])

  const isAuthenticated = Boolean(auth.accessToken && auth.refreshToken && auth.realmId)

  const logout = useCallback(() => {
    setAuth({
      accessToken: '',
      refreshToken: '',
      expiresAt: 0,
      realmId: '',
    })
    clearAuth()
  }, [])

  const setTokens = useCallback(({ accessToken, refreshToken, expiresIn, realmId }) => {
    setAuth({
      accessToken: accessToken || '',
      refreshToken: refreshToken || '',
      expiresAt: getExpiresAt(expiresIn),
      realmId: realmId || '',
    })
  }, [])

  const refreshAccessToken = useCallback(async () => {
    if (!auth.refreshToken) throw new Error('Missing refresh token')

    if (refreshPromiseRef.current) return refreshPromiseRef.current

    refreshPromiseRef.current = (async () => {
      try {
        const res = await axios.post('/api/auth/qbo/refresh', {
          refresh_token: auth.refreshToken,
        })

        const nextAccessToken = res.data?.access_token || ''
        const nextRefreshToken = res.data?.refresh_token || auth.refreshToken
        const nextExpiresAt = getExpiresAt(res.data?.expires_in)

        if (!nextAccessToken) {
          throw new Error('Token refresh did not return an access token')
        }

        setAuth((prev) => ({
          ...prev,
          accessToken: nextAccessToken,
          refreshToken: nextRefreshToken,
          expiresAt: nextExpiresAt,
        }))

        return nextAccessToken
      } catch (err) {
        logout()
        throw err
      } finally {
        refreshPromiseRef.current = null
      }
    })()

    return refreshPromiseRef.current
  }, [auth.refreshToken, logout])

  const getValidAccessToken = useCallback(async () => {
    if (!auth.accessToken) throw new Error('Not authenticated')

    const isExpiring = !auth.expiresAt || Date.now() >= auth.expiresAt - EXPIRY_SKEW_MS
    if (!isExpiring) return auth.accessToken

    return refreshAccessToken()
  }, [auth.accessToken, auth.expiresAt, refreshAccessToken])

  const value = useMemo(
    () => ({
      auth,
      isAuthenticated,
      logout,
      setTokens,
      getValidAccessToken,
    }),
    [auth, getValidAccessToken, isAuthenticated, logout, setTokens],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export { AuthContext }

