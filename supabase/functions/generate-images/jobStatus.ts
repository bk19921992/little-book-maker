import { summarise, type Job, type JobItem } from './jobs.ts'

export const JOB_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function readImageJobStatus<R, P>(store: {
  getJob(id: string, user: string): Promise<Job<R> | null>
  listItems(id: string): Promise<JobItem<P>[]>
  listItemsWithImages(id: string, key?: string): Promise<JobItem<P>[]>
}, body: { jobId: string; itemKey?: unknown; summaryOnly?: unknown }, userId: string, maxPages: number) {
  const job = await store.getJob(body.jobId, userId)
  if (!job) return { status: 404, body: { error: 'Unknown illustration job.' } }
  if (job.status === 'cancelled') return { status: 409, body: { error: 'Illustration job was cancelled.' } }
  const key = body.itemKey
  const page = typeof key === 'string' ? /^page:([1-9][0-9]*)$/.exec(key) : null
  if (key !== undefined && key !== 'cover' && (!page || Number(page[1]) > maxPages)) {
    return { status: 400, body: { error: 'Unknown illustration item.' } }
  }
  const summaryOnly = body.summaryOnly === true
  const items = summaryOnly ? await store.listItems(body.jobId) : await store.listItemsWithImages(body.jobId, key as string | undefined)
  return { status: 200, body: {
    jobStatus: job.status,
    items: items.map(item => summarise(summaryOnly ? { ...item, image_url: null } : item)),
    ...(summaryOnly ? { summaryOnly: true } : {}),
  } }
}
