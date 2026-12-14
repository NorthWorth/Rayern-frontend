import { Outlet, useLocation } from 'react-router-dom'

import { ClientProvider } from '../../../context/clientContext.jsx'
import { DeliverableProvider } from '../../../context/deliverableContext.jsx'
import { DocumentProvider } from '../../../context/documentContext.jsx'
import { LeadProvider } from '../../../context/leadContext.jsx'
import { MeetingProvider } from '../../../context/meetingContext.jsx'
import { NotificationProvider } from '../../../context/notificationContext.jsx'
import { ProjectProvider } from '../../../context/projectContext.jsx'
import { TaskProvider } from '../../../context/taskContext.jsx'
import { FollowUpProvider } from '../../../context/followUpContext.jsx'
import { TemplateProvider } from '../../../context/templateContext.jsx'

function withProvider(content, Provider) {
  return <Provider>{content}</Provider>
}

export default function RouteDataProviders() {
  const { pathname } = useLocation()
  let content = <Outlet />

  const isDashboard = pathname === '/dashboard'
  const isClients = pathname === '/clients'
  const isClientProfile = pathname.startsWith('/clients/')
  const isLeads = pathname === '/leads' || pathname.startsWith('/leads/')
  const isProjects = pathname === '/projects'
  const isProjectProfile = pathname.startsWith('/projects/')
  const isTasks = pathname === '/tasks'
  const isTaskProfile = pathname.startsWith('/tasks/')
  const isFollowUps = pathname === '/follow-ups'
  const isDocuments = pathname === '/documents'
  const isDeliverables = pathname === '/deliverables'
  const isReview = pathname.startsWith('/review/')
  const isMeetings = pathname === '/meetings'

  // Follow-ups expose optional links to these records, so the same providers
  // (and therefore the same owner-scoped API lists) are mounted here too.
  if (isDashboard || isClients || isClientProfile || isProjects || isProjectProfile || isFollowUps) {
    content = withProvider(content, ClientProvider)
  }

  if (isDashboard || isClientProfile || isProjectProfile || isDeliverables || isReview || isFollowUps) {
    content = withProvider(content, DeliverableProvider)
  }

  if (isDashboard || isProjectProfile || isTasks || isTaskProfile || isFollowUps) {
    content = withProvider(content, TaskProvider)
  }

  if (isFollowUps) {
    content = withProvider(content, FollowUpProvider)
  }

  if (
    isDashboard ||
    isProjects ||
    isProjectProfile ||
    isTasks ||
    isTaskProfile ||
    isDeliverables ||
    isFollowUps
  ) {
    content = withProvider(content, ProjectProvider)
  }

  // Project templates are listed on the projects page and saved from a
  // project profile.
  if (isProjects || isProjectProfile) {
    content = withProvider(content, TemplateProvider)
  }

  if (isLeads || isFollowUps) {
    content = withProvider(content, LeadProvider)
  }

  if (isDocuments) {
    content = withProvider(content, DocumentProvider)
  }

  if (isMeetings) {
    content = withProvider(content, MeetingProvider)
  }

  return withProvider(content, NotificationProvider)
}
