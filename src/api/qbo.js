import axios from 'axios'

export async function fetchCustomers({ accessToken, realmId, updatedSince }) {
  const res = await axios.get('/api/qbo/customers', {
    params: updatedSince ? { updatedSince } : undefined,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'X-Realm-Id': realmId,
    },
  })
  return res.data?.customers || []
}

export async function fetchInvoices({ accessToken, realmId, updatedSince }) {
  const res = await axios.get('/api/qbo/invoices', {
    params: updatedSince ? { updatedSince } : undefined,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'X-Realm-Id': realmId,
    },
  })
  return res.data?.invoices || []
}

