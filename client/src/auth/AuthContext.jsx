import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthApiError, authRequest } from './authApi.js'
import { AuthContext } from './authContextValue.js'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let isMounted = true

    authRequest('/me')
      .then(({ data }) => {
        if (isMounted) setUser(data.user)
      })
      .catch((requestError) => {
        if (!isMounted || (requestError instanceof AuthApiError && requestError.status === 401)) return
        if (isMounted) setError(requestError.message)
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [])

  const authenticate = useCallback(async (path, credentials) => {
    setIsSubmitting(true)
    setError('')
    try {
      const { data } = await authRequest('/csrf')
      const result = await authRequest(path, {
        method: 'POST',
        body: credentials,
        csrfToken: data.csrfToken,
      })
      setUser(result.data.user)
      return result.data.user
    } catch (requestError) {
      setError(requestError.message)
      throw requestError
    } finally {
      setIsSubmitting(false)
    }
  }, [])

  const login = useCallback(
    (credentials) => authenticate('/login', credentials),
    [authenticate],
  )

  const register = useCallback(
    (details) => authenticate('/register', details),
    [authenticate],
  )

  const logout = useCallback(async () => {
    setIsSubmitting(true)
    setError('')
    try {
      const { data } = await authRequest('/csrf')
      await authRequest('/logout', {
        method: 'POST',
        body: {},
        csrfToken: data.csrfToken,
      })
      setUser(null)
    } catch (requestError) {
      setError(requestError.message)
      throw requestError
    } finally {
      setIsSubmitting(false)
    }
  }, [])

  const clearError = useCallback(() => setError(''), [])
  const value = useMemo(() => ({
    user,
    isLoading,
    isSubmitting,
    error,
    login,
    register,
    logout,
    clearError,
  }), [user, isLoading, isSubmitting, error, login, register, logout, clearError])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
