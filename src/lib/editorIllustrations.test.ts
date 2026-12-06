import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { StoryConfig } from '../types.ts';
import { editorIllustrationFailures, illustrationInputsFingerprint, missingIllustrationPages } from './editorIllustrations.ts';

const book = (): StoryConfig => ({storyId:'book-1', pages:[{page:1,text:'one'},{page:2,text:'two',imageLocked:true},{page:3,text:'three',imageUrl:'existing'}]} as StoryConfig);

test('finish missing art never selects accepted or deliberately text-only pages', () => {
  assert.deepEqual(missingIllustrationPages(book()), [1]);
});

test('a reopened book can resume unchanged inputs; edits and another story cannot accept old art', async () => {
  const initial = {...book(), personal: {pets: "A dog", town: "Town"}};
  const fingerprint = await illustrationInputsFingerprint(initial);
  assert.equal(await illustrationInputsFingerprint(JSON.parse(JSON.stringify(initial))), fingerprint);
  assert.equal(await illustrationInputsFingerprint({...initial, personal: {town: "Town", pets: "A dog"}}), fingerprint);
  assert.equal(await illustrationInputsFingerprint({...initial, pages: initial.pages!.map(p=>({...p,imageUrl:'other jpeg'}))}), fingerprint);
  assert.notEqual(await illustrationInputsFingerprint({...initial,storyId:'book-2'}), fingerprint);
  assert.notEqual(await illustrationInputsFingerprint({...initial,pages:[{page:1,text:'different'}]}), fingerprint);
  assert.notEqual(await illustrationInputsFingerprint({...initial,pages:initial.pages!.map(p=>({...p,imageLocked:true}))}), fingerprint);
});

test('terminal review reasons are visible without leaking raw provider errors', () => {
  assert.deepEqual(editorIllustrationFailures([
    {page:2,key:'page:2',status:'failed',attempts:3,review:{pass:false,issues:['The football is missing.']}},
    {page:null,key:'cover',status:'failed',attempts:3,error:'raw upstream detail'},
    {page:3,key:'page:3',status:'done',attempts:1},
  ]), ['Page 2: the picture did not pass review. The football is missing.', 'Cover: the picture could not be completed after 3 attempts.']);
});
