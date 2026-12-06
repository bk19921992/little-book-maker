import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readImageJobStatus } from './jobStatus.ts'
import { buildItems, type Job } from './jobs.ts'

const setup = (status: Job['status'] = 'done') => {
  const calls: string[] = []
  const items = buildItems([{ page: 1 }, { page: 24 }], true).map(i => ({ ...i, status: 'done' as const, image_url: `image:${i.item_key}` }))
  const store = {
    async getJob(id: string, user: string) { calls.push(`owner:${id}:${user}`); return user === 'owner' ? { id, user_id: user, status, request: {}, reference_url: null } : null },
    async listItems(id: string) { calls.push(`summary:${id}`); return items },
    async listItemsWithImages(id: string, key?: string) { calls.push(`images:${id}:${key}`); return key ? items.filter(i => i.item_key === key) : items },
  }
  return { calls, store }
}

test('summary omits image bytes; item status returns only the requested image', async () => {
  const { calls, store } = setup()
  const summary = await readImageJobStatus(store, { jobId: 'job', summaryOnly: true }, 'owner', 24)
  assert.equal(summary.status, 200)
  assert.equal(summary.body.items?.length, 3)
  assert.ok(summary.body.items?.every(item => !('url' in item)))
  assert.equal(summary.body.summaryOnly, true)
  const one = await readImageJobStatus(store, { jobId: 'job', itemKey: 'page:24' }, 'owner', 24)
  assert.deepEqual(one.body.items?.map(i => i.url), ['image:page:24'])
  assert.deepEqual(calls, ['owner:job:owner', 'summary:job', 'owner:job:owner', 'images:job:page:24'])
})

test('legacy full status works; invalid keys, foreign jobs and cancelled jobs never read images', async () => {
  const { calls, store } = setup()
  const legacy = await readImageJobStatus(store, { jobId: 'job' }, 'owner', 24)
  assert.equal(legacy.body.items?.length, 3)
  assert.equal((await readImageJobStatus(store, { jobId: 'job', itemKey: 'page:25' }, 'owner', 24)).status, 400)
  assert.equal((await readImageJobStatus(store, { jobId: 'job', itemKey: 'cover' }, 'other', 24)).status, 404)
  assert.deepEqual(calls, ['owner:job:owner', 'images:job:undefined', 'owner:job:owner', 'owner:job:other'])
  const cancelled = setup('cancelled')
  assert.equal((await readImageJobStatus(cancelled.store, { jobId: 'job' }, 'owner', 24)).status, 409)
  assert.deepEqual(cancelled.calls, ['owner:job:owner'])
})
