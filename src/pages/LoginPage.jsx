import { useEffect, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Button from '../components/Button'
import ErrorBanner from '../components/ErrorBanner'
import { useAuth } from '../auth/useAuth'

export default function LoginPage() {
  const { isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const errorMessage = useMemo(() => {
    const params = new URLSearchParams(location.search)
    const code = params.get('error')
    if (!code) return ''
    if (code === 'state_mismatch') return 'Login validation failed. Please try again.'
    if (code === 'missing_code') return 'QuickBooks did not return an authorization code.'
    if (code === 'missing_realmId') return 'QuickBooks did not return a company id (realmId).'
    return 'Login failed. Please try again.'
  }, [location.search])

  useEffect(() => {
    if (isAuthenticated) navigate('/', { replace: true })
  }, [isAuthenticated, navigate])

  if (isAuthenticated) return null

  const onLogin = () => {
    window.location.assign('/api/auth/qbo/login')
  }

  return (
    <div className="qb-container">
      <div className="qb-header">
        <div className="qb-title">QuickBooks Integration</div>
      </div>

      <div className="qb-card">
        <h1 style={{ marginTop: 0, fontSize: 22 }}>Login</h1>
        <p className="qb-muted" style={{ marginTop: 0 }}>
          Connect your QuickBooks Online company via OAuth 2.0.
        </p>

        <ErrorBanner message={errorMessage} />

        <div style={{ marginTop: 12, display: 'flex', gap: 10, alignItems: 'center' }}>
          <Button onClick={onLogin}>Login with QuickBooks</Button>
        </div>
      </div>
    </div>
  )
}
