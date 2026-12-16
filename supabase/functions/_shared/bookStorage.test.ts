import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PdfUploadRejected, storeBookPdfs } from './bookStorage.ts';

function service(failure?: 'denied' | 'timeout' | 'write' | 'sign') {
  const calls: string[] = [];
  const response = {data:{story_id:'fake'},error:null};
  const row = {select:()=>row,eq:()=>row,maybeSingle:async()=>response,update:()=>{calls.push('record');return row;},
    then: (resolve: (x: unknown) => void)=>resolve({error:failure==='write'?new Error('write is uncertain'):null})};
  return {calls, client:{
    from:()=>row,
    storage:{from:()=>({
      upload:async()=>{calls.push('upload'); if(failure==='timeout')throw new Error('network timeout'); return {error:failure==='denied'?{statusCode:'403',message:'denied'}:null};},
      createSignedUrl:async()=>{calls.push('sign'); return failure==='sign'?{error:new Error('sign error')}:{data:{signedUrl:'https://fixture.invalid/web.pdf'}};},
    })},
  } as unknown as Parameters<typeof storeBookPdfs>[0]};
}
const pdfs={web:new Uint8Array([1,2,3])};
test('confirmed PDF storage requires upload, account record and usable link',async()=>{
  const {client,calls}=service();
  assert.deepEqual(await storeBookPdfs(client,'fake-user','fake-story',pdfs,'Fixture'),{webUrl:'https://fixture.invalid/web.pdf',printUrl:null});
  assert.deepEqual(calls,['upload','record','sign']);
});
test('only a definitive first upload rejection is classified as not saved',async()=>{
  const {client,calls}=service('denied');
  await assert.rejects(storeBookPdfs(client,'fake-user','fake-story',pdfs,'Fixture'),PdfUploadRejected);
  assert.deepEqual(calls,['upload']);
});
test('uncertain upload, record and link failures must not claim not saved',async()=>{
  for (const phase of ['timeout','write','sign'] as const) {
    const {client}=service(phase);
    await assert.rejects(storeBookPdfs(client,'fake-user','fake-story',pdfs,'Fixture'),e=>e instanceof Error && !(e instanceof PdfUploadRejected));
  }
});
