import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readWebPdfResult, webPdfSaveMessage } from './exportSave.ts';

const url = 'data:application/pdf;base64,JVBERg==';
test('save is acknowledged only with explicit confirmation', () => {
  assert.equal(readWebPdfResult({webPdfUrl:url,saved:true,saveStatus:'saved'}).status, 'saved');
  assert.equal(readWebPdfResult({webPdfUrl:url,saved:true}).status, 'saved');
  assert.equal(readWebPdfResult({webPdfUrl:url,saveStatus:'saved'}).status, 'unknown');
});
test('an explicit non-save still returns the web PDF', () => {
  assert.deepEqual(readWebPdfResult({webPdfUrl:url,saved:false,saveStatus:'not_saved'}), {url,status:'not_saved'});
  assert.match(webPdfSaveMessage('not_saved'), /not saved.*Download a copy now/);
});
test('legacy false, absent status and a partial failure do not promise persistence', () => {
  for (const fields of [{}, {saved:false}, {saved:false,saveStatus:'unknown'}]) {
    assert.deepEqual(readWebPdfResult({webPdfUrl:url,...fields}), {url,status:'unknown'});
  }
  assert.match(webPdfSaveMessage('unknown'), /couldn’t confirm.*Download a copy now/);
});
test('missing output or failed export is never treated as a ready PDF', () => {
  assert.throws(() => readWebPdfResult({success:false,webPdfUrl:url,error:'Blocked'}), /Blocked/);
  assert.throws(() => readWebPdfResult({}), /could not be prepared/);
  assert.throws(() => readWebPdfResult(null), /could not be prepared/);
});
