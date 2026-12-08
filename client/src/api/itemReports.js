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

export async function getPublicItemReports({
  type,
  search = '',
  category = '',
  sort = 'newest',
  page = 1,
  limit = 12,
  signal,
}) {
  const query = new URLSearchParams({ type, sort, page: String(page), limit: String(limit) })
  if (search.trim()) query.set('search', search.trim())
  if (category && category !== 'All Items') query.set('category', category)

  const response = await fetch(`/api/items?${query.toString()}`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
    signal,
  })
  const result = await readJson(response)
  if (!Array.isArray(result.data?.reports) || !result.data?.pagination) {
    throw new Error('The item listing response was incomplete. Please try again.')
  }
  return result.data
}

export function getLostItems(options = {}) {
  return getPublicItemReports({ ...options, type: 'LOST' })
}

export function getFoundItems(options = {}) {
  return getPublicItemReports({ ...options, type: 'FOUND' })
}

export function formatPublicReport(report) {
  const reportedAt = report.reportedAt || report.createdAt
  const date = new Date(reportedAt)
  const reportedDate = Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)

  return {
    ...report,
    reportedAt,
    reportedDate,
    image: null,
    imageAlt: 'No item photo was provided',
    identifyingDetails: '',
  }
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

export async function submitItemClaim(itemId) {
  const result = await mutateItem(`/api/items/${encodeURIComponent(itemId)}/claims`, 'POST', {})
  return result.data.report
}

export async function getReceivedClaimRequests() {
  const response = await fetch('/api/items/claims/received', {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })
  const result = await readJson(response)
  return result.data.reports
}

export async function getMyClaimedItems() {
  const response = await fetch('/api/items/claimed/mine', {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })
  const result = await readJson(response)
  return result.data.reports
}

export async function decideItemClaim(itemId, claimId, decision) {
  if (!['approve', 'reject'].includes(decision)) {
    throw new Error('Unsupported claim decision.')
  }
  const result = await mutateItem(
    `/api/items/${encodeURIComponent(itemId)}/claims/${encodeURIComponent(claimId)}/${decision}`,
    'PATCH',
    {},
  )
  return result.data.report
}
