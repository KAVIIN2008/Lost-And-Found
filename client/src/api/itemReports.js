async function readJson(response) {
  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(result.message || 'The item request could not be completed.')
    error.status = response.status
    error.errors = result.errors || []
    throw error
  }
  return result
}

async function getCsrfToken() {
  const response = await fetch('/api/auth/csrf', {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })
  const result = await readJson(response)
  return result.data.csrfToken
}

async function mutateItem(path, method, body) {
  const csrfToken = await getCsrfToken()
  const response = await fetch(path, {
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
  })
  return readJson(response)
}

export async function getMyItemReports() {
  const response = await fetch('/api/items/mine', {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })
  const result = await readJson(response)
  return result.data.reports
}

export async function createMyItemReport(details) {
  const result = await mutateItem('/api/items', 'POST', details)
  return result.data.report
}

export async function updateMyItemReportStatus(id, status) {
  const result = await mutateItem(
    `/api/items/${encodeURIComponent(id)}/status`,
    'PATCH',
    { status },
  )
  return result.data.report
}
