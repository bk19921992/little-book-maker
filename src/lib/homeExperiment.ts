import { ANALYTICS_ORIGIN } from './analyticsPrivacy.ts';

export const editions = ['A', 'B', 'C', 'D'] as const;
export type Edition = typeof editions[number];
export const milestones = ['shown', 'start', 'review', 'plan', 'issue', 'join', 'editor', 'pdf'] as const;
type Milestone = typeof milestones[number];
const key = 'make.home.v1';
const dayMs = 86_400_000;
type Visit = { arm: Edition; since: number; seen: Milestone[] };

// The tab holds only a version, a start time and a fixed checklist. No
// persistent visitor identifier. The server sees only two short enums.
export function assignHome(storage: Pick<Storage,'getItem'|'setItem'>, now: number, draw: () => number): Visit {
  const raw = storage.getItem(key);
  if (raw) {
    try {
      const saved = JSON.parse(raw);
      if (editions.includes(saved?.arm) && Number.isFinite(saved.since)
        && now >= saved.since && now - saved.since < dayMs && Array.isArray(saved.seen)) {
        return { arm: saved.arm, since: saved.since, seen: milestones.filter(m => saved.seen.includes(m)) };
      }
    } catch { /* damaged tab state */ }
  }
  const visit = { arm: editions[Math.floor(draw() * editions.length)] ?? 'D', since: now, seen: [] };
  storage.setItem(key, JSON.stringify(visit));
  return visit;
}

export function chooseHome(search: string): { arm: Edition; measure: boolean } {
  const query = new URLSearchParams(search);
  const forced = editions.find(v => v === query.get('home'));
  if (forced) return { arm: forced, measure: false };
  try {
    const { arm } = assignHome(sessionStorage, Date.now(), Math.random);
    return { arm, measure: true };
  } catch { return { arm: 'D', measure: false }; }
}

export function counterRequest(arm: Edition, step: Milestone, publishable: string): RequestInit {
  return {
    method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
    headers: { apikey: publishable, 'Content-Type': 'application/json' },
    body: JSON.stringify({ arm, step_name: step }),
  };
}

let active: Visit | null = null;

export function seeHome(selection: ReturnType<typeof chooseHome>) {
  active = null;
  if (!selection.measure || location.origin !== ANALYTICS_ORIGIN || navigator.webdriver ||
    navigator.doNotTrack === '1' || Reflect.get(navigator, 'globalPrivacyControl') === true) return;
  try {
    const visit = assignHome(sessionStorage, Date.now(), Math.random);
    if (visit.arm === selection.arm) {
      active = visit;
      homeMilestone('shown');
    }
  } catch { /* no storage, no experiment measurement */ }
}

export function homeMilestone(step: Milestone) {
  try {
    if (!active || active.seen.includes(step) || Date.now() - active.since >= dayMs) return;
    if (step !== 'shown' && step !== 'start' && !active.seen.includes('start')) return;
    const env = import.meta.env;
    const url = env.VITE_SUPABASE_URL || (env.VITE_SUPABASE_PROJECT_ID && 'https://' + env.VITE_SUPABASE_PROJECT_ID + '.supabase.co');
    const publishable = env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !publishable) return;
    active.seen.push(step);
    sessionStorage.setItem(key, JSON.stringify(active));
    // Never await a counter in the product flow. No session client, no
    // cookies or user Authorization header, no automatic duplicate retries.
    void fetch(new URL('/rest/v1/rpc/count_home_v1', url), counterRequest(active.arm, step, publishable))
      .catch(() => {});
  } catch { /* telemetry must never block a book */ }
}
