import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile, writeFile} from 'node:fs/promises'
import {PDFDocument} from 'pdf-lib'
import {blank,validBook,stories,words} from '../src/books.ts'
import {makePDF} from '../src/pdf.ts'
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
