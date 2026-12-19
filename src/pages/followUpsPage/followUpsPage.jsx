import { useState } from 'react'
import { Plus } from '@phosphor-icons/react'
import PageLayout from '../../components/layout/pageLayout/pageLayout.jsx'
import PageSection from '../../components/ui/pageSection/pageSection.jsx'
import Modal from '../../components/ui/modal/modal.jsx'
import EmptyState from '../../components/ui/emptyState/emptyState.jsx'
import Select from '../../components/forms/select.jsx'
import Toast from '../../components/ui/toast/toast.jsx'
import { useFollowUps } from '../../context/followUpContext.jsx'
import { useClients } from '../../context/clientContext.jsx'
import { useLeads } from '../../context/leadContext.jsx'
import { useProjects } from '../../context/projectContext.jsx'
import { useTasks } from '../../context/taskContext.jsx'
import { useDeliverables } from '../../context/deliverableContext.jsx'
import {
  FOLLOW_UP_RELATION_FIELDS,
  buildFollowUpCreatePayload,
  buildFollowUpUpdatePayload,
  followUpToForm,
  linkedRecords,
  relationOptions,
} from '../../utils/followUpRelations.js'
import styles from './followUpsPage.module.css'

const defaultForm = {
  title: '',
  note: '',
  dueAt: '',
  reminderAt: '',
  client: '',
  lead: '',
  project: '',
  task: '',
  deliverable: '',
}

