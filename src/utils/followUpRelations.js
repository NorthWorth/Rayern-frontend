/**
 * Optional Follow-up relationships.
 *
 * A Follow-up is standalone by default: every relationship below is optional
 * and an empty selection never sends a field. These helpers are pure so the
 * payload and display rules can be tested without a browser.
 */

export const FOLLOW_UP_RELATION_FIELDS = [
  { key: 'client', label: 'Client', displayKeys: ['name', 'company'], emptyLabel: 'No client' },
  { key: 'lead', label: 'Lead', displayKeys: ['name', 'company'], emptyLabel: 'No lead' },
  { key: 'project', label: 'Project', displayKeys: ['name'], emptyLabel: 'No project' },
  { key: 'task', label: 'Task', displayKeys: ['title'], emptyLabel: 'No task' },
  { key: 'deliverable', label: 'Deliverable', displayKeys: ['title'], emptyLabel: 'No deliverable' },
]

function idOf(record) {
  return record?._id ?? record?.id ?? ''
}

function displayName(record, keys) {
  for (const key of keys) {
    const value = record?.[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

/** Select options for one relationship type, skipping records without an id. */
export function relationOptions(items, field) {
  if (!Array.isArray(items)) return []
  const keys = field.displayKeys ?? ['name', 'title']
  return items
    .map((item) => ({ value: idOf(item), label: displayName(item, keys) || 'Untitled' }))
    .filter((option) => option.value)
}

/**
 * The currently linked id, whether the API returned a populated object, a raw
 * id, or only the stored ref of a record that no longer exists.
 */
export function relationId(followUp, key) {
  const value = followUp?.[key]
  if (value && typeof value === 'object') return idOf(value)
  if (typeof value === 'string' && value) return value
  const ref = followUp?.relationRefs?.[key]
  return typeof ref === 'string' ? ref : ''
}

/**
 * Payload for creating a Follow-up. Only filled relationships are included, so
 * a standalone Follow-up sends no relationship keys at all.
 */
export function buildFollowUpCreatePayload(form) {
  const payload = {
    title: String(form?.title ?? '').trim(),
    note: String(form?.note ?? '').trim(),
  }
  if (form?.dueAt) payload.dueAt = form.dueAt
  if (form?.reminderAt) payload.reminderAt = form.reminderAt

  for (const field of FOLLOW_UP_RELATION_FIELDS) {
    const value = form?.[field.key]
    if (typeof value === 'string' && value.trim()) payload[field.key] = value.trim()
  }

  return payload
}

/**
 * Payload for editing a Follow-up. Every relationship is sent explicitly:
 * a selected id keeps the link and an empty selection sends null, which clears
 * it. That is deliberate — a cleared select must actually unlink the record.
 */
export function buildFollowUpUpdatePayload(form) {
  const payload = {
    title: String(form?.title ?? '').trim(),
    note: String(form?.note ?? '').trim(),
    dueAt: form?.dueAt || null,
    reminderAt: form?.reminderAt || null,
  }

  for (const field of FOLLOW_UP_RELATION_FIELDS) {
    const value = form?.[field.key]
    payload[field.key] = typeof value === 'string' && value.trim() ? value.trim() : null
  }

  return payload
}

/**
 * Linked-record context for a list row or detail view.
 *
 * `relationRefs` carries the stored ids even when populate() could not resolve
 * the record (it was deleted), so the UI can say the link exists but its
 * target is unavailable instead of silently showing nothing.
 */
export function linkedRecords(followUp) {
  const out = []
  for (const field of FOLLOW_UP_RELATION_FIELDS) {
    const populated = followUp?.[field.key]
    const name = populated && typeof populated === 'object' ? displayName(populated, field.displayKeys) : ''
    const ref = followUp?.relationRefs?.[field.key]
    if (name) {
      out.push({ key: field.key, label: field.label, name, missing: false })
    } else if (ref || (typeof populated === 'string' && populated)) {
      out.push({ key: field.key, label: field.label, name: 'linked record unavailable', missing: true })
    }
  }
  return out
}

/** Initial form values for an existing Follow-up (dates trimmed for inputs). */
export function followUpToForm(followUp) {
  const form = {
    title: followUp?.title ?? '',
    note: followUp?.note ?? '',
    dueAt: followUp?.dueAt ? String(followUp.dueAt).slice(0, 10) : '',
    reminderAt: followUp?.reminderAt ? String(followUp.reminderAt).slice(0, 16) : '',
  }

  for (const field of FOLLOW_UP_RELATION_FIELDS) {
    form[field.key] = relationId(followUp, field.key)
  }

  return form
}
