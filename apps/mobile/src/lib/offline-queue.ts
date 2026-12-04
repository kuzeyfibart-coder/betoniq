import { File, Paths } from 'expo-file-system';
import { useEffect, useState } from 'react';

import { requireSupabase } from './supabase';

/**
 * Offline queue for the two field actions (taking a sample, entering crush results).
 * A job keeps the exact RPC arguments - including the client timestamps - so that
 * a record entered without signal lands with its real time once the phone is online.
 * Jobs live in a JSON file in the app's document folder and survive app restarts.
 */
export type Job = {
  id: string;
  kind: 'create_sample' | 'record_tests';
  companyId: string;
  /** Short human text for the pending list. */
  label: string;
  args: Record<string, unknown>;
  createdAt: string;
  attempts: number;
  /** Set when the server refused the record: kept visible so nothing is lost silently. */
  error?: string;
};

const queueFile = () => new File(Paths.document, 'offline-queue.json');

let jobs: Job[] | null = null;
let flushing = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** True for "no connection" failures (supabase-js reports them as errors without a database code). */
export function isNetworkError(e: { message?: string; code?: string } | null | undefined): boolean {
  if (!e) return false;
  if (e.code) return false;
  return /network|fetch|timed? ?out|internet|offline|abort/i.test(e.message ?? '');
}

async function load(): Promise<Job[]> {
  if (jobs) return jobs;
  try {
    const f = queueFile();
    jobs = f.exists ? (JSON.parse(await f.text()) as Job[]) : [];
  } catch {
    jobs = [];
  }
  return jobs;
}

async function persist() {
  const f = queueFile();
  if (!f.exists) f.create();
  await f.write(JSON.stringify(jobs ?? []));
  emit();
}

export async function enqueue(job: Omit<Job, 'id' | 'createdAt' | 'attempts'>): Promise<void> {
  const list = await load();
  list.push({ ...job, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, createdAt: new Date().toISOString(), attempts: 0 });
  await persist();
}

export async function removeJob(id: string): Promise<void> {
  jobs = (await load()).filter((j) => j.id !== id);
  await persist();
}

/** Clears the server error of a refused job so the next flush tries it again. */
export async function retryJob(id: string): Promise<void> {
  const list = await load();
  for (const j of list) if (j.id === id) delete j.error;
  await persist();
  await flushQueue();
}

type RpcError = { message: string; code?: string } | null;

async function send(job: Job): Promise<RpcError | 'done'> {
  const sb = requireSupabase();
  if (job.kind === 'create_sample') {
    // A retry may follow a request whose answer was lost: do not create the sample twice.
    if (job.attempts > 0) {
      const sampledAt = (job.args.p_sample as { sampled_at?: string }).sampled_at;
      const { data, error: checkError } = await sb.from('samples').select('id').eq('company_id', job.companyId).eq('sampled_at', sampledAt ?? '').limit(1);
      // If the check itself failed we cannot know: stop here instead of risking a duplicate.
      if (checkError) return checkError;
      if (data && data.length > 0) return 'done';
    }
    const { error } = await sb.rpc('create_sample', job.args as never);
    return error;
  }
  const { error } = await sb.rpc('record_compressive_tests', job.args as never);
  // Already entered by an earlier attempt whose answer never arrived.
  if (error && /zaten kırılmış/.test(error.message)) return 'done';
  return error;
}

/** Sends the waiting jobs in order. Stops at the first connection failure. */
export async function flushQueue(): Promise<void> {
  if (flushing) return;
  flushing = true;
  try {
    const list = await load();
    for (const job of [...list]) {
      if (job.error) continue;
      job.attempts += 1;
      await persist();
      let result: RpcError | 'done';
      try {
        result = await send(job);
      } catch (e) {
        result = { message: (e as Error).message };
      }
      if (result === 'done' || result === null) {
        jobs = (await load()).filter((j) => j.id !== job.id);
        await persist();
      } else if (isNetworkError(result)) {
        break;
      } else {
        job.error = result.message;
        await persist();
      }
    }
  } finally {
    flushing = false;
  }
}

/** Live view of the queue for screens. */
export function useOfflineQueue(): Job[] {
  const [list, setList] = useState<Job[]>([]);
  useEffect(() => {
    const sync = () => setList([...(jobs ?? [])]);
    listeners.add(sync);
    void load().then(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);
  return list;
}

/** Last list shown on the crush screen, so it is still readable without signal. */
export async function readCache<T>(name: string): Promise<T | null> {
  try {
    const f = new File(Paths.document, name);
    return f.exists ? (JSON.parse(await f.text()) as T) : null;
  } catch {
    return null;
  }
}

export async function writeCache(name: string, value: unknown): Promise<void> {
  try {
    const f = new File(Paths.document, name);
    if (!f.exists) f.create();
    await f.write(JSON.stringify(value));
  } catch {
    // The cache is a convenience only.
  }
}