export default function FollowUpsPage() {
  const {
    followUps,
    isLoading,
    error,
    addFollowUp,
    updateFollowUp,
    deleteFollowUp,
    completeFollowUp,
    cancelFollowUp,
    reopenFollowUp,
  } = useFollowUps()

  const { clients, isLoading: clientsLoading, error: clientsError } = useClients()
  const { leads, isLoading: leadsLoading, error: leadsError } = useLeads()
  const { projects, isLoading: projectsLoading, error: projectsError } = useProjects()
  const { tasks, isLoading: tasksLoading, error: tasksError } = useTasks()
  const { deliverables, isLoading: deliverablesLoading, error: deliverablesError } = useDeliverables()

  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [form, setForm] = useState(defaultForm)
  const [editing, setEditing] = useState(null)
  const [editForm, setEditForm] = useState(defaultForm)
  const [submitting, setSubmitting] = useState(false)
  const [toast, setToast] = useState('')

  // One source per optional relationship. Each is optional, so a failed or
  // empty list only disables that selector — it never blocks a standalone
  // Follow-up.
  const relationData = {
    client: { items: clients, loading: clientsLoading, error: clientsError },
    lead: { items: leads, loading: leadsLoading, error: leadsError },
    project: { items: projects, loading: projectsLoading, error: projectsError },
    task: { items: tasks, loading: tasksLoading, error: tasksError },
    deliverable: { items: deliverables, loading: deliverablesLoading, error: deliverablesError },
  }

  const relationProblems = FOLLOW_UP_RELATION_FIELDS.filter(
    (field) => relationData[field.key].error,
  ).map((field) => field.label.toLowerCase())

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!form.title.trim()) return
    setSubmitting(true)
    try {
      await addFollowUp(buildFollowUpCreatePayload(form))
      setIsCreateOpen(false)
      setForm(defaultForm)
      setToast('Follow-up created.')
    } catch (err) {
      setToast(err?.message || 'Failed to create follow-up.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleEditSave = async (e) => {
    e.preventDefault()
    if (!editing) return
    setSubmitting(true)
    try {
      await updateFollowUp(editing._id || editing.id, buildFollowUpUpdatePayload(editForm))
      setEditing(null)
      setToast('Follow-up updated.')
    } catch (err) {
      setToast(err?.message || 'Failed to update follow-up.')
    } finally {
      setSubmitting(false)
    }
  }

  const startEditing = (followUp) => {
    setEditing(followUp)
    setEditForm(followUpToForm(followUp))
  }

  const stateOf = (f) => {
    if (f.status === 'Done') return 'Completed'
    if (f.status === 'Cancelled') return 'Cancelled'
    if (!f.dueAt) return 'Upcoming'
    const today = new Date(); today.setHours(0,0,0,0)
    const due = new Date(f.dueAt); due.setHours(0,0,0,0)
    if (due < today) return 'Overdue'
    if (due.getTime() === today.getTime()) return 'Due today'
    return 'Upcoming'
  }

  const renderRelationFields = (values, setValues, formId) => (
    <div className={styles.relations}>
      {FOLLOW_UP_RELATION_FIELDS.map((field) => {
        const source = relationData[field.key]
        const options = relationOptions(source.items, field)
        const current = values[field.key]
        // A link whose record was deleted still exists on the Follow-up.
        // Keep it selectable so saving the form does not silently unlink it.
        if (current && !options.some((option) => option.value === current)) {
          options.push({ value: current, label: 'Linked record unavailable' })
        }
        return (
          <Select
            key={`${formId}-${field.key}`}
            label={field.label}
            name={field.key}
            value={current ?? ''}
            onChange={(event) => setValues((currentValues) => ({ ...currentValues, [field.key]: event.target.value }))}
            options={options}
            placeholder={
              source.loading
                ? `Loading ${field.label.toLowerCase()}s…`
                : source.items.length === 0
                  ? `No ${field.label.toLowerCase()}s available`
                  : field.emptyLabel
            }
            optional
          />
        )
      })}
    </div>
  )

  const renderLinkedRecords = (followUp) => {
    const linked = linkedRecords(followUp)
    if (linked.length === 0) return null
    return (
      <p className={styles.links}>
        {linked.map((link) => (
          <span
            key={link.key}
            className={`${styles.link} ${link.missing ? styles.linkMissing : ''}`.trim()}
          >
            <strong>{link.label}:</strong> {link.name}
          </span>
        ))}
      </p>
    )
  }

  return (
    <PageLayout title="Follow-ups" subtitle="Things to revisit" actions={
      <button className="primary-btn" type="button" onClick={() => setIsCreateOpen(true)}>
        <Plus size={15} weight="bold" /> New follow-up
      </button>
    }>
      <PageSection eyebrow="Follow-ups" title="Your follow-ups">
        {isLoading ? <p>Loading…</p> : null}
        {error ? <p>{error}</p> : null}
        {relationProblems.length > 0 ? (
          <p className={styles.hint}>
            Some linked records could not be loaded ({relationProblems.join(', ')}). You can still create or edit a
            standalone follow-up.
          </p>
        ) : null}
        {followUps.length === 0 && !isLoading ? (
          <EmptyState
            title="No follow-ups yet"
            description="Follow-ups appear here when work goes quiet or waits on a review. Chase a client or a task and it shows up here."
            actionLabel="New follow-up"
            onAction={() => setIsCreateOpen(true)}
          />
        ) : (
        <ul className={styles.list}>
          {followUps.map((f) => (
            <li key={f._id || f.id} className={styles.item}>
              <div>
                <strong>{f.title}</strong>
                <span className={styles.state}>{stateOf(f)}</span>
                {f.note ? <p>{f.note}</p> : null}
                {f.dueAt ? <small>Due {String(f.dueAt).slice(0,10)}</small> : null}
                {renderLinkedRecords(f)}
              </div>
              <div className={styles.actions}>
                {f.status === 'Open' ? (
                  <>
                    <button type="button" onClick={() => startEditing(f)}>Edit</button>
                    <button type="button" onClick={() => completeFollowUp(f._id || f.id)}>Complete</button>
                    <button type="button" onClick={() => cancelFollowUp(f._id || f.id)}>Cancel</button>
                  </>
                ) : (
                  <button type="button" onClick={() => reopenFollowUp && reopenFollowUp(f._id || f.id)}>Reopen</button>
                )}
                <button type="button" onClick={() => deleteFollowUp(f._id || f.id)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
        )}
      </PageSection>

      <Modal open={isCreateOpen} onClose={() => setIsCreateOpen(false)} title="New follow-up" subtitle="Standalone or linked to an existing record" footer={
        <>
          <button className="ghost-btn" type="button" onClick={() => setIsCreateOpen(false)}>Cancel</button>
          <button className="primary-btn" type="submit" form="create-followup-form" disabled={submitting}>{submitting ? 'Saving…' : 'Create'}</button>
        </>
      }>
        <form id="create-followup-form" onSubmit={handleCreate}>
          <input name="title" placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          <textarea name="note" placeholder="Note (optional)" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          <label>Due date <input type="date" name="dueAt" value={form.dueAt} onChange={(e) => setForm({ ...form, dueAt: e.target.value })} /></label>
          <label>Reminder <input type="datetime-local" name="reminderAt" value={form.reminderAt} onChange={(e) => setForm({ ...form, reminderAt: e.target.value })} /></label>
          {renderRelationFields(form, setForm, 'create')}
        </form>
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit follow-up" subtitle="Every link is optional" footer={
        <>
          <button className="ghost-btn" type="button" onClick={() => setEditing(null)}>Cancel</button>
          <button className="primary-btn" type="submit" form="edit-followup-form" disabled={submitting}>{submitting ? 'Saving…' : 'Save'}</button>
        </>
      }>
        <form id="edit-followup-form" onSubmit={handleEditSave}>
          <input name="title" placeholder="Title" value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} required />
          <textarea name="note" placeholder="Note (optional)" value={editForm.note} onChange={(e) => setEditForm({ ...editForm, note: e.target.value })} />
          <label>Due date <input type="date" name="dueAt" value={editForm.dueAt} onChange={(e) => setEditForm({ ...editForm, dueAt: e.target.value })} /></label>
          <label>Reminder <input type="datetime-local" name="reminderAt" value={editForm.reminderAt} onChange={(e) => setEditForm({ ...editForm, reminderAt: e.target.value })} /></label>
          {renderRelationFields(editForm, setEditForm, 'edit')}
        </form>
      </Modal>

      <Toast message={toast} visible={!!toast} onClose={() => setToast('')} />
    </PageLayout>
  )
}
