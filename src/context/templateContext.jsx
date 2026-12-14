import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react'

import { useAuth } from './authContext.jsx'
import api from '../api/apiClient.js'

const TemplateContext = createContext(null)

export function TemplateProvider({ children }) {
  const { isAuthenticated } = useAuth()

  const [templates, setTemplates] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  const fetchTemplates = useCallback(async () => {
    if (!isAuthenticated) {
      setTemplates([])
      return
    }

    setIsLoading(true)
    setError('')

    try {
      const data = await api.get('/templates')

      setTemplates(data.templates || [])
    } catch (requestError) {
      setError(
        requestError.message ||
          'Unable to load templates.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [isAuthenticated])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mirrors provider data into local UI state; existing behaviour
    fetchTemplates()
  }, [fetchTemplates])

  const saveTemplate = useCallback(
    async (projectId, name) => {
      setError('')

      const data = await api.post('/templates', {
        project: projectId,
        name,
      })

      setTemplates((current) => [
        data.template,
        ...current,
      ])

      return data.template
    },
    [],
  )

  const deleteTemplate = useCallback(
    async (id) => {
      setError('')

      await api.delete(`/templates/${id}`)

      setTemplates((current) =>
        current.filter(
          (template) =>
            template._id !== id &&
            template.id !== id,
        ),
      )
    },
    [],
  )

  // Creates the project from the template. The project list is owned by
  // ProjectContext, so the caller refreshes it after this returns.
  const createProjectFromTemplate = useCallback(
    async ({ template, client, startDate, name }) => {
      setError('')

      return api.post('/projects/from-template', {
        template,
        client,
        startDate,
        name,
      })
    },
    [],
  )

  const value = {
    templates,
    isLoading,
    error,
    fetchTemplates,
    saveTemplate,
    deleteTemplate,
    createProjectFromTemplate,
  }

  return (
    <TemplateContext.Provider value={value}>
      {children}
    </TemplateContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components -- hooks live beside their provider by project convention
export function useTemplates() {
  const context = useContext(TemplateContext)

  if (!context) {
    throw new Error(
      'useTemplates must be used inside TemplateProvider',
    )
  }

  return context
}
