import { useState } from 'react'
import { Plus } from '@phosphor-icons/react'
import PageLayout from '../../components/layout/pageLayout/pageLayout.jsx'
import PageSection from '../../components/ui/pageSection/pageSection.jsx'
import Modal from '../../components/ui/modal/modal.jsx'
import Toast from '../../components/ui/toast/toast.jsx'
import { useFollowUps } from '../../context/followUpContext.jsx'
import styles from './followUpsPage.module.css'

const defaultForm = { title: '', note: '', dueAt: '', reminderAt: '' }

export default function FollowUpsPage() {
  const { followUps, isLoading, error, addFollowUp, updateFollowUp, deleteFollowUp, completeFollowUp, cancelFollowUp, reopenFollowUp } = useFollowUps()
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [form, setForm] = useState(defaultForm)
  const [editing, setEditing] = useState(null)
  const [editForm, setEditForm] = useState(defaultForm)
  const [submitting, setSubmitting] = useState(false)
  const [toast, setToast] = useState('')

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!form.title.trim()) return
    setSubmitting(true)
    try {
      await addFollowUp({ title: form.title.trim(), note: form.note.trim(), dueAt: form.dueAt || undefined, reminderAt: form.reminderAt || undefined })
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
      await updateFollowUp(editing._id || editing.id, {
        title: editForm.title.trim(),
        note: editForm.note.trim(),
        dueAt: editForm.dueAt || null,
        reminderAt: editForm.reminderAt || null,
      })
      setEditing(null)
      setToast('Follow-up updated.')
    } catch (err) {
      setToast(err?.message || 'Failed to update follow-up.')
    } finally {
      setSubmitting(false)
    }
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

  return (
    <PageLayout title="Follow-ups" subtitle="Things to revisit" actions={
      <button className="primary-btn" type="button" onClick={() => setIsCreateOpen(true)}>
        <Plus size={15} weight="bold" /> New follow-up
      </button>
    }>
      <PageSection eyebrow="Follow-ups" title="Your follow-ups">
        {isLoading ? <p>Loading…</p> : null}
        {error ? <p>{error}</p> : null}
        <ul className={styles.list}>
          {followUps.map((f) => (
            <li key={f._id || f.id} className={styles.item}>
              <div>
                <strong>{f.title}</strong>
                <span className={styles.state}>{stateOf(f)}</span>
                {f.note ? <p>{f.note}</p> : null}
                {f.dueAt ? <small>Due {String(f.dueAt).slice(0,10)}</small> : null}
              </div>
              <div className={styles.actions}>
                {f.status === 'Open' ? (
                  <>
                    <button type="button" onClick={() => { setEditing(f); setEditForm({ title: f.title || '', note: f.note || '', dueAt: f.dueAt ? String(f.dueAt).slice(0,10) : '', reminderAt: f.reminderAt ? String(f.reminderAt).slice(0,16) : '' }) }}>Edit</button>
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
        {followUps.length === 0 && !isLoading ? <p>No follow-ups yet.</p> : null}
      </PageSection>

      <Modal open={isCreateOpen} onClose={() => setIsCreateOpen(false)} title="New follow-up" subtitle="Standalone" footer={
        <>
          <button className="ghost-btn" type="button" onClick={() => setIsCreateOpen(false)}>Cancel</button>
          <button className="primary-btn" type="submit" form="create-followup-form" disabled={submitting}>{submitting ? 'Saving…' : 'Create'}</button>
        </>
      }>
        <form id="create-followup-form" onSubmit={handleCreate}>
          <input placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          <textarea placeholder="Note (optional)" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          <label>Due date <input type="date" value={form.dueAt} onChange={(e) => setForm({ ...form, dueAt: e.target.value })} /></label>
          <label>Reminder <input type="datetime-local" value={form.reminderAt} onChange={(e) => setForm({ ...form, reminderAt: e.target.value })} /></label>
        </form>
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit follow-up" subtitle="" footer={
        <>
          <button className="ghost-btn" type="button" onClick={() => setEditing(null)}>Cancel</button>
          <button className="primary-btn" type="submit" form="edit-followup-form" disabled={submitting}>{submitting ? 'Saving…' : 'Save'}</button>
        </>
      }>
        <form id="edit-followup-form" onSubmit={handleEditSave}>
          <input placeholder="Title" value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} required />
          <textarea placeholder="Note (optional)" value={editForm.note} onChange={(e) => setEditForm({ ...editForm, note: e.target.value })} />
          <label>Due date <input type="date" value={editForm.dueAt} onChange={(e) => setEditForm({ ...editForm, dueAt: e.target.value })} /></label>
          <label>Reminder <input type="datetime-local" value={editForm.reminderAt} onChange={(e) => setEditForm({ ...editForm, reminderAt: e.target.value })} /></label>
        </form>
      </Modal>

      <Toast message={toast} visible={!!toast} onClose={() => setToast('')} />
    </PageLayout>
  )
}