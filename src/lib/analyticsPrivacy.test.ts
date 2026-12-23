import {test} from 'node:test';import assert from 'node:assert/strict';
import {publicAnalyticsEvent as gate,skipAnalytics,ANALYTICS_ORIGIN as origin,PUBLIC_PATHS} from './analyticsPrivacy.ts';
import { editions } from './homeExperiment.ts';
const root=origin+'/';
test('origin is the post-rebrand make subdomain',()=>assert.equal(origin,'https://make.thechildrenslibrary.uk'));
test('only exact public pageviews survive with explicit fields',()=>assert.deepEqual(gate({type:'pageview',url:root+'?marker=synthetic#synthetic',extra:'private'} as any,root,''),{type:'pageview',url:root}));
test('every public path is countable',()=>{for(const p of PUBLIC_PATHS)assert.ok(gate({type:'pageview',url:origin+p},origin+p,''))});
test('private and unknown route, wrong origin/protocol/port rejected for both event and current location',()=>{for(const bad of [origin+'/app',origin+'/unknown','http://make.thechildrenslibrary.uk/','https://make.thechildrenslibrary.uk:8443/','https://make.thechildrenslibrary.uk.evil.invalid/','https://little-book-maker.vercel.app/','not a url']){assert.equal(gate({type:'pageview',url:bad},root,''),null);assert.equal(gate({type:'pageview',url:root},bad,''),null)}});
test('auth callbacks never counted even if event URL already scrubbed',()=>{for(const suffix of ['?code=SYNTHETIC','?token_hash=SYNTHETIC','#access_token=SYNTHETIC','#error_description=SYNTHETIC']){assert.equal(gate({type:'pageview',url:root+suffix},root,''),null);assert.equal(gate({type:'pageview',url:root},root+suffix,''),null)}});
test('allowlisted custom event survives on a public page, stripped to explicit fields',()=>assert.deepEqual(gate({type:'event',url:origin+'/guides/personalised-christmas-book',name:'christmas-guide-cta',extra:'private'} as any,origin+'/guides/personalised-christmas-book',''),{type:'event',url:origin+'/guides/personalised-christmas-book',name:'christmas-guide-cta'}));
test('unknown or misplaced custom events blocked',()=>{assert.equal(gate({type:'event',url:root,name:'other-event'},root,''),null);assert.equal(gate({type:'event',url:origin+'/app',name:'christmas-guide-cta'},root,''),null);assert.equal(gate({type:'event',url:root},root,''),null)});
test('external/malformed/private/query referrer drops whole event; clean same-origin public referrer allowed',()=>{for(const ref of ['https://external.invalid/path?private=synthetic','not a url',origin+'/app',root+'?code=SYNTHETIC',root+'#private'])assert.equal(gate({type:'pageview',url:root},root,ref),null);assert.ok(gate({type:'pageview',url:root},root,root));assert.ok(gate({type:'pageview',url:root},root,origin+'/sample'))});

test('forced home previews are rejected before URL cleanup, including when the SDK drops the query', () => {
  for (const arm of editions) {
    for (const query of ['?home=' + arm, '?extra=1&home=' + arm + '#heading']) {
      const preview = root + query;
      assert.equal(gate({type:'pageview', url:preview}, preview, ''), null);
      assert.equal(gate({type:'pageview', url:root}, preview, ''), null);
      assert.equal(gate({type:'pageview', url:preview}, root, ''), null);
      assert.equal(gate({type:'event', name:'birthday-guide-cta', url:preview}, root, ''), null);
    }
  }
});

test('preview parsing respects URL decoding and the first home parameter', () => {
  assert.equal(gate({type:'pageview', url:root}, root + '?home=%41&home=x', ''), null);
  for (const query of ['?home=x&home=A', '?home=abc', '?home=d', '?home=', '?source=D']) {
    const url = root + query;
    assert.deepEqual(gate({type:'pageview', url}, url, ''), {type:'pageview', url:root});
  }
});

test('browser checks and forced entry links skip analytics before script load', () => {
  for (const path of PUBLIC_PATHS) {
    assert.equal(skipAnalytics(new URL(origin + path), true), true);
    assert.equal(skipAnalytics(new URL(origin + path), false), false);
  }
  for (const arm of editions) {
    for (const path of ['/', '/app']) {
      assert.equal(skipAnalytics(new URL(origin + path + '?home=' + arm)), true);
    }
  }
});
