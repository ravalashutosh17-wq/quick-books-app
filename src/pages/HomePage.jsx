import { useCallback, useMemo, useState } from 'react'
import Button from '../components/Button'
import DataTable from '../components/DataTable'
import ErrorBanner from '../components/ErrorBanner'
import Loader from '../components/Loader'
import { fetchCustomers, fetchInvoices } from '../api/qbo'
import { useAuth } from '../auth/useAuth'

function toIsoTimestamp(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toISOString()
}

export default function HomePage() {
  const { auth, getValidAccessToken, logout } = useAuth()

  const [contacts, setContacts] = useState([])
  const [invoices, setInvoices] = useState([])

  const [loadingKey, setLoadingKey] = useState('')
  const [error, setError] = useState('')

  const lastCustomerUpdatedSince = useMemo(() => {
    const times = contacts.map((c) => c.lastUpdatedTime).filter(Boolean).sort()
    return times.length ? times[times.length - 1] : ''
  }, [contacts])

  const lastInvoiceUpdatedSince = useMemo(() => {
    const times = invoices.map((i) => i.lastUpdatedTime).filter(Boolean).sort()
    return times.length ? times[times.length - 1] : ''
  }, [invoices])

  const run = useCallback(
    async (key, fn) => {
      setError('')
      setLoadingKey(key)
      try {
        await fn()
      } catch (e) {
        const msg = e?.response?.data?.error || e?.message || 'Request failed'
        setError(typeof msg === 'string' ? msg : JSON.stringify(msg))
      } finally {
        setLoadingKey('')
      }
    },
    [setError],
  )

  const onFetchContacts = () =>
    run('contacts_full', async () => {
      const accessToken = await getValidAccessToken()
      const data = await fetchCustomers({ accessToken, realmId: auth.realmId })
      setContacts(data)
    })

  const onFullSyncInvoices = () =>
    run('invoices_full', async () => {
      const accessToken = await getValidAccessToken()
      const data = await fetchInvoices({ accessToken, realmId: auth.realmId })
      setInvoices(data)
    })

  const onDeltaCustomers = () =>
    run('contacts_delta', async () => {
      const accessToken = await getValidAccessToken()
      const updatedSince = toIsoTimestamp(lastCustomerUpdatedSince)
      const data = await fetchCustomers({
        accessToken,
        realmId: auth.realmId,
        updatedSince: updatedSince || undefined,
      })
      setContacts(data)
    })

  const onDeltaInvoices = () =>
    run('invoices_delta', async () => {
      const accessToken = await getValidAccessToken()
      const updatedSince = toIsoTimestamp(lastInvoiceUpdatedSince)
      const data = await fetchInvoices({
        accessToken,
        realmId: auth.realmId,
        updatedSince: updatedSince || undefined,
      })
      setInvoices(data)
    })

  const contactsColumns = useMemo(
    () => [
      { key: 'id', label: 'Customer ID' },
      { key: 'displayName', label: 'Display Name' },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
      { key: 'lastUpdatedTime', label: 'Last Updated Time' },
    ],
    [],
  )

  const invoiceColumns = useMemo(
    () => [
      { key: 'id', label: 'Invoice ID' },
      { key: 'customerName', label: 'Customer Name' },
      { key: 'amount', label: 'Amount' },
      { key: 'status', label: 'Status' },
      { key: 'invoiceDate', label: 'Invoice Date' },
      { key: 'lastUpdatedTime', label: 'Last Updated Time' },
    ],
    [],
  )

  const isLoading = Boolean(loadingKey)

  return (
    <div className="qb-container">
      <div className="qb-header">
        <div>
          <div className="qb-title">QuickBooks Home</div>
          <div className="qb-muted">Realm ID: {auth.realmId}</div>
        </div>
        <div className="qb-actions">
          <Button variant="secondary" onClick={logout} disabled={isLoading}>
            Logout
          </Button>
        </div>
      </div>

      <ErrorBanner message={error} />

      <div className="qb-card" style={{ marginTop: 12 }}>
        <div className="qb-actions">
          <Button onClick={onFetchContacts} disabled={isLoading}>
            Fetch QuickBooks Contacts
          </Button>
          <Button onClick={onFullSyncInvoices} disabled={isLoading}>
            Full Sync Invoices
          </Button>
          <Button onClick={onDeltaCustomers} disabled={isLoading}>
            Delta Sync Customers
          </Button>
          <Button onClick={onDeltaInvoices} disabled={isLoading}>
            Delta Sync Invoices
          </Button>
        </div>
        {isLoading ? <div style={{ marginTop: 12 }}><Loader label="Working…" /></div> : null}
      </div>

      <div className="qb-grid" style={{ marginTop: 16 }}>
        <div className="qb-card">
          <h2 style={{ marginTop: 0, fontSize: 16 }}>Contacts</h2>
          <div className="qb-muted" style={{ marginBottom: 10 }}>
            Rows: {contacts.length}
          </div>
          <DataTable columns={contactsColumns} rows={contacts} emptyLabel="No contacts loaded" />
        </div>

        <div className="qb-card">
          <h2 style={{ marginTop: 0, fontSize: 16 }}>Invoices</h2>
          <div className="qb-muted" style={{ marginBottom: 10 }}>
            Rows: {invoices.length}
          </div>
          <DataTable columns={invoiceColumns} rows={invoices} emptyLabel="No invoices loaded" />
        </div>
      </div>
    </div>
  )
}

