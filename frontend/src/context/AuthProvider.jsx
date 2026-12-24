import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthContext } from './authContext'
import {
  getApiErrorMessage,
  getProfile,
  login as loginRequest,
  logout as logoutRequest,
  signup as signupRequest,
  updateProfile,
} from '../services/api'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getProfile()
      .then((response) => {
        if (active) setUser(response.data.data.user)
      })
      .catch((requestError) => {
        if (!active) return
        if (requestError.response?.status !== 401) {
          setError(getApiErrorMessage(requestError))
        }
      })
      .finally(() => {
        if (active) setReady(true)
      })
    return () => {
      active = false
    }
  }, [])

  const authenticate = useCallback(async (request, input) => {
    setError('')
    try {
      const response = await request(input)
      setUser(response.data.data.user)
      return response.data.data.user
    } catch (requestError) {
      const message = getApiErrorMessage(requestError)
      setError(message)
      throw new Error(message, { cause: requestError })
    }
  }, [])

  const login = useCallback(
    (input) => authenticate(loginRequest, input),
    [authenticate],
  )
  const signup = useCallback(
    (input) => authenticate(signupRequest, input),
    [authenticate],
  )

  const logout = useCallback(async () => {
    setError('')
    try {
      await logoutRequest()
      setUser(null)
    } catch (requestError) {
      const message = getApiErrorMessage(requestError)
      setError(message)
      throw new Error(message, { cause: requestError })
    }
  }, [])

  const saveProfile = useCallback(async (input) => {
    setError('')
    try {
      const response = await updateProfile(input)
      setUser(response.data.data.user)
      return response.data.data.user
    } catch (requestError) {
      const message = getApiErrorMessage(requestError)
      setError(message)
      throw new Error(message, { cause: requestError })
    }
  }, [])

  const value = useMemo(
    () => ({ user, ready, error, login, signup, logout, saveProfile }),
    [user, ready, error, login, signup, logout, saveProfile],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
