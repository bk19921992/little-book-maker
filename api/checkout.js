import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { put, del, issueSignedToken, presignUrl } from '@vercel/blob'
import { validBook, stories } from '../src/books.ts'
import { makePDF } from '../src/pdf.ts'

// We never use the wallet/order endpoints. Payment, shipping and final approval
// remain with the buyer on a time-limited private Peecho checkout page.
export function configuration(env) {
  const live = env.PRINT_MODE === 'live'
  if (!live && env.PRINT_MODE !== 'sandbox') return null
  if (live && (env.VERCEL_ENV !== 'production' || env.PRINT_LIVE_APPROVED !== 'yes')) return null
  const key = live ? env.PEECHO_API_KEY : env.PEECHO_TEST_API_KEY
  const offering = live ? env.PEECHO_OFFERING_ID : env.PEECHO_TEST_OFFERING_ID
  const origin = env.CHECKOUT_ORIGIN
  if (!key || !/^[1-9]\d*$/.test(offering || '') || !env.BLOB_READ_WRITE_TOKEN ||
      !/^https:\/\/[a-z0-9.-]+$/i.test(origin || '')) return null
  return { origin, key, offering, live, base: live?'https://www.peecho.com':'https://test.www.peecho.com' }
}

function expiresAt(now) {
  const parts=new Intl.DateTimeFormat('en-GB',{ timeZone:'Europe/Amsterdam',day:'2-digit',month:'2-digit',year:'numeric',
    hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(now+60*60*1000)
  const d=Object.fromEntries(parts.map(item=>[item.type,item.value]))
  return d.day+'-'+d.month+'-'+d.year+' '+d.hour+':'+d.minute+':'+d.second
}

const load = path=>readFile(process.cwd()+'/public'+path)
const runtime = { put, del, issueSignedToken, presignUrl, load, fetch }

export async function createLink(config, book, io=runtime) {
  const id=randomUUID()
  const pathname='proofs/'+id+'.pdf'
  const pdf=await makePDF(book,io.load)
  const upload=await io.put(pathname,Buffer.from(pdf),{access:'private',contentType:'application/pdf',ttlDays:1,addRandomSuffix:false})
  try {
    if(upload.pathname!==pathname || !upload.expiresAt) throw Error('Private storage is unavailable')
    const signed=await io.issueSignedToken({pathname,operations:['get'],validUntil:Date.now()+2*3600000})
    const {presignedUrl}=await io.presignUrl(signed,{pathname,operation:'get',access:'private',useCache:false})
    const request={
      apiKey:config.key, currency:'GBP', locale:'en', fixedOfferingId:config.offering,
      enableSecureCheckout:true, secureCheckoutExpirationDate:expiresAt(Date.now()),
      order:{ reference:id, product:{
        title:'Thimblemoon picture book',
        source:{file:{src:presignedUrl,pages:24,dimensions:{width:210,height:210}}},
        thumbnail:{src:config.origin+'/art/'+stories[book.theme].id+'0.jpg'}
      }}
    }
    const response=await io.fetch(config.base+'/rest/v3/publication/create',{
      method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',
      signal:AbortSignal.timeout(18000),body:JSON.stringify(request)
    })
    if(!response.ok)throw Error('Provider unavailable')
    const {secure_publication_id:publication,token}=await response.json()
    if(!/^[a-zA-Z0-9_-]+$/.test(String(publication||'')) || typeof token!=='string'|| !token.trim())throw Error('Private checkout required')
    return config.base+'/checkout/print/en/'+publication+'?token='+encodeURIComponent(token)
  } catch {
    await io.del(upload.url).catch(()=>{})
    throw Error('Checkout unavailable')
  }
}

export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('X-Robots-Tag','noindex')
  const config=configuration(process.env)
  if(req.method==='GET') return res.status(200).json({enabled:!!config,sandbox:config?.live===false})
  if(req.method!=='POST')return res.status(405).end()
  if(!config)return res.status(503).json({enabled:false})
  if(req.headers.origin!==config.origin || !/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return res.status(403).end()
  try{
    const body=req.body
    if(!body||body.consent!==true||JSON.stringify(body).length>12000||!validBook(body.book))return res.status(400).end()
    const url=await createLink(config,body.book)
    return res.status(200).json({url})
  }catch{
    // No upstream errors, private URLs, credentials or names in responses or logs.
    return res.status(502).json({error:'Unable to open secure checkout.'})
  }
}
