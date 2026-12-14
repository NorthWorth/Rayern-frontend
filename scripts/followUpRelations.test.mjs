/**
 * Optional Follow-up relationships.
 *
 * Pins the rules the UI relies on:
 *  - a standalone Follow-up sends no relationship keys at all;
 *  - each of the five relationship types can be attached on its own;
 *  - editing sends every relationship explicitly so clearing one unlinks it;
 *  - deleted records are shown as unavailable and keep their stored link.
 *
 * Run: node --test scripts/followUpRelations.test.mjs
 */
import { strict as assert } from 'node:assert'
import test from 'node:test'

import {
  FOLLOW_UP_RELATION_FIELDS,
  buildFollowUpCreatePayload,
  buildFollowUpUpdatePayload,
  followUpToForm,
  linkedRecords,
  relationId,
  relationOptions,
} from '../src/utils/followUpRelations.js'

const baseForm = { title: 'Check in', note: 'Call the client', dueAt: '', reminderAt: '' }

test('standalone creation sends no relationship keys', () => {
  const payload = buildFollowUpCreatePayload(baseForm)

  assert.deepEqual(payload, { title: 'Check in', note: 'Call the client' })
  for (const field of FOLLOW_UP_RELATION_FIELDS) {
    assert.equal(field.key in payload, false, `${field.key} must be omitted`)
  }
})

test('every optional relationship type can be attached', () => {
  const ids = {
    client: '64b000000000000000000001',
    lead: '64b000000000000000000002',
    project: '64b000000000000000000003',
    task: '64b000000000000000000004',
    deliverable: '64b000000000000000000005',
  }

  for (const field of FOLLOW_UP_RELATION_FIELDS) {
    const payload = buildFollowUpCreatePayload({ ...baseForm, [field.key]: ids[field.key] })

    assert.equal(payload[field.key], ids[field.key], `${field.key} should be sent`)
    for (const other of FOLLOW_UP_RELATION_FIELDS) {
      if (other.key === field.key) continue
      assert.equal(other.key in payload, false, `${other.key} should stay omitted`)
    }
  }
})

test('creation includes dates only when they are set', () => {
  assert.deepEqual(
    buildFollowUpCreatePayload({ ...baseForm, dueAt: '2026-12-10', reminderAt: '2026-12-10T09:00' }),
    {
      title: 'Check in',
      note: 'Call the client',
      dueAt: '2026-12-10',
      reminderAt: '2026-12-10T09:00',
    },
  )
})

test('editing sends every relationship so clearing one unlinks it', () => {
  const payload = buildFollowUpUpdatePayload({
    ...baseForm,
    dueAt: '',
    client: '64b000000000000000000001',
    lead: '',
  })

  assert.equal(payload.client, '64b000000000000000000001')
  for (const field of FOLLOW_UP_RELATION_FIELDS) {
    assert.ok(field.key in payload, `${field.key} must be explicit on edit`)
  }
  assert.equal(payload.lead, null)
  assert.equal(payload.dueAt, null)
  assert.equal(payload.reminderAt, null)
})

test('select options use the right display field and skip records without an id', () => {
  const clients = [
    { _id: 'c1', name: 'Acme' },
    { _id: 'c2', company: 'Globex' },
    { name: 'No id' },
  ]
  assert.deepEqual(relationOptions(clients, FOLLOW_UP_RELATION_FIELDS[0]), [
    { value: 'c1', label: 'Acme' },
    { value: 'c2', label: 'Globex' },
  ])

  assert.deepEqual(
    relationOptions([{ _id: 't1', title: 'Draft proposal' }], FOLLOW_UP_RELATION_FIELDS[3]),
    [{ value: 't1', label: 'Draft proposal' }],
  )
  assert.deepEqual(relationOptions(null, FOLLOW_UP_RELATION_FIELDS[0]), [])
})

test('a deleted linked record is reported as unavailable, not silently dropped', () => {
  const linked = linkedRecords({
    client: { _id: 'c1', name: 'Acme' },
    lead: null,
    relationRefs: { client: 'c1', lead: 'l1' },
  })

  assert.deepEqual(linked, [
    { key: 'client', label: 'Client', name: 'Acme', missing: false },
    { key: 'lead', label: 'Lead', name: 'linked record unavailable', missing: true },
  ])
  assert.deepEqual(linkedRecords({ title: 'Standalone' }), [])
})

test('an unavailable link survives the edit form', () => {
  const followUp = {
    title: 'Follow up',
    note: '',
    dueAt: '2026-12-10T00:00:00.000Z',
    client: null,
    relationRefs: { client: 'c1' },
  }

  assert.equal(relationId(followUp, 'client'), 'c1')
  const form = followUpToForm(followUp)
  assert.equal(form.client, 'c1')
  assert.equal(form.dueAt, '2026-12-10')

  const payload = buildFollowUpUpdatePayload(form)
  assert.equal(payload.client, 'c1')
})

test('relation ids come from populated objects, raw ids or refs', () => {
  assert.equal(relationId({ task: { _id: 't1', title: 'Do it' } }, 'task'), 't1')
  assert.equal(relationId({ task: 't2' }, 'task'), 't2')
  assert.equal(relationId({ relationRefs: { task: 't3' } }, 'task'), 't3')
  assert.equal(relationId({}, 'task'), '')
})
