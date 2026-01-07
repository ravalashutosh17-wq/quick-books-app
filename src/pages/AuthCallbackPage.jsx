import { useEffect, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import Loader from '../components/Loader'
import ErrorBanner from '../components/ErrorBanner'

function parseCallback(search) {
  const params = new URLSearchParams(search)
  return {
    accessToken: params.get('access_token') || '',
    refreshToken: params.get('refresh_token') || '',
    expiresIn: params.get('expires_in') || '',
    realmId: params.get('realmId') || '',
  }
}

export default function AuthCallbackPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { setTokens } = useAuth()

  const parsed = useMemo(() => parseCallback(location.search), [location.search])

  useEffect(() => {
    if (!parsed.accessToken || !parsed.refreshToken || !parsed.realmId) return
    setTokens(parsed)
    navigate('/', { replace: true })
  }, [navigate, parsed, setTokens])

  const error =
    !parsed.accessToken || !parsed.refreshToken || !parsed.realmId
      ? 'Missing tokens from QuickBooks callback.'
      : ''

  return (
    <div className="qb-container">
      <div className="qb-card">
        <h1 style={{ marginTop: 0, fontSize: 22 }}>Completing sign-in…</h1>
        <ErrorBanner message={error} />
        <Loader label="Processing OAuth callback" />
      </div>
    </div>
  )
}

