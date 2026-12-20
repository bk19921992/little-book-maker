import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assignHome, chooseHome, counterRequest, editions, milestones } from './homeExperiment.ts';

function tab(raw: string | null = null) {
  return { getItem: () => raw, setItem: (_key: string, value: string) => { raw = value; } };
}

test('new visits have four equal intervals, stable in a tab and reset after a day', () => {
  editions.forEach((arm, index) => {
    const storage = tab();
    assert.equal(assignHome(storage, 0, () => index / 4).arm, arm);
    assert.equal(assignHome(storage, 86_399_999, () => { throw new Error('reassigned'); }).arm, arm);
    assert.equal(assignHome(storage, 86_400_000, () => 0.999).arm, 'D');
  });
});

test('forced links are excluded and unavailable storage uses unmeasured D', () => {
  for (const arm of editions) assert.deepEqual(chooseHome('?home='+arm), { arm, measure: false });
  assert.deepEqual(chooseHome('?home=unknown'), { arm: 'D', measure: false });
  assert.equal(assignHome(tab('{'), 1, () => 0).arm, 'A');
  assert.deepEqual(assignHome(tab('{"arm":"C","since":0,"seen":["shown","private"],"name":"private"}'), 5, Math.random),
    { arm: 'C', since: 0, seen: ['shown'] });
});

test('no cookies, account token, referrer or extra fields in counter transport', () => {
  const request = counterRequest('D', 'start', 'publishable');
  assert.equal(request.credentials, 'omit');
  assert.equal(request.referrerPolicy, 'no-referrer');
  assert.deepEqual(request.headers, { apikey:'publishable', 'Content-Type':'application/json' });
  assert.deepEqual(JSON.parse(String(request.body)), { arm:'D', step_name:'start' });
});

test('daily counters are private, bounded and additive only', () => {
  const sql = readFileSync('supabase/migrations/20261220091500_home_experiment_counts.sql','utf8');
  for (const token of [...editions, ...milestones]) assert.ok(sql.includes("'"+token+"'"));
  assert.match(sql,/enable row level security/);
  assert.match(sql,/revoke all on make_metrics.home_daily from public, anon, authenticated/);
  assert.match(sql,/hits = d.hits \+ 1/);
  assert.match(sql,/public.count_home_v1[\s\S]*?security invoker/);
  assert.doesNotMatch(sql,/grant (select|insert|update|delete)|auth\.uid|user_id|story_id/i);
});
