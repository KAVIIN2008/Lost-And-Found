export class AuthApiError extends Error {
  constructor(message, status, errors = []) {
    super(message)
    this.name = 'AuthApiError'
    this.status = status
    this.errors = errors
  }
}

export async function authRequest(path, { method = 'GET', body, csrfToken } = {}) {
  const headers = new Headers()
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  if (csrfToken) headers.set('X-CSRF-Token', csrfToken)

  const response = await fetch(`/api/auth${path}`, {
    method,
    headers,
    credentials: 'include',
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })

  const result = await response.json()
  if (!response.ok) {
    throw new AuthApiError(
      result.message || 'The authentication request failed.',
      response.status,
      result.errors || [],
    )
  }

  return result
}
