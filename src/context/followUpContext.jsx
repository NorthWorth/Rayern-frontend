import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

import { useAuth } from './authContext.jsx'
import api from '../api/apiClient.js'

const FollowUpContext = createContext(null)

export function FollowUpProvider({ children }) {
  const { isAuthenticated } = useAuth()

  const fetchSequence = useRef(0)

  const [followUps, setFollowUps] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  const fetchFollowUps = useCallback(async (filter = '') => {
    const requestId = ++fetchSequence.current
    if (!isAuthenticated) {
      setFollowUps([])
      return
    }
    setIsLoading(true)
    setError('')
    try {
      const endpoint = filter ? `/follow-ups?${filter}` : '/follow-ups'
      const data = await api.get(endpoint)
      if (requestId !== fetchSequence.current) return
      setFollowUps(data.followUps || [])
    } catch (requestError) {
      if (requestId !== fetchSequence.current) return
      setError(requestError.message || 'Unable to load follow-ups.')
    } finally {
      if (requestId === fetchSequence.current) setIsLoading(false)
    }
  }, [isAuthenticated])

  // eslint-disable-next-line react-hooks/set-state-in-effect -- mirrors provider data into local UI state; existing behaviour
  useEffect(() => { fetchFollowUps() }, [fetchFollowUps])

  const addFollowUp = useCallback(async (data) => {
    setError('')
    const res = await api.post('/follow-ups', data)
    const item = res.followUp
    setFollowUps((current) => [item, ...current])
    return item
  }, [])

  const updateFollowUp = useCallback(async (id, updates) => {
    setError('')
    const res = await api.patch(`/follow-ups/${id}`, updates)
    const item = res.followUp
    setFollowUps((current) => current.map((f) => (f._id === id || f.id === id) ? item : f))
    return item
  }, [])

  const deleteFollowUp = useCallback(async (id) => {
    setError('')
    await api.delete(`/follow-ups/${id}`)
    setFollowUps((current) => current.filter((f) => f._id !== id && f.id !== id))
  }, [])

  const completeFollowUp = useCallback(async (id) => {
    const res = await api.post(`/follow-ups/${id}/complete`)
    const item = res.followUp
    setFollowUps((current) => current.map((f) => (f._id === id || f.id === id) ? item : f))
    return item
  }, [])

  const reopenFollowUp = useCallback(async (id) => {
    const res = await api.post(`/follow-ups/${id}/reopen`)
    const item = res.followUp
    setFollowUps((current) => current.map((f) => (f._id === id || f.id === id) ? item : f))
    return item
  }, [])

  const cancelFollowUp = useCallback(async (id) => {
    const res = await api.post(`/follow-ups/${id}/cancel`)
    const item = res.followUp
    setFollowUps((current) => current.map((f) => (f._id === id || f.id === id) ? item : f))
    return item
  }, [])

  const rescheduleFollowUp = useCallback(async (id, dueAt) => {
    const res = await api.post(`/follow-ups/${id}/reschedule`, { dueAt })
    const item = res.followUp
    setFollowUps((current) => current.map((f) => (f._id === id || f.id === id) ? item : f))
    return item
  }, [])

  const clearError = () => setError('')

  const value = {
    followUps,
    isLoading,
    error,
    fetchFollowUps,
    addFollowUp,
    updateFollowUp,
    deleteFollowUp,
    completeFollowUp,
    reopenFollowUp,
    cancelFollowUp,
    rescheduleFollowUp,
    clearError,
  }

  return (
    <FollowUpContext.Provider value={value}>
      {children}
    </FollowUpContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components -- hooks live beside their provider by project convention
export function useFollowUps() {
  const context = useContext(FollowUpContext)
  if (!context) throw new Error('useFollowUps must be used inside FollowUpProvider')
  return context
}