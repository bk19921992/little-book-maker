import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile, writeFile} from 'node:fs/promises'
import {Duplex,PDFDocument,PrintScaling} from 'pdf-lib'
import {blank,validBook,stories,words} from '../src/books.ts'
import {makePDF,makeBooklet,bookletSides} from '../src/pdf.ts'
const local=url=>readFile('public'+url)
test('safe editorial constraints',()=>{
 const b={...blank(),name:'Zoë'}
 assert.ok(validBook(b))
 for(const patch of [{name:' '},{theme:3},{edits:{3:' '}},{edits:{8:'Other'}},{from:'X'.repeat(43)}]) assert.equal(validBook({...b,...patch}),false)
 b.edits[2]='My very own words.'
 assert.equal(words(b,2),'My very own words.')
})
for (const [theme,book] of stories.entries())test(book.id+' layout and custom text', async()=>{
 const b={...blank(theme),name:'Zoë',place:'Woodland Cottage',from:'With love, Nana'}
 assert.ok(book.story.some((_,i)=>words(b,i).includes('Zoë')))
 assert.ok(book.story.some((_,i)=>words(b,i).includes('Woodland Cottage')))
 const bytes=await makePDF(b,local)
 const pdf=await PDFDocument.load(bytes)
 assert.equal(pdf.getPageCount(),24)
 for(const p of pdf.getPages()){
  assert.ok(Math.abs(p.getTrimBox().width-210*72/25.4)<.01)
  assert.equal(p.getWidth(),p.getHeight())
 }
 if(process.env.SAMPLE_DIR)await writeFile(process.env.SAMPLE_DIR+'/'+book.id+'.pdf',bytes)
})
test('reject missing glyphs and long runs without clipping',async()=>{
 const b={...blank(),name:'Mae'}
 await assert.rejects(makePDF({...b,name:'Mae 🦊'},local),/cannot display/)
 await assert.rejects(makePDF({...b,edits:{0:'x'.repeat(300)}},local),/too long/)
})
test('six folded sheets read from the cover to the back in sequence',()=>{
 const sides=bookletSides(24)
 assert.deepEqual(sides.slice(0,2),[[24,1],[2,23]])
 assert.deepEqual(sides.at(-1),[12,13])
 // Unfold the stack from the innermost sheet, wrapping one sheet at a time.
 let reading=[]
 for(let i=sides.length-2;i>=0;i-=2){
   const [back,front]=sides[i],[insideFront,insideBack]=sides[i+1]
   reading=[front,insideFront,...reading,insideBack,back]
 }
 assert.deepEqual(reading,Array.from({length:24},(_,i)=>i+1))
 for(const invalid of [0,4.5,22,-4])assert.throws(()=>bookletSides(invalid))
})
test('booklet keeps a full square edition and sets A4 landscape duplex hints',async()=>{
 const original=await makePDF({...blank(),name:'Rory'},local)
 const bytes=await makeBooklet(original,local)
 const pdf=await PDFDocument.load(bytes)
 assert.equal((await PDFDocument.load(original)).getPageCount(),24)
 assert.equal(pdf.getPageCount(),12)
 const prefs=pdf.catalog.getOrCreateViewerPreferences()
 assert.equal(prefs.getPrintScaling(),PrintScaling.None)
 assert.equal(prefs.getDuplex(),Duplex.DuplexFlipShortEdge)
 for(const p of pdf.getPages()){
   assert.ok(Math.abs(p.getWidth()-297*72/25.4)<.01)
   assert.ok(Math.abs(p.getHeight()-210*72/25.4)<.01)
 }
})
import {backup,restore} from '../src/books.ts'
test('portable backup restores text, creates a new identity and ignores unrelated fields',()=>{
 const book={...blank(1),name:'Renée',edits:{3:'A little more time.'}}
 const raw=backup(book)
 assert.equal(raw.includes(book.id),false)
 const copy=restore(raw)
 assert.notEqual(copy.id,book.id)
 assert.deepEqual({...copy,id:book.id},book)
 assert.throws(()=>restore('not a book'))
 for(const patch of [{theme:8},{edits:{100:'x'}},{format:'unknown'},{name:42},{name:'  '},{edits:{1:'a'.repeat(500)}}]){
   assert.throws(()=>restore(JSON.stringify({...JSON.parse(raw),...patch})))
 }
})
