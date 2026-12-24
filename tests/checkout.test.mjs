import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import handler,{configuration,createLink} from '../api/checkout.js'
import {blank} from '../src/books.ts'
const env={PRINT_MODE:'sandbox',PEECHO_TEST_API_KEY:'merchant-stub',PEECHO_TEST_OFFERING_ID:'123',BLOB_READ_WRITE_TOKEN:'private-stub',CHECKOUT_ORIGIN:'https://example.invalid'}
const book={...blank(),name:'Mia'}
test('fail closed, no accidental live key fallback',()=>{
 assert.equal(configuration({...env,PRINT_MODE:'live'}),null)
 assert.equal(configuration({...env,PEECHO_TEST_API_KEY:'',PEECHO_API_KEY:'private'}),null)
 assert.equal(configuration({...env,CHECKOUT_ORIGIN:'http://example.com'}),null)
 assert.equal(configuration({...env,BLOB_READ_WRITE_TOKEN:''}),null)
 assert.equal(configuration({}),null)
 assert.equal(configuration({...env,PRINT_MODE:'live',PEECHO_API_KEY:'live-stub',PEECHO_OFFERING_ID:'9',PRINT_LIVE_APPROVED:'yes',VERCEL_ENV:'preview'}),null)
})
test('signed transfer with scoped token and no public publication fallback',async()=>{
 let deleted=0,called=0
 const io={
  load:path=>readFile('public'+path),
  put:async(path,bytes,opts)=>{
    assert.equal(opts.access,'private')
    assert.equal(opts.ttlDays,1)
    assert.match(path,/^proofs\/[a-f0-9-]+\.pdf$/)
    assert.ok(bytes.length>100000)
    return {pathname:path,url:'https://private.invalid/book',expiresAt:new Date()}
  },
  del:async()=>{deleted++},
  issueSignedToken:async opts=>{assert.deepEqual(opts.operations,['get']);assert.notEqual(opts.pathname,'*');return {}},
  presignUrl:async(_,opts)=>{assert.equal(opts.access,'private');return {presignedUrl:'https://private.invalid/signed'}},
  fetch:async(url,opts)=>{
    called++
    assert.equal(url,'https://test.www.peecho.com/rest/v3/publication/create')
    assert.ok(!opts.body.includes('Mia'))
    const b=JSON.parse(opts.body)
    assert.equal(b.enableSecureCheckout,true)
    assert.equal(b.currency,'GBP')
    assert.equal(b.fixedOfferingId,'123')
    assert.deepEqual(b.order.product.source.file,{pages:24,src:'https://private.invalid/signed',dimensions:{height:210,width:210}})
    return Response.json(called===1?{secure_publication_id:55,token:'abc+private'}:{id:77})
  }
 }
 assert.equal(await createLink(configuration(env),book,io),'https://test.www.peecho.com/checkout/print/en/55?token=abc%2Bprivate')
 assert.equal(deleted,0)
 await assert.rejects(createLink(configuration(env),book,io),/unavailable/)
 assert.equal(deleted,1)
})
test('origin and consent required before any provider calls',async()=>{
 const original={...process.env}
 try {
  Object.assign(process.env,env)
  for (const [origin,consent,status] of [['https://external.invalid',true,403],[env.CHECKOUT_ORIGIN,false,400]]) {
   let code
   const res={status(c){code=c;return this},end(){},setHeader(){}}
   await handler({method:'POST',headers:{origin,'content-type':'application/json'},body:{book,consent}},res)
   assert.equal(code,status)
  }
 }finally{process.env=original}
})
